import { env } from "cloudflare:workers";
import { applyD1Migrations, type D1Migration } from "cloudflare:test";
import { TOTP } from "otpauth";
import type { Config } from "../src/auth";
import { b64, proofText, unb64, type DeviceKey } from "../src/crypto";
import { handle } from "../src/http";
import type { Letter } from "../src/mail";

export const [LOGIN, APP, API] = [env.LOGIN_ORIGIN, env.APP_ORIGIN, env.API_ORIGIN];
const text = new TextEncoder();
type Json = Record<string, any>;

/** Serwer z prawdziwą bazą, sterowanym zegarem i skrzynką zamiast poczty. */
export async function world() {
  await applyD1Migrations(env.DB, (env as unknown as { MIGRATIONS: D1Migration[] }).MIGRATIONS);
  const mail: Letter[] = [];
  const kicked: string[] = [];
  const waiting: Promise<unknown>[] = [];
  const w = {
    now: Date.now(), human: true, mail, kicked,
    config: {} as Config,
    async call(url: string, init: RequestInit): Promise<Response> {
      const r = await handle(new Request(url, init), env, w.config);
      await Promise.all(waiting.splice(0));
      return r;
    },
    allow: (email: string) => env.DB.prepare("INSERT OR IGNORE INTO allowed VALUES (?)").bind(email).run(),
    lastCode: () => /Kod[^:]*: (\d{6})/.exec(mail.at(-1)?.text ?? "")?.[1] ?? "",
  };
  w.config = {
    db: env.DB, pepper: crypto.randomUUID(), key: b64(crypto.getRandomValues(new Uint8Array(32))), rpID: env.RP_ID, login: LOGIN, app: APP,
    send: async (l) => void mail.push(l), human: async () => w.human, later: (p) => void waiting.push(p),
    base: (user) => {
      const base = env.ACCOUNT.getByName(user); // lokalne środowisko nie zna jurysdykcji
      return new Proxy(base, { get: (o, k) => (k === "kick" ? (dev: string) => (kicked.push(dev), o.kick(dev)) : k === "sync" ? (d: string, b: string) => o.sync(d, b) : (r: string, i: RequestInit) => o.fetch(r, i)) });
    }, now: () => w.now,
  };
  return w;
}
export type World = Awaited<ReturnType<typeof world>>;

/** Przeglądarka użytkownika: klucz urządzenia, ciasteczko i strona logowania. */
export class Browser {
  key!: CryptoKeyPair;
  jwk!: DeviceKey;
  cookie = "";
  flow = "";
  constructor(private w: World, private ip = "1.1.1.1", private ua = "Mozilla/5.0 (iPhone) Safari/605") {}
  async init(): Promise<this> {
    this.key = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"])) as CryptoKeyPair;
    const { x, y } = (await crypto.subtle.exportKey("jwk", this.key.publicKey)) as JsonWebKey;
    this.jwk = { kty: "EC", crv: "P-256", x: x!, y: y! };
    return this;
  }
  private headers = (origin: string): Record<string, string> => ({ origin, "cf-connecting-ip": this.ip, "user-agent": this.ua });
  async proof(path: string, body: string, method = "POST"): Promise<string> {
    const n = (await this.w.call(`${API}/nonce`, { headers: this.headers(APP) })).headers.get("x-todo-nonce")!;
    const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, this.key.privateKey, text.encode(await proofText(method, API + path, n, body)));
    return `${n}~${b64(sig)}`;
  }
  async raw(path: string, data: Json = {}, over: Record<string, string> = {}): Promise<Response> {
    const body = JSON.stringify(data);
    const r = await this.w.call(API + path, { method: "POST", body, headers: { ...this.headers(APP), cookie: this.cookie, "x-todo-proof": await this.proof(path, body), ...over } });
    const set = r.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0]!;
    return r;
  }
  api = async (path: string, data: Json = {}): Promise<Json> => (await this.raw(path, data)).json();
  async page(path: string, data: Json = {}): Promise<Json> {
    const r = await this.w.call(`${LOGIN}/api${path}`, { method: "POST", body: JSON.stringify({ flow: this.flow, ...data }), headers: this.headers(LOGIN) });
    return r.json();
  }

  async begin(shared = false): Promise<void> {
    const r = await this.api("/begin", { key: this.jwk });
    this.flow = r.data.flow;
    if (shared) await this.page("/shared", { shared });
  }
  async mailCode(email: string): Promise<Json> {
    await this.page("/code", { email, human: "ok" });
    return this.page("/code/check", { code: this.w.lastCode() });
  }
  async enter(step: Json): Promise<Json> {
    return this.api("/session", { code: String(step.data.to).split("#login=")[1] });
  }
  /** Pierwsze logowanie: kod, klucz dostępu, kody odzyskiwania. */
  async signUp(email: string, auth = new Authenticator()): Promise<{ auth: Authenticator; codes: string[] }> {
    await this.w.allow(email);
    await this.begin();
    await this.mailCode(email);
    const o = await this.page("/setup/passkey/options");
    const r = await this.page("/setup/passkey", { passkey: await auth.create(o.data, LOGIN) });
    await this.enter(await this.page("/setup/saved"));
    return { auth, codes: r.data.codes };
  }
}

