import { dateInfo, type UiTask } from "./model";
import type { store as Store } from "./store.svelte";

export interface Group {
  key: string; // "sec:<nazwa>" | "day:<data>" | "late" | "plain"
  kind: "section" | "day" | "header" | "plain";
  title: string;
  num?: string;
  danger?: boolean;
  section?: string; // dla sekcji listy
  date?: string; // dla dni
  items: UiTask[];
}

/** Grupy zadań widoku: sekcje listy, dni w Nadchodzących, „Zaległe” w Dziś. */
export function groupsFor(s: typeof Store, board: boolean): Group[] {
  const items = s.visible();
  if (s.view === "today") {
    const late = items.filter((t) => t.date && t.date < s.day);
    const out: Group[] = [];
    if (late.length) out.push({ key: "late", kind: "header", title: "Zaległe", danger: true, items: late });
    out.push({ key: "plain", kind: "plain", title: "", items: items.filter((t) => !(t.date && t.date < s.day)) });
    return out.filter((g) => g.items.length);
  }
  if (s.view === "upcoming") {
    const days = [...new Set(items.map((t) => t.date ?? ""))].filter(Boolean).sort();
    return days.map((d) => {
      const info = dateInfo(d, s.day);
      return { key: `day:${d}`, kind: "day", title: info.day, num: info.num, date: d, items: items.filter((t) => t.date === d) };
    });
  }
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
