/**
 * Wykonywanie czynności na plikach konta. Ten sam kod działa na serwerze i na urządzeniu (dla zmian jeszcze niewysłanych).
 *
 * Każde pole zadania, sekcji i listy pamięta, kto i kiedy je zmienił. Zmiana, którą autor znał, jest po prostu nadpisywana.
 * Zmiany równoczesne rozstrzyga chwila, w której je zrobiono, oraz reguły z tabeli „Równoczesne zmiany” (SYNC-06).
 */
import { diff3Merge } from "node-diff3";
import { fieldsOf, type Change, type Op, type Place } from "./change";
import { FENCE, renameTitle, sectionTitle } from "./document";
import { freeName, isSafeName, nameKey } from "./filename";
import { INDEX_NUM, type Files } from "./align";
import { INDEX_FILE } from "./index-file";
import { cloneFile, fileText, innerBody, isTask, nodesOf, padOf, parseFile, repad, tokensOf, type Item, type ListFile, type Part, type TaskNode, type Token } from "./outline";
import { readMeta, writeMeta } from "./meta";
import { parseTask, serializeTask } from "./task";

export interface Reg {
  v: number;
  at: number;
  dev: string;
  id: string;
}
type Gone =
  | { kind: "task"; node: TaskNode; list: string; part: string }
  | { kind: "section"; heading: string; list: string; after: string }
  | { kind: "list"; path: string; eol: string; head: string[] };

export interface State {
  /** Wersja konta; rośnie o 1 z każdą przyjętą zmianą. */
  v: number;
  files: Files;
  regs: Map<string, Reg>;
  /** Usunięte na stałe: potrzebne, gdy spóźniona zmiana jednak ich dotyczy. */
  gone: Map<string, Gone>;
}
export const emptyState = (): State => ({ v: 0, files: new Map(), regs: new Map(), gone: new Map() });
/** Kopia, którą można dalej zmieniać: pliki są niezmienne i zastępowane w całości. */
export const cloneState = (s: State): State => ({ v: s.v, files: new Map(s.files), regs: new Map(s.regs), gone: new Map(s.gone) });

/** Wartość zastąpiona przez równoczesną zmianę albo nieprzyjęta: trafia do historii (SYNC-11). */
export interface Lost {
  num: string;
  field: string;
  value: string;
}

interface Home {
  node: TaskNode;
  part: Part;
  parent: TaskNode | null;
}
interface Found {
  file: ListFile;
  part: Part;
  parent: TaskNode | null;
  row: Item[];
  index: number;
  node: TaskNode;
}

/** Wykonuje zmianę w całości (SYNC-07): stan zmienia się dopiero po ostatniej czynności. Zwraca zastąpione wartości. */
export function applyOps(state: State, change: Change): Lost[] {
  return new Run(state, change).all();
}

class Run {
  private files: Files;
  private fresh = new Set<string>();
  private regs = new Map<string, Reg>();
  private gone = new Map<string, Gone | null>();
  private lost: Lost[] = [];
  private mine: Reg;
  /** Zmiana trafiła na coś, czego jej autor nie widział. */
  private clash = false;
  /** Gdzie jest zadanie; osobno dla każdego pliku, bo pliki są podmieniane w całości. */
  private homes = new Map<string, Map<string, Home>>();

  constructor(private state: State, private change: Change) {
    this.files = new Map(state.files);
    this.mine = { v: state.v + 1, at: change.at, dev: change.dev, id: change.id };
  }

  all(): Lost[] {
    for (const op of this.change.ops) this.one(oneLine(op));
    if (this.clash) this.unhide();
    this.renumber();
    const s = this.state;
    s.v = this.mine.v;
    s.files = this.files;
    for (const [k, r] of this.regs) s.regs.set(k, r);
    for (const [k, g] of this.gone) if (g) s.gone.set(k, g); else s.gone.delete(k);
    return this.lost;
  }

