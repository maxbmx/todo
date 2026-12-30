/** Baza jednego konta. Zmiany wykonują się po kolei, bo obiekt działa w jednym wątku. */
import { DurableObject } from "cloudflare:workers";
import { createHash } from "node:crypto";
import { readMeta } from "../../src/core/meta";
import { fileText, isTask, type TaskNode } from "../../src/core/outline";
import { parseTask } from "../../src/core/task";
import { PROTOCOL, type Change, type Op } from "../../src/core/change";
import { Account, madeAt, WAIT_MS, type AccountData } from "../../src/core/sync";
import { sumText } from "../../src/sync/wire";
import { isRequest, type SyncRequest } from "./check";
import { ACCOUNT_BYTES, FILE_BYTES, FILES, OPS_PER_CHANGE, REQUEST_BYTES } from "./limits";
import { Store } from "./store";
import { backupName, pack, unpack } from "./backup";

export interface SyncReply {
  ok: true;
  protocol: number;
  epoch: number;
  v: number;
  /** Numer ostatniej zmiany z tego urządzenia, którą serwer rozpatrzył. */
  last: number;
  /** Rozpatrzone, ale nieprzyjęte: zostają na urządzeniu jako błąd. */
  refused: { id: string; seq: number; reason: string }[];
  /** Numery wszystkich plików konta oraz treść tych, które zmieniły się od wersji znanej urządzeniu. */
  all: string[];
  files: { num: string; path: string; content: string; nums: [number, string][] }[];
}
export type SyncAnswer = SyncReply | { ok: false; reason: "request" | "protocol" };

const DAY = 86_400_000;
export const TRASH_MS = 30 * DAY;
/** Po tym czasie stałe połączenie trzeba otworzyć od nowa, więc sesja jest sprawdzana także przy karcie otwartej całymi dniami. */
export const LIVE_MS = 3_600_000;
const bytes = (s: string) => new TextEncoder().encode(s).length;

