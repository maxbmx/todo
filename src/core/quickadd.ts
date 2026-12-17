import { addDays, isIsoDate, weekday, type IsoDate } from "./dates";
import type { Priority, Task } from "./task";

/**
 * Szybkie dodawanie po polsku, np.:
 * "Zadzwonić do klienta jutro 9:30 !2 +praca"
 * "Faktury do piątku co miesiąc"
 */
export interface QuickAddResult {
  task: Task;
  area?: string; // slug pliku obszaru, np. "praca"
  areaTitle?: string; // nazwa jak wpisana, np. "Praca"
}

// Mianownik/skrót → dzień tygodnia; dopełniacz ("do piątku") → dzień tygodnia.
const WEEKDAYS: Record<string, number> = {
  nd: 0, niedz: 0, niedziela: 0, niedzieli: 0,
  pn: 1, pon: 1, poniedziałek: 1, poniedzialek: 1, poniedziałku: 1, poniedzialku: 1,
  wt: 2, wtorek: 2, wtorku: 2,
  śr: 3, sr: 3, środa: 3, sroda: 3, środy: 3, srody: 3, środę: 3, srode: 3,
  czw: 4, czwartek: 4, czwartku: 4,
  pt: 5, pią: 5, pia: 5, piątek: 5, piatek: 5, piątku: 5, piatku: 5,
  sob: 6, sobota: 6, soboty: 6, sobotę: 6, sobote: 6,
};
const RELATIVE: Record<string, number> = {
  dziś: 0, dzis: 0, dzisiaj: 0, jutro: 1, jutra: 1, pojutrze: 2, pojutrza: 2,
};
const PRIORITY: Record<string, Priority> = { "!1": "🔺", "!2": "⏫", "!3": "🔼", "!4": "🔽" };
const RECURRENCE: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^codziennie$/, () => "every day"],
  [/^co (dzień|dzien)$/, () => "every day"],
  [/^w dni robocze$/, () => "every weekday"],
  [/^co (tydzień|tydzien)$/, () => "every week"],
  [/^co (miesiąc|miesiac)$/, () => "every month"],
  [/^co rok$/, () => "every year"],
  [/^co (\d+) (dni|dzień|dzien)$/, (m) => `every ${m[1]} days`],
  [/^co (\d+) (tygodnie|tygodni)$/, (m) => `every ${m[1]} weeks`],
  [/^co (\d+) (miesiące|miesiace|miesięcy|miesiecy)$/, (m) => `every ${m[1]} months`],
];

export function parseQuickAdd(input: string, day: IsoDate, now: Date = new Date()): QuickAddResult {
  const task: Task = { indent: "", done: false, text: "" };
  let area: string | undefined;
  let areaTitle: string | undefined;
  const words = input.trim().split(/\s+/).filter(Boolean);
  const kept: string[] = [];

  for (let i = 0; i < words.length; i++) {
    const consumed = consume(words, i, task, day);
    if (consumed > 0) {
      i += consumed - 1;
      continue;
    }
    const word = words[i] ?? "";
    if (/^\+[\p{L}\p{N}_-]+$/u.test(word)) {
      areaTitle = word.slice(1);
      area = slugify(areaTitle);
      continue;
    }
    kept.push(word);
  }
  task.text = kept.join(" ");
  if (task.reminder && !task.scheduled && !task.due) task.scheduled = reminderDay(task.reminder, day, now);
  if (task.recurrence && !task.scheduled && !task.due) task.scheduled = day;
  return { task, area, areaTitle };
}

/** Zwraca liczbę zużytych słów (0 = słowo jest treścią). */
function consume(words: string[], i: number, task: Task, day: IsoDate): number {
  const w = (words[i] ?? "").toLowerCase();
  const next = (words[i + 1] ?? "").toLowerCase();
  const next2 = (words[i + 2] ?? "").toLowerCase();

  if (PRIORITY[w] && !task.priority) return (task.priority = PRIORITY[w]), 1;
  if (/^([01]?\d|2[0-3]):[0-5]\d$/.test(w) && !task.reminder) return (task.reminder = w.padStart(5, "0")), 1;
  if (w === "o" && /^([01]?\d|2[0-3])$/.test(next) && !task.reminder) {
    task.reminder = `${next.padStart(2, "0")}:00`;
    return 2;
  }
  if (w === "do") {
    const due = parseDateWord(next, day);
    if (due && !task.due) return (task.due = due), 2;
  }
  for (const phrase of [`${w} ${next} ${next2}`, `${w} ${next}`, w]) {
    for (const [pattern, build] of RECURRENCE) {
      const m = pattern.exec(phrase);
      if (m && !task.recurrence) {
        task.recurrence = build(m);
        return phrase.split(" ").length;
      }
    }
  }
  const date = parseDateWord(w, day);
  if (date && !task.scheduled) return (task.scheduled = date), 1;
  return 0;
}

export function parseDateWord(word: string, day: IsoDate): IsoDate | undefined {
  if (word in RELATIVE) return addDays(day, RELATIVE[word] ?? 0);
  if (word in WEEKDAYS) return nextWeekdayDate(day, WEEKDAYS[word] ?? 0);
  if (isIsoDate(word)) return word;
  const m = /^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?$/.exec(word);
  if (!m) return undefined;
  const year = m[3] ?? day.slice(0, 4);
  const candidate = `${year}-${m[2]?.padStart(2, "0")}-${m[1]?.padStart(2, "0")}`;
  if (!isIsoDate(candidate)) return undefined;
  // "5.01" wpisane w grudniu oznacza styczeń przyszłego roku.
  if (!m[3] && candidate < day) return `${Number(year) + 1}${candidate.slice(4)}`;
  return candidate;
}

/** Najbliższy taki dzień tygodnia, od jutra do 7 dni naprzód. */
function nextWeekdayDate(day: IsoDate, target: number): IsoDate {
  const delta = (target - weekday(day) + 7) % 7 || 7;
  return addDays(day, delta);
}

/** Sama godzina bez daty: dziś, a jeśli już minęła – jutro. */
function reminderDay(time: string, day: IsoDate, now: Date): IsoDate {
  const [h, m] = time.split(":").map(Number);
  const passed = now.getHours() * 60 + now.getMinutes() >= (h ?? 0) * 60 + (m ?? 0);
  return passed ? addDays(day, 1) : day;
}

export function slugify(value: string): string {
  const map: Record<string, string> = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" };
  return value
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (c) => map[c] ?? c)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
