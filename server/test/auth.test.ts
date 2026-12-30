import { env } from "cloudflare:workers";
import { SELF } from "cloudflare:test";
import { beforeEach, describe, expect, test } from "vitest";
import { Auth, CODE_MS, IDLE_MS, RESET_MS, SHARED_MS } from "../src/auth";
import { API, APP, Authenticator, Browser, LOGIN, totp, world, type World } from "./auth-helpers";
import { network } from "../src/http";

let w: World;
let n = 0;
const mailbox = () => `osoba${++n}@example.com`;
const browser = (ip?: string, ua?: string) => new Browser(w, ip, ua).init();
beforeEach(async () => { w = await world(); });
const DAY = 86_400_000;

describe("logowanie", () => {
  test("ACC-01 ACC-03 ACC-06 pierwsze logowanie: kod, klucz dostępu, 10 kodów odzyskiwania, dopiero potem zadania", async () => {
    const [b, email] = [await browser(), mailbox()];
    await w.allow(email);
    await b.begin();
    expect((await b.mailCode(email)).data).toEqual({ next: "setup" });
    expect(await b.page("/setup/saved")).toEqual({ ok: false, reason: "flow" });
    const a = new Authenticator();
    const o = await b.page("/setup/passkey/options");
    const r = await b.page("/setup/passkey", { passkey: await a.create(o.data, LOGIN) });
    expect(new Set(r.data.codes).size).toBe(10);
    await b.enter(await b.page("/setup/saved"));
    expect(await b.api("/me")).toMatchObject({ ok: true, data: { email, factors: { passkey: true, totp: false, recovery: 10 }, devices: [{ name: "iPhone, Safari" }] } });
    expect((await b.api("/sync", { epoch: 0, v: 0, sentAt: 0, changes: [] })).files).toHaveLength(1);
  });

  test("ACC-01 kod: 5 prób, 10 minut, jeden raz, nowy unieważnia poprzedni", async () => {
    const [b, email] = [await browser(), mailbox()];
    await w.allow(email);
    await b.begin();
    await b.page("/code", { email, human: "ok" });
    const first = w.lastCode();
    const wrong = first === "000000" ? "111111" : "000000";
    for (const left of [4, 3, 2, 1, 0]) expect(await b.page("/code/check", { code: wrong })).toEqual({ ok: false, reason: "code", left });
    expect(await b.page("/code/check", { code: first })).toEqual({ ok: false, reason: "tries" });
    await b.page("/code", { email, human: "ok" });
    if (w.lastCode() !== first) expect(await b.page("/code/check", { code: first })).toMatchObject({ ok: false });
    w.now += CODE_MS;
    expect(await b.page("/code/check", { code: w.lastCode() })).toEqual({ ok: false, reason: "tries" });
    await b.page("/code", { email, human: "ok" });
    const results = await Promise.all(Array.from({ length: 4 }, () => b.page("/code/check", { code: w.lastCode() })));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  test("ACC-05 adres bez dostępu dostaje tę samą odpowiedź, a kod nie wychodzi", async () => {
    const [b, email] = [await browser(), mailbox()];
    await w.allow(email);
    await b.begin();
    const yes = await b.page("/code", { email, human: "ok" });
    expect(w.mail).toHaveLength(1);
    const none = await b.page("/code", { email: mailbox(), human: "ok" });
    expect(none).toEqual(yes);
    expect(w.mail).toHaveLength(1);
    expect(await b.page("/code/check", { code: "123456" })).toEqual({ ok: false, reason: "code", left: 4 });
  });

  test("ACC-03 scenariusz 1: kto czyta tylko moją pocztę, nie zobaczy zadań, a jego próba nie zakłada nowego klucza", async () => {
    const [me, thief, email] = [await browser(), await browser("6.6.6.6"), mailbox()];
    await w.allow(email);
    // Złodziej otwiera zakładanie konta wcześniej i czeka.
    await thief.begin();
    expect((await thief.mailCode(email)).data.next).toBe("setup");
    const o = await thief.page("/setup/passkey/options");
    await me.signUp(email);
    expect(await thief.page("/setup/passkey", { passkey: await new Authenticator().create(o.data, LOGIN) })).toEqual({ ok: false, reason: "flow" });
    // I drugi raz, już po założeniu.
    await thief.begin();
    expect((await thief.mailCode(email)).data).toMatchObject({ next: "second" });
    for (const path of ["/setup/passkey/options", "/setup/totp/start", "/setup/saved"]) expect(await thief.page(path)).toEqual({ ok: false, reason: "flow" });
    expect((await thief.page("/factor", { code: "ABCD-2345" })).reason).toBe("factor");
    expect(await thief.api("/me")).toEqual({ ok: false, reason: "session" });
  });

  test("ACC-02 klucz dostępu wystarcza za oba składniki, a wyzwanie działa raz", async () => {
    const [b, c, email] = [await browser(), await browser(), mailbox()];
    const { auth } = await b.signUp(email);
    await c.begin();
    const o = await c.page("/passkey/options");
    const answer = await auth.get(o.data, LOGIN);
    const step = await c.page("/passkey", { passkey: answer });
    await c.enter(step);
    expect((await c.api("/me")).data.devices).toHaveLength(2);
    await c.begin();
    await c.page("/passkey/options");
    expect(await c.page("/passkey", { passkey: answer })).toEqual({ ok: false, reason: "key" });
    expect(w.mail.at(-1)?.subject).toBe("Nowe urządzenie na koncie Todo"); // ACC-14
  });

  test("ACC-02 ACC-19 odrzuca klucz bez potwierdzenia użytkownika, z obcej strony i cudzy", async () => {
    const [b, c, email] = [await browser(), await browser(), mailbox()];
    const { auth } = await b.signUp(email);
    await c.begin();
    const tryKey = async (a: Authenticator, origin: string) => c.page("/passkey", { passkey: await a.get((await c.page("/passkey/options")).data, origin) });
    expect((await tryKey(auth, "https://login.todo.sleziak.com.zly.pl")).reason).toBe("key");
    expect((await tryKey(auth, "https://maksymilian.sleziak.com")).reason).toBe("key");
    (auth as unknown as { verified: boolean }).verified = false;
    expect((await tryKey(auth, LOGIN)).reason).toBe("key");
    // Cudzy klucz jako drugi składnik mojego konta.
    const other = await (await browser()).signUp(mailbox());
    await c.mailCode(email);
    expect((await tryKey(other.auth, LOGIN)).reason).toBe("key");
  });

  test("ACC-03 kod z aplikacji działa raz, a kod odzyskiwania znika po użyciu", async () => {
    const [b, email] = [await browser(), mailbox()];
    const { codes } = await b.signUp(email);
    const start = (await b.api("/totp/start")).data;
    expect((await b.api("/totp", { keep: start.keep, code: totp(start.secret, w.now) })).ok).toBe(true);
    w.now += 60_000;
    const enter = async (code: string) => {
      const c = await browser();
      await c.begin();
      await c.mailCode(email);
      return c.page("/factor", { code });
    };
    const code = totp(start.secret, w.now);
    expect((await enter(code)).ok).toBe(true);
    expect((await enter(code)).reason).toBe("factor");
    expect((await enter(codes[0]!.toLowerCase().replace("-", " "))).ok).toBe(true);
    expect((await enter(codes[0]!)).reason).toBe("factor");
  });

  test("ACC-20 cudze próby kodów nie blokują klucza dostępu ani zalogowanego urządzenia", async () => {
    const [b, thief, email] = [await browser(), await browser("6.6.6.6"), mailbox()];
    const { auth } = await b.signUp(email);
    await thief.begin();
    await thief.mailCode(email);
    let last = "";
    for (let i = 0; i < 11; i++) last = (await thief.page("/factor", { code: "000000" })).reason;
    expect(last).toBe("wait");
    for (let i = 0; i < 6; i++) last = (await thief.page("/code", { email, human: "ok" })).reason;
    const c = await browser();
    await c.begin();
    expect((await c.page("/passkey", { passkey: await auth.get((await c.page("/passkey/options")).data, LOGIN) })).ok).toBe(true);
    expect((await b.api("/me")).ok).toBe(true);
  });

  test("SAFE-07 limit liczy sieć /64, więc zmiana adresu IPv6 go nie omija", () => {
    expect(network("1.2.3.4")).toBe("1.2.3.4");
    expect(network("2001:db8:1:2:aaaa::1")).toBe(network("2001:0DB8:1:2:bbbb:0:0:2"));
    expect(network("2001:db8::1")).toBe(network("2001:db8:0:0:ffff:1:2:3"));
    expect(network("2001:db8:1:2::1")).not.toBe(network("2001:db8:1:3::1"));
    expect(network("::1")).toBe("0:0:0:0::/64");
  });

  test("ACC-05 regresja: właściciel dostaje kod od razu, bez czekania na dopisanie do listy; obcy nie", async () => {
    const [b, owner] = [await browser(), mailbox()];
    w.config.owner = owner;
    await b.begin();
    await b.page("/code", { email: mailbox(), human: "ok" });
    expect(w.mail).toEqual([]);
    expect((await b.mailCode(owner)).data).toEqual({ next: "setup" });
  });

  test("SAFE-06 SAFE-07 bez Turnstile i ponad limit kod nie wychodzi", async () => {
    const [b, email] = [await browser(), mailbox()];
    await w.allow(email);
    await b.begin();
    w.human = false;
    expect(await b.page("/code", { email })).toEqual({ ok: false, reason: "human" });
    w.human = true;
    for (let i = 0; i < 10; i++) expect((await b.page("/code", { email, human: "ok" })).ok).toBe(true);
    expect(await b.page("/code", { email, human: "ok" })).toEqual({ ok: false, reason: "wait" });
    expect(w.mail).toHaveLength(10);
    w.now += 3_600_000;
    await b.begin();
    expect((await b.page("/code", { email, human: "ok" })).ok).toBe(true);
  });
});

describe("odzyskiwanie", () => {
  test("ACC-07 dostęp wraca po 72 godzinach, z przypomnieniami, a stare składniki i urządzenia przestają działać", async () => {
    const [old, b, email] = [await browser(), await browser(), mailbox()];
    const { auth, codes } = await old.signUp(email);
    await b.begin();
    await b.mailCode(email);
    const { ready } = (await b.page("/reset")).data;
    expect(ready).toBe(w.now + RESET_MS);
    expect((await old.api("/me")).data.reset).toBe(ready);
    const cron = new Auth(w.config);
    for (let d = 1; d <= 2; d++) { w.now += DAY; w.mail.length = 0; await cron.remind(); await cron.remind(); expect(w.mail.map((m) => m.to)).toEqual([email]); }
    await b.begin();
    expect((await b.mailCode(email)).data.next).toBe("second");
    w.now += DAY;
    await b.begin();
    expect((await b.mailCode(email)).data.next).toBe("setup");
    const a = new Authenticator();
    expect((await b.page("/setup/passkey", { passkey: await a.create((await b.page("/setup/passkey/options")).data, LOGIN) })).ok).toBe(true);
    await b.enter(await b.page("/setup/saved"));
    expect((await old.api("/me")).reason).toBe("wiped");
    expect(w.kicked).toHaveLength(1);
    const c = await browser();
    await c.begin();
    expect((await c.page("/passkey", { passkey: await auth.get((await c.page("/passkey/options")).data, LOGIN) })).reason).toBe("key");
    await c.mailCode(email);
    expect((await c.page("/factor", { code: codes[1] })).reason).toBe("factor");
  });

  test("ACC-07 zatrzymać je może tylko ktoś z drugim składnikiem", async () => {
    const [b, thief, email] = [await browser(), await browser(), mailbox()];
    const { auth } = await b.signUp(email);
    await thief.begin();
    await thief.mailCode(email);
    await thief.page("/reset");
    w.now += 6 * 60_000;
    expect(await b.api("/reset/stop")).toEqual({ ok: false, reason: "confirm" });
    await b.api("/confirm", { passkey: await auth.get((await b.api("/confirm/options")).data, APP) });
    expect((await b.api("/reset/stop")).ok).toBe(true);
    w.now += RESET_MS;
    await thief.begin();
    expect((await thief.mailCode(email)).data.next).toBe("second");
  });
});

describe("sesja", () => {
  test("SAFE-05 samo ciasteczko nie wystarcza; podpis innego klucza, innej treści, innego adresu i stary są odrzucane", async () => {
    const [b, thief] = [await browser(), await browser()];
    await b.signUp(mailbox());
    thief.cookie = b.cookie;
    expect((await thief.api("/me")).reason).toBe("session");
    const no = async (over: Record<string, string>, data = {}) => expect((await b.raw("/me", data, over)).status).toBe(401);
    await no({ "x-todo-proof": "" });
    await no({ "x-todo-proof": await b.proof("/logout", "{}") });
    await no({ "x-todo-proof": await b.proof("/me", '{"a":1}') });
    await no({ cookie: "" });
    const old = await b.proof("/me", "{}");
    expect((await b.raw("/me", {}, { "x-todo-proof": old })).status).toBe(200);
    w.now += 5 * 60_000;
    await no({ "x-todo-proof": old });
    w.now -= 6 * 60_000;
    await no({ "x-todo-proof": old }); // znacznik „z przyszłości”
  });

  test("SAFE-05 ciasteczko jest przypisane do jednego adresu i niewidoczne dla skryptów", async () => {
    const b = await browser();
    await b.begin();
    const email = mailbox();
    await w.allow(email);
    await b.mailCode(email);
    await b.page("/setup/passkey", { passkey: await new Authenticator().create((await b.page("/setup/passkey/options")).data, LOGIN) });
    const to = (await b.page("/setup/saved")).data.to as string;
    expect(to.startsWith(`${APP}/#login=`)).toBe(true);
    const r = await b.raw("/session", { code: to.split("=")[1] });
    expect(r.headers.get("set-cookie")).toMatch(/^__Host-todo=[\w-]{43}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=\d+$/);
  });

  test("ACC-21 przechwycony adres powrotu nie loguje: potrzebny jest klucz urządzenia, a kod działa raz i 60 s", async () => {
    const [b, thief, email] = [await browser(), await browser(), mailbox()];
    const { auth } = await b.signUp(email);
    const step = async () => { await b.begin(); return b.page("/passkey", { passkey: await auth.get((await b.page("/passkey/options")).data, LOGIN) }); };
    const s = await step();
    expect((await thief.enter(s)).reason).toBe("flow");
    expect((await b.enter(s)).ok).toBe(true);
    expect((await b.enter(s)).reason).toBe("flow");
    const late = await step();
    w.now += 60_000;
    expect((await b.enter(late)).reason).toBe("flow");
  });

  test("ACC-09 ACC-10 sesja trwa, dopóki jest używana; cudze urządzenie najwyżej 12 godzin", async () => {
    const [b, c, email] = [await browser(), await browser(), mailbox()];
    const { auth } = await b.signUp(email);
    for (let i = 0; i < 3; i++) { w.now += IDLE_MS - 1000; expect((await b.api("/me")).ok).toBe(true); }
    await c.begin(true);
    const r = await c.raw("/session", { code: (await c.page("/passkey", { passkey: await auth.get((await c.page("/passkey/options")).data, LOGIN) })).data.to.split("=")[1] });
    expect(r.headers.get("set-cookie")).not.toContain("Max-Age");
    w.now += SHARED_MS - 1000;
    expect((await c.api("/me")).ok).toBe(true);
    w.now += 1000;
    expect((await c.api("/me")).reason).toBe("session");
    w.now += IDLE_MS;
    expect((await b.api("/me")).reason).toBe("session");
  });

  test("ACC-03 znane urządzenie po kodzie z e-maila nie pyta o drugi składnik, wylogowane pyta", async () => {
    const [b, email] = [await browser(), mailbox()];
    await b.signUp(email);
    await b.begin();
    expect((await b.mailCode(email)).data.next).toBe("app");
    await b.api("/logout");
    expect(b.cookie).toBe("__Host-todo=");
    await b.begin();
    expect((await b.mailCode(email)).data.next).toBe("second");
  });

  test("ACC-08 wylogowanie innego urządzenia działa od razu, także na stałym połączeniu; cudzego nie da się wylogować", async () => {
    const [b, c, other, email] = [await browser(), await browser(undefined, "Mozilla/5.0 (Macintosh) Chrome/1"), await browser(), mailbox()];
    const { auth } = await b.signUp(email);
    await other.signUp(mailbox());
    await c.begin();
    await c.enter(await c.page("/passkey", { passkey: await auth.get((await c.page("/passkey/options")).data, LOGIN) }));
    const me = (await b.api("/me")).data;
    const dev = me.devices.find((d: { name: string }) => d.name === "Mac, Chrome").dev;
    const live = await w.call(`${API}/live?proof=${encodeURIComponent(await c.proof("/live", "", "GET"))}`, { headers: { origin: APP, cookie: c.cookie, upgrade: "websocket" } });
    const ws = live.webSocket!;
    ws.accept();
    const closed = new Promise<number>((r) => ws.addEventListener("close", (e) => r(e.code)));
    await other.api("/logout", { dev });
    expect((await c.api("/me")).ok).toBe(true);
    await b.api("/logout", { dev });
    expect(await closed).toBe(4001);
    expect((await c.api("/me")).reason).toBe("wiped");
    expect((await b.api("/me")).ok).toBe(true);
  });
});

describe("zdalne wylogowanie", () => {
  test("ACC-08 ACC-11 urządzenie ma się wyczyścić tylko po zdalnym wylogowaniu, nie po wygaśnięciu", async () => {
    const [b, c, email] = [await browser(), await browser(), mailbox()];
    const { auth } = await b.signUp(email);
    await c.begin();
    await c.enter(await c.page("/passkey", { passkey: await auth.get((await c.page("/passkey/options")).data, LOGIN) }));
    await b.api("/logout", { dev: "others" });
    expect((await c.api("/sync", { epoch: 0, v: 0, sentAt: 0, changes: [] })).reason).toBe("wiped");
    w.now += IDLE_MS + 1;
    await new Auth(w.config).clean();
    expect((await b.api("/me")).reason).toBe("session"); // wygasła sama: zadania i kolejka zostają
    expect((await c.api("/me")).reason).toBe("wiped"); // laptop włączony po miesiącach nadal się wyczyści
  });
});

describe("zmiany zabezpieczeń", () => {
  test("ACC-13 ACC-14 każda ważna zmiana wymaga świeżego potwierdzenia i wysyła e-mail", async () => {
    const [b, email] = [await browser(), mailbox()];
    const { auth, codes } = await b.signUp(email);
    w.now += 6 * 60_000;
    for (const p of ["/passkey/options", "/passkey", "/passkey/remove", "/totp/start", "/totp", "/totp/remove", "/recovery", "/reset/stop", "/email/start", "/email"]) expect((await b.api(p)).reason, p).toBe("confirm");
    await b.api("/confirm", { passkey: await auth.get((await b.api("/confirm/options")).data, APP) });
    w.mail.length = 0;
    const fresh = (await b.api("/recovery")).data;
    expect(fresh).toHaveLength(10);
    expect(w.mail.map((m) => m.to)).toEqual([email]);
    w.now += 6 * 60_000;
    expect((await b.api("/confirm", { code: codes[0] })).reason).toBe("factor");
    expect((await b.api("/confirm", { code: fresh[0] })).ok).toBe(true);
  });

  test("ACC-13 powtórzona odpowiedź klucza dostępu nie potwierdza drugi raz, także bez licznika użyć", async () => {
    const b = await browser();
    const { auth } = await b.signUp(mailbox());
    w.now += 6 * 60_000;
    const answer = await auth.get((await b.api("/confirm/options")).data, APP);
    expect((await b.api("/confirm", { passkey: answer })).ok).toBe(true);
    w.now += 6 * 60_000;
    expect((await b.api("/confirm", { passkey: answer })).reason).toBe("key");
    expect((await b.api("/recovery")).reason).toBe("confirm");
  });

  test("ACC-03 nie da się usunąć ostatniego drugiego składnika", async () => {
    const b = await browser();
    const { auth } = await b.signUp(mailbox());
    expect((await b.api("/passkey/remove", { id: auth.id })).reason).toBe("last-factor");
    const second = new Authenticator();
    expect((await b.api("/passkey", { passkey: await second.create((await b.api("/passkey/options")).data, APP) })).ok).toBe(true);
    const both = await Promise.all([auth.id, second.id].map((id) => b.api("/passkey/remove", { id })));
    expect(both.filter((r) => r.ok)).toHaveLength(1);
  });

  test("ACC-18 zmiana adresu: kod na nowy, wiadomość na stary, cofnięcie do 7 dni wylogowuje wszystkich", async () => {
    const [b, email, next] = [await browser(), mailbox(), mailbox()];
    await b.signUp(email);
    await b.api("/email/start", { email: next });
    expect(w.mail.at(-1)?.to).toBe(next);
    expect((await b.api("/email", { code: w.lastCode() })).ok).toBe(true);
    const old = w.mail.find((m) => m.to === email && m.text.includes("#cofnij="))!;
    const token = /#cofnij=([\w-]+)/.exec(old.text)![1];
    expect((await b.api("/me")).data.email).toBe(next);
    expect((await b.page("/email/undo", { token })).ok).toBe(true);
    expect((await b.page("/email/undo", { token })).ok).toBe(false);
    expect((await b.api("/me")).reason).toBe("wiped");
    await b.begin();
    expect((await b.mailCode(email)).data.next).toBe("second");
  });

  test("ACC-18 cofnięcie zmiany adresu usuwa klucz, który złodziej dodał po niej, ale nie klucz właściciela", async () => {
    const [b, email, thief] = [await browser(), mailbox(), new Authenticator()];
    const { auth } = await b.signUp(email);
    w.now += 1000;
    await b.api("/email/start", { email: mailbox() });
    await b.api("/email", { code: w.lastCode() });
    const token = /#cofnij=([\w-]+)/.exec(w.mail.find((m) => m.to === email && m.text.includes("#cofnij="))!.text)![1];
    w.now += 1000;
    expect((await b.api("/passkey", { passkey: await thief.create((await b.api("/passkey/options")).data, APP) })).ok).toBe(true);
    expect((await b.page("/email/undo", { token })).ok).toBe(true);
    const c = await browser();
    await c.begin();
    expect((await c.page("/passkey", { passkey: await thief.get((await c.page("/passkey/options")).data, LOGIN) })).ok).toBe(false);
    expect((await c.page("/passkey", { passkey: await auth.get((await c.page("/passkey/options")).data, LOGIN) })).ok).toBe(true);
  });

  test("ACC-05 ACC-18 zajęty adres dostaje tę samą odpowiedź i nie da się go przejąć", async () => {
    const [b, other] = [await browser(), mailbox()];
    await (await browser()).signUp(other);
    await b.signUp(mailbox());
    w.mail.length = 0;
    expect((await b.api("/email/start", { email: other })).ok).toBe(true);
    expect(w.mail).toHaveLength(0);
    expect((await b.api("/email", { code: "000000" })).reason).toBe("code");
  });
});

describe("dane i adresy", () => {
  test("ACC-06 SAFE-08 baza nie zawiera kodów, tokenów ani sekretów w czytelnej postaci", async () => {
    const [b, email] = [await browser(), mailbox()];
    const { codes } = await b.signUp(email);
    const s = (await b.api("/totp/start")).data;
    await b.api("/totp", { keep: s.keep, code: totp(s.secret, w.now) });
    await b.begin();
    await b.page("/code", { email, human: "ok" });
    let dump = "";
    for (const t of ["flows", "totp", "recovery", "sessions", "events", "limits"]) dump += JSON.stringify((await env.DB.prepare(`SELECT * FROM ${t}`).all()).results);
    for (const secret of [...codes, ...codes.map((c) => c.replace("-", "")), s.secret, b.cookie.split("=")[1]!, b.flow, `"${w.lastCode()}"`]) expect(dump.includes(secret)).toBe(false);
    expect(dump).not.toContain("1.1.1.1");
  });

  test("SAFE-01 cudzego konta nie da się wskazać w żądaniu", async () => {
    const [a, b] = [await browser(), await browser()];
    await a.signUp(mailbox());
    await b.signUp(mailbox());
    const ids = (await env.DB.prepare("SELECT id FROM users ORDER BY created").all<{ id: string }>()).results.map((r) => r.id);
    const mine = await b.api("/me");
    for (const id of ids) {
      expect(await b.api("/me", { user: id, account: id })).toEqual(mine);
      expect((await b.api("/sync", { epoch: 0, v: 0, sentAt: 0, changes: [], account: id })).reason).toBe("request");
    }
  });

  test("SAFE-04 każdy adres przyjmuje tylko swoje strony i swoje ścieżki", async () => {
    const b = await browser();
    await b.signUp(mailbox());
    const post = (url: string, origin: string) => w.call(url, { method: "POST", body: "{}", headers: { origin, cookie: b.cookie } });
    expect((await post(`${API}/me`, "https://maksymilian.sleziak.com")).status).toBe(403);
    expect((await post(`${API}/me`, LOGIN)).status).toBe(403);
    expect((await post(`${LOGIN}/api/code`, APP)).status).toBe(403);
    expect((await post(`${LOGIN}/me`, LOGIN)).status).toBe(404);
    expect((await post(`${API}/api/code`, APP)).status).toBe(401);
    expect((await post("https://todo.workers.dev/me", APP)).status).toBe(404);
    for (const p of ["constructor", "__proto__", "toString"]) expect((await b.raw(`/${p}`)).status).toBe(404);
  });

  test("SAFE-07 za duże i uszkodzone żądanie jest odrzucane", async () => {
    const b = await browser();
    expect((await w.call(`${LOGIN}/api/code`, { method: "POST", body: "x".repeat(40_000), headers: { origin: LOGIN } })).status).toBe(413);
    expect((await w.call(`${LOGIN}/api/code`, { method: "POST", body: "[1]", headers: { origin: LOGIN } })).status).toBe(400);
    expect((await b.page("/code", { flow: { a: 1 } })).reason).toBe("flow");
  });

  test("SAFE-05 bez sekretów serwer jest zamknięty", async () => {
    expect((await SELF.fetch(`${API}/me`, { method: "POST" })).status).toBe(503);
  });
});
