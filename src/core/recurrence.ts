import { addDays, addMonths, diffDays, weekday, type IsoDate } from "./dates";
import type { Task } from "./task";

type Unit = "day" | "week" | "month" | "year";
export type Rule = { kind: "interval"; every: number; unit: Unit } | { kind: "weekday" };

/** Obsługiwany podzbiór Obsidian Tasks: every [N] day(s)/week(s)/month(s)/year(s), every weekday. */
export function parseRule(text: string): Rule | null {
  const value = text.trim().toLowerCase();
  if (value === "every weekday") return { kind: "weekday" };
  const match = /^every (?:(\d+) )?(day|week|month|year)s?$/.exec(value);
  if (!match) return null;
  const every = Number(match[1] ?? "1");
  if (every < 1) return null;
  return { kind: "interval", every, unit: match[2] as Unit };
}

export function nextDate(date: IsoDate, rule: Rule): IsoDate {
  if (rule.kind === "weekday") return nextWeekday(date);
  switch (rule.unit) {
    case "day":
      return addDays(date, rule.every);
    case "week":
      return addDays(date, rule.every * 7);
    case "month":
      return addMonths(date, rule.every);
    case "year":
      return addMonths(date, rule.every * 12);
  }
}

function nextWeekday(date: IsoDate): IsoDate {
  let next = addDays(date, 1);
  while (weekday(next) === 0 || weekday(next) === 6) next = addDays(next, 1);
  return next;
}

/**
 * Kolejne wystąpienie zadania powtarzalnego. Daty przesuwa względem
 * daty bazowej (termin → zaplanowane → start), jak Obsidian Tasks.
 * Bez dat bazą jest dzień wykonania.
 */
export function nextOccurrence(task: Task, doneOn: IsoDate): Task | null {
  if (!task.recurrence) return null;
  const rule = parseRule(task.recurrence);
  if (!rule) return null;
  const base = task.due ?? task.scheduled ?? task.start;
  const next: Task = { ...task, done: false, doneDate: undefined };
  if (!base) {
    next.scheduled = nextDate(doneOn, rule);
    return next;
  }
  const shift = diffDays(base, nextDate(base, rule));
  for (const key of ["start", "scheduled", "due"] as const) {
    const value = task[key];
    if (!value) continue;
    next[key] = rule.kind === "interval" && rule.unit !== "day" && rule.unit !== "week"
      ? nextDate(value, rule)
      : addDays(value, shift);
  }
  return next;
}
