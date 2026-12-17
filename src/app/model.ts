import { addDays, diffDays, fromIso, today, type IsoDate } from "../core/dates";
import { tasksIn, titleOf, sectionsOf, type TaskRef } from "../core/document";
import { readMeta, splitTags } from "../core/meta";

/** Kolory i ikony list. */
export const LIST_COLORS = ["#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#5ac8fa", "#007aff", "#5856d6", "#ff2d55", "#af52de", "#a2845e", "#5f6670", "#d4a59a"];
export const LIST_EMOJI = ["😀", "🏠", "💼", "🛒", "✈️", "🎯", "📚", "💪", "🚴", "🐶", "🎁", "💡"];
export const TEMPLATES = [
  { name: "Projekt", color: "#007aff", icon: "🎯", view: "board" as const, sections: ["Do zrobienia", "W toku", "Gotowe"] },
  { name: "Zakupy", color: "#34c759", icon: "🛒", view: "list" as const, sections: ["Warzywa i owoce", "Nabiał", "Chemia"] },
  { name: "Podróż", color: "#5ac8fa", icon: "✈️", view: "list" as const, sections: ["Przed wyjazdem", "Pakowanie", "Na miejscu"] },
  { name: "Tydzień", color: "#ff9500", icon: "💡", view: "board" as const, sections: ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek"] },
];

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

export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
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
