/** Podpisane połączenie z serwerem. Ciasteczko trzyma przeglądarka, a każde żądanie podpisuje klucz urządzenia (SAFE-05). */
import type { Change } from "../core/change";
import type { SyncAnswer } from "./wire";

/** Rozmowa się nie udała: brak sieci albo odpowiedź nie od Todo (SYNC-34), koniec sesji, zdalne wylogowanie, za stara aplikacja. */
export class Ended extends Error {
  constructor(readonly reason: "offline" | "session" | "wiped" | "update") {
    super(reason);
  }
}
/** Serwer odmówił z podaną przyczyną. */
export class Denied extends Error {
  constructor(readonly reason: string, readonly left?: number) {
    super(reason);
  }
}
export interface SyncBody { epoch: number; v: number; sentAt: number; changes: Change[]; sum?: string }
export interface Link {
  sync(body: SyncBody): Promise<SyncAnswer>;
}

const text = new TextEncoder();
const b64 = (b: ArrayBuffer): string => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const TIMEOUT_MS = 30_000;

export class Api implements Link {
  private nonce = "";
  constructor(private origin: string, private key: CryptoKeyPair) {}

  private async proof(method: string, path: string, body: string): Promise<string> {
    const hash = b64(await crypto.subtle.digest("SHA-256", text.encode(body)));
    const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, this.key.privateKey, text.encode([method, this.origin + path, this.nonce, hash].join("\n")));
    return `${this.nonce}~${b64(sig)}`;
  }
  private async send(method: string, path: string, body: string | undefined, headers: Record<string, string>): Promise<{ status: number; data: Record<string, unknown> }> {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
    try {
      const r = await fetch(this.origin + path, { method, body, headers, credentials: "include", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal: stop.signal });
      if (r.headers.get("x-todo") !== "1") throw new Ended("offline"); // hotelowe Wi-Fi, pośrednik
      this.nonce = r.headers.get("x-todo-nonce") ?? this.nonce;
      return { status: r.status, data: (await r.json()) as Record<string, unknown> };
    } catch {
      throw new Ended("offline");
    } finally {
      clearTimeout(timer);
    }
  }
  private async post(path: string, data: unknown): Promise<Record<string, unknown>> {
    const body = JSON.stringify(data);
    if (!this.nonce) await this.send("GET", "/nonce", undefined, {});
    for (let first = true; ; first = false) {
      const used = this.nonce;
      const r = await this.send("POST", path, body, { "content-type": "application/json", "x-todo-proof": await this.proof("POST", path, body) });
      if (r.status >= 500) throw new Ended("offline");
      if (r.status !== 401) return r.data;
      if (r.data.reason === "wiped") throw new Ended("wiped"); // mówi to tylko serwer i tylko o tej jednej sesji
      // Znacznik czasu wygasa po 5 minutach: druga próba z nowym rozstrzyga, czy to naprawdę koniec sesji.
      if (!first || used === this.nonce) throw new Ended("session");
    }
  }
  /** Zwykłe wywołanie; odmowa serwera to `Denied`. */
  async call<T = unknown>(path: string, data: Record<string, unknown> = {}): Promise<T> {
    const r = await this.post(path, data);
    if (!r.ok) throw new Denied(String(r.reason), typeof r.left === "number" ? r.left : undefined);
    return r.data as T;
  }
  async sync(b: SyncBody): Promise<SyncAnswer> {
    const changes = b.changes.map(({ dev: _, ...c }) => c); // numer urządzenia zna serwer
    return (await this.post("/sync", { ...b, changes })) as unknown as SyncAnswer;
  }
  async begin(): Promise<{ flow: string; login: string }> {
    const { kty, crv, x, y } = await crypto.subtle.exportKey("jwk", this.key.publicKey);
    return this.call("/begin", { key: { kty, crv, x, y } });
  }
  /** Stałe połączenie: serwer mówi tylko, że jest coś nowego. */
  async live(onChange: () => void, onClose: () => void): Promise<() => void> {
    await this.send("GET", "/nonce", undefined, {});
    const ws = new WebSocket(`${this.origin.replace(/^http/, "ws")}/live?proof=${encodeURIComponent(await this.proof("GET", "/live", ""))}`);
    ws.onmessage = onChange;
    ws.onopen = onChange;
    ws.onclose = onClose;
    return () => { ws.onclose = null; ws.close(); };
  }
}
