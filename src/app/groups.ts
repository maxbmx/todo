import type { UiTask } from "./model";
import type { store as Store } from "./store.svelte";

export interface Group {
  key: string; // "sec:<nazwa>" | "plain"
  kind: "section" | "header" | "plain";
  title: string;
  danger?: boolean;
  section?: string; // dla sekcji listy
  items: UiTask[];
}

/** Grupy zadań widoku: sekcje listy albo jedna grupa (wyszukiwanie, kosz). */
export function groupsFor(s: typeof Store, board: boolean): Group[] {
  const items = s.visible();
  if (s.isList && s.currentPath) {
    let secs = s.sectionsOf(s.currentPath);
    if (!board && !secs.includes("")) secs = ["", ...secs];
    if (board && !secs.includes("")) secs = items.some((t) => t.section === "") || !secs.length ? ["", ...secs] : secs;
    const groups: Group[] = secs.map((sec) => ({
      key: `sec:${sec}`,
      kind: sec ? "section" : "plain",
      title: sec,
      section: sec,
      items: items.filter((t) => t.section === sec),
    }));
    // Bez sekcji widać też wtedy, gdy wpisujemy tam nowe zadanie albo lista jest pusta.
    const keep = (g: Group) => g.items.length || g.kind === "section" || s.inline === g.key || (g.key === "sec:" && !secs.some(Boolean));
    return board ? groups : groups.filter(keep);
  }
  return items.length ? [{ key: "non:", kind: "plain", title: "", items }] : [];
}
