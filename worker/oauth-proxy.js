/**
 * Pośrednik logowania GitHub (Device Flow) dla wersji webowej – Cloudflare Worker.
 * GitHub nie zwraca nagłówków CORS dla /login/device/code i /login/oauth/access_token,
 * więc przeglądarka nie może ich wywołać bezpośrednio. Worker przekazuje WYŁĄCZNIE te dwa
 * zapytania, tylko dla jednego client_id i tylko z adresu aplikacji. Nie zapisuje niczego.
 *
 * Zmienne środowiskowe (wrangler.toml / panel Cloudflare):
 *   CLIENT_ID       – Client ID aplikacji GitHub App
 *   ALLOWED_ORIGIN  – adres aplikacji, np. https://maxbmx.github.io
 */
const PATHS = new Set(["/login/device/code", "/login/oauth/access_token"]);

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") ?? "";
    const cors = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Accept",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    };
    if (origin !== env.ALLOWED_ORIGIN) return new Response("Forbidden", { status: 403 });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    const url = new URL(request.url);
    if (request.method !== "POST" || !PATHS.has(url.pathname)) return new Response("Not found", { status: 404, headers: cors });

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response("Bad request", { status: 400, headers: cors });
    }
    if (body.client_id !== env.CLIENT_ID) return new Response("Forbidden", { status: 403, headers: cors });

    // Przekazujemy tylko znane pola.
    const allowed = ["client_id", "device_code", "grant_type", "scope"];
    const clean = Object.fromEntries(Object.entries(body).filter(([k]) => allowed.includes(k)));
    const upstream = await fetch(`https://github.com${url.pathname}`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "todo-oauth-proxy" },
      body: JSON.stringify(clean),
    });
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  },
};
