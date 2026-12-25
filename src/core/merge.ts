import { diff3Merge } from "node-diff3";
import { eolOf, sectionTitle, splitLines } from "./document";
import { parseTask } from "./task";

export interface MergeOutcome {
  content: string;
  /** Regiony, w których obie strony zmieniły to samo zadanie różnie (zostają obie wersje). */
  conflicts: number;
}

/**
 * Łączy zmiany lokalne i zdalne liniami (diff3) względem wspólnej bazy.
 * Konfliktowe fragmenty rozwiązuje "po zadaniach": linia zadania jest
 * rozpoznawana po treści, więc odhaczenie na jednym urządzeniu i dopisanie
 * zadania na drugim łączą się bez duplikatów. Danych nie gubi nigdy.
 */
export function mergeText(base: string, local: string, remote: string): MergeOutcome {
  if (local === remote) return { content: local, conflicts: 0 };
  if (base === local) return { content: remote, conflicts: 0 };
  if (base === remote) return { content: local, conflicts: 0 };

  const regions = diff3Merge(tokens(local), tokens(base), tokens(remote), { excludeFalseConflicts: true });
  const out: string[] = [];
  let conflicts = 0;
  for (const region of regions) {
    if (region.ok) {
      out.push(...region.ok.map(lineOf));
      continue;
    }
    const resolved = resolveRegion(region.conflict.o, region.conflict.a, region.conflict.b);
    conflicts += resolved.conflicts;
    out.push(...resolved.lines);
  }
  return { content: out.join(eolOf(local)), conflicts };
}

const width = (l: string) => (/^\s*/.exec(l)?.[0].replace(/\t/g, "    ").length ?? 0);

/**
 * Linie pliku z informacją, pod którym zadaniem leżą: „<zadanie>\u0001<linia>”. Dzięki temu podzadanie „Mleko”
 * pod jednym zadaniem to inna linia niż „Mleko” pod drugim i porównanie wersji ich nie pomyli.
 */
function tokens(content: string): string[] {
  let parent = "";
  return splitLines(content).map((line) => {
    if (!line.trim()) return `\u0001${line}`;
    if (width(line) > 0) return `${parent}\u0001${line}`;
    parent = lineKey(line);
    return `\u0001${line}`;
  });
}
const lineOf = (token: string) => token.slice(token.indexOf("\u0001") + 1);

/** Klucz tożsamości linii: wcięcie + treść zadania (bez pól i stanu), dla zwykłych linii cała linia. */
export function lineKey(line: string): string {
  const task = parseTask(line);
  return task ? `${task.indent}${task.text}` : line;
}

interface Entry {
  key: string;
  line: string;
}

/** Tożsamość linii w obrębie regionu: zadanie, pod którym leży, treść i numer wystąpienia. */
function entries(list: string[]): Entry[] {
  const seen = new Map<string, number>();
  return list.map((token) => {
    const line = lineOf(token);
    const id = `${token.slice(0, token.length - line.length)}${lineKey(line)}`;
    const n = seen.get(id) ?? 0;
    seen.set(id, n + 1);
    return { key: `${id}\u0000${n}`, line };
  });
}

/** Zmiany lokalne (o → a) nałożone na wersję zdalną (b); nic nie ginie, nowe linie stają za swoim lokalnym poprzednikiem. */
function resolveRegion(o: string[], a: string[], b: string[]): { lines: string[]; conflicts: number } {
  // Nazwa sekcji zmieniona lokalnie: nowy nagłówek staje w miejscu starego, żeby zadania pod nim nie wypadły z sekcji.
  const gone = o.filter((l) => sectionTitle(lineOf(l)) && !a.includes(l));
  const fresh = a.filter((l) => sectionTitle(lineOf(l)) && !o.includes(l));
  const renamed = new Map(gone.length === fresh.length ? gone.map((l, i) => [l, fresh[i] ?? l]) : []);
  const rename = (l: string) => renamed.get(l) ?? l;

  const base = new Map(entries(o.map(rename)).map((e) => [e.key, e.line]));
  const local = entries(a);
  const localKeys = new Set(local.map((e) => e.key));
  const result = entries(b.map(rename));
  let conflicts = 0;

  // Linie usunięte lokalnie, a zdalnie niezmienione → usuń.
  for (const [key, line] of base) {
    if (localKeys.has(key)) continue;
    const index = result.findIndex((e) => e.key === key && e.line === line);
    if (index >= 0) result.splice(index, 1);
  }

  // Linie nowe lub zmienione lokalnie.
  local.forEach((e, i) => {
    const was = base.get(e.key);
    if (was === e.line) return;
    const index = result.findIndex((x) => x.key === e.key);
    const there = result[index]?.line;
    if (there === e.line) return;
    if (index >= 0 && there === was) {
      result[index] = e; // zdalnie bez zmian → bierzemy lokalną wersję
      return;
    }
    if (index >= 0) {
      result.splice(index + 1, 0, { key: `${e.key}\u0000lokalne`, line: e.line }); // obie strony zmieniły to samo → zostają obie
      conflicts++;
      return;
    }
    // Za najbliższym lokalnym poprzednikiem, który jest w wyniku, i za tym, co leży głębiej pod nim.
    let at = 0;
    for (let p = i - 1; p >= 0; p--) {
      const q = result.findIndex((x) => x.key === local[p]?.key);
      if (q < 0) continue;
      at = q + 1;
      break;
    }
    while (at < result.length && result[at]!.line.trim() && width(result[at]!.line) > width(e.line)) at++;
    result.splice(at, 0, e);
  });
  return { lines: result.map((e) => e.line), conflicts };
}
