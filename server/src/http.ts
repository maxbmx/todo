/** Adresy serwera. Konto i urządzenie wynikają wyłącznie z sesji (SAFE-01). */
import { Auth, Refused, type Config, type Session, type Visitor } from "./auth";
import { deviceKey, nonce, signed } from "./crypto";
import { REQUEST_BYTES } from "./limits";

const SMALL = 32_000;
const COOKIE = "__Host-todo";
const BASE = { "cache-control": "no-store", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; frame-ancestors 'none'", "referrer-policy": "no-referrer", "strict-transport-security": "max-age=63072000; includeSubDomains", "x-todo": "1" };
type Body = Record<string, unknown>;
type Extra = Record<string, string>;

const json = (data: unknown, status = 200, extra: Extra = {}) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", ...BASE, ...extra } });
const STATUS: Partial<Record<Refused["reason"], number>> = { session: 401, wiped: 401, confirm: 403, wait: 429, tries: 429 };

/** Czyta treść najwyżej do limitu, także gdy nagłówek z długością kłamie albo go nie ma. */
async function read(request: Request, max: number): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > max) return null;
  let size = 0;
  const parts: Uint8Array[] = [];
  for await (const part of request.body ?? []) {
    size += part.byteLength;
    if (size > max) return null;
    parts.push(part);
  }
  return new Blob(parts).text();
}
function parse(body: string): Body {
  try {
    const v: unknown = JSON.parse(body || "{}");
    if (typeof v === "object" && v && !Array.isArray(v)) return v as Body;
  } catch { /* niżej */ }
  throw new Refused("request");
}

