import { diff3Merge } from "node-diff3";
import { sectionTitle, splitLines } from "./document";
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

  const regions = diff3Merge(splitLines(local), splitLines(base), splitLines(remote), {
    excludeFalseConflicts: true,
  });
  const out: string[] = [];
  let conflicts = 0;
  for (const region of regions) {
    if (region.ok) {
      out.push(...region.ok);
      continue;
    }
    const resolved = resolveRegion(region.conflict.o, region.conflict.a, region.conflict.b);
    conflicts += resolved.conflicts;
    out.push(...resolved.lines);
  }
  return { content: out.join("\n"), conflicts };
}

/** Klucz tożsamości linii: wcięcie + treść zadania (bez pól i stanu), dla zwykłych linii cała linia. */
export function lineKey(line: string): string {
  const task = parseTask(line);
  return task ? `${task.indent}${task.text}` : line;
}

function resolveRegion(o: string[], a: string[], b: string[]): { lines: string[]; conflicts: number } {
  const lines = [...b];
  let conflicts = 0;
  const oSet = new Set(o);
  const aKeys = new Set(a.map(lineKey));

  // Nazwa sekcji zmieniona lokalnie: nowy nagłówek staje w miejscu starego, żeby zadania pod nim nie wypadły z sekcji.
  const gone = o.filter((l) => sectionTitle(l) && !a.includes(l));
  const fresh = a.filter((l) => sectionTitle(l) && !oSet.has(l));
  if (gone.length === fresh.length) {
    gone.forEach((l, i) => {
      const at = lines.indexOf(l);
      if (at >= 0) lines[at] = fresh[i] ?? l;
    });
  }

  // Linie usunięte lokalnie, a zdalnie niezmienione → usuń.
  for (const removed of o) {
    if (aKeys.has(lineKey(removed))) continue;
    const index = lines.indexOf(removed);
    if (index >= 0) lines.splice(index, 1);
  }

  // Linie nowe lub zmienione lokalnie.
  for (const line of a) {
    if (oSet.has(line) || lines.includes(line)) continue;
    const key = lineKey(line);
    const index = lines.findIndex((l) => lineKey(l) === key);
    if (index >= 0 && oSet.has(lines[index] ?? "")) {
      lines[index] = line; // zdalnie bez zmian → bierzemy lokalną wersję
    } else if (index >= 0) {
      lines.splice(index + 1, 0, line); // obie strony zmieniły to samo zadanie → zostają obie
      conflicts++;
    } else {
      lines.push(line);
    }
  }
  return { lines, conflicts };
}
