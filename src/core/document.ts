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
  const block = [serializeTask(task), ...noteLines(task, notes)];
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

export function renameSection(content: string, from: string, to: string): string {
  const clean = to.replace(/\s+/g, " ").trim();
  if (!clean || from === clean || sectionsOf(content).some((s) => s.title === clean)) return content;
  return withLines(content, (lines) => {
    const index = lines.findIndex((l) => sectionTitle(l) === from);
    if (index >= 0) lines[index] = (lines[index] ?? "").replace(/^(#{2,6}\s+).*$/, `$1${clean}`);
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