  // ——— kto zmienił i czy wygrywa ———
  private reg = (key: string): Reg | undefined => this.regs.get(key) ?? this.state.regs.get(key);
  /** Autor zmiany znał obecną wartość. */
  private seen(key: string): boolean {
    const r = this.reg(key);
    const known = !r || r.v <= this.change.base || r.dev === this.change.dev;
    if (!known) this.clash = true;
    return known;
  }
  private wins(key: string): boolean {
    if (this.seen(key)) return true;
    if (this.change.undo) return false;
    const r = this.reg(key)!;
    return this.change.at > r.at || (this.change.at === r.at && this.change.id > r.id);
  }
  private put(key: string): void {
    this.regs.set(key, { ...this.mine, at: Math.max(this.mine.at, this.seen(key) ? (this.reg(key)?.at ?? 0) : 0) });
  }
  private drop = (num: string, field: string, value: string): void => void this.lost.push({ num, field, value });

  private goneBy(num: string): Gone | null {
    const g = this.gone.get(num);
    return g === undefined ? (this.state.gone.get(num) ?? null) : g;
  }

  // ——— pliki ———
  private edit(num: string): ListFile | undefined {
    const f = this.files.get(num);
    if (!f || this.fresh.has(num)) return f;
    const copy = cloneFile(f);
    this.files.set(num, copy);
    this.homes.delete(num);
    this.fresh.add(num);
    return copy;
  }
  private homesOf(f: ListFile): Map<string, Home> {
    let map = this.homes.get(f.num);
    if (map) return map;
    this.homes.set(f.num, (map = new Map(nodesOf(f).map((n) => [n.node.num, n]))));
    return map;
  }
  private where(num: string): string | undefined {
    for (const f of this.files.values()) if (this.homesOf(f).has(num)) return f.num;
    return undefined;
  }
  private find(num: string): Found | null {
    const at = num && this.where(num);
    const file = at && this.edit(at);
    if (!file) return null;
    const { node, part, parent } = this.homesOf(file).get(num)!;
    const row = parent ? parent.subs : part.items;
    return { file, part, parent, row, index: row.indexOf(node), node };
  }
  /** Zadanie wyjęte z wiersza albo dodane: bez przeglądania całego pliku. */
  private left(file: string, node: TaskNode): void {
    for (const n of [node, ...node.subs]) this.homes.get(file)?.delete(n.num);
  }
  private came(file: ListFile, part: Part, parent: TaskNode | null, node: TaskNode): void {
    const map = this.homesOf(file);
    map.set(node.num, { node, part, parent });
    for (const s of node.subs) map.set(s.num, { node: s, part, parent: node });
  }
  private section(num: string): { file: ListFile; part: Part; index: number } | null {
    for (const f of this.files.values()) {
      if (!num || !f.parts.some((p) => p.num === num)) continue;
      const file = this.edit(f.num)!;
      const index = file.parts.findIndex((p) => p.num === num);
      return { file, part: file.parts[index]!, index };
    }
    return null;
  }
  /** Zmienia początek pliku (nagłówek YAML, tytuł) funkcją na tekście; numery zostają przy swoich liniach. */
  private rewrite(num: string, fn: (content: string) => string): void {
    const f = this.edit(num)!;
    const old = tokensOf(f);
    const text = fn(fileText(f));
    const shift = text.split(/\r?\n/).length - old.length;
    this.files.set(num, parseFile(f.num, f.path, text, (l) => old[l - shift]?.num ?? ""));
    this.homes.delete(num);
  }

  private one(o: Op): void {
    switch (o.op) {
      case "list.add": return this.listAdd(o.num, o.path, o.eol, o.head);
      case "list.path": return this.listPath(o.num, o.path);
      case "list.title": return this.listTitle(o.num, o.from, o.title);
      case "list.meta": return this.listMeta(o.num, o.key, o.value);
      case "list.order": return this.listOrder(o.from, o.content);
      case "list.remove": return this.listRemove(o.num);
      case "section.add": return this.sectionAdd(o);
      case "section.title": return this.sectionTitle(o.num, o.from, o.heading);
      case "section.move": return this.sectionMove(o);
      case "section.remove": return this.sectionRemove(o.num);
      case "task.add": return this.taskAdd(o.num, o.place, o.line, o.body);
      case "task.move": return this.taskMove(o.num, o.place);
      case "task.edit": return this.taskEdit(o);
      case "task.notes": return this.taskNotes(o.num, o.from, o.to);
      case "task.purge": return this.taskPurge(o.num);
      case "text": return this.text(o.list, o.from, o.to);
    }
  }

