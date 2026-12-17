import { isIsoDate, type IsoDate } from "./dates";

/** Priorytety Obsidian Tasks, od najwyższego. */
export const PRIORITIES = ["🔺", "⏫", "🔼", "🔽", "⏬"] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface Task {
  /** Wcięcie przed znacznikiem listy (podzadania). */
  indent: string;
  /** Znacznik listy: "-", "*", "+" albo "1." – zachowywany przy zapisie. */
  marker?: string;
  /** Znak statusu z nawiasów: " ", "x", "X", "/", "-" itd. – zachowywany przy zapisie. */
  status?: string;
  done: boolean;
  /** Treść bez pól (z tagami). */
  text: string;
  reminder?: string; // GG:MM
  priority?: Priority;
  recurrence?: string; // np. "every week"
  created?: IsoDate;
  start?: IsoDate;
  scheduled?: IsoDate;
  due?: IsoDate;
  doneDate?: IsoDate;
  cancelledDate?: IsoDate;
  /** Identyfikator bloku Obsidiana na końcu linii, np. "^abc123". */
  blockId?: string;
}

const TASK_LINE = /^(\s*)([-*+]|\d+[.)]) \[(.)\](?: (.*))?$/u;
const DATE_FIELDS = { "➕": "created", "🛫": "start", "⏳": "scheduled", "📅": "due", "✅": "doneDate", "❌": "cancelledDate" } as const;
type DateEmoji = keyof typeof DATE_FIELDS;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Statusy oznaczające zamknięte zadanie: zrobione (x/X) i anulowane (-). */
const CLOSED = new Set(["x", "X", "-"]);

export function isTaskLine(line: string): boolean {
  return TASK_LINE.test(line);
}

/** Parsuje linię zadania; zwraca null dla linii, która nie jest zadaniem. */
export function parseTask(line: string): Task | null {
  const match = TASK_LINE.exec(line);
  if (!match) return null;
  const status = match[3] ?? " ";
  const task: Task = { indent: match[1] ?? "", marker: match[2], status, done: CLOSED.has(status), text: "" };
  let body = (match[4] ?? "").trimEnd();
  const block = /\s(\^[\w-]+)$/u.exec(body);
  if (block) {
    task.blockId = block[1];
    body = body.slice(0, block.index);
  }
  task.text = extractFields(body, task);
  return task;
}

/** Zdejmuje pola od końca linii (jak Obsidian Tasks), a resztę zwraca jako treść. */
function extractFields(body: string, task: Task): string {
  let rest = body.trimEnd();
  for (;;) {
    const next = takeLastField(rest, task);
    if (next === null) break;
    rest = next.trimEnd();
  }
  return rest;
}

function takeLastField(rest: string, task: Task): string | null {
  const dateMatch = /(➕|🛫|⏳|📅|✅|❌) ?(\d{4}-\d{2}-\d{2})$/u.exec(rest);
  if (dateMatch && isIsoDate(dateMatch[2] ?? "")) {
    const key = DATE_FIELDS[dateMatch[1] as DateEmoji];
    if (task[key] === undefined) task[key] = dateMatch[2];
    return rest.slice(0, dateMatch.index);
  }
  const prio = /(🔺|⏫|🔼|🔽|⏬)\uFE0F?$/u.exec(rest);
  if (prio) {
    task.priority ??= prio[1] as Priority;
    return rest.slice(0, prio.index);
  }
  const recur = /🔁\uFE0F? ?(every [a-z0-9 ,]+?)$/iu.exec(rest);
  if (recur) {
    task.recurrence ??= recur[1]?.toLowerCase();
    return rest.slice(0, recur.index);
  }
  const reminder = /⏰\uFE0F? ?(\d{1,2}:\d{2})$/u.exec(rest);
  if (reminder) {
    const time = (reminder[1] ?? "").padStart(5, "0");
    if (TIME.test(time)) {
      task.reminder ??= time;
      return rest.slice(0, reminder.index);
    }
  }
  return null;
}

function statusChar(task: Task): string {
  const current = task.status ?? " ";
  if (task.done) return CLOSED.has(current) ? current : "x";
  return CLOSED.has(current) ? " " : current;
}

/** Zapisuje zadanie w kanonicznej kolejności pól, zachowując wcięcie, znacznik, status i identyfikator bloku. */
export function serializeTask(task: Task): string {
  const text = task.text.replace(/\s+/g, " ").trim();
  const parts = [`${task.indent}${task.marker ?? "-"} [${statusChar(task)}]${text ? ` ${text}` : ""}`];
  if (task.reminder) parts.push(`⏰ ${task.reminder}`);
  if (task.priority) parts.push(task.priority);
  if (task.recurrence) parts.push(`🔁 ${task.recurrence}`);
  if (task.created) parts.push(`➕ ${task.created}`);
  if (task.start) parts.push(`🛫 ${task.start}`);
  if (task.scheduled) parts.push(`⏳ ${task.scheduled}`);
  if (task.due) parts.push(`📅 ${task.due}`);
  if (task.done && task.doneDate) parts.push(`✅ ${task.doneDate}`);
  if (task.cancelledDate) parts.push(`❌ ${task.cancelledDate}`);
  if (task.blockId) parts.push(task.blockId);
  return parts.join(" ");
}

export function isCancelled(task: Task): boolean {
  return task.status === "-";
}

export function priorityRank(priority?: Priority): number {
  // Brak priorytetu = "normalny", między 🔼 a 🔽 (jak w Obsidian Tasks).
  if (!priority) return 2.5;
  return PRIORITIES.indexOf(priority);
}

export function tagsOf(task: Task): string[] {
  return [...task.text.matchAll(/(?:^|\s)(#[\p{L}\p{N}_/-]+)/gu)].map((m) => m[1] ?? "");
}
