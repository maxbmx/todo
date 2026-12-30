/** Sprawdza kształt żądania, zanim cokolwiek trafi do konta. Nieznane pola są odrzucane razem z całą zmianą. */
import type { Change, Op } from "../../src/core/change";
import { CHANGES_PER_REQUEST } from "./limits";

type Test = (v: unknown) => boolean;
const str: Test = (v) => typeof v === "string";
/** Numer zadania, sekcji, listy lub zmiany; pusty oznacza „brak”. */
const ref: Test = (v) => typeof v === "string" && /^[\w:-]{0,80}$/.test(v);
const num: Test = (v) => ref(v) && v !== "";
const int: Test = (v) => Number.isSafeInteger(v) && (v as number) >= 0;
const list = (t: Test): Test => (v) => Array.isArray(v) && v.every(t);
const oneOf = (...a: unknown[]): Test => (v) => a.includes(v);
const maybe = (t: Test): Test => (v) => v === undefined || t(v);
const shape = (s: Record<string, Test>): Test => (v) =>
  typeof v === "object" && v !== null && !Array.isArray(v) && Object.keys(v).every((k) => Object.hasOwn(s, k)) && Object.entries(s).every(([k, t]) => t((v as Record<string, unknown>)[k]));

const place = shape({ list: num, part: ref, parent: ref, after: ref, before: ref, pad: (v) => typeof v === "string" && /^[ \t]{0,40}$/.test(v) });
const tokens = list(shape({ num: ref, line: str }));
const lines = list(str);

const OPS: Record<Op["op"], Record<string, Test>> = {
  "list.add": { num, path: str, eol: oneOf("\n", "\r\n"), head: lines },
  "list.path": { num, path: str },
  "list.title": { num, from: str, title: str },
  "list.meta": { num, key: oneOf("color", "icon", "view", "showCompleted", "deleted"), value: (v) => v === null || typeof v === "boolean" || typeof v === "string" },
  "list.order": { from: (v) => v === null || str(v), content: (v) => v === null || str(v) },
  "list.remove": { num },
  "section.add": { num, list: num, heading: str, after: ref, before: ref },
  "section.title": { num, from: str, heading: str },
  "section.move": { num, list: num, after: ref, before: ref },
  "section.remove": { num },
  "task.add": { num, place, line: str, body: lines },
  "task.move": { num, place },
  "task.edit": { num, fields: list(oneOf("text", "status", "other")), from: str, line: str },
  "task.notes": { num, from: lines, to: lines },
  "task.purge": { num },
  text: { list: num, from: tokens, to: tokens, raw: maybe(str) },
};
const SHAPES = new Map(Object.entries(OPS).map(([op, s]) => [op, shape({ op: oneOf(op), ...s })]));
const op: Test = (v) => typeof v === "object" && v !== null && (SHAPES.get(String((v as { op?: unknown }).op))?.(v) ?? false);

const change = shape({
  protocol: int,
  id: num,
  seq: (v) => int(v) && v !== 0,
  base: int,
  at: (v) => typeof v === "number" && Number.isFinite(v),
  jumped: maybe(oneOf(true, false)),
  undo: maybe(oneOf(true, false)),
  ops: (v) => Array.isArray(v) && v.every(op),
});

/** Zmiana z urządzenia. Nie ma w niej numeru urządzenia: ten pochodzi z sesji (SAFE-01). */
export type SentChange = Omit<Change, "dev">;
export interface SyncRequest {
  /** Epoka i wersja konta, które zna urządzenie. */
  epoch: number;
  v: number;
  /** Zegar urządzenia w chwili wysyłki: z niego serwer liczy różnicę zegarów (SYNC-06). */
  sentAt: number;
  changes: SentChange[];
  /** Suma kontrolna plików, które urządzenie ma w wersji `v` (SAFE-19). */
  sum?: string;
}
const request = shape({ epoch: int, v: int, sentAt: (v) => typeof v === "number" && Number.isFinite(v), changes: (v) => Array.isArray(v) && v.length <= CHANGES_PER_REQUEST && v.every(change), sum: maybe((v) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v)) });

export const isRequest = (v: unknown): v is SyncRequest => request(v);
