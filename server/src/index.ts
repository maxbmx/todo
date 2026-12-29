/** Wejście do serwera. Konto i urządzenie wynikają wyłącznie z sesji (SAFE-01). */
export { AccountBase } from "./account";
import { REQUEST_BYTES } from "./limits";

interface Session {
  account: string;
  dev: string;
}

/** Logowanie dochodzi w T024 i T025. Do tego czasu nikt nie ma sesji, więc serwer odmawia każdemu. */
async function sessionOf(_request: Request, _env: Env): Promise<Session | null> {
  return null;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-todo": "1" } });

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const session = await sessionOf(request, env);
    if (!session) return json({ ok: false, reason: "session" }, 401);
    const account = env.ACCOUNT.jurisdiction("eu").getByName(session.account);
    if (pathname === "/sync" && request.method === "POST") {
      if (Number(request.headers.get("content-length") ?? Infinity) > REQUEST_BYTES) return json({ ok: false, reason: "size" }, 413);
      return json(await account.sync(session.dev, await request.text()));
    }
    if (pathname === "/live") {
      const headers = new Headers(request.headers);
      headers.set("x-todo-device", session.dev);
      return account.fetch(new Request(request, { headers }));
    }
    return json({ ok: false, reason: "path" }, 404);
  },
} satisfies ExportedHandler<Env>;