const cat = (...p: Uint8Array[]) => new Uint8Array(p.flatMap((x) => [...x]));
const head = (type: number, n: number) => (n < 24 ? [(type << 5) | n] : n < 256 ? [(type << 5) | 24, n] : [(type << 5) | 25, n >> 8, n & 255]);
const bytes = (b: Uint8Array) => cat(new Uint8Array(head(2, b.length)), b);
const str = (s: string) => cat(new Uint8Array(head(3, s.length)), text.encode(s));
/** Podpis w zapisie DER, jakiego używają klucze dostępu. */
function der(raw: Uint8Array): Uint8Array {
  const int = (b: Uint8Array) => {
    let i = 0;
    while (i < b.length - 1 && !b[i]) i++;
    const t = b.slice(i);
    const v = t[0]! > 127 ? cat(new Uint8Array([0]), t) : t;
    return cat(new Uint8Array([2, v.length]), v);
  };
  const b = cat(int(raw.slice(0, 32)), int(raw.slice(32)));
  return cat(new Uint8Array([48, b.length]), b);
}
/** Programowy klucz dostępu: te same bajty, które wysyła prawdziwe urządzenie. */
export class Authenticator {
  id = b64(crypto.getRandomValues(new Uint8Array(16)));
  private key!: CryptoKeyPair;
  private count = 0;
  /** Klucze Apple zawsze podają licznik 0, więc nie chroni on przed powtórzeniem. */
  constructor(private verified = true, private counts = false) {}
  private async data(rp: string, extra: Uint8Array, flags: number) {
    return cat(new Uint8Array(await crypto.subtle.digest("SHA-256", text.encode(rp))), new Uint8Array([1 | (this.verified ? 4 : 0) | flags, 0, 0, 0, this.counts ? ++this.count : 0]), extra);
  }
  private client = (type: string, challenge: string, origin: string) => text.encode(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  async create(o: Json, origin: string): Promise<Json> {
    this.key = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"])) as CryptoKeyPair;
    const k = (await crypto.subtle.exportKey("jwk", this.key.publicKey)) as JsonWebKey;
    const cose = cat(new Uint8Array([0xa5, 1, 2, 3, 0x26, 0x20, 1, 0x21]), bytes(unb64(k.x!)), new Uint8Array([0x22]), bytes(unb64(k.y!)));
    const id = unb64(this.id);
    const auth = await this.data(o.rp.id, cat(new Uint8Array(16), new Uint8Array([0, id.length]), id, cose), 64);
    const attestation = cat(new Uint8Array([0xa3]), str("fmt"), str("none"), str("attStmt"), new Uint8Array([0xa0]), str("authData"), bytes(auth));
    return { id: this.id, rawId: this.id, type: "public-key", clientExtensionResults: {}, response: { clientDataJSON: b64(this.client("webauthn.create", o.challenge, origin)), attestationObject: b64(attestation), transports: ["internal"] } };
  }
  async get(o: Json, origin: string): Promise<Json> {
    const auth = await this.data(o.rpId, new Uint8Array(), 0);
    const client = this.client("webauthn.get", o.challenge, origin);
    const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, this.key.privateKey, cat(auth, new Uint8Array(await crypto.subtle.digest("SHA-256", client))));
    return { id: this.id, rawId: this.id, type: "public-key", clientExtensionResults: {}, response: { clientDataJSON: b64(client), authenticatorData: b64(auth), signature: b64(der(new Uint8Array(sig))) } };
  }
}
export const totp = (secret: string, now: number): string => new TOTP({ secret }).generate({ timestamp: now });
