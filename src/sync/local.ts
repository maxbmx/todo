/**
 * Pamięć urządzenia dla jednego konta: pliki z serwera i kolejka zmian (SYNC-03, SYNC-27).
 * Każda zmiana to jedna transakcja, wspólna dla wszystkich kart, więc karty nie nadpisują sobie kolejki (SYNC-28).
 */
import { emptyLists, settle, type Lists } from "../core/sync";
import type { SyncReply, WireFile } from "./wire";

export interface Saved { lists: Lists; files: WireFile[] }
export interface Local {
  read(): Promise<Saved>;
  /** Same listy, bez treści plików. */
  lists(): Promise<Lists>;
  /** Zmienia listy w transakcji; zwraca ich nowy stan. */
  update(fn: (l: Lists) => void): Promise<Lists>;
  /** Przyjmuje odpowiedź serwera; null, gdy jest starsza niż to, co zapisane. */
  receive(r: SyncReply, refused: { id: string; reason: string }[], now: number): Promise<Lists | null>;
  /** Usuwa wszystko, co dotyczy konta. */
  clear(): Promise<void>;
}
const whole = (l: Lists | undefined): Lists => ({ ...emptyLists(), ...l });

/** Cudze urządzenie i testy: nic nie trafia na dysk (SYNC-15). */
export class MemoryLocal implements Local {
  private kept = emptyLists();
  private files = new Map<string, WireFile>();
  async read(): Promise<Saved> {
    return { lists: structuredClone(this.kept), files: [...this.files.values()] };
  }
  async lists(): Promise<Lists> {
    return structuredClone(this.kept);
  }
  async update(fn: (l: Lists) => void): Promise<Lists> {
    fn(this.kept);
    return structuredClone(this.kept);
  }
  async receive(r: SyncReply, refused: { id: string; reason: string }[], now: number): Promise<Lists | null> {
    const next = settle(this.kept, { ...r, refused: [...r.refused, ...refused] }, now);
    if (!next) return null;
    if (r.epoch !== this.kept.epoch) this.files.clear();
    for (const f of r.files) this.files.set(f.num, f);
    for (const num of [...this.files.keys()]) if (!r.all.includes(num)) this.files.delete(num);
    this.kept = next;
    return structuredClone(next);
  }
  async clear(): Promise<void> {
    this.kept = emptyLists();
    this.files.clear();
  }
}

const wait = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

export class IdbLocal implements Local {
  private db: Promise<IDBDatabase>;
  constructor(private name: string) {
    this.db = this.open();
  }
  private open(): Promise<IDBDatabase> {
    const r = indexedDB.open(this.name, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("lists");
      r.result.createObjectStore("files", { keyPath: "num" });
    };
    return wait(r).then((db) => {
      db.onversionchange = () => db.close(); // inna karta usuwa dane konta
      return db;
    });
  }
  /** Wynik dopiero po potwierdzeniu transakcji: wcześniej zmiana nie jest zapisana. */
  private async tx<T>(mode: IDBTransactionMode, run: (lists: IDBObjectStore, files: IDBObjectStore) => Promise<T>): Promise<T> {
    const t = (await this.db).transaction(["lists", "files"], mode, mode === "readwrite" ? { durability: "strict" } : undefined);
    const end = new Promise<void>((ok, no) => {
      t.oncomplete = () => ok();
      t.onabort = () => no(t.error ?? new Error("zapis przerwany"));
    });
    end.catch(() => undefined);
    try {
      const out = await run(t.objectStore("lists"), t.objectStore("files"));
      await end;
      return out;
    } catch (e) {
      try { t.abort(); } catch { /* już przerwana */ }
      throw e;
    }
  }
  read(): Promise<Saved> {
    return this.tx("readonly", async (l, f) => ({ lists: whole(await wait(l.get("lists"))), files: await wait(f.getAll()) as WireFile[] }));
  }
  lists(): Promise<Lists> {
    return this.tx("readonly", async (l) => whole(await wait(l.get("lists"))));
  }
  update(fn: (l: Lists) => void): Promise<Lists> {
    return this.tx("readwrite", async (l) => {
      const lists = whole(await wait(l.get("lists")));
      fn(lists);
      await wait(l.put(lists, "lists"));
      return lists;
    });
  }
  receive(r: SyncReply, refused: { id: string; reason: string }[], now: number): Promise<Lists | null> {
    return this.tx("readwrite", async (l, f) => {
      const old = whole(await wait(l.get("lists")));
      const next = settle(old, { ...r, refused: [...r.refused, ...refused] }, now);
      if (!next) return null;
      if (r.epoch !== old.epoch) await wait(f.clear());
      for (const file of r.files) f.put(file);
      const all = new Set(r.all);
      for (const num of await wait(f.getAllKeys())) if (!all.has(String(num))) f.delete(num);
      await wait(l.put(next, "lists"));
      return next;
    });
  }
  async clear(): Promise<void> {
    (await this.db).close();
    await new Promise<void>((ok, no) => {
      const r = indexedDB.deleteDatabase(this.name);
      r.onsuccess = () => ok();
      r.onerror = () => no(r.error);
    });
  }
}
