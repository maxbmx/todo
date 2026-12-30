/** Części wdrożenia, które da się sprawdzić bez Cloudflare. */
export const parseJsonc = (s) => JSON.parse(s.replace(/"(?:\\.|[^"\\])*"|\/\/[^\n]*/g, (m) => (m.startsWith("//") ? "" : m)));

/** Czego brakuje w ustawieniach; pusta lista = można wdrażać. */
export function missing(env) {
  const out = [];
  if (!env.CLOUDFLARE_API_TOKEN) out.push("brak CLOUDFLARE_API_TOKEN");
  if (!/^[^\s@]+@[^\s@]+$/.test(env.OWNER_EMAIL ?? "")) out.push("brak OWNER_EMAIL albo to nie jest adres e-mail");
  const keys = (env.MASTER_KEY ?? "").split(",").map((k) => Buffer.from(k.trim(), "base64"));
  if (!env.MASTER_KEY || keys.some((k) => k.length !== 32)) out.push("MASTER_KEY musi mieć 32 bajty w base64 (openssl rand -base64 32)");
  return out;
}

/** Ustawienia produkcyjne: prawdziwa baza i trzy adresy. Bez wymaganych sekretów wrangler nie wdroży. */
export function plan(base, database) {
  return {
    ...base,
    d1_databases: base.d1_databases.map((d) => ({ ...d, database_id: database })),
    routes: ["APP_ORIGIN", "LOGIN_ORIGIN", "API_ORIGIN"].map((k) => ({ pattern: new URL(base.vars[k]).hostname, custom_domain: true })),
    secrets: { required: ["PEPPER", "MASTER_KEY", "TURNSTILE_SECRET", "OWNER_EMAIL"] },
  };
}

/** Czy trzeba założyć wysyłkę e-maili: liczy się samo istnienie domeny, bo drugie założenie kończy się błędem 409. */
export const sendingMissing = (domains, host) => !(domains ?? []).some((d) => d.name === host);
