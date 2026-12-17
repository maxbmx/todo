/** Daty jako napisy RRRR-MM-DD w lokalnej strefie czasowej. */
export type IsoDate = string;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): value is IsoDate {
  if (!ISO_DATE.test(value)) return false;
  return toIso(fromIso(value)) === value;
}

export function toIso(date: Date): IsoDate {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function fromIso(value: IsoDate): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function today(now: Date = new Date()): IsoDate {
  return toIso(now);
}

export function addDays(value: IsoDate, days: number): IsoDate {
  const date = fromIso(value);
  date.setDate(date.getDate() + days);
  return toIso(date);
}

/** Dodaje miesiące; 31 stycznia + 1 miesiąc = ostatni dzień lutego. */
export function addMonths(value: IsoDate, months: number): IsoDate {
  const date = fromIso(value);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
  return toIso(date);
}

export function diffDays(from: IsoDate, to: IsoDate): number {
  const ms = fromIso(to).getTime() - fromIso(from).getTime();
  return Math.round(ms / 86_400_000);
}

/** 0 = niedziela ... 6 = sobota */
export function weekday(value: IsoDate): number {
  return fromIso(value).getDay();
}
