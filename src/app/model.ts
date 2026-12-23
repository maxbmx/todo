import { addDays, diffDays, fromIso, today, type IsoDate } from "../core/dates";
import { tasksIn, titleOf, sectionsOf, type TaskRef } from "../core/document";
import { readMeta, splitTags } from "../core/meta";

/** Kolory i ikony list. */
export const LIST_COLORS = ["#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#5ac8fa", "#007aff", "#5856d6", "#ff2d55", "#af52de", "#a2845e", "#5f6670", "#d4a59a"];

/** Systemowe ikony list (białe na kolorowym kółku). W pliku: `icon: home` itd. */
export const LIST_ICON: Record<string, string> = {
  list: "M10 7h8M10 12h8M10 17h8M6 7h.01M6 12h.01M6 17h.01",
  home: "M4 11l8-6.5 8 6.5 M6 9.5V19h12V9.5 M10 19v-5h4v5",
  briefcase: "M4 8h16v11H4z M9 8V5.5h6V8 M4 13h16",
  cart: "M3.5 4.5h2.5l2 10.5h10l2-7.5H7 M9.5 19.5h.01 M17 19.5h.01",
  plane: "M21 3L3 10.5l7 2.5 2.5 7z M10 13l5-5",
  target: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M12 12h.01",
  book: "M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z M5 17a3 3 0 0 1 3-3h10",
  heart: "M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10C19.5 15.4 12 20 12 20z",
  star: "M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.87l-5.5 2.88 1.05-6.12L3.1 9.3l6.15-.9z",
  gift: "M4 9h16v4H4z M5.5 13v7h13v-7 M12 9v11 M12 9C10 5 7 6 8 8.2 M12 9c2-4 5-3 4-.8",
  bulb: "M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z",
  flag: "M5 21V4 M5 4h11l-2 4 2 4H5",
};
export const LIST_ICON_NAMES: [string, string][] = [["list", "Lista"], ["home", "Dom"], ["briefcase", "Praca"], ["cart", "Zakupy"], ["plane", "Podróż"], ["target", "Cel"], ["book", "Nauka"], ["heart", "Zdrowie"], ["star", "Ulubione"], ["gift", "Prezenty"], ["bulb", "Pomysły"], ["flag", "Ważne"]];
const EMOJI_ICON: Record<string, string> = { "🏠": "home", "💼": "briefcase", "🛒": "cart", "✈️": "plane", "🎯": "target", "📚": "book", "🎁": "gift", "💡": "bulb" };
/** Klucz ikony; starsze listy z emoji dostają najbliższą ikonę systemową. */
export const iconKey = (icon: string) => (LIST_ICON[icon] ? icon : (EMOJI_ICON[icon] ?? "list"));

export type SmartId = "inbox" | "today" | "upcoming" | "anytime" | "done";
export const SMART: { id: SmartId; label: string; color: string }[] = [
  { id: "inbox", label: "Inbox", color: "#007aff" },
  { id: "today", label: "Dziś", color: "#f5c400" },
  { id: "upcoming", label: "Nadchodzące", color: "#ff3b30" },
  { id: "anytime", label: "Kiedykolwiek", color: "#30b0c7" },
  { id: "done", label: "Zrobione", color: "#34c759" },
];

export interface UiList {
  path: string;
  name: string;
  color: string;
  icon: string; // "list" albo emoji
  view: "list" | "board";
  inbox: boolean;
  sections: string[];
}

export interface UiTask {
  id: string;
  ref: TaskRef;
  path: string;
  title: string;
  tags: string[];
  notes: string;
  date?: IsoDate;
  time?: string;
  done: boolean;
  section: string;
  recurring: boolean;
  /** W „Ostatnio usuniętych”: zadanie anulowane (- [-] … ❌ data). */
  deleted: boolean;
}

