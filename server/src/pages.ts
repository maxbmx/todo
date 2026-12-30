/** Pliki aplikacji i strony logowania. Każdy adres widzi tylko swoją stronę, z własnymi zasadami bezpieczeństwa (SAFE-03, SAFE-04). */
const COMMON: Record<string, string> = {
  "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "x-frame-options": "DENY", "cross-origin-opener-policy": "same-origin", "cross-origin-resource-policy": "same-origin",
  "strict-transport-security": "max-age=63072000; includeSubDomains",
};

export async function page(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  const app = url.origin === env.APP_ORIGIN;
  const login = url.origin === env.LOGIN_ORIGIN;
  if ((!app && !login) || (login && url.pathname.startsWith("/api/"))) return null;
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
  const main = app ? "/index.html" : "/login.html";
  const path = url.pathname === "/" ? main : url.pathname;
  // Druga strona i praca offline nie należą do tego adresu.
  const foreign = path.endsWith(".html") ? path !== main : login && /^\/(sw|boot)\.js$|\.webmanifest$/.test(path);
  const r = foreign ? new Response(null, { status: 404 }) : await env.ASSETS.fetch(new Request(new URL(path, url), { method: request.method, headers: request.headers }));
  const headers = new Headers(r.headers);
  for (const [k, v] of Object.entries(COMMON)) headers.set(k, v);
  const ws = env.API_ORIGIN.replace(/^http/, "ws");
  headers.set("content-security-policy", app
    ? `default-src 'self'; script-src 'self'; connect-src 'self' ${env.API_ORIGIN} ${ws}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`
    : "default-src 'none'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  headers.set("permissions-policy", `camera=(), microphone=(), geolocation=(), payment=(), publickey-credentials-get=(self), publickey-credentials-create=(self)`);
  if (/^\/assets\//.test(path) && r.ok) headers.set("cache-control", "public, max-age=31536000, immutable");
  // `no-transform`: Cloudflare nie dokleja do strony własnych skryptów, np. statystyk (SAFE-03).
  else headers.set("cache-control", "no-cache, no-transform");
  return new Response(r.body, { status: r.status, headers });
}
