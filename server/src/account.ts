/** Baza jednego konta. Zmiany wykonują się po kolei, bo obiekt działa w jednym wątku. */
import { DurableObject } from "cloudflare:workers";
import { fileText } from "../../src/core/outline";
import { PROTOCOL, type Change } from "../../src/core/change";
import { Account, madeAt, type AccountData } from "../../src/core/sync";
import { isRequest, type SyncRequest } from "./check";
import { ACCOUNT_BYTES, FILE_BYTES, FILES, OPS_PER_CHANGE, REQUEST_BYTES } from "./limits";
import { Store } from "./store";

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

const bytes = (s: string) => new TextEncoder().encode(s).length;

export class AccountBase extends DurableObject<Env> {
  private store: Store;
  private account = new Account();
  private sizes = new Map<string, number>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.store = new Store(ctx.storage.sql);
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
    // Inna epoka: urządzenie najpierw musi się dowiedzieć o odtworzeniu z kopii i ułożyć kolejkę od nowa (SYNC-29).
    if (request.epoch === this.account.data.epoch) for (const c of request.changes) if (!this.receive(dev, c, request.sentAt, now)) break;
    if (this.account.data.state.v !== v) this.tell(dev);
    return this.reply(dev, request);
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
    } catch (e) {
      this.open(before); // nic się nie zapisało, więc pamięć też wraca
      throw e;
    }
    return true;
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
    server.serializeAttachment({ dev });
    return new Response(null, { status: 101, webSocket: client });
  }
  override webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    const { dev } = ws.deserializeAttachment() as { dev: string };
    ws.send(JSON.stringify(typeof message === "string" ? this.sync(dev, message) : { ok: false, reason: "request" }));
  }
  /** Wylogowane urządzenie traci połączenie od razu (ACC-08). */
  kick(dev: string): void {
    for (const ws of this.ctx.getWebSockets(dev)) ws.close(4001, "session");
  }
  /** Pozostałe urządzenia dostają samą nową wersję i pobierają zmiany (SYNC-09). */
  private tell(from: string): void {
    for (const ws of this.ctx.getWebSockets()) {
      const { dev } = ws.deserializeAttachment() as { dev: string };
      if (dev !== from) ws.send(JSON.stringify({ changed: this.account.data.state.v }));
    }
  }
}
