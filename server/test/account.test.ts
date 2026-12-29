import { env } from "cloudflare:workers";
import { evictDurableObject, runInDurableObject, SELF } from "cloudflare:test";
import { describe, expect, test } from "vitest";
import { PROTOCOL } from "../../src/core/change";
import { parseFile } from "../../src/core/outline";
import { Device } from "../../src/core/sync";
import type { SyncAnswer, SyncReply } from "../src/account";
import { isRequest } from "../src/check";
import { FILE_BYTES } from "../src/limits";

let n = 0;
const newNum = () => `n${++n}`;
const open = () => env.ACCOUNT.getByName(`konto-${++n}`);
type Base = ReturnType<typeof open>;
type Files = Record<string, string>;

/** Urządzenie rozmawiające z serwerem; `lose` = odpowiedź nie dociera. */
class Client {
  device: Device;
  refused: SyncReply["refused"] = [];
  private files = new Map<string, SyncReply["files"][number]>();
  constructor(readonly name: string, private base: Base, private skew = 0) {
    this.device = new Device(name, newNum);
  }
  request(changes = this.device.queue) {
    return JSON.stringify({ epoch: this.device.epoch, v: this.device.base, sentAt: Date.now() + this.skew, changes: changes.map(({ dev: _, ...c }) => c) });
  }
  async sync(lose = false): Promise<void> {
    const r = (await this.base.sync(this.name, this.request())) as SyncAnswer;
    if (!r.ok) throw new Error(r.reason);
    if (lose) return;
    if (r.epoch !== this.device.epoch) this.files.clear();
    for (const f of r.files) this.files.set(f.num, f);
    for (const num of [...this.files.keys()]) if (!r.all.includes(num)) this.files.delete(num);
    this.refused = r.refused;
    const files = new Map([...this.files.values()].map((f) => [f.num, parseFile(f.num, f.path, f.content, (l) => new Map(f.nums).get(l) ?? "")]));
    this.device.receive({ epoch: r.epoch, v: r.v, last: r.last, files }, Date.now());
  }
  save(change: (f: Files) => Files): void {
    this.device.save(change(this.device.contents), Date.now() + this.skew);
  }
  get text(): Files {
    return this.device.contents;
  }
}
async function pair(files: Files = { "dom.md": "# Dom\n\n- [ ] Pranie\n- [ ] Okna\n" }) {
  const base = open();
  const [a, b] = [new Client("A", base), new Client("B", base)];
  await a.sync();
  a.save((f) => ({ ...f, ...files }));
  await a.sync();
  await b.sync();
  return { base, a, b };
}
const swap = (x: string, y: string) => (f: Files) => ({ ...f, "dom.md": f["dom.md"]!.replace(x, () => y) });

