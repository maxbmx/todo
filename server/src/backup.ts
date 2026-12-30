/** Kopie zapasowe w R2: spakowane i zaszyfrowane kluczem konta, trzymane 35 dni (SAFE-09). */
export const BACKUP_MS = 35 * 86_400_000;
export const backupName = (id: string, now: number): string => `accounts/${id}/${new Date(now).toISOString().slice(0, 10)}`;

const stream = async (data: BodyInit, t: CompressionStream | DecompressionStream) => new Response(new Response(data).body!.pipeThrough(t));
export const pack = async (dump: string): Promise<ArrayBuffer> => (await stream(dump, new CompressionStream("gzip"))).arrayBuffer();
export const unpack = async (data: ArrayBuffer): Promise<string> => (await stream(data, new DecompressionStream("gzip"))).text();

/** Tabele logowania: szyfrowane kluczem głównym, bo są wspólne dla wszystkich. */
const AUTH = ["users", "allowed", "passkeys", "totp", "recovery", "sessions", "resets", "undo_email", "wiped"];
export async function backupAuth(env: Env, now: number, seal: (s: string) => Promise<string>): Promise<void> {
  const out: Record<string, unknown[]> = {};
  for (const t of AUTH) out[t] = (await env.DB.prepare(`SELECT * FROM ${t}`).all()).results;
  await env.BACKUPS!.put(`auth/${new Date(now).toISOString().slice(0, 10)}`, await pack(await seal(JSON.stringify(out))));
}
/** Usuwa kopie starsze niż 35 dni. */
export async function pruneBackups(env: Env, now: number): Promise<void> {
  for (let cursor: string | undefined; ; ) {
    const page = await env.BACKUPS!.list({ cursor });
    const old = page.objects.filter((o) => o.uploaded.getTime() < now - BACKUP_MS).map((o) => o.key);
    if (old.length) await env.BACKUPS!.delete(old);
    if (!page.truncated) return;
    cursor = page.cursor;
  }
}
/** Odtworzenia zlecone przez właściciela. Nie ma do tego adresu w sieci: zlecenie to wiersz w bazie logowania. */
export async function runRestores(env: Env, base: (user: string) => DurableObjectStub<import("./account").AccountBase>): Promise<string | null> {
  const { results } = await env.DB.prepare("SELECT rowid AS id, user, day FROM restores WHERE result IS NULL").all<{ id: number; user: string; day: string }>();
  let failed = 0;
  for (const r of results) {
    const result = await base(r.user).restoreDay(r.day).then((x) => `ok, plików: ${x.files}`, () => (failed++, "nie udało się"));
    await env.DB.prepare("UPDATE restores SET result = ? WHERE rowid = ?").bind(result, r.id).run();
  }
  return failed ? `nieudanych: ${failed}` : null;
}
/** Próba odtworzenia losowego konta w osobnej bazie i porównanie z oryginałem. Zwraca opis problemu albo null. */
export async function drill(env: Env, base: (name: string) => DurableObjectStub<import("./account").AccountBase>): Promise<string | null> {
  const u = await env.DB.prepare("SELECT id FROM users ORDER BY RANDOM() LIMIT 1").first<{ id: string }>();
  if (!u) return null;
  const real = base(u.id);
  await real.maintain(Date.now());
  const before = await real.digest();
  const list = await env.BACKUPS!.list({ prefix: `accounts/${real.id.toString()}/` });
  const last = list.objects.map((o) => o.key).sort().at(-1);
  if (!last) return "brak kopii konta";
  const copy = base(`drill-${crypto.randomUUID()}`);
  try {
    await copy.restore(last);
    const [now, restored] = [await real.digest(), await copy.digest()];
    return now !== before || now === restored ? null : "kopia różni się od konta"; // konto zmieniło się w trakcie: następna próba za tydzień
  } finally {
    await copy.erase().catch(() => undefined);
  }
}
