/** Praca w tle całego serwera, raz na godzinę. Sprzątanie i kopię konta robi samo konto (account.ts). */
import { Auth, type Config } from "./auth";
import { backupAuth, drill, pruneBackups, runRestores } from "./backup";
import { encrypt } from "./crypto";

export async function hourly(env: Env, config: Config, now: Date): Promise<void> {
  const auth = new Auth(config);
  const jobs: [string, () => Promise<string | null | void>][] = [["przypomnienia", () => auth.remind()], ["sprzątanie", () => auth.clean()]];
  const owner = env.OWNER_EMAIL?.trim().toLowerCase();
  if (owner) jobs.push(["dostęp właściciela", async () => void (await env.DB.prepare("INSERT OR IGNORE INTO allowed VALUES (?)").bind(owner).run())]);
  if (env.BACKUPS) {
    jobs.push(["odtworzenie z kopii", () => runRestores(env, config.base)]);
    if (now.getUTCHours() === 2) {
      jobs.push(["kopia logowania", () => backupAuth(env, now.getTime(), (s) => encrypt(config.key, s, "auth-backup"))], ["stare kopie", () => pruneBackups(env, now.getTime())]);
      if (now.getUTCDay() === 1) jobs.push(["próba odtworzenia", () => drill(env, config.base)]);
    }
  }
  const found: string[] = [];
  for (const [name, job] of jobs) {
    const problem = await job().catch((e: unknown) => (e instanceof Error ? e.name : "błąd"));
    if (problem) found.push(`${name}: ${problem}`);
  }
  const { results } = await env.DB.prepare("DELETE FROM problems RETURNING name, problem").all<{ name: string; problem: string }>();
  for (const [text, n] of Map.groupBy(results, (r) => `${r.name}: ${r.problem}`)) found.push(`${text} (${n.length}×)`);
  if (!found.length) return;
  // Alarm do właściciela: nazwa zadania i rodzaj błędu, bez danych użytkowników (SAFE-12).
  console.error("praca w tle", ...found);
  if (owner) await config.send({ to: owner, subject: "Todo: coś nie wyszło na serwerze", text: `${found.join("\n")}\n\nSzczegóły są w dzienniku serwera w Cloudflare.` });
}
