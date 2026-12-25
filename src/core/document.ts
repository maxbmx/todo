import { parseTask, serializeTask, type Task } from "./task";
import { diffDays, type IsoDate } from "./dates";

export interface TodoFile {
  path: string; // np. "todo/inbox.md"
  content: string;
}

export interface TaskRef {
  path: string;
  line: number;
  raw: string;
  task: Task;
  /** Sekcja (nagłówek ## …), w której leży zadanie; "" = przed pierwszą sekcją. */
  section: string;
  /** Notatki: wcięte linie (nie zadania) bezpośrednio pod zadaniem. */
  notes: string;
}

const indentWidth = (line: string) => (/^\s*/.exec(line)?.[0].replace(/\t/g, "    ").length ?? 0);

/** Linie notatek pod zadaniem w wierszu `index` (indeksy kolejnych linii). */
function noteRange(lines: string[], index: number): [number, number] {
  const base = indentWidth(lines[index] ?? "");
  let end = index + 1;
  while (end < lines.length) {
    const l = lines[end] ?? "";
    if (l.trim() === "" || indentWidth(l) <= base || parseTask(l) || sectionTitle(l)) break;
    end++;
  }
  return [index + 1, end];
}

function noteLines(task: Task, notes: string | undefined): string[] {
  if (!notes?.trim()) return [];
  const pad = `${task.indent}  `;
  return notes.replace(/\s+$/, "").split(/\r?\n/).map((l) => (l.trim() ? `${pad}${l.trimEnd()}` : `${pad}`.trimEnd() || pad));
}

/**
 * TASK-13: podzadania – wcięte pola wyboru w bloku zadania (zadanie + wszystko głębiej wcięte pod nim, do pustej linii).
 * Klucz: numer linii zadania najwyższego poziomu, wartość: jego bezpośrednie podzadania. Głębsze poziomy zostają w pliku
 * i jadą z blokiem, ale nie ma ich na liście.
 */
export function subtasksOf(content: string, refs: TaskRef[]): Map<number, TaskRef[]> {
  const lines = splitLines(content);
  const out = new Map<number, TaskRef[]>();
  let parent: TaskRef | null = null;
  let end = 0;
  let level = 0; // wcięcie bezpośrednich podzadań bieżącego zadania
  for (const r of refs) {
    const w = indentWidth(r.raw);
    if (w === 0) {
      parent = r;
      end = blockRange(lines, r.line)[1];
      level = Infinity;
      continue;
    }
    if (!parent || r.line >= end) continue;
    if (w > level) continue; // wnuk
    level = w;
    const list = out.get(parent.line);
    if (list) list.push(r);
    else out.set(parent.line, [r]);
  }
  return out;
}

export interface Section {
  title: string;
  line: number;
}

const SECTION = /^#{2,6}\s+(.+?)\s*#*\s*$/;

export function splitLines(content: string): string[] {
  return content.split(/\r?\n/);
}

/** Zachowuje końce linii pliku (CRLF z Windows albo LF), żeby nie zmieniać całego pliku przy edycji jednej linii. */
function eolOf(content: string): string {
  return content.includes("\r\n") ? "\r\n" : "\n";
}

function withLines(content: string, edit: (lines: string[]) => void): string {
  const lines = splitLines(content);
  edit(lines);
  return lines.join(eolOf(content));
}

export function sectionTitle(line: string): string | null {
  const m = SECTION.exec(line);
  return m?.[1] ?? null;
}

export function sectionsOf(content: string): Section[] {
  const out: Section[] = [];
  let inCode = false;
  splitLines(content).forEach((line, index) => {
    if (/^\s*(```|~~~)/.test(line)) inCode = !inCode;
    const title = inCode ? null : sectionTitle(line);
    if (title) out.push({ title, line: index });
  });
  return out;
}

export function tasksIn(file: TodoFile): TaskRef[] {
  const refs: TaskRef[] = [];
  let section = "";
  let inCode = false;
  const lines = splitLines(file.content);
  lines.forEach((raw, line) => {
    if (/^\s*(```|~~~)/.test(raw)) inCode = !inCode;
    if (inCode) return; // linie w blokach kodu to nie zadania
    const title = sectionTitle(raw);
    if (title) return void (section = title);
    const task = parseTask(raw);
    if (!task) return;
    const [from, to] = noteRange(lines, line);
    const notes = lines.slice(from, to).map((l) => l.trim()).join("\n");
    refs.push({ path: file.path, line, raw, task, section, notes });
  });
  return refs;
}