export function buildLists(files: Record<string, string>, inboxPath: string): UiList[] {
  return Object.keys(files)
    .map((path) => {
      const content = files[path] ?? "";
      const meta = readMeta(content);
      const inbox = path === inboxPath;
      return {
        path,
        inbox,
        name: inbox ? "Inbox" : titleOf({ path, content }),
        color: meta.color ?? (inbox ? "#007aff" : "#5f6670"),
        icon: meta.icon ?? "list",
        view: meta.view ?? "list",
        sections: sectionsOf(content).map((s) => s.title),
      };
    })
    .sort((a, b) => Number(b.inbox) - Number(a.inbox) || a.name.localeCompare(b.name, "pl"));
}

export function buildTasks(files: Record<string, string>): UiTask[] {
  const out: UiTask[] = [];
  for (const path of Object.keys(files)) {
    const seen = new Map<string, number>();
    for (const ref of tasksIn({ path, content: files[path] ?? "" })) {
      if (ref.task.indent.length > 0) continue; // podzadania należą do bloku rodzica
      const key = ref.task.text;
      const n = seen.get(key) ?? 0;
      seen.set(key, n + 1);
      const { title, tags } = splitTags(ref.task.text);
      out.push({
        id: `${path}\u0000${key}\u0000${n}`,
        ref,
        path,
        title: title || ref.task.text,
        tags,
        notes: ref.notes,
        date: ref.task.scheduled ?? ref.task.due,
        time: ref.task.reminder,
        done: ref.task.done,
        section: ref.section,
        recurring: !!ref.task.recurrence,
        deleted: ref.task.status === "-",
      });
    }
  }
  return out;
}

const DOW = ["niedz.", "pon.", "wt.", "śr.", "czw.", "pt.", "sob."];
const DOW_FULL = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
const MON = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];
export const MONTHS = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];

export interface DateInfo {
  label: string;
  num: string;
  day: string;
  overdue: boolean;
  isToday: boolean;
}

export function dateInfo(value: IsoDate, day: IsoDate = today()): DateInfo {
  const d = fromIso(value);
  const t = fromIso(day);
  const n = diffDays(day, value);
  const otherYear = d.getFullYear() !== t.getFullYear();
  const label = n === -1 ? "Wczoraj" : n === 0 ? "Dziś" : n === 1 ? "Jutro" : `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}${otherYear ? ` ${d.getFullYear()}` : ""}`;
  const otherMonth = d.getMonth() !== t.getMonth() || otherYear;
  return {
    label,
    num: String(d.getDate()),
    day: `${n === 1 ? "Jutro · " : ""}${DOW_FULL[d.getDay()]}${otherMonth ? ` · ${MON[d.getMonth()]}` : ""}`,
    overdue: n < 0,
    isToday: n === 0,
  };
}

export function nextMonday(day: IsoDate): IsoDate {
  const dow = fromIso(day).getDay();
  return addDays(day, (8 - dow) % 7 || 7);
}

export function quickDates(day: IsoDate): { value: IsoDate | ""; label: string; hint: string }[] {
  const tm = addDays(day, 1);
  const mon = nextMonday(day);
  const m = fromIso(mon);
  return [
    { value: day, label: "Dziś", hint: DOW[fromIso(day).getDay()] ?? "" },
    { value: tm, label: "Jutro", hint: DOW[fromIso(tm).getDay()] ?? "" },
    { value: mon, label: "Następny tydzień", hint: `pon. ${m.getDate()} ${MON[m.getMonth()]}` },
    { value: "", label: "Bez daty", hint: "" },
  ];
}

export const TIMES = ["9:00", "12:00", "18:00"];

/** "9:00" ↔ "09:00" (pole input type=time i format pliku). */
export const toTimeInput = (t?: string) => (t ? t.padStart(5, "0") : "");
export const fromTimeInput = (t: string) => (t ? t.replace(/^0(\d):/, "$1:") : "");
export const toStoredTime = (t: string) => (t ? t.padStart(5, "0") : undefined);
export const shortTime = (t?: string) => (t ? t.replace(/^0(\d):/, "$1:") : "");

/** Do wyszukiwania: bez wielkości liter i polskich znaków („sprawdzic” znajdzie „Sprawdzić”). */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/ł/g, "l");
}

export function slug(name: string): string {
  return (
    fold(name)
      .replace(/ł/g, "l")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "lista"
  );
}
