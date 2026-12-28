/**
 * Dopasowanie numerów po zmianie plików, które ich nie znają: po akcji w aplikacji i po edycji w innym edytorze (SYNC-20).
 * Kolejno: ten sam blok w tym samym pliku, identyfikator bloku Obsidiana, ten sam blok gdziekolwiek, ta sama treść
 * zadania, a na końcu linia zmieniona w tym samym miejscu. Czego nie da się dopasować, jest nowym zadaniem.
 */
import { diffIndices } from "node-diff3";
import { INDEX_FILE } from "./index-file";
import { splitLines } from "./document";
import { parseTask } from "./task";
import { fileText, innerBody, isTask, parseFile, tokensOf, type ListFile } from "./outline";

export type Files = Map<string, ListFile>;
export const INDEX_NUM = "index";
export const INBOX_NUM = "inbox";
/** Inbox i `index.md` ma każde konto, więc ich numery są stałe i dwa urządzenia nie założą ich podwójnie. */
const fixedNum = (path: string): string | null => {
  const name = path.split("/").pop()?.toLowerCase();
  return name === INDEX_FILE ? INDEX_NUM : name === "inbox.md" ? INBOX_NUM : null;
};

interface Entity {
  num: string;
  kind: "task" | "section";
  file: string;
  line: number;
  /** Cały blok bez wcięcia. */
  full: string;
  /** Treść zadania bez pól i stanu albo nazwa sekcji. */
  text: string;
  blockId: string;
}

function entities(f: ListFile): Entity[] {
  const out: Entity[] = [];
  const at = new Map(tokensOf(f).flatMap((t, i) => (t.num ? [[t.num, i] as const] : [])));
  for (const p of f.parts) {
    if (p.num) out.push({ num: p.num, kind: "section", file: f.num, line: at.get(p.num) ?? 0, full: p.heading, text: p.heading.replace(/^#+\s+/, ""), blockId: "" });
    for (const top of p.items.filter(isTask)) {
      for (const t of [top, ...top.subs]) {
        const task = parseTask(t.line);
        const inner = t === top ? top.subs.flatMap((s) => [s.line, ...s.body]) : [];
        out.push({ num: t.num, kind: "task", file: f.num, line: at.get(t.num) ?? 0, full: [t.line.trimStart(), ...innerBody(t), ...inner].join("\n"), text: task?.text ?? "", blockId: task?.blockId ?? "" });
      }
    }
  }
  return out;
}

const words = (t: string) => new Set(t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean));
/** Czy to ta sama linia po poprawce: wspólne słowa albo wspólny początek. */
function similar(a: string, b: string): boolean {
  const [x, y] = [words(a), words(b)];
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared * 2 >= Math.min(x.size, y.size) && shared > 0 || (a.length > 2 && b.length > 2 && (a.startsWith(b) || b.startsWith(a)));
}

/** Pliki o zmienionej nazwie (SYNC-36): ten sam tytuł i co najmniej połowa wspólnych linii. */
function renamed(before: Files, after: Record<string, string>): Map<string, string> {
  const paths = new Set([...before.values()].map((f) => f.path));
  const gone = [...before.values()].filter((f) => !(f.path in after) && !fixedNum(f.path));
  const out = new Map<string, string>();
  for (const [path, content] of Object.entries(after)) {
    if (paths.has(path) || fixedNum(path)) continue;
    const lines = new Set(splitLines(content).filter((l) => l.trim()));
    const same = gone.find((f) => {
      const old = splitLines(fileText(f)).filter((l) => l.trim());
      return ![...out.values()].includes(f.num) && old.length > 0 && old.filter((l) => lines.has(l)).length * 2 > Math.max(old.length, lines.size);
    });
    if (same) out.set(path, same.num);
  }
  return out;
}

/** Numeruje nowe treści plików według poprzednich. `newNum` daje niepowtarzalne numery. */
export function align(before: Files, after: Record<string, string>, newNum: () => string): Files {
  const byPath = new Map([...before.values()].map((f) => [f.path, f]));
  const moved = renamed(before, after);
  const out: Files = new Map();
  const olds: Entity[] = [];
  const news: Entity[] = [];
  const drafts: { num: string; path: string; content: string; nums: Map<number, string> }[] = [];
  const touched = new Set<string>();

  for (const [path, content] of Object.entries(after)) {
    const known = byPath.get(path) ?? before.get(moved.get(path) ?? "");
    const num = known?.num ?? fixedNum(path) ?? newNum();
    if (known && fileText(known) === content) {
      out.set(num, known.path === path ? known : { ...known, path });
      touched.add(num);
      continue;
    }
    const nums = new Map<number, string>();
    drafts.push({ num, path, content, nums });
    out.set(num, parseFile(num, path, content, (l) => String(l)));
  }
  for (const f of before.values()) if (!touched.has(f.num)) olds.push(...entities(f));
  for (const d of drafts) news.push(...entities(out.get(d.num)!));

  const free = new Set(olds);
  const open = new Set(news);
  const nums = new Map(drafts.map((d) => [d.num, d.nums]));
  const pair = (o: Entity, n: Entity) => {
    free.delete(o);
    open.delete(n);
    nums.get(n.file)!.set(n.line, o.num);
  };

  // 1. Niezmienione bloki w tym samym pliku, w tej samej kolejności.
  const gaps: { olds: Entity[]; news: Entity[] }[] = [];
  for (const d of drafts) {
    const a = olds.filter((e) => e.file === d.num);
    const b = news.filter((e) => e.file === d.num);
    let i = 0;
    let j = 0;
    const same = (n: number) => { while (n-- > 0) pair(a[i++]!, b[j++]!); };
    for (const h of diffIndices(a.map((e) => e.full), b.map((e) => e.full))) {
      same(h.buffer1[0] - i);
      gaps.push({ olds: a.slice(i, (i += h.buffer1[1])), news: b.slice(j, (j += h.buffer2[1])) });
    }
    same(a.length - i);
  }
  // 2–4. Identyfikator bloku, cały blok, sama treść; najpierw w tym samym pliku.
  const byKey = (key: (e: Entity) => string) => {
    for (const local of [true, false]) {
      const pool = new Map<string, Entity[]>();
      const id = (e: Entity) => `${local ? e.file : ""}\u0000${e.kind}\u0000${key(e)}`;
      for (const o of free) if (key(o)) pool.set(id(o), [...(pool.get(id(o)) ?? []), o]);
      for (const n of [...open]) {
        const o = key(n) ? pool.get(id(n))?.shift() : undefined;
        if (o) pair(o, n);
      }
    }
  };
  byKey((e) => e.blockId);
  byKey((e) => e.full);
  byKey((e) => e.text);
  // 5. Zmieniona linia w tym samym miejscu.
  for (const g of gaps) {
    for (const kind of ["section", "task"] as const) {
      const o = g.olds.filter((e) => free.has(e) && e.kind === kind);
      const n = g.news.filter((e) => open.has(e) && e.kind === kind && !(e.blockId && o.some((x) => x.blockId && x.blockId !== e.blockId)));
      if (o.length === 1 && n.length === 1) pair(o[0]!, n[0]!);
      else for (const x of n) {
        const y = o.find((e) => free.has(e) && similar(e.text, x.text));
        if (y) pair(y, x);
      }
    }
  }
  for (const d of drafts) out.set(d.num, parseFile(d.num, d.path, d.content, (l) => d.nums.get(l) ?? newNum()));
  return out;
}
