import { addDays, diffDays, fromIso, type IsoDate } from "../core/dates";

const WEEKDAYS = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
const WEEKDAYS_SHORT = ["nd", "pn", "wt", "śr", "czw", "pt", "sob"];
const MONTHS = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];

export function weekdayName(date: IsoDate): string {
  return WEEKDAYS[fromIso(date).getDay()] ?? "";
}

/** Krótka etykieta daty: "Dziś", "Jutro", "pt", "20 gru". */
export function shortDate(date: IsoDate, day: IsoDate): string {
  const delta = diffDays(day, date);
  if (delta === 0) return "Dziś";
  if (delta === 1) return "Jutro";
  if (delta === -1) return "Wczoraj";
  if (delta > 1 && delta < 7) return WEEKDAYS_SHORT[fromIso(date).getDay()] ?? "";
  const d = fromIso(date);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** Nagłówek dnia w "Nadchodzące": numer dnia + nazwa. */
export function dayHeader(date: IsoDate, day: IsoDate): { number: string; label: string } {
  const d = fromIso(date);
  const label = date === addDays(day, 1) ? "Jutro" : weekdayName(date);
  return { number: String(d.getDate()), label };
}

export function daysLeft(due: IsoDate, day: IsoDate): string {
  const n = diffDays(day, due);
  if (n < 0) return `${-n} dni po terminie`;
  if (n === 0) return "termin dziś";
  if (n === 1) return "termin jutro";
  return `zostało ${n} dni`;
}

export const RECURRENCE_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Nie powtarzaj" },
  { value: "every day", label: "Codziennie" },
  { value: "every weekday", label: "W dni robocze" },
  { value: "every week", label: "Co tydzień" },
  { value: "every 2 weeks", label: "Co 2 tygodnie" },
  { value: "every month", label: "Co miesiąc" },
  { value: "every year", label: "Co rok" },
];
