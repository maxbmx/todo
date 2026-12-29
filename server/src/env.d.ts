declare namespace Cloudflare {
  interface Env {
    ACCOUNT: DurableObjectNamespace<import("./account").AccountBase>;
    DB: D1Database;
    /** Adresy z SAFE-04, np. https://login.todo.sleziak.com. */
    LOGIN_ORIGIN: string;
    APP_ORIGIN: string;
    API_ORIGIN: string;
    RP_ID: string;
    /** Sekrety; bez nich serwer nie przyjmuje żadnych żądań. */
    PEPPER?: string;
    MASTER_KEY?: string;
    TURNSTILE_SECRET?: string;

  }
}
type Env = Cloudflare.Env;
