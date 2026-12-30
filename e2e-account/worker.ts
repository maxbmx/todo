/** Prawdziwy serwer do testów w przeglądarce: inna jest tylko poczta (skrzynka w pamięci) i brak Turnstile. Nigdy nie trafia na produkcję. */
import { Auth, type Config } from "../server/src/auth";
import { handle } from "../server/src/http";
import type { Letter } from "../server/src/mail";
import { page } from "../server/src/pages";
export { AccountBase } from "../server/src/account";

const mail: Letter[] = [];
let shift = 0;
const config = (env: Env, ctx: ExecutionContext): Config => ({
  db: env.DB, pepper: "e2e", key: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", rpID: env.RP_ID, login: env.LOGIN_ORIGIN, app: env.APP_ORIGIN,
  send: async (l) => void mail.push(l), human: async () => true, later: (p) => ctx.waitUntil(p), base: (user) => env.ACCOUNT.getByName(user), now: () => Date.now() + shift,
});
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/__test/")) {
      const b = (await request.json()) as { email?: string; shift?: number; sql?: string };
      if (url.pathname === "/__test/allow") await env.DB.batch([env.DB.prepare("INSERT OR IGNORE INTO allowed VALUES (?)").bind(b.email), env.DB.prepare("DELETE FROM limits")]); // wszystkie testy mają jeden adres sieciowy
      if (url.pathname === "/__test/shift") { shift = b.shift!; await new Auth(config(env, ctx)).remind(); }
      if (url.pathname === "/__test/mail") return Response.json(mail.filter((m) => m.to === b.email));
      if (url.pathname === "/__test/init") for (const q of b.sql!.replace(/--.*$/gm, "").split(";")) if (q.trim()) await env.DB.prepare(q.trim()).run();
      return Response.json({ ok: true });
    }
    return (await page(request, env)) ?? handle(request, env, config(env, ctx));
  },
} satisfies ExportedHandler<Env>;
