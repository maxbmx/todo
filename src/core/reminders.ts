import { addDays, fromIso, type IsoDate } from "./dates";
import type { TaskRef } from "./document";
import { countToday } from "./views";

export interface PlannedNotification {
  id: number; // 32-bit, stabilny dla tego samego przypomnienia
  at: Date;
  title: string;
  body: string;
}

const DIGEST_ID_BASE = 2_000_000_000;

export function atTime(day: IsoDate, time: string): Date {
  const date = fromIso(day);
  const [h, m] = time.split(":").map(Number);
  date.setHours(h ?? 0, m ?? 0, 0, 0);
  return date;
}

export function stableId(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % DIGEST_ID_BASE;
}

/** Przypomnienia zadań z ⏰ w oknie `horizonDays` dni od teraz. */
export function taskReminders(all: TaskRef[], now: Date, horizonDays = 14): PlannedNotification[] {
  const limit = now.getTime() + horizonDays * 86_400_000;
  const out: PlannedNotification[] = [];
  for (const r of all) {
    const { task } = r;
    const day = task.scheduled ?? task.due;
    if (task.done || !task.reminder || !day) continue;
    const at = atTime(day, task.reminder);
    if (at.getTime() <= now.getTime() || at.getTime() > limit) continue;
    out.push({ id: stableId(`${r.path}|${task.text}|${day}|${task.reminder}`), at, title: task.text, body: "Przypomnienie" });
  }
  return out;
}

/** Poranny skrót dnia: dziś (jeśli godzina nie minęła) i kolejne dni. */
export function dailyDigests(all: TaskRef[], now: Date, day: IsoDate, time: string, days = 7): PlannedNotification[] {
  const out: PlannedNotification[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(day, i);
    const at = atTime(date, time);
    if (at.getTime() <= now.getTime()) continue;
    const count = countToday(all, date);
    if (count === 0) continue;
    out.push({ id: DIGEST_ID_BASE + i, at, title: "Dziś", body: `Zadania na dziś: ${count}` });
  }
  return out;
}
