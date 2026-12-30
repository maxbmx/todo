/**
 * Czynności synchronizacji (specs/010-sync/data-model.md). Warstwa synchronizacji porównuje pliki przed akcją i po niej
 * i zamienia różnicę na czynności. Wykonane na tym samym stanie dają pliki identyczne co do bajtu.
 */
import { isTask, nodesOf, fileText, innerBody, padOf, tokensOf, type ListFile, type Part, type TaskNode, type Token } from "./outline";
import { INDEX_NUM, type Files } from "./align";
import { readMeta, type ListMeta } from "./meta";
import { parseTask, type Task } from "./task";
import { applyOps, emptyState } from "./apply";

/** Miejsce zadania: lista, sekcja ("" = bez sekcji), zadanie nadrzędne ("" = najwyższy poziom) i sąsiedzi. */
export interface Place {
  list: string;
  part: string;
  parent: string;
  after: string;
  before: string;
  /** Wcięcie podzadania, gdy zadanie nadrzędne nie ma jeszcze żadnego. */
  pad: string;
}
export type MetaKey = keyof ListMeta;
export type EditField = "text" | "status" | "other";

export type Op =
  | { op: "list.add"; num: string; path: string; eol: string; head: string[] }
  | { op: "list.path"; num: string; path: string }
  | { op: "list.title"; num: string; from: string; title: string }
  | { op: "list.meta"; num: string; key: MetaKey; value: string | boolean | null }
  | { op: "list.order"; from: string | null; content: string | null }
  | { op: "list.remove"; num: string }
  | { op: "section.add"; num: string; list: string; heading: string; after: string; before: string }
  | { op: "section.title"; num: string; from: string; heading: string }
  | { op: "section.move"; num: string; list: string; after: string; before: string }
  | { op: "section.remove"; num: string }
  | { op: "task.add"; num: string; place: Place; line: string; body: string[] }
  | { op: "task.move"; num: string; place: Place }
  | { op: "task.edit"; num: string; fields: EditField[]; from: string; line: string }
  | { op: "task.notes"; num: string; from: string[]; to: string[] }
  | { op: "task.purge"; num: string }
  | { op: "text"; list: string; from: Token[]; to: Token[]; raw?: string };

export interface Change {
  protocol: number;
  /** Niepowtarzalny numer zmiany i jej kolejny numer na urządzeniu (SYNC-04, SYNC-30). */
  id: string;
  dev: string;
  seq: number;
  /** Ostatnia wersja konta, którą znało urządzenie, robiąc zmianę. */
  base: number;
  /** Chwila zmiany, już poprawiona o różnicę zegarów (ms). Cofnięcie ma chwilę cofanej zmiany: nie jest nowszą decyzją. */
  at: number;
  /** ⌘Z: działa tylko na to, czego nikt inny nie zmienił (SYNC-16); `base` jest wtedy wersją z cofanej zmiany. */
  undo?: boolean;
  /** Zegar urządzenia cofnął się po tej zmianie, więc `at` nic nie mówi: liczy się chwila przyjęcia (SYNC-06). */
  jumped?: boolean;
  ops: Op[];
}
export const PROTOCOL = 1;

/** Pola linii zadania w trzech grupach, które zmieniają się niezależnie. */
export function fieldsOf(t: Task): Record<EditField, string> {
  const { text, status, done, doneDate, cancelledDate, indent: _, ...other } = t;
  return { text, status: JSON.stringify([status, done, doneDate, cancelledDate]), other: JSON.stringify(Object.entries(other).filter(([, v]) => v !== undefined).sort()) };
}

/** Indeksy elementów, które zostają na miejscu: najdłuższy rosnący podciąg. */
function staying(order: number[]): Set<number> {
  const tails: number[] = [];
  const prev: number[] = [];
  order.forEach((v, i) => {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (order[tails[mid]!]! < v) lo = mid + 1; else hi = mid;
    }
    prev[i] = lo ? tails[lo - 1]! : -1;
    tails[lo] = i;
  });
  const out = new Set<number>();
  for (let i = tails[tails.length - 1] ?? -1; i >= 0; i = prev[i]!) out.add(i);
  return out;
}

interface Spot {
  node: TaskNode;
  /** Zadanie nadrzędne, sekcja albo lista. */
  box: string;
  index: number;
  place: Place;
}

const boxOf = (list: string, part: string, parent: string) => (parent ? `t${parent}` : part ? `s${part}` : `l${list}`);

