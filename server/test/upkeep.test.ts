import { env } from "cloudflare:workers";
import { evictDurableObject, runInDurableObject } from "cloudflare:test";
import { describe, expect, test } from "vitest";
import { BACKUP_MS, backupName, drill, pruneBackups, unpack } from "../src/backup";
import { b64, decrypt } from "../src/crypto";
import { hourly } from "../src/hourly";
import { sumOf } from "../../src/sync/wire";
import type { SyncReply } from "../src/account";
import { mailer } from "../src/mail";
import { AccountKey } from "../src/vaultkey";
import { world } from "./auth-helpers";
import { Client, MASTER, open, pair, swap } from "./client";

const DAY = 86_400_000;
const HOUR = 3_600_000;
type Sql = SqlStorage;
const rows = (sql: Sql, q: string, ...v: SqlStorageValue[]) => [...sql.exec(q, ...v)];
const inside = <T>(base: ReturnType<typeof open>, f: (sql: Sql) => T) => runInDurableObject(base, (_, ctx) => f(ctx.storage.sql));

describe("szyfrowanie", () => {
  test("SAFE-02 SAFE-08 w bazie konta i w kopii nie ma treści, nazw plików ani notatek", async () => {
    const { base, a, b } = await pair({ "tajna-nazwa.md": "# Sekretna lista\n\n- [ ] Tajne zadanie\n  poufny opis\n- [ ] Drugie\n" });
    a.save((f) => ({ ...f, "tajna-nazwa.md": f["tajna-nazwa.md"]!.replace("Tajne zadanie", "Tajne A") }));
    await new Promise((r) => setTimeout(r, 5));
    b.save((f) => ({ ...f, "tajna-nazwa.md": f["tajna-nazwa.md"]!.replace("Tajne zadanie", "Tajne B").replace("- [ ] Drugie\n", "") }));
    await a.sync();
    await b.sync();
    const now = Date.now();
    await base.maintain(now);
    const copy = await unpack(await (await env.BACKUPS!.get(backupName(base.id.toString(), now)))!.arrayBuffer());
    const raw = await inside(base, (sql) => {
      const tables = rows(sql, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_cf%' ESCAPE '\\'").map((r) => r.name as string);
      expect(tables).toContain("versions");
      return tables.flatMap((t) => rows(sql, `SELECT * FROM ${t}`).flatMap((r) => Object.values(r).map((v) => (v instanceof ArrayBuffer ? new TextDecoder("latin1").decode(v) : String(v))))).join("|");
    });
    for (const text of [raw, copy, ...copy.match(/[A-Za-z0-9+/]{16,}=*/g)!.map((x) => atob(x))]) expect(text).not.toMatch(/[Tt]ajn|Sekretna|poufny|Drugie/);
  });

  test("SAFE-02 klucz główny da się wymienić: stary otwiera, nowy zapisuje, potem stary jest zbędny", () => {
    const next = b64(crypto.getRandomValues(new Uint8Array(32)));
    const first = AccountKey.create(MASTER);
    const secret = first.seal("treść", "file:1");
    const moved = AccountKey.open(`${next},${MASTER}`, first.wrapped);
    expect(moved.renewed).toBe(true);
    const only = AccountKey.open(next, moved.wrapped);
    expect(only.renewed).toBe(false);
    expect(only.open(secret, "file:1")).toBe("treść");
    expect(() => only.open(secret, "file:2")).toThrow(); // wiersza nie da się podstawić w inne miejsce
    expect(() => AccountKey.open(MASTER, moved.wrapped)).toThrow();
  });
});

describe("kosz i historia", () => {
  test("SYNC-17 serwer opróżnia kosz 30 dni od przyjęcia usunięcia, bez względu na datę w pliku", async () => {
    const { base, a, b } = await pair({ "dom.md": "# Dom\n\n- [ ] Pranie\n    - [ ] Pod\n- [ ] Okna\n- [ ] Kwiaty\n    - [ ] Woda\n", "stara.md": "# Stara\n\n- [ ] Coś\n" });
    a.save((f) => ({
      "inbox.md": f["inbox.md"]!,
      "dom.md": f["dom.md"]!.replace("- [ ] Pranie", "- [-] Pranie ❌ 2001-01-01").replace("- [ ] Woda", "- [-] Woda ❌ 2001-01-01"),
      "stara.md": "---\ndeleted: 2001-01-01\n---\n# Stara\n\n- [-] Coś ❌ 2001-01-01\n",
    }));
    await a.sync();
    const now = Date.now();
    await base.maintain(now + 30 * DAY - HOUR);
    await b.sync();
    expect(b.text["dom.md"]).toContain("Pranie");
    expect(b.text["stara.md"]).toBeDefined();
    await base.maintain(now + 30 * DAY + HOUR);
    await b.sync();
    expect(b.text).toEqual({ "inbox.md": "# Inbox\n", "dom.md": "# Dom\n\n- [ ] Okna\n- [ ] Kwiaty\n" });
  });

  test("SYNC-17 zadanie przywrócone albo usunięte ponownie zaczyna 30 dni od nowa", async () => {
    const { base, a } = await pair();
    a.save(swap("- [ ] Pranie", "- [-] Pranie ❌ 2026-01-01"));
    await a.sync();
    await inside(base, (sql) => void sql.exec("UPDATE changes SET received = received - ?", 40 * DAY));
    a.save(swap("- [-] Pranie ❌ 2026-01-01", "- [ ] Pranie"));
    a.save(swap("- [ ] Pranie", "- [-] Pranie ❌ 2026-01-01"));
    await a.sync();
    await base.maintain(Date.now());
    await a.sync();
    expect(a.text["dom.md"]).toContain("Pranie");
  });

  test("SYNC-17 przywrócenie bez sieci wraca zadaniu życie także po opróżnieniu kosza", async () => {
    const { base, a, b } = await pair();
    a.save(swap("- [ ] Pranie", "- [-] Pranie ❌ 2026-01-01"));
    await a.sync();
    await b.sync();
    await inside(base, (sql) => void sql.exec("UPDATE changes SET received = received - ?", 31 * DAY));
    b.save(swap("- [-] Pranie ❌ 2026-01-01", "- [ ] Pranie"));
    await base.maintain(Date.now());
    await b.sync();
    await a.sync();
    expect(a.text["dom.md"]).toContain("- [ ] Pranie\n");
    expect(b.text).toEqual(a.text);
  });

  test("SYNC-11 historia: doba w całości, tydzień co godzinę, potem raz na dobę, najwyżej 90 dni; konflikty zostają", async () => {
    const { base } = await pair();
    const now = Math.floor(Date.now() / DAY) * DAY + 5 * DAY;
    const put = (sql: Sql, v: number, age: number, conflict = 0) => sql.exec("INSERT INTO versions VALUES ('t', ?, ?, x'00', x'00', ?)", v, now - age, conflict);
    await inside(base, (sql) => {
      put(sql, 1, 91 * DAY); put(sql, 2, 91 * DAY, 1);
      put(sql, 3, 10 * DAY - HOUR); put(sql, 4, 10 * DAY - 2 * HOUR, 1); put(sql, 5, 10 * DAY - 3 * HOUR);
      put(sql, 6, 3 * DAY - 1000); put(sql, 7, 3 * DAY - 2000); put(sql, 8, 3 * DAY - HOUR - 1000);
      put(sql, 9, 5000); put(sql, 10, 4000);
    });
    await base.maintain(now);
    expect(await inside(base, (sql) => rows(sql, "SELECT v FROM versions WHERE num = 't' ORDER BY v").map((r) => r.v))).toEqual([4, 5, 7, 8, 9, 10]);
  });

  test("SYNC-11 SYNC-30 po 90 dniach znika dziennik i treść usuniętych zadań, ale nie pamięć o urządzeniach", async () => {
    const { base, a, b } = await pair();
    a.save(swap("- [ ] Pranie\n", ""));
    await a.sync();
    await base.maintain(Date.now() + 91 * DAY);
    const left = await inside(base, (sql) => Object.fromEntries(["changes", "gone", "versions", "lost"].map((t) => [t, rows(sql, `SELECT * FROM ${t}`).length])));
    expect(left).toEqual({ changes: 0, gone: 0, versions: 0, lost: 0 });
    await evictDurableObject(base);
    b.save(swap("Okna", "Okna i drzwi")); // urządzenie, które nic nie wiedziało, nadal działa
    await b.sync();
    a.save(swap("Okna", "Okna x"));
    await a.sync();
    await b.sync();
    expect(b.text).toEqual(a.text);
    expect(a.text["dom.md"]).not.toContain("Pranie");
  });
});

describe("kopie zapasowe", () => {
  test("SAFE-09 SYNC-29 odtworzenie z kopii: urządzenia dosyłają to, czego w kopii nie ma", async () => {
    const { base, a, b } = await pair();
    const now = Date.now();
    await base.maintain(now);
    a.save(swap("Pranie", "Pranie po kopii"));
    a.save((f) => ({ ...f, "nowa.md": "# Nowa\n\n- [ ] Po kopii\n" }));
    await a.sync();
    await base.restore(backupName(base.id.toString(), now));
    await evictDurableObject(base);
    const c = new Client("C", base);
    await c.sync();
    expect(c.text["dom.md"]).toBe("# Dom\n\n- [ ] Pranie\n- [ ] Okna\n");
    await a.sync();
    await a.sync();
    await b.sync();
    await c.sync();
    expect(a.text).toEqual({ "inbox.md": "# Inbox\n", "dom.md": "# Dom\n\n- [ ] Pranie po kopii\n- [ ] Okna\n", "nowa.md": "# Nowa\n\n- [ ] Po kopii\n" });
    expect(b.text).toEqual(a.text);
    expect(c.text).toEqual(a.text);
  });

  test("SAFE-09 kopia powstaje tylko po zmianie i znika po 35 dniach", async () => {
    const { base } = await pair();
    const now = Date.now();
    await base.maintain(now);
    await base.maintain(now + DAY);
    const list = () => env.BACKUPS!.list({ prefix: `accounts/${base.id.toString()}/` }).then((l) => l.objects.length);
    expect(await list()).toBe(1);
    await pruneBackups(env, now + BACKUP_MS - HOUR);
    expect(await list()).toBe(1);
    await pruneBackups(env, now + BACKUP_MS + HOUR);
    expect(await list()).toBe(0);
  });

  test("SAFE-09 SAFE-12 próba odtworzenia, kopia logowania, zlecone odtworzenie i alarm do właściciela", async () => {
    const w = await world();
    w.config.base = (user) => env.ACCOUNT.getByName(user);
    const mine = { ...env, OWNER_EMAIL: "Wlasciciel@example.com" } as Env;
    await env.DB.prepare("INSERT INTO users VALUES ('u1', 'x@example.com', 0)").run();
    const base = env.ACCOUNT.getByName("u1");
    const a = new Client("A", base);
    await a.sync();
    a.save((f) => ({ ...f, "a.md": "- [ ] x\n" }));
    await a.sync();
    const monday = new Date("2027-01-04T02:17:00Z");
    await hourly(mine, w.config, monday);
    expect(w.mail).toEqual([]);
    expect(await env.DB.prepare("SELECT email FROM allowed").first("email")).toBe("wlasciciel@example.com");
    const auth = JSON.parse(await decrypt(w.config.key, await unpack(await (await env.BACKUPS!.get("auth/2027-01-04"))!.arrayBuffer()), "auth-backup"));
    expect(auth.users).toHaveLength(1);

    const today = new Date().toISOString().slice(0, 10);
    await env.DB.batch([env.DB.prepare("INSERT INTO restores VALUES ('u1', ?, NULL)").bind(today), env.DB.prepare("INSERT INTO restores VALUES ('u1', '2020-01-01', NULL)"), env.DB.prepare("INSERT INTO problems VALUES (1, 'sprzątanie i kopia konta', 'Error')")]);
    await hourly(mine, w.config, new Date("2027-01-04T05:17:00Z"));
    expect((await env.DB.prepare("SELECT result FROM restores ORDER BY day DESC").all()).results).toEqual([{ result: "ok, plików: 2" }, { result: "nie udało się" }]);
    expect(w.mail).toHaveLength(1);
    expect(w.mail[0]!.to).toBe("wlasciciel@example.com");
    expect(w.mail[0]!.text).toContain("odtworzenie z kopii: nieudanych: 1\nsprzątanie i kopia konta: Error (1×)");
    expect(w.mail[0]!.text).not.toContain("x@example.com");
  });

  test("SAFE-09 próba odtworzenia zauważa kopię inną niż konto", async () => {
    await world();
    await env.DB.prepare("INSERT OR IGNORE INTO users VALUES ('u2', 'y@example.com', 0)").run();
    await env.DB.prepare("DELETE FROM users WHERE id <> 'u2'").run();
    const [base, other] = [env.ACCOUNT.getByName("u2"), open()];
    await base.maintain(Date.now());
    const c = new Client("A", other);
    await c.sync();
    c.save((f) => ({ ...f, "obcy.md": "x" }));
    await c.sync();
    await other.maintain(Date.now());
    const wrong = await (await env.BACKUPS!.get(backupName(other.id.toString(), Date.now())))!.arrayBuffer();
    await env.BACKUPS!.put(backupName(base.id.toString(), Date.now()), wrong);
    expect(await drill(env, (n) => env.ACCOUNT.getByName(n))).toBe("kopia różni się od konta");
  });
});

describe("sumy kontrolne", () => {
  test("SAFE-19 zła suma: urządzenie dostaje wszystkie pliki, a właściciel alarm; dobra suma: nic", async () => {
    await world();
    await env.DB.prepare("DELETE FROM problems").run();
    const { base, b } = await pair();
    const ask = async (sum?: string) => (await base.sync("B", JSON.stringify({ epoch: b.device.epoch, v: b.device.base, sentAt: Date.now(), changes: [], sum }))) as unknown as SyncReply;
    const good = await sumOf([...b.device.files.values()].map((f) => ({ num: f.num, path: f.path, content: b.text[f.path]!, nums: [] })));
    expect((await ask(good)).files).toEqual([]);
    expect((await ask()).files).toEqual([]);
    expect((await ask("0".repeat(64))).files).toHaveLength(2);
    await new Promise((r) => setTimeout(r, 50));
    expect((await env.DB.prepare("SELECT name FROM problems").all()).results).toEqual([{ name: "rozbieżność danych na urządzeniu" }]);
  });
});

describe("wysyłka e-maili", () => {
  test("SAFE-20 gdy pierwszy dostawca zawiedzie, list wysyła drugi; kolejność zmienia ustawienie", async () => {
    const sent: string[] = [];
    let broken = false;
    const e = { MAIL_FROM: "todo@example.com", EMAIL: { send: async () => { if (broken) throw new Error("awaria"); sent.push("cloudflare"); } }, RESEND_KEY: "x" } as unknown as Env;
    const real = globalThis.fetch;
    globalThis.fetch = (async () => (sent.push("resend"), new Response("{}"))) as typeof fetch;
    try {
      const letter = { to: "a@example.com", subject: "s", text: "t" };
      await mailer(e)!(letter);
      broken = true;
      await mailer(e)!(letter);
      await mailer({ ...e, MAIL_FIRST: "resend" })!(letter);
      expect(sent).toEqual(["cloudflare", "resend", "resend"]);
      await expect(mailer({ ...e, RESEND_KEY: undefined })!(letter)).rejects.toThrow();
      expect(mailer({} as Env)).toBeNull();
    } finally {
      globalThis.fetch = real;
    }
  });
});