  // ——— listy ———
  /** Na koncie plik to sama nazwa, bez folderu; folder dodaje aplikacja przy zapisie (SYNC-32). */
  private safePath(path: string, self: string): string {
    const taken = [...this.files.values()].filter((f) => f.num !== self).map((f) => f.path);
    return isSafeName(path) && nameKey(path) !== INDEX_FILE && !taken.some((t) => nameKey(t) === nameKey(path)) ? path : freeName(path, [...taken, INDEX_FILE]);
  }
  private listAdd(num: string, path: string, eol: string, head: string[]): void {
    if (this.files.has(num)) return;
    this.homes.delete(num);
    this.files.set(num, { num, path: this.safePath(path, num), eol, parts: [{ num: "", heading: "", items: [...head] }] });
    this.fresh.add(num);
    this.gone.set(num, null);
    for (const k of ["path", "title", "self"]) this.put(`${num}.${k}`);
  }
  private listPath(num: string, path: string): void {
    const f = this.edit(num);
    if (!f || !this.wins(`${num}.path`)) return;
    f.path = this.safePath(path, num);
    this.put(`${num}.path`);
  }
  private listTitle(num: string, from: string, title: string): void {
    if (!this.files.has(num)) return;
    const key = `${num}.title`;
    const cur = fileText(this.files.get(num)!).match(/^#\s+(.*?)\r?$/m)?.[1] ?? "";
    if (this.change.undo && cur !== from) return;
    if (!this.wins(key)) return this.drop(num, "title", title);
    if (!this.seen(key)) this.drop(num, "title", cur);
    this.rewrite(num, (c) => renameTitle(c, title));
    this.put(key);
  }
  /** Żywe zadania, które ktoś dodał lub przeniósł do listy bez wiedzy autora tej zmiany. */
  private unseenIn(nodes: { node: TaskNode }[]): TaskNode[] {
    return nodes.map((n) => n.node).filter((n) => !this.seen(`${n.num}.place`) && parseTask(n.line)?.status !== "-");
  }
  private listMeta(num: string, key: keyof ReturnType<typeof readMeta>, value: string | boolean | null): void {
    const f = this.files.get(num);
    const reg = `${num}.meta.${key}`;
    if (!f || !this.wins(reg)) return;
    if (key === "deleted" && value !== null && this.unseenIn(nodesOf(f)).length) return;
    this.rewrite(num, (c) => writeMeta(c, { [key]: value ?? undefined }));
    this.put(reg);
  }
  private listOrder(from: string | null, content: string | null): void {
    const key = `${INDEX_NUM}.text`;
    const cur = this.files.get(INDEX_NUM);
    if (!this.wins(key) || (this.change.undo && cur && fileText(cur) !== from)) return;
    this.put(key);
    if (content === null) return void this.files.delete(INDEX_NUM);
    this.files.set(INDEX_NUM, parseFile(INDEX_NUM, INDEX_FILE, content, () => ""));
    this.fresh.add(INDEX_NUM);
  }
  private listRemove(num: string): void {
    const f = this.files.get(num);
    if (!f || nodesOf(f).length || f.parts.slice(1).some((p) => !this.seen(`${p.num}.place`))) return;
    this.files.delete(num);
    this.gone.set(num, { kind: "list", path: f.path, eol: f.eol, head: f.parts[0]!.items.filter((i): i is string => !isTask(i)) });
  }
  /** Lista, do której trafia zadanie: usunięta wraca. */
  private list(num: string): ListFile {
    const f = this.edit(num);
    if (f) {
      if (!this.seen(`${num}.meta.deleted`) && readMeta(fileText(f)).deleted) {
        this.rewrite(num, (c) => writeMeta(c, { deleted: undefined }));
        this.put(`${num}.meta.deleted`);
      }
      return this.files.get(num)!;
    }
    const g = this.goneBy(num);
    if (g?.kind === "list") {
      this.listAdd(num, g.path, g.eol, g.head);
      if (readMeta(fileText(this.files.get(num)!)).deleted) this.rewrite(num, (c) => writeMeta(c, { deleted: undefined }));
    }
    else {
      const any = this.files.has("inbox") ? "inbox" : [...this.files.keys()].find((k) => k !== INDEX_NUM);
      if (any) return this.edit(any)!;
      this.listAdd(num, "inbox.md", "\n", ["# Inbox", "", ""]);
    }
    return this.files.get(num)!;
  }

  // ——— sekcje ———
  private putPart(file: ListFile, part: Part, after: string, before: string): void {
    const a = after ? file.parts.findIndex((p) => p.num === after) : -1;
    const b = before ? file.parts.findIndex((p) => p.num === before) : -1;
    const at = a >= 0 ? a + 1 : b >= 0 ? b : after === "" && before ? 1 : file.parts.length;
    const prev = file.parts[at - 1]!;
    if (prev.items[prev.items.length - 1] !== "" && (prev.items.length || prev.num)) prev.items.push("");
    file.parts.splice(at, 0, part);
  }
  private sectionAdd(o: { num: string; list: string; heading: string; after: string; before: string }): void {
    if (this.section(o.num)) return;
    const file = this.list(o.list);
    const heading = sectionTitle(o.heading) ? o.heading : `## ${o.heading.replace(/^#+/, "").trim() || "Sekcja"}`;
    const g = this.goneBy(o.num);
    this.putPart(file, { num: o.num, heading, items: [""] }, o.after, o.before);
    this.gone.set(o.num, null);
    if (g?.kind !== "section" || g.heading !== heading) this.put(`${o.num}.title`);
    this.put(`${o.num}.place`);
  }
  private sectionTitle(num: string, from: string, heading: string): void {
    const s = this.section(num);
    const key = `${num}.title`;
    if (!s || !sectionTitle(heading) || (this.change.undo && s.part.heading !== from)) return;
    if (!this.wins(key)) return this.drop(num, "title", heading);
    if (!this.seen(key)) this.drop(num, "title", s.part.heading);
    s.part.heading = heading;
    this.put(key);
  }
  private sectionMove(o: { num: string; list: string; after: string; before: string }): void {
    const s = this.section(o.num);
    if (!s || !this.wins(`${o.num}.place`)) return;
    s.file.parts.splice(s.index, 1);
    this.homes.clear();
    const last = s.part.items[s.part.items.length - 1];
    if (last !== "") s.part.items.push("");
    this.putPart(this.list(o.list), s.part, o.after, o.before);
    this.put(`${o.num}.place`);
  }
  private sectionRemove(num: string): void {
    const s = this.section(num);
    if (!s) return;
    this.homes.clear();
    const stay = new Set(this.unseenIn(s.part.items.filter(isTask).map((node) => ({ node }))));
    const prev = s.file.parts[s.index - 1]!;
    const rest = s.part.items.filter((i) => !isTask(i) || !stay.has(i));
    while (prev.items.length && prev.items[prev.items.length - 1] === "" && rest[0] === "") rest.shift();
    prev.items.push(...rest);
    if (stay.size) {
      if (prev.items[prev.items.length - 1] !== "") prev.items.push("");
      s.part.items = ["", ...stay, ""];
      return;
    }
    s.file.parts.splice(s.index, 1);
    this.gone.set(num, { kind: "section", heading: s.part.heading, list: s.file.num, after: prev.num });
  }

  // ——— zadania ———
  /** Sekcja, do której trafia zadanie. Przeniesiona do innej listy zabiera je ze sobą, usunięta wraca. */
  private partFor(place: Place): Part {
    const s = this.section(place.part);
    if (s) {
      this.list(s.file.num);
      return this.section(place.part)!.part;
    }
    const file = this.list(place.list);
    const g = place.part ? this.goneBy(place.part) : undefined;
    if (g?.kind !== "section") return file.parts[0]!;
    const part: Part = { num: place.part, heading: g.heading, items: [""] };
    this.putPart(file, part, g.after, "");
    this.gone.set(place.part, null);
    this.put(`${place.part}.place`);
    return part;
  }
  private insert(node: TaskNode, place: Place): void {
    let parent = place.parent ? this.find(place.parent) : null;
    if (!parent && place.parent) parent = this.revive(place.parent);
    let after = place.after;
    if (parent?.parent) {
      after = parent.node.num; // zadanie nadrzędne samo stało się podzadaniem: jeden poziom zostaje
      parent = this.find(parent.parent.num);
    }
    if (parent) {
      const top = parent.node;
      this.list(parent.file.num);
      if (parseTask(top.line)?.status === "-" && !this.seen(`${top.num}.status`)) this.reopen(top);
      const row = this.find(top.num)!.node.subs;
      const a = row.findIndex((s) => s.num === after);
      const b = row.findIndex((s) => s.num === place.before);
      const at = a >= 0 ? a + 1 : b >= 0 ? b : row.length;
      const flat = [node, ...node.subs.splice(0)];
      const pad = padOf((row[at - 1] ?? row[at])?.line ?? "") || (/^\s+$/.test(place.pad) ? place.pad : "    ");
      flat.forEach((n) => repad(n, pad));
      row.splice(at, 0, ...flat);
      const home = this.find(top.num)!;
      for (const n of flat) this.came(home.file, home.part, home.node, n);
      return;
    }
    repad(node, "");
    const part = this.partFor(place);
    const file = [...this.files.values()].find((f) => f.parts.includes(part))!;
    const beside = (num: string) => {
      const home = this.homesOf(file).get(num);
      return home?.part === part && !home.parent ? part.items.indexOf(home.node) : -1;
    };
    this.came(file, part, null, node);
    const [prev, next] = [beside(after), beside(place.before)];
    if (prev >= 0 || next >= 0) return void part.items.splice(prev >= 0 ? prev + 1 : next, 0, node);
    let at = part.items.length;
    while (at > 0 && part.items[at - 1] === "") at--;
    if (at === 0 && part.num && part.items[0] === "") at = 1; // odstęp pod nagłówkiem sekcji
    const title = at > 0 && !isTask(part.items[at - 1]!) && /^#\s/.test(part.items[at - 1] as string);
    part.items.splice(at, 0, ...(title ? ["", node] : [node]));
    if (part.items[part.items.length - 1] !== "") part.items.push("");
  }
  private reopen(node: TaskNode): void {
    const t = parseTask(node.line)!;
    node.line = serializeTask({ ...t, done: !!t.doneDate, status: t.doneDate ? "x" : " ", cancelledDate: undefined });
    this.put(`${node.num}.status`);
  }
  /** Przywraca zadanie usunięte na stałe, bo spóźniona zmiana dotyczy jego treści (SYNC-06). */
  private revive(num: string): Found | null {
    const g = this.goneBy(num);
    if (g?.kind !== "task" || this.change.undo) return null;
    this.gone.set(num, null);
    this.insert({ ...g.node, body: [...g.node.body], subs: [] }, { list: g.list, part: g.part, parent: "", after: "", before: "", pad: "" });
    return this.find(num);
  }
  private taskAdd(num: string, place: Place, line: string, body: string[]): void {
    if (this.where(num)) return;
    if (!parseTask(line)) return;
    // Cofnięte usunięcie na stałe: zadanie wraca takie, jakie było w chwili usunięcia, razem z tym, co zmienili inni,
    // i z dawną chwilą zmiany pól, więc nie wygrywa z niewysłaną jeszcze poprawką.
    const g = this.goneBy(num);
    const back = g?.kind === "task" ? g.node : null;
    this.insert({ num, line: back?.line ?? line.trimStart(), body: back ? [...back.body] : cleanBody(body), subs: [] }, place);
    this.gone.set(num, null);
    if (!back) for (const k of ["text", "status", "other", "notes"]) this.put(`${num}.${k}`);
    this.put(`${num}.place`);
  }
  private taskMove(num: string, place: Place): void {
    const key = `${num}.place`;
    const f = this.find(num);
    if (!f || place.parent === num || !this.wins(key)) return;
    const inner = f.node.subs.find((s) => s.num === place.parent);
    if (inner) {
      // X pod Y i równocześnie Y pod X: wygrywa wcześniejsza zmiana, oba zadania zostają widoczne.
      const r = this.reg(`${inner.num}.place`);
      if (this.seen(`${inner.num}.place`) || !r || r.at <= this.change.at) return;
      f.node.subs.splice(f.node.subs.indexOf(inner), 1);
      repad(inner, "");
      f.row.splice(f.index + 1, 0, inner);
      this.homes.clear();
    }
    const now = this.find(num)!;
    now.row.splice(now.index, 1);
    this.left(now.file.num, now.node);
    this.insert(now.node, place);
    this.put(key);
  }
  private taskEdit(o: { num: string; fields: ("text" | "status" | "other")[]; from: string; line: string }): void {
    const [from, to] = [parseTask(o.from), parseTask(o.line)];
    if (!from || !to) return;
    let f = this.find(o.num);
    if (!f && (o.fields.includes("text") || (o.fields.includes("status") && to.status !== "-"))) f = this.revive(o.num);
    if (!f) return;
    const cur = parseTask(f.node.line)!;
    let next = { ...cur };
    for (const field of o.fields) {
      const key = `${o.num}.${field}`;
      if (this.change.undo && fieldsOf(cur)[field] !== fieldsOf(from)[field]) continue;
      const seen = this.seen(key);
      let wins = this.wins(key);
      if (field === "status") {
        // Odhaczenie wygrywa z usunięciem, niezależnie od kolejności; podzadanie dodane w tym czasie też zatrzymuje zadanie.
        const closed = (s?: string) => s === "x" || s === "X";
        if (!seen && !this.change.undo && closed(to.status) && cur.status === "-") wins = true;
        if (!seen && to.status === "-" && closed(cur.status)) wins = false;
        if (to.status === "-" && this.unseenIn(f.node.subs.map((node) => ({ node }))).length) wins = false;
      }
      if (!wins) {
        this.drop(o.num, field, o.line);
        continue;
      }
      if (!seen) this.drop(o.num, field, f.node.line.trimStart());
      if (field === "text") next.text = to.text;
      else if (field === "status") next = { ...next, status: to.status, done: to.done, doneDate: to.doneDate, cancelledDate: to.cancelledDate };
      else next = { ...to, indent: next.indent, text: next.text, status: next.status, done: next.done, doneDate: next.doneDate, cancelledDate: next.cancelledDate };
      this.put(key);
    }
    const raw = padOf(f.node.line) + o.line.trimStart();
    const equal = JSON.stringify(sorted({ ...parseTask(raw)! })) === JSON.stringify(sorted(next));
    f.node.line = equal ? raw : serializeTask(next);
  }
  private taskNotes(num: string, from: string[], to: string[]): void {
    const f = this.find(num) ?? this.revive(num);
    if (!f) return;
    const key = `${num}.notes`;
    const cur = innerBody(f.node);
    const pad = padOf(f.node.line);
    let next = cleanBody(to);
    const known = this.seen(key);
    if (this.change.undo && cur.join("\n") !== from.join("\n")) return;
    if (!known && cur.join("\n") !== from.join("\n")) {
      const newer = this.wins(key);
      next = cleanBody(mergeLines(from, to, cur, newer));
      this.drop(num, "notes", (newer ? cur : to).join("\n"));
    }
    f.node.body = next.map((l) => (l.trim() ? pad + l : l));
    this.put(key);
  }
  private taskPurge(num: string): void {
    const f = this.find(num);
    if (!f) return;
    // Cokolwiek zmieniono w zadaniu bez wiedzy autora (przywrócenie, nowa treść, podzadanie), zatrzymuje je.
    if (["status", "text", "other", "notes", "place"].some((k) => !this.seen(`${num}.${k}`)) || f.node.subs.length) return;
    f.row.splice(f.index, 1);
    this.left(f.file.num, f.node);
    this.gone.set(num, { kind: "task", node: { ...f.node, line: f.node.line.trimStart(), body: innerBody(f.node) }, list: f.file.num, part: f.part.num });
  }

  // ——— zwykły tekst ———
  /** Puste linie i tekst między zadaniami: porównanie trzech wersji, w którym zadania rozpoznaje numer, a nie treść. */
  private text(num: string, from: Token[], to: Token[]): void {
    const f = this.files.get(num);
    if (!f) return;
    const cur = tokensOf(f);
    const key = (t: Token) => (t.num ? `#${t.num}` : `=${t.line}`);
    const equal = cur.length === from.length && cur.every((t, i) => t.num === from[i]!.num && t.line === from[i]!.line);
    const have = new Map(cur.filter((t) => t.num).map((t) => [t.num, t.line]));
    const was = new Map(from.filter((t) => t.num).map((t) => [t.num, t.line]));
    const want = new Map(to.filter((t) => t.num).map((t) => [t.num, t.line]));
    let out: Token[] = to;
    if (!equal) {
      if (this.change.undo) return;
      const merged: string[] = [];
      for (const r of diff3Merge(to.map(key), from.map(key), cur.map(key), { excludeFalseConflicts: true })) {
        if (r.ok) merged.push(...r.ok);
        else merged.push(...r.conflict.b, ...r.conflict.a.filter((k) => k.startsWith("=") && k.trim() !== "=" && !r.conflict.o.includes(k) && !r.conflict.b.includes(k)));
      }
      const once = new Set<string>();
      out = merged.flatMap((k) => {
        if (k.startsWith("=")) return [{ num: "", line: k.slice(1) }];
        const n = k.slice(1);
        if (!have.has(n) || once.has(n)) return [];
        once.add(n);
        return [{ num: n, line: have.get(n) === was.get(n) ? (want.get(n) ?? have.get(n)!) : have.get(n)! }];
      });
    }
    const next = parseFile(f.num, f.path, out.map((t) => t.line).join(f.eol), (l) => out[l]?.num ?? "");
    const kept = tokensOf(next).filter((t) => t.num).length;
    if (kept !== have.size || !sameHomes(f, next)) return; // układ zadań ma pierwszeństwo przed odstępami
    this.files.set(num, next);
    this.homes.delete(num);
    this.fresh.add(num);
  }

  /** Lista usunięta na jednym urządzeniu, w której drugie zostawiło żywe zadanie, wraca: inaczej zadanie byłoby niewidoczne. */
  private unhide(): void {
    for (const num of [...this.fresh]) {
      const f = this.files.get(num);
      if (!f || !readMeta(fileText(f)).deleted || !nodesOf(f).some((n) => parseTask(n.node.line)?.status !== "-" && parseTask(n.parent?.line ?? "")?.status !== "-")) continue;
      this.rewrite(num, (c) => writeMeta(c, { deleted: undefined }));
      this.put(`${num}.meta.deleted`);
    }
  }

  /** Zadania, które pojawiły się w pliku bez numeru (np. głębszy poziom po przeniesieniu), dostają numery zależne od zmiany. */
  private renumber(): void {
    let k = 0;
    for (const num of this.fresh) {
      const f = this.files.get(num);
      if (!f) continue;
      const tokens = tokensOf(f);
      this.files.set(num, parseFile(f.num, f.path, fileText(f), (l) => tokens[l]?.num || `${this.change.id}:${k++}`));
    }
  }
}

/** Żadna linia z czynności nie zawiera końca linii, więc tytuł nie doda zadania ani sekcji. */
function oneLine(op: Op): Op {
  if (op.op === "list.order") return op;
  return JSON.parse(JSON.stringify(op), (_, v: unknown) => (typeof v === "string" && v !== "\n" && v !== "\r\n" ? v.replace(/[\r\n]+$/, "").replace(/[\r\n]+/g, " ") : v)) as Op;
}

const sorted = (o: object) => Object.entries(o).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1));