/** Nazwa do listy urządzeń, np. „iPhone, Safari”. Nie służy do żadnej decyzji. */
export function deviceName(ua: string): string {
  const pick = (list: [RegExp, string][]) => list.find(([r]) => r.test(ua))?.[1];
  const os = pick([[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Macintosh/, "Mac"], [/Windows/, "Windows"], [/Linux/, "Linux"]]) ?? "Nieznane urządzenie";
  const app = pick([[/Edg/, "Edge"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]);
  return app ? `${os}, ${app}` : os;
}
/** Limity liczą sieć, a nie pojedynczy adres IPv6: jeden dostawca daje każdemu miliardy adresów (blok /64). */
export function network(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head = "", tail] = ip.toLowerCase().split("::");
  const a = head ? head.split(":") : [];
  const b = tail ? tail.split(":") : [];
  const all = tail === undefined ? a : [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return `${all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}
const visitor = (r: Request): Visitor => ({ ip: network(r.headers.get("cf-connecting-ip") ?? ""), country: String(r.cf?.country ?? ""), name: deviceName(r.headers.get("user-agent") ?? "") });

export async function handle(request: Request, env: Env, config: Config): Promise<Response> {
  const url = new URL(request.url);
  const auth = new Auth(config);
  const api = url.origin === env.API_ORIGIN;
  const extra: Extra = api ? { "access-control-allow-origin": env.APP_ORIGIN, "access-control-allow-credentials": "true", "access-control-expose-headers": "x-todo-nonce, x-todo", vary: "origin", "x-todo-nonce": await nonce(config.pepper, config.now()) } : {};
  try {
    if (url.origin === env.LOGIN_ORIGIN) return await login(request, url, env, auth);
    if (!api) return json({ ok: false, reason: "path" }, 404);
    // Przeglądarka dodaje Origin sama; żądanie z innej strony nie dostaje nawet odpowiedzi do odczytu.
    if (request.headers.get("origin") !== env.APP_ORIGIN) return json({ ok: false, reason: "origin" }, 403);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...BASE, ...extra, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type, x-todo-proof", "access-control-max-age": "7200" } });
    return await account(request, url, auth, config, extra);
  } catch (e) {
    if (e instanceof Refused) return json({ ok: false, reason: e.reason, ...(e.left !== undefined && { left: e.left }) }, STATUS[e.reason] ?? 400, extra);
    console.error("błąd serwera", url.pathname, e instanceof Error ? e.name : ""); // bez treści i bez opisu błędu (SAFE-08)
    return json({ ok: false, reason: "server" }, 500, extra);
  }
}

/** Strona logowania. Nie ma ciasteczek: całe logowanie trzyma jeden losowy numer. */
async function login(request: Request, url: URL, env: Env, auth: Auth): Promise<Response> {
  if (request.method !== "POST" || !url.pathname.startsWith("/api/")) return json({ ok: false, reason: "path" }, 404);
  if (request.headers.get("origin") !== env.LOGIN_ORIGIN) return json({ ok: false, reason: "origin" }, 403);
  const text = await read(request, SMALL);
  if (text === null) return json({ ok: false, reason: "size" }, 413);
  const b = parse(text);
  const f = b.flow;
  const routes: Record<string, () => Promise<unknown>> = {
    "/api/shared": () => auth.setShared(f, b.shared),
    "/api/code": async () => void (await auth.sendCode(f, b.email, b.human, visitor(request))),
    "/api/code/check": () => auth.checkCode(f, b.code),
    "/api/passkey/options": () => auth.passkeyOptions(f),
    "/api/passkey": () => auth.passkeyLogin(f, b.passkey),
    "/api/factor": () => auth.codeLogin(f, b.code),
    "/api/reset": () => auth.startReset(f),
    "/api/setup/passkey/options": () => auth.setupPasskeyOptions(f),
    "/api/setup/passkey": () => auth.setupPasskey(f, b.passkey),
    "/api/setup/totp/start": () => auth.setupTotpStart(f),
    "/api/setup/totp": () => auth.setupTotp(f, b.code),
    "/api/setup/saved": () => auth.codesSaved(f),
    "/api/email/undo": () => auth.emailUndo(b.token),
  };
  const route = Object.hasOwn(routes, url.pathname) ? routes[url.pathname] : undefined;
  if (!route) return json({ ok: false, reason: "path" }, 404);
  return json({ ok: true, data: (await route()) ?? null });
}

/** API aplikacji: poza początkiem logowania wszystko wymaga ciasteczka i podpisu klucza urządzenia. */
async function account(request: Request, url: URL, auth: Auth, config: Config, extra: Extra): Promise<Response> {
  const { pathname: path } = url;
  const method = request.method;
  const done = (data: unknown = null, more: Extra = {}) => json({ ok: true, data }, 200, { ...extra, ...more });
  if (path === "/nonce" && method === "GET") return done();
  if (method !== "POST" && !(path === "/live" && method === "GET")) return json({ ok: false, reason: "path" }, 404, extra);

  const text = method === "GET" ? "" : await read(request, path === "/sync" ? REQUEST_BYTES : SMALL);
  if (text === null) return json({ ok: false, reason: "size" }, 413, extra);
  // Stałe połączenie nie może mieć własnych nagłówków, więc podpis jest w adresie.
  const proof = path === "/live" ? url.searchParams.get("proof") : request.headers.get("x-todo-proof");
  const signedUrl = `${url.origin}${path}`;

  if (path === "/begin") {
    const b = parse(text);
    const key = deviceKey(b.key);
    if (!key || !(await signed(config.pepper, key, proof, method, signedUrl, text, config.now()))) throw new Refused("session");
    return done(await auth.begin(key, visitor(request)));
  }
  if (path === "/session") {
    const s = await auth.exchange(parse(text).code, proof, signedUrl, text, visitor(request));
    return done({ account: s.account, email: s.email, shared: s.shared }, { "set-cookie": `${COOKIE}=${s.cookie}; Path=/; Secure; HttpOnly; SameSite=Strict${s.shared ? "" : "; Max-Age=34560000"}` });
  }

  const cookie = /(?:^|;\s*)__Host-todo=([\w-]+)/.exec(request.headers.get("cookie") ?? "")?.[1] ?? null;
  const s: Session = await auth.session(cookie, proof, method, signedUrl, text);
  const base = config.base(s.user);
  if (path === "/sync") return json(await base.sync(s.dev, text), 200, extra);
  if (path === "/live") {
    if (request.headers.get("upgrade") !== "websocket") return json({ ok: false, reason: "path" }, 404, extra);
    return base.fetch("https://account/live", { headers: { upgrade: "websocket", "x-todo-device": s.dev } });
  }
  const b = parse(text);
  const routes: Record<string, () => Promise<unknown>> = {
    "/me": () => auth.me(s),
    "/logout": () => auth.logout(s, b.dev),
    "/confirm/options": () => auth.confirmOptions(s),
    "/confirm": () => auth.confirm(s, b),
    "/passkey/options": () => auth.addPasskeyOptions(s),
    "/passkey": () => auth.addPasskey(s, b.passkey),
    "/passkey/remove": () => auth.removePasskey(s, b.id),
    "/totp/start": () => auth.totpStart(s),
    "/totp": () => auth.totpSave(s, b.keep, b.code),
    "/totp/remove": () => auth.totpRemove(s),
    "/recovery": () => auth.renewRecovery(s),
    "/reset/stop": () => auth.stopReset(s),
    "/email/start": () => auth.emailStart(s, b.email),
    "/email": () => auth.emailSave(s, b.code),
  };
  const route = Object.hasOwn(routes, path) ? routes[path] : undefined;
  if (!route) return json({ ok: false, reason: "path" }, 404, extra);
  const gone = path === "/logout" && (b.dev === undefined || b.dev === s.dev);
  return done((await route()) ?? null, gone ? { "set-cookie": `${COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0` } : {});
}
