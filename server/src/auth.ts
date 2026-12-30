/**
 * Logowanie (specs/011-account). Bez haseł: klucz dostępu albo kod z e-maila i drugi składnik.
 *
 * Aplikacja zaczyna logowanie podpisem swojego klucza urządzenia, strona logowania prowadzi je dalej, a sesję odbiera
 * znów aplikacja: jednorazowym kodem i tym samym kluczem (ACC-21). Sesja działa tylko z podpisem tego klucza (SAFE-05).
 */
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from "@simplewebauthn/server";
import { Secret, TOTP } from "otpauth";
import { cleanRecovery, decrypt, deviceId, digits, encrypt, recoveryCode, same, seal, sha, signed, token, unb64, type DeviceKey } from "./crypto";
import { letters, type Send } from "./mail";
import type { AccountBase } from "./account";

const MIN = 60_000;
const DAY = 86_400_000;
export const CODE_MS = 10 * MIN;
/** Tyle kodów na godzinę wysyłamy na jeden adres (SAFE-07). */
export const CODES_PER_HOUR = 10;
export const CODE_TRIES = 5;
export const FLOW_MS = 30 * MIN;
export const HANDOFF_MS = MIN;
export const IDLE_MS = 90 * DAY;
export const SHARED_MS = DAY / 2;
/** Tak długo żyje ciasteczko, więc tak długo pamiętamy, że urządzenie ma się wyczyścić. */
const WIPED_MS = 400 * DAY;
export const FRESH_MS = 5 * MIN;
export const RESET_MS = 3 * DAY;
export const UNDO_MS = 7 * DAY;

export interface Config {
  db: D1Database;
  /** Sekret skrótów i klucz szyfrowania (32 bajty, base64url); oba spoza bazy. */
  pepper: string;
  key: string;
  rpID: string;
  login: string;
  app: string;
  send: Send;
  /** Adres właściciela: ma dostęp bez listy dopuszczonych (ACC-05). */
  owner?: string;
  /** Turnstile (SAFE-06). */
  human: (answer: string) => Promise<boolean>;
  later: (work: Promise<unknown>) => void;
  /** Baza konta; w produkcji zawsze w jurysdykcji UE (SAFE-17). */
  base: (user: string) => DurableObjectStub<AccountBase>;
  now: () => number;
}
export interface Visitor { ip: string; country: string; name: string }
export type Reason = "flow" | "human" | "code" | "tries" | "wait" | "factor" | "key" | "session" | "wiped" | "confirm" | "last-factor" | "email" | "request";
export class Refused extends Error {
  constructor(readonly reason: Reason, readonly left?: number) {
    super(reason);
  }
}
const no = (reason: Reason, left?: number): never => { throw new Refused(reason, left); };

interface Flow { id: string; jwk: string; dev: string; shared: number; stage: "start" | "code" | "second" | "setup" | "codes" | "done"; email: string | null; user: string | null; code: string | null; code_until: number | null; tries: number; challenge: string | null; secret: string | null; handoff: string | null; handoff_until: number | null; agent: string; country: string; until: number }
interface Row { id: string; user: string; dev: string; jwk: string; shared: number; name: string; country: string; created: number; used: number; confirmed: number; challenge: string | null }
export interface Session extends Row { email: string }
interface Passkey { id: string; user: string; key: ArrayBuffer | number[]; counter: number; transports: string }
export interface Factors { passkey: boolean; totp: boolean; recovery: number }
export type Step = { next: "second"; factors: Factors; recovery?: number } | { next: "setup" } | { next: "codes"; codes: string[] } | { next: "app"; to: string };