function spots(files: Files): Map<string, Spot> {
  const out = new Map<string, Spot>();
  const row = (nodes: TaskNode[], f: ListFile, p: Part, parent: string) =>
    nodes.forEach((node, i) => {
      const place = { list: f.num, part: p.num, parent, after: nodes[i - 1]?.num ?? "", before: nodes[i + 1]?.num ?? "", pad: padOf(node.line) };
      out.set(node.num, { node, box: boxOf(f.num, p.num, parent), index: i, place });
      row(node.subs, f, p, node.num);
    });
  for (const f of files.values()) for (const p of f.parts) row(p.items.filter(isTask), f, p, "");
  return out;
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((l, i) => l === b[i]);

/** Elementy, które zmieniły miejsce: inne pudełko albo inna kolejność w tym samym. */
function moved(before: Map<string, { box: string; index: number }>, after: Map<string, { box: string }>): Set<string> {
  const rows = new Map<string, string[]>();
  const out = new Set<string>();
  for (const [num, a] of after) {
    const b = before.get(num);
    if (!b) continue;
    if (b.box !== a.box) out.add(num);
    else rows.set(a.box, [...(rows.get(a.box) ?? []), num]);
  }
  for (const nums of rows.values()) {
    const stay = staying(nums.map((n) => before.get(n)!.index));
    nums.forEach((n, i) => { if (!stay.has(i)) out.add(n); });
  }
  return out;
}

/** Zamienia różnicę między ponumerowanymi plikami na czynności. */
export function deriveOps(before: Files, after: Files): Op[] {
  const ops: Op[] = [];
  const old = spots(before);
  const now = spots(after);

  // Listy.
  for (const f of after.values()) {
    const was = before.get(f.num);
    if (f.num === INDEX_NUM) {
      if (!was || fileText(was) !== fileText(f)) ops.push({ op: "list.order", from: was ? fileText(was) : null, content: fileText(f) });
      continue;
    }
    if (!was) {
      ops.push({ op: "list.add", num: f.num, path: f.path, eol: f.eol, head: f.parts[0]!.items.filter((i): i is string => !isTask(i)) });
      continue;
    }
    if (was === f) continue;
    if (was.path !== f.path) ops.push({ op: "list.path", num: f.num, path: f.path });
    const [a, b] = [readMeta(fileText(was)), readMeta(fileText(f))];
    for (const key of ["color", "icon", "view", "showCompleted", "deleted"] as const) if (a[key] !== b[key]) ops.push({ op: "list.meta", num: f.num, key, value: b[key] ?? null });
    const title = titleLine(f);
    if (title && title !== titleLine(was)) ops.push({ op: "list.title", num: f.num, from: titleLine(was).replace(/^#\s+/, ""), title: title.replace(/^#\s+/, "") });
  }
  const order = before.get(INDEX_NUM);
  if (order && !after.has(INDEX_NUM)) ops.push({ op: "list.order", from: fileText(order), content: null });

  // Sekcje.
  const sections = (files: Files) => new Map([...files.values()].flatMap((f) => f.parts.slice(1).map((p, i) => [p.num, { part: p, file: f, box: f.num, index: i }] as const)));
  const oldSec = sections(before);
  const newSec = sections(after);
  const secMoved = moved(oldSec, newSec);
  for (const [num, s] of newSec) {
    const place = { list: s.file.num, after: s.file.parts[s.index]?.num ?? "", before: s.file.parts[s.index + 2]?.num ?? "" };
    const was = oldSec.get(num);
    if (!was) ops.push({ op: "section.add", num, heading: s.part.heading, ...place });
    else {
      if (secMoved.has(num)) ops.push({ op: "section.move", num, ...place });
      if (was.part.heading !== s.part.heading) ops.push({ op: "section.title", num, from: was.part.heading, heading: s.part.heading });
    }
  }

  // Zadania: najpierw opisy, żeby linie, które stają się osobnymi zadaniami, nie były chwilę w dwóch miejscach.
  const edits: Op[] = [];
  for (const [num, s] of now) {
    const was = old.get(num);
    if (!was || was.node === s.node) continue;
    const [from, to] = [innerBody(was.node), innerBody(s.node)];
    if (!same(from, to)) ops.push({ op: "task.notes", num, from, to });
    if (was.node.line.trimStart() !== s.node.line.trimStart()) {
      const [a, b] = [fieldsOf(parseTask(was.node.line)!), fieldsOf(parseTask(s.node.line)!)];
      const fields = (["text", "status", "other"] as const).filter((k) => a[k] !== b[k]);
      if (fields.length) edits.push({ op: "task.edit", num, fields, from: was.node.line.trimStart(), line: s.node.line.trimStart() });
    }
  }
  const taskMoved = moved(old, now);
  for (const [num, s] of now) {
    if (!old.has(num)) ops.push({ op: "task.add", num, place: s.place, line: s.node.line.trimStart(), body: innerBody(s.node) });
    else if (taskMoved.has(num)) ops.push({ op: "task.move", num, place: s.place });
  }
  for (const e of edits) ops.push(e);

  // Usunięcia: podzadania przed zadaniem, zadania przed sekcją, sekcje przed listą.
  for (const num of [...old.keys()].reverse()) if (!now.has(num)) ops.push({ op: "task.purge", num });
  for (const num of oldSec.keys()) if (!newSec.has(num)) ops.push({ op: "section.remove", num });
  for (const f of before.values()) if (!after.has(f.num) && f.num !== INDEX_NUM) ops.push({ op: "list.remove", num: f.num });

  // Reszta (puste linie, zwykły tekst, nietypowy zapis): różnica między wynikiem czynności a prawdziwym plikiem.
  const mid = emptyState();
  mid.files = new Map(before);
  applyOps(mid, { protocol: PROTOCOL, id: "", dev: "", seq: 0, base: 0, at: 0, ops });
  for (const f of after.values()) {
    const got = mid.files.get(f.num);
    if (f.num === INDEX_NUM || !got || fileText(got) === fileText(f)) continue;
    const to = tokensOf(f);
    const raw = to.map((t) => t.line).join(got.eol) === fileText(f) ? {} : { raw: fileText(f) }; // inne albo mieszane końce linii
    ops.push({ op: "text", list: f.num, from: tokensOf(got), to, ...raw });
  }
  return ops;
}

const titleLine = (f: ListFile): string => f.parts[0]!.items.find((i): i is string => !isTask(i) && /^#\s+\S/.test(i)) ?? "";

/** Numery wszystkich zadań w plikach. */
export const taskNums = (files: Files): string[] => [...files.values()].flatMap((f) => nodesOf(f).map((n) => n.node.num));
