/**
 * Zarys pliku: sekcje, zadania i podzadania z numerami (SYNC-05, SYNC-31), a między nimi zwykłe linie.
 * Zapis zarysu odtwarza plik co do bajtu; numerów w pliku nie ma.
 */
import { blockEnd, dedent, eolOf, indentWidth, sectionsOf, splitLines, subtasksOf, tasksIn } from "./document";

export interface TaskNode {
  num: string;
  line: string;
  /** Linie pod zadaniem do następnego podzadania: opis i głębsze poziomy, z wcięciem z pliku. */
  body: string[];
  subs: TaskNode[];
}
/** Zwykła linia (tekst) albo zadanie. */
export type Item = string | TaskNode;
/** Sekcja; pierwsza część pliku (przed pierwszym nagłówkiem) ma pusty numer i nagłówek. */
export interface Part {
  num: string;
  heading: string;
  items: Item[];
}
export interface ListFile {
  num: string;
  path: string;
  eol: string;
  parts: Part[];
  /** Treść, której nie da się złożyć z linii i jednego końca linii (plik z mieszanymi). Pierwsza zmiana pliku ją ujednolica, tak jak w aplikacji. */
  raw?: string;
}
/** Linia pliku z numerem zadania albo sekcji; "" = zwykła linia. */
export interface Token {
  num: string;
  line: string;
}

export const isTask = (i: Item): i is TaskNode => typeof i !== "string";

/** Czyta plik; `numAt` podaje numer dla linii, która jest zadaniem, podzadaniem albo nagłówkiem sekcji. */
export function parseFile(num: string, path: string, content: string, numAt: (line: number) => string): ListFile {
  const lines = splitLines(content);
  const refs = tasksIn({ path, content });
  const subs = subtasksOf(content, refs);
  const tops = new Set(refs.filter((r) => indentWidth(r.raw) === 0).map((r) => r.line));
  const heads = new Set(sectionsOf(content).map((s) => s.line));
  const parts: Part[] = [{ num: "", heading: "", items: [] }];
  for (let i = 0; i < lines.length; ) {
    const line = lines[i] ?? "";
    const part = parts[parts.length - 1]!;
    if (heads.has(i)) parts.push({ num: numAt(i), heading: line, items: [] });
    else if (tops.has(i)) {
      const end = blockEnd(lines, i);
      const starts = [i, ...(subs.get(i) ?? []).map((s) => s.line)];
      const [top, ...inner] = starts.map((at, k) => ({ num: numAt(at), line: lines[at] ?? "", body: lines.slice(at + 1, starts[k + 1] ?? end), subs: [] as TaskNode[] }));
      part.items.push({ ...top!, subs: inner });
      i = end;
      continue;
    } else part.items.push(line);
    i++;
  }
  const eol = eolOf(content);
  return { num, path, eol, parts, ...(lines.join(eol) !== content && { raw: content }) };
}

export function tokensOf(file: ListFile): Token[] {
  const out: Token[] = [];
  const plain = (line: string) => out.push({ num: "", line });
  const task = (t: TaskNode) => {
    out.push({ num: t.num, line: t.line });
    t.body.forEach(plain);
    t.subs.forEach(task);
  };
  for (const p of file.parts) {
    if (p.num) out.push({ num: p.num, line: p.heading });
    for (const i of p.items) if (isTask(i)) task(i); else plain(i);
  }
  return out;
}

export const fileText = (file: ListFile): string => file.raw ?? tokensOf(file).map((t) => t.line).join(file.eol);

/** Zadania pliku razem z podzadaniami, w kolejności z pliku. */
export function nodesOf(file: ListFile): { node: TaskNode; part: Part; parent: TaskNode | null }[] {
  return file.parts.flatMap((part) => part.items.filter(isTask).flatMap((node) => [{ node, part, parent: null }, ...node.subs.map((s) => ({ node: s, part, parent: node }))]));
}

/** Kopia do zmiany. */
export const cloneFile = (f: ListFile): ListFile => ({
  num: f.num,
  path: f.path,
  eol: f.raw === undefined ? f.eol : eolOf(f.raw),
  parts: f.parts.map((p) => ({ ...p, items: p.items.map((i) => (isTask(i) ? cloneTask(i) : i)) })),
});
export const cloneTask = (t: TaskNode): TaskNode => ({ ...t, body: [...t.body], subs: t.subs.map(cloneTask) });

export const padOf = (line: string): string => /^\s*/.exec(line)?.[0] ?? "";

/** Opis bez wcięcia zadania: przeniesienie zadania pod inne go nie zmienia. */
export const innerBody = (t: TaskNode): string[] => t.body.map((l) => dedent(l, indentWidth(t.line)));

/** Przesuwa zadanie (bez podzadań) do nowego wcięcia. */
export function repad(t: TaskNode, pad: string): void {
  if (padOf(t.line) === pad) return;
  const body = innerBody(t);
  t.line = pad + t.line.trimStart();
  t.body = body.map((l) => (l.trim() ? pad + l : l));
}