export class AccountBase extends DurableObject<Env> {
  private store: Store;
  private account = new Account();
  private sizes = new Map<string, number>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    if (!env.MASTER_KEY) throw new Error("brak klucza głównego");
    this.store = new Store(ctx.storage.sql, env.MASTER_KEY);
    this.open(this.store.load());
    if (!this.account.data.state.files.size && !this.account.data.state.v) this.start();
  }

  private open(data: AccountData): void {
    this.account.data = data;
    this.sizes = new Map([...data.state.files].map(([num, f]) => [num, bytes(fileText(f))]));
  }

  /** Nowe konto ma pusty Inbox (SYNC-02). */
  private start(): void {
    const ops = [{ op: "list.add" as const, num: "inbox", path: "inbox.md", eol: "\n", head: ["# Inbox", ""] }];
    this.take({ protocol: PROTOCOL, id: "start", dev: "server", seq: 1, base: 0, at: 0, ops }, 0);
  }

  /** `dev` pochodzi z sesji, nigdy z treści żądania (SAFE-01). */
  sync(dev: string, body: string): SyncAnswer {
    let request: unknown;
    try {
      request = body.length <= REQUEST_BYTES ? JSON.parse(body) : null;
    } catch {
      return { ok: false, reason: "request" };
    }
    if (!isRequest(request)) return { ok: false, reason: "request" };
    if (request.changes.some((c) => c.protocol > PROTOCOL)) return { ok: false, reason: "protocol" };
    const now = Date.now();
    const v = this.account.data.state.v;
    // Ta sama wersja, a inna treść: kopia na urządzeniu jest uszkodzona. Dostaje pliki od nowa, kolejka zostaje (SAFE-19).
    const damaged = request.sum !== undefined && request.epoch === this.account.data.epoch && request.v === v && request.sum !== this.digest();
    if (damaged) this.ctx.waitUntil(this.problem("rozbieżność danych na urządzeniu", "suma kontrolna"));
    // Inna epoka: urządzenie najpierw musi się dowiedzieć o odtworzeniu z kopii i ułożyć kolejkę od nowa (SYNC-29).
    if (request.epoch === this.account.data.epoch) for (const c of request.changes) if (!this.receive(dev, c, request.sentAt, now)) break;
    if (this.account.data.state.v !== v) this.tell(dev);
    return this.reply(dev, damaged ? { ...request, v: -1 } : request);
  }

  private receive(dev: string, sent: SyncRequest["changes"][number], sentAt: number, now: number): boolean {
    const { jumped, ...c } = sent;
    return this.take({ ...c, dev, at: madeAt(c.at, now - sentAt, now, jumped) }, now);
  }

  /** Zwraca false, gdy brakuje wcześniejszej zmiany: reszta kolejki musi poczekać. */
  private take(change: Change, now: number): boolean {
    const before = this.account.backup();
    if (change.ops.length > OPS_PER_CHANGE && change.seq === (before.last.get(change.dev) ?? 0) + 1) return this.refuse(change, "change-size", now);
    const answer = this.account.accept(change, now);
    if (!answer.ok) return false;
    if (answer.known) return true;
    const reason = this.over(before);
    if (reason) {
      this.account.data = before;
      return this.refuse(change, reason, now);
    }
    try {
      this.ctx.storage.transactionSync(() => this.store.save(before, this.account.data, change, answer.lost, now));
      this.wakeLater(this.account.data.waiting.length ? WAIT_MS + 1000 : DAY);
    } catch (e) {
      this.open(before); // nic się nie zapisało, więc pamięć też wraca
      throw e;
    }
    return true;
  }

  // ——— praca w tle: raz na dobę po zmianie ———
  private wakeLater(ms: number): void {
    this.ctx.waitUntil(this.ctx.storage.getAlarm().then((at) => (at === null || at > Date.now() + ms ? this.ctx.storage.setAlarm(Date.now() + ms) : undefined)));
  }
  override async alarm(): Promise<void> {
    this.wakeLater(DAY); // najpierw następny raz: błąd niżej nie może zatrzymać sprzątania na zawsze
    try {
      await this.maintain(Date.now());
    } catch (e) {
      await this.problem("sprzątanie i kopia konta", e instanceof Error ? e.name : "błąd");
    }
  }
  /** Trafia do właściciela przy najbliższej pracy w tle, bez danych użytkownika (SAFE-12). */
  private async problem(name: string, what: string): Promise<void> {
    await this.env.DB.prepare("INSERT INTO problems VALUES (?, ?, ?)").bind(Date.now(), name, what).run().catch(() => console.error(name, what));
  }
  /** Kosz, historia i kopia zapasowa. Osobna metoda z czasem, żeby dało się ją sprawdzić. */
  async maintain(now: number): Promise<void> {
    this.serverChange(this.emptyOldTrash(now), now);
    this.ctx.storage.transactionSync(() => this.store.thin(now));
    this.open(this.store.load()); // pamięć bez tego, co właśnie zniknęło z historii
    await this.backup(now);
    // Konto, na którym nic się nie zmienia, zasypia, gdy nie ma już czego sprzątać.
    if (!this.store.busy(now)) await this.ctx.storage.deleteAlarm();
  }
  private serverChange(ops: Op[], now: number): void {
    const { state, last } = this.account.data;
    const waiting = this.account.data.waiting.length > 0;
    if (!ops.length && !waiting) return;
    this.take({ protocol: PROTOCOL, id: `server-${crypto.randomUUID()}`, dev: "server", seq: (last.get("server") ?? 0) + 1, base: state.v, at: now, ops: ops.slice(0, OPS_PER_CHANGE) }, now); // reszta jutro
    this.tell("");
  }
  /** SYNC-17: 30 dni od przyjęcia usunięcia przez serwer. Data w pliku i zegar urządzenia nic nie znaczą. */
  private emptyOldTrash(now: number): Op[] {
    const { state } = this.account.data;
    // Bez śladu, kto i kiedy usunął, nic nie znika. Zmiana starsza niż dziennik (90 dni) jest na pewno stara.
    const old = (...keys: string[]) => { const r = keys.map((k) => state.regs.get(k)).find(Boolean); return !!r && (this.store.received(r.id) ?? 0) <= now - TRASH_MS; };
    const ops: Op[] = [];
    for (const f of state.files.values()) {
      let kept = 0;
      for (const top of f.parts.flatMap((p) => p.items.filter(isTask))) {
        const gone = (t: TaskNode) => parseTask(t.line)?.status === "-" && old(`${t.num}.status`);
        const all = gone(top);
        for (const s of [...top.subs].reverse()) if (all || gone(s)) ops.push({ op: "task.purge", num: s.num });
        if (all) ops.push({ op: "task.purge", num: top.num }); else kept++;
      }
      if (!kept && f.num !== "inbox" && readMeta(fileText(f)).deleted && old(`${f.num}.meta.deleted`, `${f.num}.self`)) ops.push({ op: "list.remove", num: f.num });
    }
    return ops;
  }
  /** Zaszyfrowana kopia poza bazą, tylko gdy coś się zmieniło (SAFE-09). */
  private async backup(now: number): Promise<void> {
    const v = this.account.data.state.v;
    if (!this.env.BACKUPS || this.store.note("backup") === v) return;
    await this.env.BACKUPS.put(backupName(this.ctx.id.toString(), now), await pack(this.store.dump()));
    this.store.setNote("backup", v);
  }
  /** Odtwarza konto z kopii. Nowa epoka każe urządzeniom dosłać to, czego w kopii nie ma (SYNC-29). */
  restoreDay(day: string): Promise<{ v: number; files: number }> {
    return this.restore(backupName(this.ctx.id.toString(), Date.parse(day)));
  }
  async restore(name: string): Promise<{ v: number; files: number }> {
    const copy = await this.env.BACKUPS?.get(name);
    if (!copy) throw new Error("nie ma takiej kopii");
    const dump = await unpack(await copy.arrayBuffer());
    const v = Math.max(this.account.data.state.v, Date.now()) + 1;
    this.ctx.storage.transactionSync(() => {
      Store.fill(this.ctx.storage.sql, dump);
      this.store = new Store(this.ctx.storage.sql, this.env.MASTER_KEY!);
      this.store.setNote("v", v);
      this.store.setNote("epoch", v);
    });
    this.open(this.store.load());
    this.tell("");
    return { v, files: this.account.data.state.files.size };
  }
  /** Suma kontrolna treści: porównuje ją próba odtworzenia. */
  digest(): string {
    return createHash("sha256").update(sumText([...this.account.data.state.files.values()].map((f) => ({ num: f.num, path: f.path, content: fileText(f) })))).digest("hex");
  }
  async erase(): Promise<void> {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.ctx.abort("konto usunięte");
  }

  private refuse(change: Change, reason: string, now: number): true {
    this.ctx.storage.transactionSync(() => this.store.refuse(change, reason, now));
    this.account.data.last.set(change.dev, change.seq);
    return true;
  }

  /** Przekroczony limit (SYNC-12). Zmiana, która zmniejsza za duży plik, jest zawsze przyjmowana. */
  private over(before: AccountData): string | null {
    const files = this.account.data.state.files;
    const sizes = new Map([...files].map(([num, f]) => [num, before.state.files.get(num) === f ? (this.sizes.get(num) ?? 0) : bytes(fileText(f))]));
    const grew = (num: string) => sizes.get(num)! > (this.sizes.get(num) ?? 0);
    const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
    let reason: string | null = null;
    if ([...sizes].some(([num, n]) => n > FILE_BYTES && grew(num))) reason = "file-size";
    else if (files.size > FILES && files.size > before.state.files.size) reason = "file-count";
    else if (sum(sizes) > ACCOUNT_BYTES && sum(sizes) > sum(this.sizes)) reason = "account-size";
    if (!reason) this.sizes = sizes;
    return reason;
  }

  private reply(dev: string, r: SyncRequest): SyncReply {
    const d = this.account.data;
    const same = r.epoch === d.epoch && r.v <= d.state.v;
    return { ok: true, protocol: PROTOCOL, epoch: d.epoch, v: d.state.v, last: d.last.get(dev) ?? 0, refused: this.store.refused(dev), all: [...d.state.files.keys()], files: this.store.changedSince(same ? r.v : -1) };
  }

  // ——— stałe połączenie ———
  override async fetch(request: Request): Promise<Response> {
    const dev = request.headers.get("x-todo-device");
    if (!dev || request.headers.get("upgrade") !== "websocket") return new Response(null, { status: 400 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [dev]);
    server.serializeAttachment({ dev, until: Date.now() + LIVE_MS });
    return new Response(null, { status: 101, webSocket: client });
  }
  override webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    const dev = this.live(ws);
    if (dev !== null) ws.send(JSON.stringify(typeof message === "string" ? this.sync(dev, message) : { ok: false, reason: "request" }));
  }
  /** Urządzenie po drugiej stronie albo null, gdy połączenie jest za stare i właśnie zostało zamknięte. */
  private live(ws: WebSocket): string | null {
    const { dev, until } = ws.deserializeAttachment() as { dev: string; until: number };
    if (Date.now() < until) return dev;
    ws.close(4000, "renew");
    return null;
  }
  /** Wylogowane urządzenie traci połączenie od razu (ACC-08). */
  kick(dev: string): void {
    for (const ws of this.ctx.getWebSockets(dev)) ws.close(4001, "session");
  }
  /** Pozostałe urządzenia dostają samą nową wersję i pobierają zmiany (SYNC-09). */
  private tell(from: string): void {
    for (const ws of this.ctx.getWebSockets()) {
      const dev = this.live(ws);
      if (dev !== null && dev !== from) ws.send(JSON.stringify({ changed: this.account.data.state.v }));
    }
  }
}
