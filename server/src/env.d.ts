declare namespace Cloudflare {
  interface Env {
    ACCOUNT: DurableObjectNamespace<import("./account").AccountBase>;
    DB: D1Database;
    ASSETS: Fetcher;
    /** Adresy z SAFE-04, np. https://login.todo.sleziak.com. */
    LOGIN_ORIGIN: string;
    APP_ORIGIN: string;
    API_ORIGIN: string;
    RP_ID: string;
    /** Sekrety; bez nich serwer nie przyjmuje żadnych żądań. */
    PEPPER?: string;
    MASTER_KEY?: string;
    TURNSTILE_SECRET?: string;
    RESEND_KEY?: string;
    /** Wysyłka e-maili. */
    EMAIL?: { send(m: { from: { email: string; name: string }; to: string; subject: string; text: string }): Promise<unknown> };
    MAIL_FROM?: string;
    MAIL_FIRST?: string;
    /** Adres właściciela: dostęp przed betą i alarmy (SAFE-12). */
    OWNER_EMAIL?: string;
    BACKUPS?: R2Bucket;

  }
}
type Env = Cloudflare.Env;