/** Tytuł obszaru: pierwszy nagłówek "# ..." albo nazwa pliku. */
export function titleOf(file: TodoFile): string {
  const heading = /^#\s+(.+?)\s*$/m.exec(file.content);
  if (heading?.[1]) return heading[1].trim();
  const name = file.path.split("/").pop() ?? file.path;
  return name.replace(/\.md$/i, "");
}

/**
 * Znajduje linię zadania także wtedy, gdy plik zmienił się od wyrenderowania
 * (np. po synchronizacji). Zwraca -1, gdy linii już nie ma.
 */
export function locate(lines: string[], ref: TaskRef): number {
  if (lines[ref.line] === ref.raw) return ref.line;
  // Najbliższe wystąpienie tej samej linii (przy duplikatach wybiera właściwą).
  let best = -1;
  lines.forEach((line, index) => {
    if (line === ref.raw && (best < 0 || Math.abs(index - ref.line) < Math.abs(best - ref.line))) best = index;
  });
  return best;
}

export function toggleTask(content: string, ref: TaskRef, doneOn: IsoDate): string {
  return withLines(content, (lines) => {
    const index = locate(lines, ref);
    if (index < 0) return;
    const task = parseTask(lines[index] ?? "");
    if (!task) return;
    if (task.done) {
      lines[index] = serializeTask({ ...task, done: false, doneDate: undefined, cancelledDate: undefined });
      return;
    }
    // MVP: powtarzanie (🔁) zostaje w pliku, ale odhaczenie tylko oznacza wykonane.
    lines[index] = serializeTask({ ...task, done: true, doneDate: doneOn });
  });
}

/** Zmienia linię zadania; gdy podano `notes`, zastępuje też jego notatki. */
export function updateTask(content: string, ref: TaskRef, task: Task, notes?: string): string {
  return withLines(content, (lines) => {
    const index = locate(lines, ref);
    if (index < 0) return;
    lines[index] = serializeTask(task);
    if (notes === undefined) return;
    const [from, to] = noteRange(lines, index);
    lines.splice(from, to - from, ...noteLines(task, notes));
  });
}

/** Zakres bloku zadania: linia zadania + notatki + podzadania (wszystko głębiej wcięte). */
function blockRange(lines: string[], index: number): [number, number] {
  const base = indentWidth(lines[index] ?? "");
  let end = index + 1;
  while (end < lines.length && (lines[end] ?? "").trim() !== "" && indentWidth(lines[end] ?? "") > base) end++;
  return [index, end];
}

/** Linie bloku zadania (do cofnięcia usunięcia). */
export function taskBlock(content: string, ref: TaskRef): { start: number; lines: string[] } | null {
  const lines = splitLines(content);
  const index = locate(lines, ref);
  if (index < 0) return null;
  const [from, to] = blockRange(lines, index);
  return { start: from, lines: lines.slice(from, to) };
}

/** Zdejmuje z linii wcięcie szerokości `width` (tabulator = 4), zachowując to, co głębsze. */
function dedent(line: string, width: number): string {
  let i = 0;
  let w = 0;
  while (i < line.length && w < width && (line[i] === " " || line[i] === "\t")) w += line[i++] === "\t" ? 4 : 1;
  return line.slice(i);
}

/** Blok zadania bez jego wcięcia: opis i podzadania zachowują wcięcia względem zadania. */
function takeBlock(lines: string[], ref: TaskRef): string[] | null {
  const index = locate(lines, ref);
  if (index < 0) return null;
  const [from, to] = blockRange(lines, index);
  const base = indentWidth(lines[from] ?? "");
  return lines.splice(from, to - from).map((l) => dedent(l, base));
}

