import { addDays, type IsoDate } from "./dates";
import { priorityRank } from "./task";
import type { TaskRef } from "./document";

export const INBOX_PATH_SUFFIX = "/inbox.md";

export interface Group {
  key: string;
  title: string;
  items: TaskRef[];
}

const isOpen = (r: TaskRef) => !r.task.done;
const notStartedYet = (r: TaskRef, day: IsoDate) => !!r.task.start && r.task.start > day;

/** Najwcześniejsza data działania: zaplanowane albo termin. */
export function whenOf(r: TaskRef): IsoDate | undefined {
  const { scheduled, due } = r.task;
  if (scheduled && due) return scheduled < due ? scheduled : due;
  return scheduled ?? due;
}

export function byPriorityThenDate(a: TaskRef, b: TaskRef): number {
  const prio = priorityRank(a.task.priority) - priorityRank(b.task.priority);
  if (prio !== 0) return prio;
  const wa = whenOf(a) ?? "9999";
  const wb = whenOf(b) ?? "9999";
  if (wa !== wb) return wa < wb ? -1 : 1;
  return a.path === b.path ? a.line - b.line : a.path < b.path ? -1 : 1;
}

export function todayView(all: TaskRef[], day: IsoDate): Group[] {
  const active = all.filter((r) => isOpen(r) && !notStartedYet(r, day));
  const overdue = active.filter((r) => !!r.task.due && r.task.due < day);
  const todays = active.filter((r) => {
    if (overdue.includes(r)) return false;
    const when = whenOf(r);
    return !!when && when <= day;
  });
  return [
    { key: "overdue", title: "Zaległe", items: overdue.sort(byPriorityThenDate) },
    { key: "today", title: "", items: todays.sort(byPriorityThenDate) },
  ].filter((g) => g.items.length > 0);
}

export function upcomingView(all: TaskRef[], day: IsoDate, days = 14): Group[] {
  const end = addDays(day, days);
  const groups = new Map<IsoDate, TaskRef[]>();
  for (const r of all) {
    const when = whenOf(r);
    if (!isOpen(r) || !when || when <= day || when > end) continue;
    groups.set(when, [...(groups.get(when) ?? []), r]);
  }
  return [...groups.keys()].sort().map((date) => ({
    key: date,
    title: date,
    items: (groups.get(date) ?? []).sort(byPriorityThenDate),
  }));
}

export function inboxView(all: TaskRef[]): TaskRef[] {
  return all.filter((r) => isOpen(r) && r.path.endsWith(INBOX_PATH_SUFFIX));
}

/** Kiedykolwiek: otwarte, bez dat, poza Inboxem – pogrupowane według obszaru. */
export function anytimeView(all: TaskRef[], day: IsoDate, titles: Map<string, string>): Group[] {
  const groups = new Map<string, TaskRef[]>();
  for (const r of all) {
    if (!isOpen(r) || whenOf(r) || notStartedYet(r, day) || r.path.endsWith(INBOX_PATH_SUFFIX)) continue;
    groups.set(r.path, [...(groups.get(r.path) ?? []), r]);
  }
  return [...groups.entries()].map(([path, items]) => ({
    key: path,
    title: titles.get(path) ?? path,
    items: items.sort(byPriorityThenDate),
  }));
}

export function logbookView(all: TaskRef[], limit = 200): TaskRef[] {
  return all
    .filter((r) => r.task.done)
    .sort((a, b) => (b.task.doneDate ?? "").localeCompare(a.task.doneDate ?? ""))
    .slice(0, limit);
}

export function areaView(all: TaskRef[], path: string): TaskRef[] {
  return all.filter((r) => isOpen(r) && r.path === path);
}

export function countToday(all: TaskRef[], day: IsoDate): number {
  return todayView(all, day).reduce((sum, g) => sum + g.items.length, 0);
}

/** Usuwa polskie znaki i wielkość liter do porównań w wyszukiwaniu. */
export function fold(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l");
}

/** Wyszukiwanie: wszystkie słowa zapytania muszą wystąpić (treść, tagi, nazwa listy, sekcja). Otwarte najpierw. */
export function searchView(all: TaskRef[], query: string, titles: Map<string, string>): Group[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits = all.filter((r) => {
    const hay = fold(`${r.task.text} ${titles.get(r.path) ?? ""} ${r.section}`);
    return words.every((w) => hay.includes(w));
  });
  const open = hits.filter((r) => !r.task.done).sort(byPriorityThenDate);
  const done = hits.filter((r) => r.task.done);
  return [
    { key: "open", title: "", items: open },
    { key: "done", title: "Wykonane", items: done },
  ].filter((g) => g.items.length);
}
