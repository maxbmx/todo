/** Zapis konta w SQLite. Zmieniają się tylko wiersze, których dotyczy zmiana, a cała zmiana to jedna transakcja (SYNC-07). */
import type { Files } from "../../src/core/align";
import { fileText, parseFile, tokensOf, type ListFile } from "../../src/core/outline";
import type { AccountData } from "../../src/core/sync";
import type { Lost } from "../../src/core/apply";
import type { Change } from "../../src/core/change";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS files (num TEXT PRIMARY KEY, path TEXT NOT NULL, content TEXT NOT NULL, nums TEXT NOT NULL, v INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS regs (key TEXT PRIMARY KEY, v INTEGER NOT NULL, at REAL NOT NULL, dev TEXT NOT NULL, id TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS gone (num TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS devices (dev TEXT PRIMARY KEY, last INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS waiting (id TEXT PRIMARY KEY, n INTEGER NOT NULL, since INTEGER NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS refused (dev TEXT NOT NULL, seq INTEGER NOT NULL, id TEXT NOT NULL, reason TEXT NOT NULL, received INTEGER NOT NULL, PRIMARY KEY (dev, seq)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS changes (id TEXT PRIMARY KEY, dev TEXT NOT NULL, v INTEGER NOT NULL, at REAL NOT NULL, received INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS versions (num TEXT NOT NULL, v INTEGER NOT NULL, saved INTEGER NOT NULL, path TEXT NOT NULL, content TEXT NOT NULL, conflict INTEGER NOT NULL, PRIMARY KEY (num, v));
CREATE TABLE IF NOT EXISTS lost (v INTEGER NOT NULL, num TEXT NOT NULL, field TEXT NOT NULL, value TEXT NOT NULL, saved INTEGER NOT NULL);
`;

/** Numery przy liniach: [linia, numer]. */
export const numsOf = (f: ListFile): [number, string][] => tokensOf(f).flatMap((t, i) => (t.num ? [[i, t.num] as [number, string]] : []));

export class Store {
  constructor(private db: SqlStorage) {
    db.exec(SCHEMA);
  }

  load(): AccountData {
    const files: Files = new Map();
    for (const r of this.db.exec<{ num: string; path: string; content: string; nums: string }>("SELECT num, path, content, nums FROM files ORDER BY rowid")) {
      const nums = new Map(JSON.parse(r.nums) as [number, string][]);
      files.set(r.num, parseFile(r.num, r.path, r.content, (l) => nums.get(l) ?? ""));
    }
    const regs = new Map([...this.db.exec<{ key: string; v: number; at: number; dev: string; id: string }>("SELECT * FROM regs")].map(({ key, ...r }) => [key, r]));
    const gone = new Map([...this.db.exec<{ num: string; data: string }>("SELECT * FROM gone")].map((r) => [r.num, JSON.parse(r.data)]));
    const last = new Map([...this.db.exec<{ dev: string; last: number }>("SELECT * FROM devices")].map((r) => [r.dev, r.last]));
    const waiting = [...this.db.exec<{ since: number; data: string }>("SELECT since, data FROM waiting ORDER BY n")].map((r) => ({ since: r.since, change: JSON.parse(r.data) as Change }));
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
      this.db.exec("INSERT INTO files VALUES (?, ?, ?, ?, ?) ON CONFLICT (num) DO UPDATE SET path = excluded.path, content = excluded.content, nums = excluded.nums, v = excluded.v", num, f.path, content, nums, v);
      if (old) this.keep(old, before.state.v, now, lost.length > 0);
    }
    for (const [num, f] of before.state.files) {
      if (after.state.files.has(num)) continue;
      this.db.exec("DELETE FROM files WHERE num = ?", num);
      this.keep(f, before.state.v, now, lost.length > 0);
    }
    for (const [key, r] of after.state.regs) if (before.state.regs.get(key) !== r) this.db.exec("INSERT OR REPLACE INTO regs VALUES (?, ?, ?, ?, ?)", key, r.v, r.at, r.dev, r.id);
    for (const [num, g] of after.state.gone) if (before.state.gone.get(num) !== g) this.db.exec("INSERT OR REPLACE INTO gone VALUES (?, ?)", num, JSON.stringify(g));
    for (const num of before.state.gone.keys()) if (!after.state.gone.has(num)) this.db.exec("DELETE FROM gone WHERE num = ?", num);
    for (const l of lost) this.db.exec("INSERT INTO lost VALUES (?, ?, ?, ?, ?)", v, l.num, l.field, l.value, now);
    if (before.waiting.length || after.waiting.length) {
      this.db.exec("DELETE FROM waiting");
      after.waiting.forEach((w, n) => this.db.exec("INSERT INTO waiting VALUES (?, ?, ?, ?)", w.change.id, n, w.since, JSON.stringify(w.change)));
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
    return [...this.db.exec<{ num: string; path: string; content: string; nums: string }>("SELECT num, path, content, nums FROM files WHERE v > ?", v)].map((r) => ({ ...r, nums: JSON.parse(r.nums) }));
  }

  private seen = (c: Change) => this.db.exec("INSERT OR REPLACE INTO devices VALUES (?, ?)", c.dev, c.seq);
  private keep = (f: ListFile, v: number, now: number, conflict: boolean) => this.db.exec("INSERT OR IGNORE INTO versions VALUES (?, ?, ?, ?, ?, ?)", f.num, v, now, f.path, fileText(f), conflict ? 1 : 0);
  private meta = (key: string): number => [...this.db.exec<{ value: number }>("SELECT value FROM meta WHERE key = ?", key)][0]?.value ?? 0;
  private set = (key: string, value: number) => this.db.exec("INSERT OR REPLACE INTO meta VALUES (?, ?)", key, value);
}