/**
 * Przenosi zadanie albo podzadanie (z opisem i całym drzewem pod nim) na koniec sekcji innego albo tego samego pliku.
 * Podzadanie staje się zwykłym zadaniem. `to` = null oznacza ten sam plik.
 */
export function moveBlock(from: string, to: string | null, ref: TaskRef, section: string): { from: string; to: string } | null {
  const src = splitLines(from);
  const block = takeBlock(src, ref);
  if (!block) return null;
  const rest = src.join(eolOf(from));
  const dest = insertBlock(to ?? rest, block, section);
  return { from: to === null ? dest : rest, to: dest };
}

/** Dopisuje podzadanie na końcu bloku zadania, z wcięciem jak u istniejących (inaczej jak w reszcie pliku, inaczej 4 spacje). */
export function addSubtask(content: string, parent: TaskRef, title: string): string {
  return withLines(content, (lines) => {
    const index = locate(lines, parent);
    if (index < 0) return;
    const [from, to] = blockRange(lines, index);
    const nested = (a: number, b: number) => lines.slice(a, b).find((l) => indentWidth(l) > 0 && parseTask(l));
    const indent = /^\s*/.exec(nested(from + 1, to) ?? nested(0, lines.length) ?? "")?.[0] || "    ";
    lines.splice(to, 0, serializeTask({ indent, done: false, text: title }));
  });
}

/** Zmienia kolejność podzadań: `ref` (z drzewem pod nim) przed `before` albo na koniec (null) wśród `siblings`. */
export function moveSubtask(content: string, ref: TaskRef, before: TaskRef | null, siblings: TaskRef[]): string {
  return withLines(content, (lines) => {
    const last = siblings.filter((s) => s.line !== ref.line).pop();
    const anchor = before ?? last;
    if (!anchor || anchor.line === ref.line) return;
    const index = locate(lines, ref);
    if (index < 0) return;
    const [from, to] = blockRange(lines, index);
    const block = lines.splice(from, to - from);
    const at = locate(lines, { ...anchor, line: anchor.line > from ? anchor.line - block.length : anchor.line });
    if (at < 0) return void lines.splice(from, 0, ...block);
    lines.splice(before ? at : blockRange(lines, at)[1], 0, ...block);
  });
}

/** Usuwa zadanie razem z notatkami i podzadaniami. */
export function deleteTask(content: string, ref: TaskRef): string {
  return withLines(content, (lines) => {
    const index = locate(lines, ref);
    if (index < 0) return;
    const [from, to] = blockRange(lines, index);
    lines.splice(from, to - from);
  });
}

/** Indeks, pod którym wstawić nowe zadanie na końcu sekcji (pomija końcowe puste linie). */
function insertionIndex(lines: string[], section: string): number {
  const headings = lines.map((l, i) => ({ title: sectionTitle(l), i })).filter((h) => h.title !== null);
  let start = 0;
  let end = lines.length;
  if (section) {
    const at = headings.findIndex((h) => h.title === section);
    if (at < 0) return -1;
    start = (headings[at]?.i ?? 0) + 1;
    end = headings[at + 1]?.i ?? lines.length;
  } else if (headings.length) {
    end = headings[0]?.i ?? lines.length;
  }
  let index = end;
  while (index > start && (lines[index - 1] ?? "").trim() === "") index--;
  return index;
}

/** Dopisuje zadanie na końcu sekcji ("" = przed pierwszą sekcją). Brakującą sekcję tworzy na końcu pliku. */
export function insertTask(content: string, task: Task, section = "", notes = ""): string {
  return insertBlock(content, [serializeTask(task), ...noteLines(task, notes)], section);
}

