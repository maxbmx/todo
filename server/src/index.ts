/** Wejście do serwera. */
import { Auth, type Config } from "./auth";
import { handle } from "./http";
export { AccountBase } from "./account";

/** Brak sekretu, bazy albo wysyłki e-maili zamyka serwer: nigdy nie działa „na próbę” bez zabezpieczeń. */
function configOf(env: Env, ctx: ExecutionContext): Config | null {
  if (!env.PEPPER || !env.MASTER_KEY || !env.TURNSTILE_SECRET) return null;
  const send = null as Config["send"] | null; // dostawca e-maili: T024, przed pierwszym uruchomieniem
  if (!send) return null;
  return {
    db: env.DB, pepper: env.PEPPER, key: env.MASTER_KEY, rpID: env.RP_ID, login: env.LOGIN_ORIGIN, app: env.APP_ORIGIN, send,
    human: (answer, ip) => turnstile(env.TURNSTILE_SECRET!, new URL(env.LOGIN_ORIGIN).hostname, answer, ip),
    later: (work) => ctx.waitUntil(work),
    base: (user) => env.ACCOUNT.jurisdiction("eu").getByName(user),
    now: () => Date.now(),
  };
}

async function turnstile(secret: string, host: string, response: string, remoteip: string): Promise<boolean> {
  if (!response || response.length > 2048) return false;
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret, response, remoteip }) });
  const a = (await r.json()) as { success?: boolean; hostname?: string };
  return a.success === true && a.hostname === host;
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const config = configOf(env, ctx);
    if (!config) return new Response(JSON.stringify({ ok: false, reason: "closed" }), { status: 503, headers: { "content-type": "application/json", "cache-control": "no-store", "x-todo": "1" } });
    return handle(request, env, config);
  },
  async scheduled(_event, env, ctx): Promise<void> {
    const config = configOf(env, ctx);
    if (!config) return;
    const auth = new Auth(config);
    await auth.remind();
    await auth.clean();
  },
} satisfies ExportedHandler<Env>;