/** Czy każde zadanie zostało w tej samej sekcji i pod tym samym zadaniem. */
function sameHomes(a: ListFile, b: ListFile): boolean {
  const home = (f: ListFile) => new Map(nodesOf(f).map((n) => [n.node.num, `${n.part.num}/${n.parent?.num ?? ""}/${n.node.body.length}`]));
  const x = home(a);
  return [...home(b)].every(([k, v]) => x.get(k)?.split("/").slice(0, 2).join() === v.split("/").slice(0, 2).join());
}

/** Opis, który na pewno zostanie pod swoim zadaniem: wcięte linie, puste tylko w zamkniętym bloku kodu. */
function cleanBody(lines: string[]): string[] {
  let open = false;
  const fences = lines.filter((l) => FENCE.test(l)).length;
  const out: string[] = [];
  for (const l of lines) {
    if (FENCE.test(l)) open = !open;
    if (!l.trim() && !(open && fences % 2 === 0)) continue;
    out.push(!l.trim() || /^\s/.test(l) ? l : `  ${l}`);
  }
  // Niezamknięty blok kodu ukryłby wszystkie zadania pod spodem.
  const last = lines.filter((l) => FENCE.test(l)).pop();
  if (last && fences % 2) out.push((/^\s*/.exec(last)?.[0] || "  ") + last.trim().slice(0, 3));
  return out;
}

/** Linie opisu zmienione po obu stronach; przy zmianie tej samej linii zostaje nowsza wersja. */
function mergeLines(base: string[], mine: string[], theirs: string[], mineNewer: boolean): string[] {
  return diff3Merge(mine, base, theirs, { excludeFalseConflicts: true }).flatMap((r) => r.ok ?? (mineNewer ? r.conflict.a : r.conflict.b));
}