/** Wstawia gotowe linie na końcu sekcji. */
function insertBlock(content: string, block: string[], section: string): string {
  const eol = eolOf(content);
  const lines = content === "" ? [] : splitLines(content);
  let index = insertionIndex(lines, section);
  if (index < 0) {
    while (lines.length && lines[lines.length - 1] === "") lines.pop();
    lines.push("", `## ${section}`);
    index = lines.length;
  }
  // Pod tytułem "# …" zostaw pustą linię odstępu.
  const afterTitle = /^#\s/.test(lines[index - 1] ?? "");
  lines.splice(index, 0, ...(afterTitle ? ["", ...block] : block));
  while (lines.length > 1 && lines[lines.length - 1] === "" && lines[lines.length - 2] === "") lines.pop();
  if (lines[lines.length - 1] !== "") lines.push("");
  return lines.join(eol);
}

/** Dotychczasowe API: dopisanie bez sekcji. */
export function appendTask(content: string, task: Task): string {
  return insertTask(content, task, "");
}

export function moveTask(content: string, ref: TaskRef, section: string): string {
  const lines = splitLines(content);
  const index = locate(lines, ref);
  if (index < 0) return content;
  const task = parseTask(lines[index] ?? "");
  if (!task) return content;
  return insertTask(deleteTask(content, ref), { ...task, indent: "" }, section);
}

/** Przenosi zadanie (z podzadaniami) przed wskazane zadanie albo na koniec sekcji (before = null). */
export function moveTaskBefore(content: string, ref: TaskRef, before: TaskRef | null, section: string): string {
  const eol = eolOf(content);
  const lines = splitLines(content);
  const from = locate(lines, ref);
  if (from < 0) return content;
  // Blok = zadanie + bardziej wcięte linie pod nim (podzadania, notatki).
  const indentOf = (l: string) => (/^\s*/.exec(l)?.[0].replace(/\t/g, "  ").length ?? 0);
  const base = indentOf(lines[from] ?? "");
  let end = from + 1;
  while (end < lines.length && (lines[end] ?? "").trim() !== "" && indentOf(lines[end] ?? "") > base) end++;
  const block = lines.splice(from, end - from);
  if (before) {
    const target = locate(lines, before);
    if (target >= 0) {
      lines.splice(target, 0, ...block);
      return lines.join(eol);
    }
  }
  let index = insertionIndex(lines, section);
  if (index < 0) {
    lines.push("", `## ${section}`);
    index = lines.length;
  }
  lines.splice(index, 0, ...block);
  return lines.join(eol);
}

