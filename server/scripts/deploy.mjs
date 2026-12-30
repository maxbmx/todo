#!/usr/bin/env node
/*
 * Wdrożenie na Cloudflare: zakłada to, czego brakuje (baza i kopie w UE, Turnstile, wysyłka e-maili), buduje, wdraża i sprawdza.
 * Adresy, DNS i certyfikaty zakłada sam wrangler z „routes”. Gdy sprawdzenie się nie uda, wraca poprzednia wersja (SAFE-11).
 * Wymaga: CLOUDFLARE_API_TOKEN, MASTER_KEY, OWNER_EMAIL. Opis: server/README.md.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { missing, parseJsonc, plan, sendingMissing } from "./deploy-lib.mjs";

const dir = join(import.meta.dirname, "..");
const root = join(dir, "..");
const env = process.env;
const API = env.CLOUDFLARE_API ?? "https://api.cloudflare.com/client/v4";
const say = (s) => console.log(`— ${s}`);
const fail = (s) => { console.error(`✗ ${s}`); process.exit(1); };

const lack = missing(env);
if (lack.length) fail(lack.join("\n✗ "));

async function api(path, { method = "GET", body, headers = {}, ok404 = false, ok409 = false } = {}) {
  const r = await fetch(API + path, { method, headers: { authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, "content-type": "application/json", ...headers }, body: body && JSON.stringify(body) });
  if ((ok404 && r.status === 404) || (ok409 && r.status === 409)) return null; // 409: już jest
  const a = await r.json().catch(() => ({}));
  if (!r.ok || !a.success) fail(`Cloudflare odmówił: ${method} ${path.replace(/[0-9a-f]{32}/g, "…")} (${r.status}): ${(a.errors ?? []).map((e) => e.message).join("; ") || "brak opisu"}. Sprawdź uprawnienia tokenu w server/README.md.`);
  return a.result;
}
// Obcy kod z npm (Vite i wtyczki) nie dostaje tokenu ani klucza głównego (SAFE-10).
const { CLOUDFLARE_API_TOKEN: _token, MASTER_KEY: _key, RESEND_KEY: _resend, OWNER_EMAIL: _owner, ...clean } = env;
const run = (cmd, args, extra = {}) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", ...extra, env: { ...clean, WRANGLER_SEND_METRICS: "false", CI: "1", ...extra.env } });
  return r.status === 0;
};
const wrangler = (...args) => run(join(dir, "node_modules/.bin/wrangler"), args, { cwd: dir, env: { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: env.CLOUDFLARE_API_TOKEN } });

const base = parseJsonc(readFileSync(join(dir, "wrangler.jsonc"), "utf8"));
const host = base.vars.RP_ID;
const zoneName = host.split(".").slice(-2).join(".");
const zone = (await api(`/zones?name=${zoneName}`))[0] ?? fail(`token nie widzi domeny ${zoneName}`);
const account = zone.account.id;

const dbs = await api(`/accounts/${account}/d1/database?name=todo`);
let db = dbs.find((d) => d.name === "todo");
if (!db) {
  say("zakładam bazę logowania w UE");
  db = await api(`/accounts/${account}/d1/database`, { method: "POST", body: { name: "todo", jurisdiction: "eu" } });
}
const eu = { "cf-r2-jurisdiction": "eu" };
if (!(await api(`/accounts/${account}/r2/buckets/todo-backups`, { headers: eu, ok404: true }))) {
  say("zakładam miejsce na kopie zapasowe w UE");
  await api(`/accounts/${account}/r2/buckets`, { method: "POST", headers: eu, body: { name: "todo-backups" } });
}
const login = new URL(base.vars.LOGIN_ORIGIN).hostname;
let widget = (await api(`/accounts/${account}/challenges/widgets?per_page=100`)).find((w) => w.name === "todo");
if (!widget) {
  say("zakładam Turnstile dla strony logowania");
  widget = await api(`/accounts/${account}/challenges/widgets`, { method: "POST", body: { name: "todo", domains: [login], mode: "managed" } });
} else widget = await api(`/accounts/${account}/challenges/widgets/${widget.sitekey}`);
if (sendingMissing(await api(`/zones/${zone.id}/email/sending/subdomains`), host)) {
  say(`włączam wysyłkę e-maili z ${host}`);
  await api(`/zones/${zone.id}/email/sending/subdomains`, { method: "POST", body: { name: host }, ok409: true });
}

const known = await api(`/accounts/${account}/workers/scripts/${base.name}/secrets`, { ok404: true });
const first = known === null;
const config = join(dir, "wrangler.production.json");
writeFileSync(config, JSON.stringify(plan(base, db.uuid), null, 2));

say("buduję aplikację i stronę logowania");
if (!run("npx", ["vite", "build"], { cwd: root, env: { VITE_API_ORIGIN: base.vars.API_ORIGIN, VITE_APP_ORIGIN: base.vars.APP_ORIGIN, VITE_TURNSTILE_KEY: widget.sitekey } })) fail("budowanie nie wyszło");
if (!wrangler("d1", "migrations", "apply", "DB", "--remote", "--config", config)) fail("zmiana struktury bazy nie wyszła; działa poprzednia wersja");

// Sekrety z pliku tymczasowego, nigdy w poleceniu ani w dzienniku. PEPPER powstaje raz i zostaje w Cloudflare.
const temp = mkdtempSync(join(tmpdir(), "todo-"));
const secrets = { MASTER_KEY: env.MASTER_KEY, OWNER_EMAIL: env.OWNER_EMAIL, TURNSTILE_SECRET: widget.secret };
if (env.RESEND_KEY) secrets.RESEND_KEY = env.RESEND_KEY;
if (!known?.some((s) => s.name === "PEPPER")) secrets.PEPPER = randomBytes(32).toString("base64url");
let done = false;
try {
  writeFileSync(join(temp, "secrets.json"), JSON.stringify(secrets), { mode: 0o600 });
  done = wrangler("deploy", "--config", config, "--secrets-file", join(temp, "secrets.json"));
} finally {
  rmSync(temp, { recursive: true });
}
if (!done) fail("wdrożenie nie wyszło; działa poprzednia wersja");

// Nowy adres potrzebuje chwili na DNS i certyfikat, więc pierwszy raz czekamy dłużej.
say("sprawdzam, czy wszystko odpowiada");
const checks = [
  [`${base.vars.APP_ORIGIN}/`, (r, t) => r.status === 200 && t.includes("<script") && r.headers.has("content-security-policy")],
  [`${base.vars.LOGIN_ORIGIN}/`, (r, t) => r.status === 200 && t.includes("<script")],
  [`${base.vars.API_ORIGIN}/nonce`, (r) => r.status === 200 && r.headers.has("x-todo-nonce")],
];
const answers = async () => {
  for (const [url, good] of checks) {
    const r = await fetch(url, { headers: { origin: base.vars.APP_ORIGIN }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
    if (!r || !good(r, await r.text())) return `${url} (${r?.status ?? "brak odpowiedzi"})`;
  }
  return null;
};
let bad = "";
for (const end = Date.now() + (first ? 900_000 : 90_000); Date.now() < end; await new Promise((r) => setTimeout(r, 5000))) if (!(bad = await answers())) break;
if (bad) {
  if (!first) wrangler("rollback", "--config", config, "--yes", "--message", "sprawdzenie po wdrożeniu nie wyszło");
  fail(`nie odpowiada: ${bad}.${first ? "" : " Przywrócona poprzednia wersja."}`);
}
say(`gotowe: ${base.vars.APP_ORIGIN}`);
