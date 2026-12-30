/**
 * Silnik synchronizacji: łączy to, co na ekranie, pamięć urządzenia i serwer. Nie zna wyglądu ani adresów.
 * Zmiana trafia od razu na ekran, potem trwale do kolejki, a na końcu na serwer (SYNC-03).
 */
import type { Change } from "../core/change";
import { Device, type Lists } from "../core/sync";
import type { Files } from "../core/align";
import type { ListFile } from "../core/outline";
import { Ended, type Link } from "./link";
import type { Local } from "./local";
import { randomNum, sumOf, unpack, type SyncReply, type WireFile } from "./wire";

export type SyncState = "ok" | "waiting" | "offline" | "error" | "session" | "wiped" | "update";
export interface SyncInfo {
  state: SyncState;
  /** Ile zmian czeka na wysłanie i ilu serwer nie przyjął. */
  pending: number;
  refused: number;
  reason: string;
  /** Ostatnia udana rozmowa z serwerem (ms); 0 = jeszcze nie było. */
  synced: number;
}
/** Dopiero po tej chwili pokazujemy „czeka na wysłanie”: zwykłe wysłanie trwa krócej. */
export const SHOW_WAITING_MS = 3000;
/** Tak często urządzenie porównuje z serwerem sumę kontrolną plików; zawsze też po otwarciu (SAFE-19). */
const CHECK_MS = 86_400_000;
const BATCH = 50;
const BATCH_BYTES = 4_000_000;
const MAX_OPS = 10_000;
const MAX_BYTES = 7_000_000;

/** Kanał między kartami tej samej przeglądarki. */
export interface Tabs {
  post(what: "lists" | "files" | "gone"): void;
  on(fn: (what: "lists" | "files" | "gone") => void): void;
  /** Jedna karta naraz. */
  alone(run: () => Promise<void>): Promise<void>;
  close(): void;
}
export const oneTab = (): Tabs => ({ post: () => undefined, on: () => undefined, alone: (run) => run(), close: () => undefined });