/** Zmienia tytuł listy (pierwszy nagłówek "# …"); dopisuje go, gdy go nie ma. */
export function renameTitle(content: string, title: string): string {
  const clean = title.replace(/\s+/g, " ").trim();
  if (!clean) return content;
  return withLines(content, (lines) => {
    const index = lines.findIndex((l) => /^#\s/.test(l));
    if (index >= 0) lines[index] = `# ${clean}`;
    else {
      // Po nagłówku YAML (frontmatter), jeśli jest.
      let at = 0;
      if (lines[0] === "---") {
        const close = lines.indexOf("---", 1);
        if (close > 0) at = close + 1;
      }
      lines.splice(at, 0, `# ${clean}`, "");
    }
  });
}

/** Usuwa nagłówek sekcji; jej zadania dołączają do sekcji powyżej. */
export function removeSection(content: string, title: string): string {
  return withLines(content, (lines) => {
    const index = lines.findIndex((l) => sectionTitle(l) === title);
    if (index < 0) return;
    lines.splice(index, 1);
    if ((lines[index - 1] ?? "").trim() === "" && (lines[index] ?? "").trim() === "") lines.splice(index, 1);
  });
}

export function addSection(content: string, title: string): string {
  const clean = title.replace(/\s+/g, " ").trim();
  if (!clean || sectionsOf(content).some((s) => s.title === clean)) return content;
  const eol = eolOf(content);
  const lines = content === "" ? [] : splitLines(content);
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  lines.push("", `## ${clean}`, "");
  return lines.join(eol);
}

/**
 * SEC-07: przenosi całą sekcję (nagłówek i wszystko do następnego nagłówka: zadania w każdym statusie, opisy, zwykły tekst)
 * na koniec innego pliku. Gdy nazwa jest tam zajęta, dostaje numer. Zwraca oba pliki i nazwę w nowym miejscu.
 */
export function moveSection(from: string, to: string, title: string): { from: string; to: string; title: string } | null {
  const lines = splitLines(from);
  const heads = sectionsOf(from);
  const i = heads.findIndex((h) => h.title === title);
  const head = heads[i];
  if (!head) return null;
  const block = lines.splice(head.line, (heads[i + 1]?.line ?? lines.length) - head.line);
  const trim = (l: string[]) => { while (l.length && (l[l.length - 1] ?? "").trim() === "") l.pop(); };
  trim(block);
  if (i === heads.length - 1) {
    trim(lines);
    lines.push(""); // plik kończy się jedną pustą linią, bez śladu po sekcji
  }
  const taken = new Set(sectionsOf(to).map((s) => s.title));
  let name = title;
  for (let n = 2; taken.has(name); n++) name = `${title} ${n}`;
  if (name !== title) block[0] = (block[0] ?? "").replace(/^(#{2,6}\s+).*$/, (_, h: string) => h + name);
  const dest = splitLines(to);
  trim(dest);
  dest.push(...(dest.length ? [""] : []), ...block, "");
  return { from: lines.join(eolOf(from)), to: dest.join(eolOf(to)), title: name };
}

export function renameSection(content: string, from: string, to: string): string {
  const clean = to.replace(/\s+/g, " ").trim();
  if (!clean || from === clean || sectionsOf(content).some((s) => s.title === clean)) return content;
  return withLines(content, (lines) => {
    const index = lines.findIndex((l) => sectionTitle(l) === from);
    if (index >= 0) lines[index] = (lines[index] ?? "").replace(/^(#{2,6}\s+).*$/, (_, h: string) => h + clean);
  });
}

export function newFileContent(title: string): string {
  return `# ${title}\n\n`;
}

/**
 * Ustawia sekcje (## …) w podanej kolejności; zadania jadą razem ze swoją sekcją.
 * Część przed pierwszą sekcją (tytuł, zadania bez sekcji) zostaje na górze. Sekcje spoza listy idą na koniec.
 */
export function reorderSections(content: string, order: string[]): string {
  const eol = eolOf(content);
  const lines = splitLines(content);
  const heads = sectionsOf(content);
  if (heads.length < 2) return content;
  const pre = lines.slice(0, heads[0]!.line);
  const blocks = heads.map((h, i) => {
    const block = lines.slice(h.line, heads[i + 1]?.line ?? lines.length);
    while (block.length > 1 && (block[block.length - 1] ?? "").trim() === "") block.pop();
    return { title: h.title, block };
  });
  const rank = (t: string) => {
    const i = order.indexOf(t);
    return i < 0 ? order.length + blocks.findIndex((b) => b.title === t) : i;
  };
  const sorted = [...blocks].sort((a, b) => rank(a.title) - rank(b.title));
  if (sorted.every((b, i) => b === blocks[i])) return content;
  while (pre.length && (pre[pre.length - 1] ?? "").trim() === "") pre.pop();
  const out = [...pre];
  for (const b of sorted) out.push("", ...b.block);
  out.push("");
  return out.join(eol);
}

/**
 * Kosz: usuwa z pliku zadania usunięte (`- [-] … ❌ data`) co najmniej `days` dni temu.
 * Zadania bez daty usunięcia zostają (nie wiadomo, kiedy je usunięto).
 */
export function purgeTrash(content: string, path: string, day: IsoDate, days = 30): string {
  const old = tasksIn({ path, content }).filter((r) => r.task.status === "-" && r.task.cancelledDate && diffDays(r.task.cancelledDate, day) >= days);
  let out = content;
  for (const r of [...old].sort((a, b) => b.line - a.line)) out = deleteTask(out, r);
  return out;
}
