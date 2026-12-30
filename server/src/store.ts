/** Zapis konta w SQLite. Zmieniają się tylko wiersze, których dotyczy zmiana, a cała zmiana to jedna transakcja (SYNC-07). */
import { Buffer } from "node:buffer";
import { AccountKey } from "./vaultkey";
import type { Files } from "../../src/core/align";
import { fileText, parseFile, tokensOf, type ListFile } from "../../src/core/outline";
import type { AccountData } from "../../src/core/sync";
import type { Lost } from "../../src/core/apply";
import type { Change } from "../../src/core/change";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS keyring (id INTEGER PRIMARY KEY CHECK (id = 1), wrapped BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS files (num TEXT PRIMARY KEY, path BLOB NOT NULL, content BLOB NOT NULL, nums TEXT NOT NULL, v INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS regs (key TEXT PRIMARY KEY, v INTEGER NOT NULL, at REAL NOT NULL, dev TEXT NOT NULL, id TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS gone (num TEXT PRIMARY KEY, data BLOB NOT NULL, saved INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS devices (dev TEXT PRIMARY KEY, last INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS waiting (id TEXT PRIMARY KEY, n INTEGER NOT NULL, since INTEGER NOT NULL, data BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS refused (dev TEXT NOT NULL, seq INTEGER NOT NULL, id TEXT NOT NULL, reason TEXT NOT NULL, received INTEGER NOT NULL, PRIMARY KEY (dev, seq)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS changes (id TEXT PRIMARY KEY, dev TEXT NOT NULL, v INTEGER NOT NULL, at REAL NOT NULL, received INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS versions (num TEXT NOT NULL, v INTEGER NOT NULL, saved INTEGER NOT NULL, path BLOB NOT NULL, content BLOB NOT NULL, conflict INTEGER NOT NULL, PRIMARY KEY (num, v));
CREATE TABLE IF NOT EXISTS lost (v INTEGER NOT NULL, num TEXT NOT NULL, field TEXT NOT NULL, value BLOB NOT NULL, saved INTEGER NOT NULL);
`;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const KEEP = 90 * DAY;
const TABLES = ["meta", "keyring", "files", "regs", "gone", "devices", "waiting", "refused", "changes", "versions", "lost"] as const;
interface FileRow extends Record<string, SqlStorageValue> { num: string; path: ArrayBuffer; content: ArrayBuffer; nums: string }

/** Numery przy liniach: [linia, numer]. */
export const numsOf = (f: ListFile): [number, string][] => tokensOf(f).flatMap((t, i) => (t.num ? [[i, t.num] as [number, string]] : []));

export class Store {
  private key: AccountKey;
  constructor(private db: SqlStorage, master: string) {
    db.exec(SCHEMA);
    const row = [...db.exec<{ wrapped: ArrayBuffer }>("SELECT wrapped FROM keyring")][0];
    this.key = row ? AccountKey.open(master, new Uint8Array(row.wrapped)) : AccountKey.create(master);
    if (this.key.renewed) db.exec("INSERT OR REPLACE INTO keyring VALUES (1, ?)", this.key.wrapped);
  }

  load(): AccountData {
    const files: Files = new Map();
    for (const r of this.db.exec<FileRow>("SELECT num, path, content, nums FROM files ORDER BY rowid")) {
      const nums = new Map(JSON.parse(r.nums) as [number, string][]);
      files.set(r.num, parseFile(r.num, this.key.open(r.path, `path:${r.num}`), this.key.open(r.content, `file:${r.num}`), (l) => nums.get(l) ?? ""));
    }
    const regs = new Map([...this.db.exec<{ key: string; v: number; at: number; dev: string; id: string }>("SELECT * FROM regs")].map(({ key, ...r }) => [key, r]));
    const gone = new Map([...this.db.exec<{ num: string; data: ArrayBuffer }>("SELECT num, data FROM gone")].map((r) => [r.num, JSON.parse(this.key.open(r.data, `gone:${r.num}`))]));
    const last = new Map([...this.db.exec<{ dev: string; last: number }>("SELECT * FROM devices")].map((r) => [r.dev, r.last]));
    const waiting = [...this.db.exec<{ id: string; since: number; data: ArrayBuffer }>("SELECT id, since, data FROM waiting ORDER BY n")].map((r) => ({ since: r.since, change: JSON.parse(this.key.open(r.data, `waiting:${r.id}`)) as Change }));
    return { state: { v: this.meta("v"), files, regs, gone }, epoch: this.meta("epoch"), last, waiting };
  }

  /** Zapisuje różnicę między stanem przed zmianą i po niej. Wywołujący otwiera transakcję. */
  save(before: AccountData, after: AccountData, change: Change, lost: Lost[], now: number): void {
    const v = after.state.v;
    this.set("v", v);
    this.set("epoch", after.epoch);
    for (const [num, f] of after.state.files) {
      const old = before.state.files.get(num);
      if (old === f) continue;
      const content = fileText(f);
      const was = old && fileText(old);
      const nums = JSON.stringify(numsOf(f));
      if (old && was === content && old.path === f.path && JSON.stringify(numsOf(old)) === nums) continue;
      this.db.exec("INSERT INTO files VALUES (?, ?, ?, ?, ?) ON CONFLICT (num) DO UPDATE SET path = excluded.path, content = excluded.content, nums = excluded.nums, v = excluded.v", num, this.key.seal(f.path, `path:${num}`), this.key.seal(content, `file:${num}`), nums, v);
      if (old) this.keep(old, before.state.v, now, lost.length > 0);
    }
    for (const [num, f] of before.state.files) {
      if (after.state.files.has(num)) continue;
      this.db.exec("DELETE FROM files WHERE num = ?", num);
      this.keep(f, before.state.v, now, lost.length > 0);
    }
    for (const [key, r] of after.state.regs) if (before.state.regs.get(key) !== r) this.db.exec("INSERT OR REPLACE INTO regs VALUES (?, ?, ?, ?, ?)", key, r.v, r.at, r.dev, r.id);
    for (const [num, g] of after.state.gone) if (before.state.gone.get(num) !== g) this.db.exec("INSERT OR REPLACE INTO gone VALUES (?, ?, ?)", num, this.key.seal(JSON.stringify(g), `gone:${num}`), now);
    for (const num of before.state.gone.keys()) if (!after.state.gone.has(num)) this.db.exec("DELETE FROM gone WHERE num = ?", num);
    for (const l of lost) this.db.exec("INSERT INTO lost VALUES (?, ?, ?, ?, ?)", v, l.num, l.field, this.key.seal(l.value, "lost"), now);
    if (before.waiting.length || after.waiting.length) {
      this.db.exec("DELETE FROM waiting");
      after.waiting.forEach((w, n) => this.db.exec("INSERT INTO waiting VALUES (?, ?, ?, ?)", w.change.id, n, w.since, this.key.seal(JSON.stringify(w.change), `waiting:${w.change.id}`)));
    }
    this.seen(change);
    this.db.exec("INSERT OR IGNORE INTO changes VALUES (?, ?, ?, ?, ?)", change.id, change.dev, v, change.at, now);
  }

  /** Zmiana nieprzyjęta: urządzenie dowie się o niej także wtedy, gdy ta odpowiedź do niego nie dotrze (SYNC-08). */
  refuse(change: Change, reason: string, now: number): void {
    this.seen(change);
    this.db.exec("INSERT OR REPLACE INTO refused VALUES (?, ?, ?, ?, ?)", change.dev, change.seq, change.id, reason, now);
  }
  refused(dev: string): { id: string; seq: number; reason: string }[] {
    return [...this.db.exec<{ id: string; seq: number; reason: string }>("SELECT id, seq, reason FROM refused WHERE dev = ? ORDER BY seq", dev)];
  }

  changedSince(v: number): { num: string; path: string; content: string; nums: [number, string][] }[] {
    return [...this.db.exec<FileRow>("SELECT num, path, content, nums FROM files WHERE v > ?", v)].map((r) => ({ num: r.num, path: this.key.open(r.path, `path:${r.num}`), content: this.key.open(r.content, `file:${r.num}`), nums: JSON.parse(r.nums) }));
  }

  /** Chwila przyjęcia zmian o podanych numerach; brak = starsza niż dziennik. */
  received(id: string): number | null {
    return [...this.db.exec<{ received: number }>("SELECT received FROM changes WHERE id = ?", id)][0]?.received ?? null;
  }
  /**
   * Historia coraz rzadsza (SYNC-11): wszystko z ostatniej doby, potem jedna wersja na godzinę przez tydzień i jedna na dobę.
   * Wersje z konfliktów zostają całe 90 dni. Po 90 dniach znika też treść zadań usuniętych na stałe.
   */
  thin(now: number): void {
    for (const [from, to, step] of [[now - 7 * DAY, now - DAY, HOUR], [now - KEEP, now - 7 * DAY, DAY]] as const) {
      this.db.exec("DELETE FROM versions WHERE conflict = 0 AND saved >= ?1 AND saved < ?2 AND EXISTS (SELECT 1 FROM versions n WHERE n.num = versions.num AND n.conflict = 0 AND n.v > versions.v AND n.saved < ?2 AND n.saved / CAST(?3 AS INTEGER) = versions.saved / CAST(?3 AS INTEGER))", from, to, step);
    }
    for (const [table, column] of [["versions", "saved"], ["lost", "saved"], ["changes", "received"], ["refused", "received"], ["gone", "saved"]] as const) this.db.exec(`DELETE FROM ${table} WHERE ${column} < ?`, now - KEEP);
    this.db.exec("DELETE FROM regs WHERE substr(key, 1, instr(key, '.') - 1) NOT IN (SELECT num FROM gone) AND substr(key, 1, instr(key, '.') - 1) NOT IN (SELECT num FROM files) AND substr(key, 1, instr(key, '.') - 1) NOT IN (SELECT j.value ->> 1 FROM files, json_each(files.nums) j) AND key <> 'index.text'");
  }

  /** Cała baza konta do kopii zapasowej: wiersze są już zaszyfrowane, razem z zapieczętowanym kluczem konta (SAFE-09). */
  dump(): string {
    const out: Record<string, unknown[][]> = {};
    for (const t of TABLES) out[t] = [...this.db.exec(`SELECT * FROM ${t}`).raw()].map((row) => row.map((v) => (v instanceof ArrayBuffer ? { b: Buffer.from(v).toString("base64") } : v)));
    return JSON.stringify({ format: 1, tables: out });
  }
  static fill(db: SqlStorage, dump: string): void {
    const d = JSON.parse(dump) as { format: number; tables: Record<string, unknown[][]> };
    if (d.format !== 1) throw new Error("nieznany format kopii");
    db.exec(SCHEMA);
    for (const t of TABLES) {
      db.exec(`DELETE FROM ${t}`);
      for (const row of d.tables[t] ?? []) db.exec(`INSERT INTO ${t} VALUES (${row.map(() => "?").join(", ")})`, ...row.map((v) => (typeof v === "object" && v ? Buffer.from((v as { b: string }).b, "base64") : (v as SqlStorageValue))));
    }
  }
  /** Czy jest jeszcze coś, co z czasem ma zniknąć: każda zmiana i jej ślady wygasają po 90 dniach, kosz wcześniej. */
  busy(now: number): boolean {
    return [...this.db.exec("SELECT 1 FROM changes WHERE received >= ? LIMIT 1", now - KEEP)].length > 0;
  }
  note = (key: string): number => this.meta(key);
  setNote = (key: string, value: number): void => void this.set(key, value);

  private seen = (c: Change) => this.db.exec("INSERT OR REPLACE INTO devices VALUES (?, ?)", c.dev, c.seq);
  private keep = (f: ListFile, v: number, now: number, conflict: boolean) => this.db.exec("INSERT OR IGNORE INTO versions VALUES (?, ?, ?, ?, ?, ?)", f.num, v, now, this.key.seal(f.path, `path:${f.num}`), this.key.seal(fileText(f), `file:${f.num}`), conflict ? 1 : 0);
  private meta = (key: string): number => [...this.db.exec<{ value: number }>("SELECT value FROM meta WHERE key = ?", key)][0]?.value ?? 0;
  private set = (key: string, value: number) => this.db.exec("INSERT OR REPLACE INTO meta VALUES (?, ?)", key, value);
}
