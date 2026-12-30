import { evictDurableObject, runInDurableObject } from "cloudflare:test";
import { describe, expect, test } from "vitest";
import { PROTOCOL } from "../../src/core/change";
import { isRequest } from "../src/check";
import { LIVE_MS } from "../src/account";
import { FILE_BYTES } from "../src/limits";
import { AccountKey } from "../src/vaultkey";
import { Client, MASTER, open, pair, swap } from "./client";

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
      const key = AccountKey.open(MASTER, new Uint8Array([...ctx.storage.sql.exec("SELECT wrapped FROM keyring")][0]!.wrapped as ArrayBuffer));
      const open = (v: unknown, where: string) => key.open(v as ArrayBuffer, where);
      expect([...ctx.storage.sql.exec("SELECT value FROM lost")].map((r) => open(r.value, "lost"))).toEqual(["- [ ] Wersja A"]);
      const kept = [...ctx.storage.sql.exec("SELECT num, content, conflict FROM versions ORDER BY v")];
      expect(kept.at(-1)!.conflict).toBe(1);
      expect(open(kept.at(-1)!.content, `file:${kept.at(-1)!.num}`)).toContain("Wersja A");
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

  test("ACC-08 stałe połączenie po godzinie zamyka się zamiast wysłać cokolwiek, więc sesja jest sprawdzana od nowa", async () => {
    const { base, a } = await pair();
    const ws = (await base.fetch("https://x/live", { headers: { upgrade: "websocket", "x-todo-device": "B" } })).webSocket!;
    ws.accept();
    const got: unknown[] = [];
    ws.addEventListener("message", (e) => got.push(e.data));
    const closed = new Promise<number>((r) => ws.addEventListener("close", (e) => r(e.code)));
    await runInDurableObject(base, (_, ctx) => {
      const [s] = ctx.getWebSockets("B");
      const saved = s!.deserializeAttachment() as { until: number };
      expect(saved.until - Date.now()).toBeLessThanOrEqual(LIVE_MS);
      s!.serializeAttachment({ ...saved, until: Date.now() - 1 });
    });
    a.save(swap("Pranie", "Nowe"));
    await a.sync();
    expect(await closed).toBe(4000);
    expect(got).toEqual([]);
  });
});

describe("wejście", () => {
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
