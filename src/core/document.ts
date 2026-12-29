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

export const indentWidth = (line: string) => (/^\s*/.exec(line)?.[0].replace(/\t/g, "    ").length ?? 0);

export const FENCE = /^\s*(```|~~~)/;

/**
 * Koniec bloku zadania w wierszu `index`: wszystko głębiej wcięte do pustej linii. Pusta linia w zamkniętym bloku kodu
 * należy do zadania. `notes` = tylko opis, czyli do pierwszego podzadania albo nagłówka.
 */
export function blockEnd(lines: string[], index: number, notes = false): number {
  const base = indentWidth(lines[index] ?? "");
  let end = index + 1;
  while (end < lines.length) {
    const l = lines[end] ?? "";
    if (l.trim() === "" || indentWidth(l) <= base || (notes && (parseTask(l) || sectionTitle(l)))) break;
    if (FENCE.test(l)) {
      const mark = l.trim().slice(0, 3);
      const close = lines.findIndex((x, i) => i > end && x.trim().startsWith(mark));
      // Niezamknięty blok albo taki, w którym zaczyna się następne zadanie bez wcięcia, traktujemy jak zwykły tekst.
      const inside = close > 0 && lines.slice(end, close + 1).every((x) => x.trim() === "" || indentWidth(x) > base);
      if (inside) end = close;
    }
    end++;
  }
  return end;
}

/**
 * Które linie są w bloku kodu, więc nie są zadaniami ani sekcjami. Blok w opisie zadania musi się w nim zamknąć;
 * niezamknięty to zwykły tekst i nie ukrywa zadań pod spodem. Blok poza zadaniem trwa do zamknięcia albo końca pliku.
 */
function codeLines(lines: string[]): boolean[] {
  const code = lines.map(() => false);
  let owners: number[] = []; // wcięcia zadań, w których bloku jesteśmy
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i] ?? "";
    if (!l.trim()) {
      owners = [];
      continue;
    }
    const width = indentWidth(l);
    owners = owners.filter((o) => o < width);
    if (FENCE.test(l)) {
      const mark = l.trim().slice(0, 3);
      const owner = owners[owners.length - 1] ?? -1;
      let end = i + 1;
      while (end < lines.length && !lines[end]!.trim().startsWith(mark) && (!lines[end]!.trim() || indentWidth(lines[end]!) > owner)) end++;
      const closed = end < lines.length && lines[end]!.trim().startsWith(mark) && indentWidth(lines[end]!) > owner;
      if (!closed && owner >= 0) continue;
      code.fill(true, i, end + 1);
      i = end;
    } else if (parseTask(l)) owners.push(width);
  }
  return code;
}

/** Linie opisu pod zadaniem w wierszu `index`. */
const noteRange = (lines: string[], index: number): [number, number] => [index + 1, blockEnd(lines, index, true)];

/** Puste linie opisu są pomijane: w pliku kończą blok zadania, więc odcięłyby resztę opisu i podzadania. */
function noteLines(task: Task, notes: string | undefined): string[] {
  if (!notes?.trim()) return [];
  const pad = `${task.indent}  `;
  return notes.split(/\r?\n/).filter((l) => l.trim()).map((l) => `${pad}${l.trimEnd()}`);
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
export function eolOf(content: string): string {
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

export const sectionsOf = (content: string): Section[] => headingsIn(splitLines(content));

/** Nagłówki sekcji; linie „## …” w blokach kodu to nie sekcje. */
function headingsIn(lines: string[]): Section[] {
  const out: Section[] = [];
  const code = codeLines(lines);
  lines.forEach((line, index) => {
    const title = code[index] ? null : sectionTitle(line);
    if (title) out.push({ title, line: index });
  });
  return out;
}

export function tasksIn(file: TodoFile): TaskRef[] {
  const refs: TaskRef[] = [];
  let section = "";
  const lines = splitLines(file.content);
  const code = codeLines(lines);
  lines.forEach((raw, line) => {
    if (code[line]) return; // linie w blokach kodu to nie zadania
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
function locate(lines: string[], ref: TaskRef): number {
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
    // Powtarzanie (🔁) zostaje w pliku, ale odhaczenie tylko oznacza wykonane.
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
const blockRange = (lines: string[], index: number): [number, number] => [index, blockEnd(lines, index)];

/** Zdejmuje z linii wcięcie szerokości `width` (tabulator = 4), zachowując to, co głębsze (nadmiar tabulatora jako spacje). */
export function dedent(line: string, width: number): string {
  let i = 0;
  let w = 0;
  while (i < line.length && w < width && (line[i] === " " || line[i] === "\t")) w += line[i++] === "\t" ? 4 : 1;
  return " ".repeat(Math.max(0, w - width)) + line.slice(i);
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

/**
 * DND-13: przenosi wiele zadań naraz (każde z opisem i podzadaniami), w kolejności z pliku – przed `before` albo na koniec sekcji.
 * Wszystkie linie są odszukane przed pierwszą zmianą, więc powtórzone tytuły się nie mylą. `to` = null oznacza ten sam plik;
 * `before` działa tylko w tym samym pliku i nie może być jednym z przenoszonych.
 */
export function moveBlocks(from: string, to: string | null, refs: TaskRef[], section: string, before: TaskRef | null = null): { from: string; to: string } | null {
  const src = splitLines(from);
  const starts = [...new Set(refs.map((r) => locate(src, r)))].sort((a, b) => a - b);
  if (!starts.length || (starts[0] ?? -1) < 0) return null;
  const ranges = starts.map((i) => blockRange(src, i)).filter(([a], i, all) => !all.slice(0, i).some(([, end]) => a < end)); // zadanie z bloku innego jedzie razem z nim
  const block = ranges.flatMap(([a, b]) => src.slice(a, b).map((l) => dedent(l, indentWidth(src[a] ?? ""))));
  const target = to === null && before ? locate(src, before) : -1;
  if (ranges.some(([a, b]) => target >= a && target < b)) return null;
  for (const [a, b] of [...ranges].reverse()) src.splice(a, b - a);
  const rest = src.join(eolOf(from));
  if (to !== null) return { from: rest, to: insertBlock(to, block, section) };
  if (target < 0) {
    const dest = insertBlock(rest, block, section);
    return { from: dest, to: dest };
  }
  src.splice(target - ranges.reduce((n, [a, b]) => n + (a < target ? b - a : 0), 0), 0, ...block);
  const dest = src.join(eolOf(from));
  return { from: dest, to: dest };
}

/** Wcięcie nowego podzadania zadania z linii [from, to): jak u jego podzadań, inaczej jak w reszcie pliku, inaczej 4 spacje. „Zadania” w blokach kodu się nie liczą. */
function subIndent(content: string, from: number, to: number): string {
  const nested = tasksIn({ path: "", content }).filter((r) => indentWidth(r.raw) > 0).sort((a, b) => indentWidth(a.raw) - indentWidth(b.raw));
  return /^\s*/.exec((nested.find((r) => r.line > from && r.line < to) ?? nested[0])?.raw ?? "")?.[0] || "    ";
}

/**
 * DND-11: robi z zadań podzadania `parent` – przed podzadaniem `before` albo na końcu – w kolejności z pliku.
 * Podzadania przenoszonego zadania stają się podzadaniami tego samego `parent`, zaraz za nim: interfejs pokazuje
 * jeden poziom, więc inaczej zniknęłyby z widoku. Null, gdy celu nie ma albo jest wśród przenoszonych.
 */
export function nestBlocks(content: string, refs: TaskRef[], parent: TaskRef, before: TaskRef | null = null): string | null {
  const lines = splitLines(content);
  const starts = [...new Set(refs.map((r) => locate(lines, r)))].sort((a, b) => a - b);
  const top = locate(lines, parent);
  const at = before ? locate(lines, before) : -1;
  if (!starts.length || (starts[0] ?? -1) < 0 || top < 0 || (before && at < 0)) return null;
  const ranges = starts.map((i) => blockRange(lines, i)).filter(([a], i, all) => !all.slice(0, i).some(([, end]) => a < end));
  const inside = (i: number) => ranges.some(([a, b]) => i >= a && i < b);
  const [from, to] = blockRange(lines, top);
  if (inside(top) || (before && (inside(at) || at <= from || at >= to))) return null;
  const pad = /^\s*/.exec((before && lines[at]) || "")?.[0] || subIndent(content, from, to);
  const moved = ranges.flatMap(([a, b]) => {
    const own = indentWidth(lines[a] ?? "");
    const block = lines.slice(a, b).map((l) => dedent(l, own));
    const text = block.join("\n");
    const subs = own ? [] : (subtasksOf(text, tasksIn({ path: parent.path, content: text })).get(0) ?? []).map((s) => s.line);
    let base = 0;
    return block.map((l, i) => {
      if (subs.includes(i)) base = indentWidth(l);
      return l.trim() ? pad + dedent(l, base) : l;
    });
  });
  const target = before ? at : to;
  for (const [a, b] of [...ranges].reverse()) lines.splice(a, b - a);
  lines.splice(target - ranges.reduce((n, [a, b]) => n + (a < target ? b - a : 0), 0), 0, ...moved);
  return lines.join(eolOf(content));
}

/** Dopisuje podzadanie na końcu bloku zadania, z wcięciem jak u istniejących (inaczej jak w reszcie pliku, inaczej 4 spacje). */
export function addSubtask(content: string, parent: TaskRef, title: string): string {
  return withLines(content, (lines) => {
    const index = locate(lines, parent);
    if (index < 0) return;
    const [from, to] = blockRange(lines, index);
    const indent = subIndent(content, from, to);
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
    // Wcięcie jak u sąsiada: rodzeństwo z różnym wcięciem w pliku nie może stać się wnukiem.
    const pad = /^\s*/.exec(anchor.raw)?.[0] ?? "";
    const base = indentWidth(block[0] ?? "");
    const moved = indentWidth(pad) === base ? block : block.map((l) => (l.trim() ? pad + dedent(l, base) : l));
    const at = locate(lines, { ...anchor, line: anchor.line > from ? anchor.line - block.length : anchor.line });
    if (at < 0) return void lines.splice(from, 0, ...block);
    lines.splice(before ? at : blockRange(lines, at)[1], 0, ...moved);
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
  const headings = headingsIn(lines).map((h) => ({ title: h.title, i: h.line }));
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

/** Przenosi zadanie (z podzadaniami) przed wskazane zadanie albo na koniec sekcji (before = null). */
export function moveTaskBefore(content: string, ref: TaskRef, before: TaskRef | null, section: string): string {
  const eol = eolOf(content);
  const lines = splitLines(content);
  const from = locate(lines, ref);
  if (from < 0) return content;
  const block = lines.splice(from, blockEnd(lines, from) - from);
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
    const index = headingsIn(lines).find((h) => h.title === title)?.line;
    if (index === undefined) return;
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
  if (!heads.some((h) => h.title === title)) return null;
  const trim = (l: string[]) => { while (l.length && (l[l.length - 1] ?? "").trim() === "") l.pop(); };
  // Dwa nagłówki o tej samej nazwie to na ekranie jedna sekcja, więc jadą oba.
  const blocks: string[][] = [];
  for (let i = heads.length - 1; i >= 0; i--) {
    const h = heads[i]!;
    if (h.title !== title) continue;
    const block = lines.splice(h.line, (heads[i + 1]?.line ?? lines.length) - h.line);
    trim(block);
    blocks.unshift(block);
  }
  trim(lines);
  lines.push(""); // plik kończy się jedną pustą linią, bez śladu po sekcji
  const taken = new Set(sectionsOf(to).map((s) => s.title));
  let name = title;
  for (let n = 2; taken.has(name); n++) name = `${title} ${n}`;
  if (name !== title) for (const b of blocks) b[0] = (b[0] ?? "").replace(/^(#{2,6}\s+).*$/, (_, h: string) => h + name);
  const dest = splitLines(to);
  trim(dest);
  for (const b of blocks) dest.push(...(dest.length ? [""] : []), ...b);
  dest.push("");
  return { from: lines.join(eolOf(from)), to: dest.join(eolOf(to)), title: name };
}

export function renameSection(content: string, from: string, to: string): string {
  const clean = to.replace(/\s+/g, " ").trim();
  if (!clean || from === clean || sectionsOf(content).some((s) => s.title === clean)) return content;
  return withLines(content, (lines) => {
    const index = headingsIn(lines).find((h) => h.title === from)?.line;
    if (index !== undefined) lines[index] = (lines[index] ?? "").replace(/^(#{2,6}\s+).*$/, (_, h: string) => h + clean);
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