describe("konto", () => {
  test("SYNC-02 nowe konto ma pusty Inbox, a pliki wracają co do bajtu", async () => {
    const odd = "\ufeff---\ncolor: x\n---\r\n\r\n# Dom\t \r\n- [ ] Ł🙂\r\n\r\n\r\ntekst  \r\n";
    const { a, b } = await pair({ "dom.md": odd, "bez-konca.md": "- [ ] x", "pusty.md": "" });
    expect(b.text).toEqual({ "inbox.md": "# Inbox\n", "dom.md": odd, "bez-konca.md": "- [ ] x", "pusty.md": "" });
    expect(a.text).toEqual(b.text);
  });

  test("SYNC-06 SYNC-08 zmiany z dwóch urządzeń łączą się także po uśpieniu serwera", async () => {
    const { base, a, b } = await pair();
    a.save(swap("Pranie", "Pranie białe"));
    b.save(swap("- [ ] Pranie", "- [x] Pranie"));
    await a.sync();
    await evictDurableObject(base);
    await b.sync();
    await evictDurableObject(base);
    await a.sync();
    expect(a.text["dom.md"]).toBe("# Dom\n\n- [x] Pranie białe\n- [ ] Okna\n");
    expect(b.text).toEqual(a.text);
  });

  test("SYNC-04 SYNC-30 zgubiona odpowiedź: ponowiona zmiana wykonuje się raz", async () => {
    const { base, a, b } = await pair();
    a.save(swap("- [ ] Okna\n", "- [ ] Okna\n- [ ] Nowe\n"));
    await a.sync(true);
    await evictDurableObject(base);
    await a.sync(true);
    await a.sync();
    await b.sync();
    expect(b.text["dom.md"]).toBe("# Dom\n\n- [ ] Pranie\n- [ ] Okna\n- [ ] Nowe\n");
    expect(a.device.queue).toHaveLength(0);
  });

  test("SYNC-06 zły zegar urządzenia jest poprawiany przy wysyłce", async () => {
    const { base, a } = await pair();
    const future = new Client("C", base, 15 * 365 * 86_400_000);
    await future.sync();
    future.save(swap("Pranie", "Z przyszłości"));
    await new Promise((r) => setTimeout(r, 5));
    a.save(swap("Pranie", "Późniejsze"));
    await a.sync();
    await future.sync();
    expect(future.text["dom.md"]).toContain("Późniejsze");
  });

  test("SYNC-12 SYNC-08 za duży plik: zmiana odrzucona i wskazana, następne przechodzą, także gdy odpowiedź zginie", async () => {
    const { base, a, b } = await pair();
    a.save((f) => ({ ...f, "duzy.md": `# Duży\n${"x".repeat(FILE_BYTES)}\n` }));
    const id = a.device.queue[0]!.id;
    a.save(swap("Okna", "Okna i drzwi"));
    await a.sync(true);
    await evictDurableObject(base);
    await a.sync();
    expect(a.refused).toEqual([{ id, seq: 2, reason: "file-size" }]);
    await b.sync();
    expect(Object.keys(b.text).sort()).toEqual(["dom.md", "inbox.md"]);
    expect(b.text["dom.md"]).toContain("Okna i drzwi");
  });

  test("SYNC-07 błąd w trakcie zapisu nie zostawia połowy zmiany", async () => {
    const { base, a, b } = await pair();
    a.save((f) => ({ ...f, "dom.md": f["dom.md"]!.replace("- [ ] Pranie\n", ""), "inbox.md": "# Inbox\n- [ ] Pranie\n" }));
    await runInDurableObject(base, (_, ctx) => void ctx.storage.sql.exec("CREATE TRIGGER awaria BEFORE INSERT ON changes BEGIN SELECT RAISE(ABORT, 'awaria'); END"));
    await runInDurableObject(base, (o) => expect(() => o.sync("A", a.request())).toThrow());
    await runInDurableObject(base, (_, ctx) => void ctx.storage.sql.exec("DROP TRIGGER awaria"));
    await b.sync();
    expect(b.text["dom.md"]).toContain("Pranie");
    expect(b.text["inbox.md"]).toBe("# Inbox\n");
    await a.sync();
    await b.sync();
    expect(b.text).toEqual({ "dom.md": "# Dom\n\n- [ ] Okna\n", "inbox.md": "# Inbox\n- [ ] Pranie\n" });
  });

  test("SYNC-11 poprzednia treść i nadpisana wartość zostają w historii", async () => {
    const { base, a, b } = await pair();
    a.save(swap("Pranie", "Wersja A"));
    await new Promise((r) => setTimeout(r, 5));
    b.save(swap("Pranie", "Wersja B"));
    await a.sync();
    await b.sync();
    await runInDurableObject(base, (_, ctx) => {
      expect([...ctx.storage.sql.exec("SELECT value FROM lost")].map((r) => r.value)).toEqual(["- [ ] Wersja A"]);
      const kept = [...ctx.storage.sql.exec("SELECT content, conflict FROM versions ORDER BY v")];
      expect(kept.at(-1)).toMatchObject({ conflict: 1, content: expect.stringContaining("Wersja A") });
    });
  });

  test("SYNC-09 drugie urządzenie dostaje wiadomość o zmianie od razu, także po uśpieniu serwera", async () => {
    const { base, a } = await pair();
    const live = await base.fetch("https://x/live", { headers: { upgrade: "websocket", "x-todo-device": "B" } });
    const ws = live.webSocket!;
    ws.accept();
    const got = new Promise((r) => ws.addEventListener("message", (e) => r(JSON.parse(String(e.data))), { once: true }));
    a.save(swap("Pranie", "Nowe"));
    await a.sync();
    expect(await got).toEqual({ changed: a.device.base });
    ws.close();
  });
});

describe("wejście", () => {
  test("SAFE-01 bez sesji serwer odmawia pod każdym adresem", async () => {
    for (const path of ["/", "/sync", "/live", "/account/inne"]) {
      const r = await SELF.fetch(`https://api.todo.sleziak.com${path}`, { method: path === "/live" ? "GET" : "POST", headers: { "x-todo-device": "A", "x-account": "konto-1" }, body: path === "/live" ? undefined : "{}" });
      expect(r.status).toBe(401);
    }
  });

  test("SAFE-22 AGT-12 żądanie o złym kształcie jest odrzucane w całości", async () => {
    const change = { protocol: PROTOCOL, id: "x", seq: 1, base: 0, at: 0, ops: [{ op: "task.purge", num: "a" }] };
    const ok = { epoch: 0, v: 0, sentAt: 0, changes: [change] };
    expect(isRequest(ok)).toBe(true);
    const bad: unknown[] = [null, [], {}, { ...ok, account: "inne" }, { ...ok, v: -1 }, { ...ok, changes: Array(51).fill(change) }];
    for (const c of [{ dev: "B" }, { seq: 0 }, { seq: 1.5 }, { at: "teraz" }, { id: "" }, { id: "a b" }, { ops: [{ op: "constructor" }] }, { ops: [{ op: "task.purge" }] }, { ops: [{ op: "task.purge", num: "a", extra: 1 }] }, { ops: [{ op: "task.notes", num: "a", from: [], to: [1] }] }]) bad.push({ ...ok, changes: [{ ...change, ...c }] });
    for (const b of bad) expect(isRequest(b), JSON.stringify(b)?.slice(0, 120)).toBe(false);
    const base = open();
    expect(await base.sync("A", "{nie json")).toEqual({ ok: false, reason: "request" });
    expect(await base.sync("A", JSON.stringify({ ...ok, changes: [{ ...change, protocol: PROTOCOL + 1 }] }))).toEqual({ ok: false, reason: "protocol" });
  });
});