export class Engine {
  readonly device = new Device("me", randomNum);
  info: SyncInfo = { state: "ok", pending: 0, refused: 0, reason: "", synced: 0 };
  private unsaved: Change[] = [];
  private tail: Promise<unknown> = Promise.resolve();
  private wire = new Map<string, WireFile>();
  private parsed: Files = new Map();
  private trouble: "" | "offline" | "session" | "wiped" | "update" = "";
  private running: Promise<void> | null = null;
  private again = false;
  private closed = false;
  private checked = -Infinity;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private local: Local, private link: Link, private tabs: Tabs = oneTab(), private onChange: (files: boolean) => void = () => undefined, private now = () => Date.now()) {
    tabs.on((what) => {
      if (what !== "gone") return void this.queueUp(() => this.reload(what === "files"));
      this.trouble = "wiped"; // inna karta wylogowała to urządzenie
      this.report();
    });
  }

  /** Wczytuje kopię z urządzenia; nowe urządzenie czeka na pierwszą odpowiedź serwera. */
  async open(): Promise<void> {
    await this.reload(true);
    if (!this.device.base) {
      await this.sync();
      if (!this.device.base) throw this.trouble === "session" ? new Ended("session") : new Ended("offline");
    }
  }
  get contents(): Record<string, string> {
    return this.device.contents;
  }

  /** Mówi pozostałym kartom, że konta na tym urządzeniu już nie ma. */
  farewell(): void {
    this.tabs.post("gone");
  }

  file(path: string): ListFile | undefined {
    for (const f of this.device.files.values()) if (f.path === path) return f;
    return undefined;
  }

  // ——— zmiany użytkownika ———
  save(after: Record<string, string>): boolean {
    return this.keep(this.device.save(after, this.now()));
  }
  undo(): boolean {
    return this.keep(this.device.undo());
  }
  redo(): boolean {
    return this.keep(this.device.redo(this.now()));
  }
  private keep(c: Change | null): boolean {
    if (!c) return false;
    this.unsaved.push(c);
    this.report();
    return true;
  }
  /** Zapisuje trwale wszystko, co jeszcze nie jest zapisane; odrzuca, gdy pamięć urządzenia nie działa (SYNC-33). */
  flush(): Promise<void> {
    return this.queueUp(async () => {
      if (!this.unsaved.length) return;
      const batch = [...this.unsaved];
      const lists = await this.local.update((l) => {
        for (const c of batch) {
          for (const q of l.queue) if (q.at > c.at + 60_000) q.jumped = true; // zegar się cofnął
          c.seq = ++l.seq;
          l.queue.push(c);
        }
      });
      this.unsaved = this.unsaved.filter((c) => !batch.includes(c));
      this.adopt(lists, false);
      this.tabs.post("lists");
      void this.sync();
    });
  }
  private queueUp<T>(run: () => Promise<T>): Promise<T> {
    const p = this.tail.then(run);
    this.tail = p.catch(() => undefined);
    return p;
  }

  // ——— pamięć i ekran ———
  private async reload(files: boolean): Promise<void> {
    if (this.closed) return;
    const saved = await this.local.read();
    if (files) this.takeFiles(saved.files, saved.files.map((f) => f.num), true);
    this.adopt(saved.lists, true);
  }
  private takeFiles(files: WireFile[], all: string[], fresh: boolean): void {
    if (fresh) this.wire.clear();
    const changed = files.filter((f) => {
      const old = this.wire.get(f.num);
      this.wire.set(f.num, f);
      return fresh || !old || old.content !== f.content || old.path !== f.path || JSON.stringify(old.nums) !== JSON.stringify(f.nums);
    });
    const keep = new Set(all);
    const next: Files = new Map([...(fresh ? [] : this.parsed), ...unpack(changed)].filter(([num]) => keep.has(num)));
    for (const num of [...this.wire.keys()]) if (!keep.has(num)) this.wire.delete(num);
    this.parsed = next;
  }
  /** Przyjmuje listy z pamięci; zmiany, których jeszcze w niej nie ma, zostają na końcu. */
  private adopt(lists: Lists, redraw: boolean): void {
    const have = new Set(lists.queue.map((c) => c.id));
    const rest = this.unsaved.filter((c) => !have.has(c.id));
    const queue = [...lists.queue, ...rest.map((c, i) => Object.assign(c, { seq: lists.seq + 1 + i }))];
    const next = { ...lists, queue, seq: lists.seq + rest.length };
    const same = !redraw && queue.map((c) => c.id).join() === this.device.queue.map((c) => c.id).join();
    if (same) this.device.lists = next;
    else this.device.load(next, this.parsed);
    this.report(!same);
  }
  private report(files = false): void {
    const l = this.device.lists;
    const oldest = l.queue[0]?.at ?? 0;
    const late = l.queue.length > 0 && this.now() - oldest >= SHOW_WAITING_MS;
    const state: SyncState = this.trouble === "session" || this.trouble === "wiped" || this.trouble === "update" ? this.trouble : l.refused.length ? "error" : this.trouble ? "offline" : late ? "waiting" : "ok";
    this.info = { state, pending: l.queue.length, refused: l.refused.length, reason: l.refused[0]?.reason ?? "", synced: this.info.synced };
    clearTimeout(this.timer);
    if (l.queue.length && !late && !this.closed) this.timer = setTimeout(() => this.report(), SHOW_WAITING_MS - (this.now() - oldest) + 10);
    this.onChange(files);
  }

  // ——— serwer ———
  /** Wysyła kolejkę i pobiera nowości. Kolejne wołania w trakcie łączą się w jedno następne. */
  sync(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      do {
        this.again = false;
        await this.tabs.alone(() => this.talk()).catch((e: unknown) => {
          this.trouble = e instanceof Ended ? e.reason : "offline";
          this.report();
        });
      } while (this.again && !this.closed);
      this.running = null;
    })();
    return this.running;
  }
  private async talk(): Promise<void> {
    let size = BATCH;
    for (let more = true; more && !this.closed; ) {
      const check = this.now() - this.checked >= CHECK_MS;
      const saved = check ? await this.local.read() : null;
      const lists = saved?.lists ?? (await this.local.lists()); // kolejka mogła przybyć w innej karcie
      const sum = saved && lists.base ? await sumOf(saved.files) : undefined;
      const { changes, refused } = pack(lists.queue, size);
      const answer = await this.link.sync({ epoch: lists.epoch, v: lists.base, sentAt: this.now(), changes, ...(sum && { sum }) });
      if (!answer.ok) {
        if (answer.reason === "protocol") throw new Ended("update");
        if (!changes.length) throw new Ended("offline");
        if (size > 1) { size = 1; continue; }
        // Jedna zmiana, której serwer nie rozumie: zostaje na urządzeniu jako błąd, a reszta kolejki idzie dalej.
        refused.push({ id: changes[0]!.id, reason: answer.reason });
        const empty = await this.link.sync({ epoch: lists.epoch, v: lists.base, sentAt: this.now(), changes: [{ ...changes[0]!, ops: [] }] });
        if (!empty.ok) throw new Ended("offline");
        await this.take(empty, refused);
        continue;
      }
      if (check) this.checked = this.now();
      const progress = answer.epoch !== lists.epoch || !changes.length || answer.last >= changes[0]!.seq;
      await this.take(answer, refused);
      // Luka w numerach nie powinna się zdarzyć; gdyby jednak, układamy kolejkę od numeru, który zna serwer.
      if (!progress) await this.queueUp(async () => this.adopt(await this.local.update((l) => {
        l.queue.forEach((c, i) => (c.seq = answer.last + 1 + i));
        l.seq = answer.last + l.queue.length;
      }), false));
      more = this.device.lists.queue.length > this.unsaved.length;
    }
  }
  private take(r: SyncReply, refused: { id: string; reason: string }[]): Promise<void> {
    return this.queueUp(async () => {
      const epoch = this.device.epoch;
      const lists = await this.local.receive(r, refused, this.now());
      this.trouble = "";
      this.info.synced = this.now();
      if (!lists) return this.report();
      this.takeFiles(r.files, r.all, r.epoch !== epoch);
      this.adopt(lists, true);
      this.tabs.post("files");
    });
  }

  /** „Spróbuj ponownie”: nieprzyjęte zmiany wracają na koniec kolejki jako nowe. */
  retry(): Promise<void> {
    return this.queueUp(async () => {
      this.adopt(await this.local.update((l) => {
        for (const { change } of l.refused.splice(0)) l.queue.push({ ...change, id: randomNum(), seq: ++l.seq });
      }), true);
      this.tabs.post("lists");
    }).then(() => this.sync());
  }
  /** Rezygnuje z nieprzyjętych zmian: na ekran wraca wersja z serwera. */
  giveUp(): Promise<void> {
    return this.queueUp(async () => {
      this.adopt(await this.local.update((l) => void l.refused.splice(0)), true);
      this.tabs.post("lists");
    });
  }
  close(): void {
    this.closed = true;
    clearTimeout(this.timer);
    this.tabs.close();
  }
}

/** Paczka do wysłania. Zmiana ponad limit serwera jedzie pusta, żeby nie zatrzymała następnych, i zostaje na urządzeniu jako błąd. */
export function pack(queue: Change[], max = BATCH): { changes: Change[]; refused: { id: string; reason: string }[] } {
  const changes: Change[] = [];
  const refused: { id: string; reason: string }[] = [];
  let bytes = 0;
  for (const c of queue.slice(0, max)) {
    const size = JSON.stringify(c).length * (c.ops.length > MAX_OPS ? Infinity : 1);
    if (size > MAX_BYTES) {
      changes.push({ ...c, ops: [] });
      refused.push({ id: c.id, reason: "change-size" });
      continue;
    }
    if (bytes && bytes + size > BATCH_BYTES) break;
    bytes += size;
    changes.push(c);
  }
  return { changes, refused };
}
