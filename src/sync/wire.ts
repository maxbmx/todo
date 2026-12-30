/** Pliki w rozmowie z serwerem i w pamięci urządzenia: treść i numery przy liniach. */
import type { Files } from "../core/align";
import { parseFile } from "../core/outline";

export interface WireFile {
  num: string;
  path: string;
  content: string;
  /** [linia, numer zadania albo sekcji] */
  nums: [number, string][];
}
export interface SyncReply {
  ok: true;
  protocol: number;
  epoch: number;
  v: number;
  last: number;
  refused: { id: string; seq: number; reason: string }[];
  all: string[];
  files: WireFile[];
}
export type SyncAnswer = SyncReply | { ok: false; reason: string };

export const unpack = (files: Iterable<WireFile>): Files =>
  new Map([...files].map((f) => {
    const nums = new Map(f.nums);
    return [f.num, parseFile(f.num, f.path, f.content, (l) => nums.get(l) ?? "")];
  }));

/** Tekst, z którego urządzenie i serwer liczą sumę kontrolną plików (SAFE-19). */
export const sumText = (files: Iterable<Pick<WireFile, "num" | "path" | "content">>): string =>
  JSON.stringify([...files].map((f) => [f.num, f.path, f.content]).sort(([a], [b]) => (a! < b! ? -1 : 1)));
export async function sumOf(files: Iterable<WireFile>): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sumText(files)));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Losowy numer 128-bitowy: urządzenie nadaje go samo, także bez sieci. */
export function randomNum(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