/** Najprostsza sensowna kontrola: jeden znak @, bez odstępów, do 254 znaków. O reszcie decyduje dostarczenie kodu. */
export const cleanEmail = (v: unknown): string | null => {
  const e = typeof v === "string" ? v.trim().toLowerCase() : "";
  return e.length <= 254 && /^[^\s@<>"]{1,64}@[^\s@<>"]+\.[^\s@<>".]{2,}$/.test(e) ? e : null;
};

export class Auth {
  constructor(private c: Config) {}
  private q = (sql: string, ...v: unknown[]) => this.c.db.prepare(sql).bind(...v);
  private one = <T>(sql: string, ...v: unknown[]) => this.q(sql, ...v).first<T>();
  private event = (kind: string, user: string | null, dev: string | null, country = "") => this.q("INSERT INTO events VALUES (?, ?, ?, ?, ?)", this.c.now(), user, kind, dev, country).run();

  /** Najwyżej `max` razy w oknie; liczy i sprawdza jednym zapytaniem, więc równoległe próby się nie prześlizgną. */
  private async limit(key: string, max: number, window: number): Promise<boolean> {
    const now = this.c.now();
    const k = await seal(this.c.pepper, `limit:${key}`);
    const r = await this.one<{ n: number }>("INSERT INTO limits VALUES (?1, ?2, 1) ON CONFLICT (key) DO UPDATE SET n = CASE WHEN start + ?3 <= ?2 THEN 1 ELSE n + 1 END, start = CASE WHEN start + ?3 <= ?2 THEN ?2 ELSE start END RETURNING n", k, now, window);
    return r!.n <= max;
  }

  /** Zrywa połączenia wylogowanego urządzenia. */
  private kick = async (user: string, dev: string): Promise<void> => void (await this.c.base(user).kick(dev));

  // ——— początek: aplikacja pokazuje swój klucz ———
  async begin(key: DeviceKey, who: Visitor): Promise<{ flow: string; login: string }> {
    if (!(await this.limit(`begin:${who.ip}`, 60, 60 * MIN))) no("wait");
    const flow = token();
    await this.q("INSERT INTO flows (id, jwk, dev, shared, stage, agent, country, until) VALUES (?, ?, ?, ?, 'start', ?, ?, ?)", await sha(flow), JSON.stringify(key), await deviceId(key), 0, who.name, who.country, this.c.now() + FLOW_MS).run();
    return { flow, login: `${this.c.login}/#${flow}` };
  }
  private async flow(id: unknown, ...stages: Flow["stage"][]): Promise<Flow> {
    const f = typeof id === "string" ? await this.one<Flow>("SELECT * FROM flows WHERE id = ? AND until > ?", await sha(id), this.c.now()) : null;
    return f && stages.includes(f.stage) ? f : no("flow");
  }

  /** „To nie moje urządzenie”, zaznaczane na stronie logowania (ACC-10). */
  async setShared(id: unknown, shared: unknown): Promise<void> {
    const f = await this.flow(id, "start", "code", "second", "setup", "codes");
    await this.q("UPDATE flows SET shared = ? WHERE id = ?", shared === true ? 1 : 0, f.id).run();
  }

  // ——— kod z e-maila (ACC-01, ACC-05) ———
  /** Odpowiedź jest zawsze taka sama; czy adres ma dostęp, widać tylko w skrzynce. */
  async sendCode(id: unknown, email: unknown, human: unknown, who: Visitor): Promise<void> {
    const f = await this.flow(id, "start", "code");
    const to = cleanEmail(email) ?? no("email");
    if (!(await this.c.human(String(human ?? "")))) no("human");
    const [byIp, byMail] = [await this.limit(`code-ip:${who.ip}`, 20, 60 * MIN), await this.limit(`code:${to}`, CODES_PER_HOUR, 60 * MIN)];
    if (!byIp || !byMail) no("wait");
    const known = (await this.one("SELECT 1 FROM users WHERE email = ?1 UNION SELECT 1 FROM allowed WHERE email = ?1", to)) || to === this.c.owner;
    const code = digits();
    await this.q("UPDATE flows SET stage = 'code', email = ?, code = ?, code_until = ?, tries = 0 WHERE id = ?", to, await seal(this.c.pepper, `code:${f.id}:${known ? code : token()}`), this.c.now() + CODE_MS, f.id).run();
    if (known) this.c.later(this.c.send(letters.code(to, code, f.agent, f.country)));
  }

  async checkCode(id: unknown, code: unknown): Promise<Step> {
    const f = await this.flow(id, "code");
    const t = await this.one<{ tries: number }>("UPDATE flows SET tries = tries + 1 WHERE id = ? AND tries < ? AND code_until > ? AND code IS NOT NULL RETURNING tries", f.id, CODE_TRIES, this.c.now());
    if (!t) return no("tries");
    if (!same(await seal(this.c.pepper, `code:${f.id}:${String(code ?? "").replace(/\s/g, "")}`), f.code ?? "")) return no("code", CODE_TRIES - t.tries);
    const used = await this.one("UPDATE flows SET code = NULL WHERE id = ? AND code IS NOT NULL RETURNING id", f.id);
    if (!used) return no("tries");

    let user = (await this.one<{ id: string }>("SELECT id FROM users WHERE email = ?", f.email))?.id;
    if (!user) {
      user = token(16);
      await this.q("INSERT INTO users VALUES (?, ?, ?)", user, f.email, this.c.now()).run();
    }
    const factors = await this.factors(user);
    const known = await this.one("SELECT 1 FROM sessions WHERE user = ? AND dev = ? AND shared = 0 AND used > ?", user, f.dev, this.c.now() - IDLE_MS);
    const reset = await this.one<{ started: number }>("SELECT started FROM resets WHERE user = ?", user);
    if (!factors.passkey && !factors.totp) return this.stage(f, user, "setup", { next: "setup" });
    if (known && !f.shared) return this.finish({ ...f, user });
    if (reset && reset.started + RESET_MS <= this.c.now()) return this.stage(f, user, "setup", { next: "setup" });
    return this.stage(f, user, "second", { next: "second", factors, ...(reset && { recovery: reset.started + RESET_MS }) });
  }
  private async stage<T>(f: Flow, user: string, stage: Flow["stage"], out: T): Promise<T> {
    await this.q("UPDATE flows SET stage = ?, user = ?, tries = 0 WHERE id = ?", stage, user, f.id).run();
    return out;
  }
  async factors(user: string): Promise<Factors> {
    const r = await this.one<{ p: number; t: number; r: number }>("SELECT (SELECT COUNT(*) FROM passkeys WHERE user = ?1) p, (SELECT COUNT(*) FROM totp WHERE user = ?1) t, (SELECT COUNT(*) FROM recovery WHERE user = ?1) r", user);
    return { passkey: r!.p > 0, totp: r!.t > 0, recovery: r!.r };
  }

  // ——— klucz dostępu ———
  /** Na początku logowania wystarcza za oba składniki (ACC-02); po kodzie jest drugim. */
  async passkeyOptions(id: unknown) {
    const f = await this.flow(id, "start", "code", "second");
    const options = await this.askPasskey(f.stage === "second" ? f.user : null);
    await this.q("UPDATE flows SET challenge = ? WHERE id = ?", options.challenge, f.id).run();
    return options;
  }
  private async askPasskey(user: string | null) {
    const own = user ? (await this.q("SELECT id, transports FROM passkeys WHERE user = ?", user).all<{ id: string; transports: string }>()).results : [];
    return generateAuthenticationOptions({ rpID: this.c.rpID, userVerification: "required", allowCredentials: own.map((p) => ({ id: p.id, transports: JSON.parse(p.transports) })) });
  }
  async passkeyLogin(id: unknown, response: unknown): Promise<Step> {
    const f = await this.flow(id, "start", "code", "second");
    const taken = await this.take("flows", f);
    const user = await this.checkPasskey(response, taken, this.c.login);
    if (f.stage === "second" && user !== f.user) return no("key");
    return this.finish({ ...f, user }, true);
  }
  /** Wyzwanie działa raz: znika, zanim sprawdzimy odpowiedź. */
  private async take(table: "flows" | "sessions", row: { id: string; challenge: string | null }): Promise<string> {
    if (!row.challenge) return no("key");
    const r = await this.one(`UPDATE ${table} SET challenge = NULL WHERE id = ? AND challenge = ? RETURNING id`, row.id, row.challenge);
    return r ? row.challenge : no("key");
  }
  private async checkPasskey(response: unknown, challenge: string, origin: string): Promise<string> {
    const r = response as AuthenticationResponseJSON | null;
    const p = typeof r?.id === "string" ? await this.one<Passkey>("SELECT * FROM passkeys WHERE id = ?", r.id) : null;
    if (!p) return no("key");
    try {
      const v = await verifyAuthenticationResponse({ response: r!, expectedChallenge: challenge, expectedOrigin: origin, expectedRPID: this.c.rpID, requireUserVerification: true, credential: { id: p.id, publicKey: new Uint8Array(p.key), counter: p.counter } });
      if (!v.verified) return no("key");
      await this.q("UPDATE passkeys SET counter = ?, used = ? WHERE id = ?", v.authenticationInfo.newCounter, this.c.now(), p.id).run();
      return p.user;
    } catch {
      return no("key");
    }
  }
  private async newPasskey(user: string, email: string) {
    const own = (await this.q("SELECT id FROM passkeys WHERE user = ?", user).all<{ id: string }>()).results;
    return generateRegistrationOptions({ rpName: "Todo", rpID: this.c.rpID, userName: email, userID: unb64(user), excludeCredentials: own, authenticatorSelection: { residentKey: "required", userVerification: "required" }, supportedAlgorithmIDs: [-7, -257] });
  }
  private async savePasskey(user: string, response: unknown, challenge: string, origin: string, name: string): Promise<void> {
    try {
      const v = await verifyRegistrationResponse({ response: response as RegistrationResponseJSON, expectedChallenge: challenge, expectedOrigin: origin, expectedRPID: this.c.rpID, requireUserVerification: true, supportedAlgorithmIDs: [-7, -257] });
      if (!v.verified) return no("key");
      const { credential: k } = v.registrationInfo;
      await this.q("INSERT INTO passkeys VALUES (?, ?, ?, ?, ?, ?, ?, ?)", k.id, user, k.publicKey, k.counter, JSON.stringify(k.transports ?? []), name, this.c.now(), this.c.now()).run();
    } catch {
      return no("key");
    }
  }

  // ——— kod z aplikacji i kod odzyskiwania ———
  async codeLogin(id: unknown, code: unknown): Promise<Step> {
    const f = await this.flow(id, "second");
    const recovery = await this.checkFactor(f.user!, code);
    if (recovery) this.tell(f.user!, "Użyto kodu odzyskiwania do zalogowania.");
    return this.finish(f, true);
  }
  /** Limit dotyczy tylko kodów: cudze próby nie blokują klucza dostępu (ACC-20). Zwraca true dla kodu odzyskiwania. */
  private async checkFactor(user: string, given: unknown): Promise<boolean> {
    if (!(await this.limit(`factor:${user}`, 10, 60 * MIN))) return no("wait");
    const code = cleanRecovery(String(given ?? ""));
    if (/^\d{6}$/.test(code)) {
      const t = await this.one<{ secret: string }>("SELECT secret FROM totp WHERE user = ?", user);
      const step = t && this.totpStep(await decrypt(this.c.key, t.secret, user), code);
      // Ten sam kod nie zadziała drugi raz.
      if (step && (await this.one("UPDATE totp SET step = ?1 WHERE user = ?2 AND step < ?1 RETURNING user", step, user))) return false;
    } else if (code.length === 8 && (await this.one("DELETE FROM recovery WHERE user = ? AND hash = ? RETURNING user", user, await seal(this.c.pepper, `recovery:${user}:${code}`)))) return true;
    return no("factor");
  }
  private totpStep(secret: string, code: string): number | null {
    const now = this.c.now();
    const delta = new TOTP({ secret: Secret.fromBase32(secret) }).validate({ token: code, timestamp: now, window: 1 });
    return delta === null ? null : Math.floor(now / 30_000) + delta;
  }

  // ——— odzyskiwanie po 72 godzinach (ACC-07) ———
  async startReset(id: unknown): Promise<{ ready: number }> {
    const f = await this.flow(id, "second");
    const now = this.c.now();
    const made = await this.one("INSERT INTO resets VALUES (?1, ?2, ?2) ON CONFLICT DO NOTHING RETURNING user", f.user, now);
    const r = await this.one<{ started: number }>("SELECT started FROM resets WHERE user = ?", f.user);
    if (made) {
      await this.event("reset-start", f.user, f.dev, f.country);
      this.c.later(this.c.send(letters.reset(f.email!, 72, this.c.login)));
    }
    return { ready: r!.started + RESET_MS };
  }
  /** Raz na dobę przypomina o trwającym odzyskiwaniu; uruchamiane co godzinę. */
  async remind(): Promise<void> {
    const now = this.c.now();
    const { results } = await this.q("UPDATE resets SET told = ?1 WHERE told + ?2 <= ?1 AND started + ?3 > ?1 RETURNING user, started", now, DAY, RESET_MS).all<{ user: string; started: number }>();
    for (const r of results) {
      const u = await this.one<{ email: string }>("SELECT email FROM users WHERE id = ?", r.user);
      if (u) await this.c.send(letters.reset(u.email, Math.ceil((r.started + RESET_MS - now) / 3_600_000), this.c.login));
    }
  }
  /** Sprząta wygasłe wiersze i wiersze sesji, których nie da się już użyć. */
  async clean(): Promise<void> {
    const now = this.c.now();
    await this.c.db.batch([
      this.q("DELETE FROM flows WHERE until <= ?", now),
      this.q("DELETE FROM limits WHERE start <= ?", now - DAY),
      this.q("DELETE FROM changes_email WHERE until <= ?", now),
      this.q("DELETE FROM undo_email WHERE until <= ?", now),
      this.q("DELETE FROM sessions WHERE (shared = 1 AND created <= ?) OR used <= ?", now - SHARED_MS, now - IDLE_MS),
      this.q("DELETE FROM events WHERE at <= ?", now - 365 * DAY),
      this.q("DELETE FROM wiped WHERE at <= ?", now - WIPED_MS),
    ]);
  }

  // ——— pierwszy drugi składnik ———
  async setupPasskeyOptions(id: unknown) {
    const f = await this.flow(id, "setup");
    const options = await this.newPasskey(f.user!, f.email!);
    await this.q("UPDATE flows SET challenge = ? WHERE id = ?", options.challenge, f.id).run();
    return options;
  }
  async setupPasskey(id: unknown, response: unknown): Promise<Step> {
    const f = await this.flow(id, "setup");
    const challenge = await this.take("flows", f);
    await this.openForSetup(f.user!);
    await this.savePasskey(f.user!, response, challenge, this.c.login, f.agent);
    return this.codes(f);
  }
  async setupTotpStart(id: unknown): Promise<{ secret: string; uri: string }> {
    const f = await this.flow(id, "setup");
    const t = this.newTotp(f.email!);
    await this.q("UPDATE flows SET secret = ?, tries = 0 WHERE id = ?", await encrypt(this.c.key, t.secret, f.user!), f.id).run();
    return t;
  }
  async setupTotp(id: unknown, code: unknown): Promise<Step> {
    const f = await this.flow(id, "setup");
    const secret = f.secret ? await decrypt(this.c.key, f.secret, f.user!) : no("factor");
    const step = this.totpStep(secret, String(code ?? "").replace(/\s/g, "")) ?? no("factor");
    await this.openForSetup(f.user!);
    await this.q("INSERT OR REPLACE INTO totp VALUES (?, ?, ?)", f.user, await encrypt(this.c.key, secret, f.user!), step).run();
    return this.codes(f);
  }
  private newTotp(email: string) {
    const t = new TOTP({ issuer: "Todo", label: email, secret: new Secret({ size: 20 }) });
    return { secret: t.secret.base32, uri: t.toString() };
  }
  /**
   * Pierwszy składnik można dodać tylko do konta, które żadnego nie ma. Sprawdzane drugi raz, tuż przed zapisem: inaczej
   * ktoś z dostępem do poczty mógłby otworzyć zakładanie konta wcześniej i dopisać swój klucz po właścicielu.
   */
  private async openForSetup(user: string): Promise<void> {
    await this.wipeAfterReset(user);
    const f = await this.factors(user);
    if (f.passkey || f.totp) no("flow");
  }
  /** Odzyskane konto zaczyna od nowa: stare składniki i sesje przestają działać. */
  private async wipeAfterReset(user: string): Promise<void> {
    const r = await this.one("DELETE FROM resets WHERE user = ? AND started <= ? RETURNING user", user, this.c.now() - RESET_MS);
    if (!r) return;
    const old = await this.endSessions(user);
    await this.c.db.batch(["passkeys", "totp", "recovery"].map((t) => this.q(`DELETE FROM ${t} WHERE user = ?`, user)));
    for (const s of old) await this.kick(user, s.dev);
    await this.event("reset-done", user, null);
    this.tell(user, "Konto zostało odzyskane po 72 godzinach. Poprzednie klucze dostępu, kody i urządzenia już nie działają.");
  }
  private async codes(f: Flow): Promise<Step> {
    const codes = await this.newRecovery(f.user!);
    return this.stage(f, f.user!, "codes", { next: "codes", codes });
  }
  private async newRecovery(user: string): Promise<string[]> {
    const codes = Array.from({ length: 10 }, recoveryCode);
    const rows = await Promise.all(codes.map(async (c) => this.q("INSERT INTO recovery VALUES (?, ?)", user, await seal(this.c.pepper, `recovery:${user}:${cleanRecovery(c)}`))));
    await this.c.db.batch([this.q("DELETE FROM recovery WHERE user = ?", user), ...rows]);
    return codes;
  }
  async codesSaved(id: unknown): Promise<Step> {
    return this.finish(await this.flow(id, "codes"), true);
  }

  // ——— przekazanie sesji aplikacji (ACC-21) ———
  private async finish(f: Flow & { user: string | null }, confirmed = false): Promise<Step> {
    const code = token();
    await this.q("UPDATE flows SET stage = 'done', user = ?, handoff = ?, handoff_until = ?, tries = ? WHERE id = ?", f.user, await sha(code), this.c.now() + HANDOFF_MS, confirmed ? 1 : 0, f.id).run();
    return { next: "app", to: `${this.c.app}/#login=${code}` };
  }
  async exchange(code: unknown, proof: string | null, url: string, body: string, who: Visitor): Promise<{ cookie: string; shared: boolean; account: string; email: string }> {
    const now = this.c.now();
    const hash = typeof code === "string" ? await sha(code) : no("flow");
    const f = await this.one<Flow>("SELECT * FROM flows WHERE handoff = ? AND handoff_until > ?", hash, now);
    if (!f?.user || !(await signed(this.c.pepper, JSON.parse(f.jwk), proof, "POST", url, body, now))) return no("flow");
    if (!(await this.one("DELETE FROM flows WHERE id = ? RETURNING id", f.id))) return no("flow");
    const cookie = token();
    const known = await this.one("SELECT 1 FROM sessions WHERE user = ? AND dev = ?", f.user, f.dev);
    await this.q("INSERT OR REPLACE INTO sessions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)", await sha(cookie), f.user, f.dev, f.jwk, f.shared, who.name, who.country, now, now, f.tries ? now : 0).run();
    await this.event("login", f.user, f.dev, who.country);
    const u = await this.one<{ email: string }>("SELECT email FROM users WHERE id = ?", f.user);
    if (!known) this.c.later(this.c.send(letters.device(u!.email, who.name, who.country, this.c.login)));
    return { cookie, shared: !!f.shared, account: f.user, email: u!.email };
  }

  // ——— sesja ———
  /** Ciasteczko i podpis klucza urządzenia; jedno bez drugiego nie wystarcza. */
  async session(cookie: string | null, proof: string | null, method: string, url: string, body: string): Promise<Session> {
    const now = this.c.now();
    const s = cookie ? await this.one<Session>("SELECT s.*, u.email FROM sessions s JOIN users u ON u.id = s.user WHERE s.id = ?", await sha(cookie)) : null;
    if (!s && cookie && (await this.one("SELECT 1 FROM wiped WHERE id = ?", await sha(cookie)))) return no("wiped");
    if (!s || (s.shared ? s.created + SHARED_MS <= now : s.used + IDLE_MS <= now)) return no("session");
    if (!(await signed(this.c.pepper, JSON.parse(s.jwk), proof, method, url, body, now))) {
      await this.event("bad-proof", s.user, s.dev);
      return no("session");
    }
    if (now - s.used > 10 * MIN) await this.q("UPDATE sessions SET used = ? WHERE id = ?", now, s.id).run();
    return s;
  }
  async me(s: Session) {
    const { results: devices } = await this.q("SELECT dev, name, country, used, shared FROM sessions WHERE user = ? AND ((shared = 1 AND created > ?) OR (shared = 0 AND used > ?)) ORDER BY used DESC", s.user, this.c.now() - SHARED_MS, this.c.now() - IDLE_MS).all<{ dev: string; name: string; country: string; used: number; shared: number }>();
    const { results: passkeys } = await this.q("SELECT id, name, created, used FROM passkeys WHERE user = ? ORDER BY created", s.user).all();
    const reset = await this.one<{ started: number }>("SELECT started FROM resets WHERE user = ?", s.user);
    return { email: s.email, dev: s.dev, devices, passkeys, factors: await this.factors(s.user), reset: reset ? reset.started + RESET_MS : null };
  }
  /** Kończy sesje i zapamiętuje, że te urządzenia mają usunąć zadania, gdy się odezwą (ACC-08). Jedna transakcja: nie ma sesji zakończonej bez śladu. */
  private async endSessions(user: string, which = "?2 = ?2", dev = ""): Promise<{ dev: string }[]> {
    const [, ended] = await this.c.db.batch<{ dev: string }>([
      this.q(`INSERT OR IGNORE INTO wiped SELECT id, ?3 FROM sessions WHERE user = ?1 AND ${which}`, user, dev, this.c.now()),
      this.q(`DELETE FROM sessions WHERE user = ?1 AND ${which} RETURNING dev`, user, dev),
    ]);
    return ended!.results;
  }
  async logout(s: Session, dev: unknown): Promise<void> {
    const which = dev === "others" ? "dev <> ?2" : "dev = ?2";
    const gone = await this.endSessions(s.user, which, dev === "others" || dev === undefined ? s.dev : String(dev));
    for (const r of gone) {
      await this.event("logout", s.user, r.dev);
      await this.kick(s.user, r.dev);
    }
  }

  // ——— ponowne potwierdzenie (ACC-13) ———
  async confirmOptions(s: Session) {
    const options = await this.askPasskey(s.user);
    await this.q("UPDATE sessions SET challenge = ? WHERE id = ?", options.challenge, s.id).run();
    return options;
  }
  async confirm(s: Session, by: { passkey?: unknown; code?: unknown }): Promise<void> {
    if (by.passkey !== undefined) {
      if ((await this.checkPasskey(by.passkey, await this.take("sessions", s), this.c.app)) !== s.user) no("key");
    } else if (await this.checkFactor(s.user, by.code)) this.tell(s.user, "Użyto kodu odzyskiwania do potwierdzenia zmiany.");
    await this.q("UPDATE sessions SET confirmed = ? WHERE id = ?", this.c.now(), s.id).run();
  }
  private fresh(s: Session): void {
    if (this.c.now() - s.confirmed >= FRESH_MS) no("confirm");
  }
  private tell(user: string, what: string): void {
    this.c.later((async () => {
      const u = await this.one<{ email: string }>("SELECT email FROM users WHERE id = ?", user);
      if (u) await this.c.send(letters.change(u.email, what, this.c.login));
    })());
  }
  private async changed(s: Session, kind: string, what: string): Promise<void> {
    await this.event(kind, s.user, s.dev);
    this.tell(s.user, what);
  }

  async addPasskeyOptions(s: Session) {
    this.fresh(s);
    const options = await this.newPasskey(s.user, s.email);
    await this.q("UPDATE sessions SET challenge = ? WHERE id = ?", options.challenge, s.id).run();
    return options;
  }
  async addPasskey(s: Session, response: unknown): Promise<void> {
    this.fresh(s);
    await this.savePasskey(s.user, response, await this.take("sessions", s), this.c.app, s.name);
    await this.changed(s, "passkey-add", "Dodano klucz dostępu.");
  }
  async removePasskey(s: Session, id: unknown): Promise<void> {
    this.fresh(s);
    // Warunek i usunięcie w jednym zapytaniu: zawsze zostaje drugi składnik.
    const r = await this.one("DELETE FROM passkeys WHERE id = ?1 AND user = ?2 AND ((SELECT COUNT(*) FROM passkeys WHERE user = ?2) > 1 OR EXISTS (SELECT 1 FROM totp WHERE user = ?2)) RETURNING id", String(id), s.user);
    if (!r) no("last-factor");
    await this.changed(s, "passkey-remove", "Usunięto klucz dostępu.");
  }
  async totpStart(s: Session): Promise<{ secret: string; uri: string; keep: string }> {
    this.fresh(s);
    const t = this.newTotp(s.email);
    return { ...t, keep: await encrypt(this.c.key, t.secret, `new:${s.id}`) };
  }
  async totpSave(s: Session, keep: unknown, code: unknown): Promise<void> {
    this.fresh(s);
    const secret = await decrypt(this.c.key, String(keep), `new:${s.id}`).catch(() => no("factor"));
    const step = this.totpStep(secret, String(code ?? "").replace(/\s/g, "")) ?? no("factor");
    await this.q("INSERT OR REPLACE INTO totp VALUES (?, ?, ?)", s.user, await encrypt(this.c.key, secret, s.user), step).run();
    await this.changed(s, "totp-set", "Połączono aplikację z kodami.");
  }
  async totpRemove(s: Session): Promise<void> {
    this.fresh(s);
    if (!(await this.one("DELETE FROM totp WHERE user = ?1 AND EXISTS (SELECT 1 FROM passkeys WHERE user = ?1) RETURNING user", s.user))) no("last-factor");
    await this.changed(s, "totp-remove", "Odłączono aplikację z kodami.");
  }
  async renewRecovery(s: Session): Promise<string[]> {
    this.fresh(s);
    const codes = await this.newRecovery(s.user);
    await this.changed(s, "recovery-new", "Utworzono nowe kody odzyskiwania. Stare już nie działają.");
    return codes;
  }
  async stopReset(s: Session): Promise<void> {
    this.fresh(s);
    if (await this.one("DELETE FROM resets WHERE user = ? RETURNING user", s.user)) await this.changed(s, "reset-stop", "Zatrzymano odzyskiwanie konta.");
  }

  // ——— zmiana adresu (ACC-18) ———
  async emailStart(s: Session, email: unknown): Promise<void> {
    this.fresh(s);
    const to = cleanEmail(email) ?? no("email");
    if (!(await this.limit(`new-email:${s.user}`, 5, 60 * MIN))) no("wait");
    const code = digits();
    // Zajęty adres dostaje tę samą odpowiedź (ACC-05), tylko kod nie przychodzi.
    const taken = await this.one("SELECT 1 FROM users WHERE email = ?", to);
    await this.q("INSERT OR REPLACE INTO changes_email VALUES (?, ?, ?, ?, 0)", s.user, to, await seal(this.c.pepper, `email:${s.user}:${taken ? token() : code}`), this.c.now() + CODE_MS).run();
    if (!taken) this.c.later(this.c.send(letters.newEmail(to, code)));
  }
  async emailSave(s: Session, code: unknown): Promise<void> {
    this.fresh(s);
    const c = await this.one<{ email: string; code: string; tries: number }>("UPDATE changes_email SET tries = tries + 1 WHERE user = ? AND tries < ? AND until > ? RETURNING email, code, tries", s.user, CODE_TRIES, this.c.now());
    if (!c) return no("tries");
    if (!same(await seal(this.c.pepper, `email:${s.user}:${String(code ?? "").replace(/\s/g, "")}`), c.code)) return no("code", CODE_TRIES - c.tries);
    const back = token();
    try {
      await this.c.db.batch([
        this.q("UPDATE users SET email = ? WHERE id = ?", c.email, s.user),
        this.q("DELETE FROM changes_email WHERE user = ?", s.user),
        this.q("INSERT INTO undo_email VALUES (?, ?, ?, ?)", await sha(back), s.user, s.email, this.c.now() + UNDO_MS),
      ]);
    } catch {
      return no("email");
    }
    await this.changed(s, "email-change", `Zmieniono adres logowania na ${c.email}.`);
    this.c.later(this.c.send(letters.oldEmail(s.email, `${this.c.login}/#cofnij=${back}`)));
  }
  /** Cofnięcie ze starego adresu: wraca adres, a wszystkie urządzenia się wylogowują. */
  async emailUndo(t: unknown): Promise<void> {
    const u = typeof t === "string" ? await this.one<{ user: string; email: string; until: number }>("DELETE FROM undo_email WHERE token = ? AND until > ? RETURNING user, email, until", await sha(t), this.c.now()) : null;
    if (!u) return no("flow");
    await this.q("UPDATE users SET email = ? WHERE id = ?", u.email, u.user).run().catch(() => no("email"));
    // Kto zmienił adres, mógł od razu dodać własny klucz: klucze młodsze niż ta zmiana znikają, o ile zostaje inny składnik.
    const since = u.until - UNDO_MS;
    await this.q("DELETE FROM passkeys WHERE user = ?1 AND created >= ?2 AND (EXISTS (SELECT 1 FROM passkeys WHERE user = ?1 AND created < ?2) OR EXISTS (SELECT 1 FROM totp WHERE user = ?1))", u.user, since).run();
    for (const r of await this.endSessions(u.user)) await this.kick(u.user, r.dev);
    await this.event("email-undo", u.user, null);
    this.tell(u.user, "Cofnięto zmianę adresu e-mail, usunięto klucze dostępu dodane po niej i wylogowano wszystkie urządzenia. Sprawdź w Ustawieniach pozostałe klucze i utwórz nowe kody odzyskiwania.");
  }
}
