import { describe, expect, test } from "vitest";
import { Account, madeAt } from "../src/core/sync";
import { fileText, tokensOf } from "../src/core/outline";
import { Engine, SHOW_WAITING_MS, type Tabs } from "../src/sync/engine";
import { Ended, type Link, type SyncBody } from "../src/sync/link";
import { MemoryLocal } from "../src/sync/local";
import { sumOf, type SyncAnswer } from "../src/sync/wire";

/** Serwer w pamięci: te same reguły co prawdziwy, a sieć psuje się na żądanie. */
class Server {
  account = new Account();
  now = 1_000_000;
  sent = 0;
  private versions = new Map<string, { ref: unknown; v: number }>();
  refused = new Map<string, { id: string; seq: number; reason: string }[]>();
  refuse: (id: string) => string | null = () => null;
  link(dev: string): Link & { fail: "" | "before" | "after" | "session" } {
    const link = {
      fail: "" as "" | "before" | "after" | "session",
      sync: async (raw: SyncBody): Promise<SyncAnswer> => {
        await Promise.resolve();
        const b = JSON.parse(JSON.stringify(raw)) as SyncBody;
        if (link.fail === "session") throw new Ended("session");
        if (link.fail === "before") throw new Ended("offline");
        const d = this.account.data;
        const before = d.state.v;
        const sumBefore = b.sum && (await sumOf([...d.state.files.values()].map((f) => ({ num: f.num, path: f.path, content: fileText(f), nums: [] }))));
        if (b.epoch === d.epoch) for (const c of b.changes) {
          this.sent++;
          const reason = c.seq === (d.last.get(dev) ?? 0) + 1 ? this.refuse(c.id) : null;
          if (reason) {
            d.last.set(dev, c.seq);
            this.refused.set(dev, [...(this.refused.get(dev) ?? []), { id: c.id, seq: c.seq, reason }]);
          } else if (!this.account.accept({ ...c, dev, at: madeAt(c.at, this.now - b.sentAt, this.now) }, this.now).ok) break;
        }
        const s = this.account.data;
        for (const [num, f] of s.state.files) if (this.versions.get(num)?.ref !== f) this.versions.set(num, { ref: f, v: s.state.v });
                const damaged = b.sum !== undefined && b.v === before && b.sum !== sumBefore;
        const since = b.epoch === s.epoch && !damaged ? b.v : -1;
        const files = [...s.state.files.values()].filter((f) => this.versions.get(f.num)!.v > since)
          .map((f) => ({ num: f.num, path: f.path, content: fileText(f), nums: tokensOf(f).flatMap((t, i) => (t.num ? [[i, t.num] as [number, string]] : [])) }));
        if (link.fail === "after") throw new Ended("offline");
        return { ok: true, protocol: 1, epoch: s.epoch, v: s.state.v, last: s.last.get(dev) ?? 0, refused: this.refused.get(dev) ?? [], all: [...s.state.files.keys()], files };
      },
    };
    return link;
  }
}
const LIST = "# Dom\n\n- [ ] Pranie\n- [ ] Okna\n";
async function start(server = new Server()) {
  server.account.accept({ protocol: 1, id: "start", dev: "s", seq: 1, base: 0, at: 0, ops: [{ op: "list.add", num: "inbox", path: "inbox.md", eol: "\n", head: ["# Inbox", ""] }] }, server.now);
  const make = async (dev: string, local = new MemoryLocal(), tabs?: Tabs) => {
    const link = server.link(dev);
    const engine = new Engine(local, link, tabs, undefined, () => server.now);
    await engine.open();
    return { engine, link, local };
  };
  return { server, make };
}
const put = async (e: Engine, change: (f: Record<string, string>) => Record<string, string>) => { e.save(change(e.contents)); await e.flush(); };
const swap = (a: string, b: string) => (f: Record<string, string>) => ({ ...f, "dom.md": f["dom.md"]!.replace(a, b) });

describe("silnik synchronizacji", () => {
  test("SYNC-03 SYNC-08 zmiany offline są od razu na ekranie i w pamięci, a po powrocie sieci na drugim urządzeniu", async () => {
    const { make } = await start();
    const [a, b] = [await make("A"), await make("B")];
    a.link.fail = "before";
    await put(a.engine, (f) => ({ ...f, "dom.md": LIST }));
    await put(a.engine, swap("Pranie", "Pranie białe"));
    await a.engine.sync();
    expect(a.engine.info).toMatchObject({ state: "offline", pending: 2 });
    // Aplikacja zamknięta i otwarta bez sieci.
    const again = new Engine(a.local, a.link);
    await again.open();
    expect(again.contents["dom.md"]).toContain("Pranie białe");
    a.link.fail = "";
    await again.sync();
    await b.engine.sync();
    expect(b.engine.contents).toEqual(again.contents);
    expect(again.info).toMatchObject({ state: "ok", pending: 0 });
  });

  test("SYNC-04 zgubiona odpowiedź: zmiana wykonuje się raz", async () => {
    const { make } = await start();
    const a = await make("A");
    a.link.fail = "after";
    await put(a.engine, (f) => ({ ...f, "dom.md": LIST }));
    await a.engine.sync();
    a.link.fail = "";
    await a.engine.sync();
    const b = await make("B");
    expect(b.engine.contents["dom.md"]).toBe(LIST);
    expect(Object.keys(b.engine.contents)).toHaveLength(2);
  });

  test("SYNC-08 SYNC-13 nieprzyjęta zmiana zostaje na ekranie jako błąd, następne przechodzą, a „Spróbuj ponownie” ją wysyła", async () => {
    const { server, make } = await start();
    const a = await make("A");
    await put(a.engine, (f) => ({ ...f, "dom.md": LIST }));
    await a.engine.sync();
    let bad = "";
    server.refuse = (id) => (id === bad ? "file-size" : null);
    a.link.fail = "before";
    await put(a.engine, swap("Pranie", "Za duże"));
    bad = a.engine.device.queue.at(-1)!.id;
    await put(a.engine, swap("Okna", "Okna i drzwi"));
    a.link.fail = "";
    await a.engine.sync();
    expect(a.engine.info).toMatchObject({ state: "error", refused: 1, pending: 0, reason: "file-size" });
    expect(a.engine.contents["dom.md"]).toContain("Za duże");
    const b = await make("B");
    expect(b.engine.contents["dom.md"]).toBe(LIST.replace("Okna", "Okna i drzwi"));
    await a.engine.retry();
    await b.engine.sync();
    expect(a.engine.info.state).toBe("ok");
    expect(b.engine.contents["dom.md"]).toContain("Za duże");
  });

  test("SYNC-12 zmiana ponad limit serwera nie blokuje kolejki; rezygnacja przywraca wersję z serwera", async () => {
    const { make } = await start();
    const a = await make("A");
    await put(a.engine, (f) => ({ ...f, "wielka.md": `# W\n\n${"- [ ] a\n".repeat(10_001)}` }));
    await put(a.engine, (f) => ({ ...f, "dom.md": LIST }));
    await a.engine.sync();
    expect(a.engine.info).toMatchObject({ state: "error", refused: 1, pending: 0, reason: "change-size" });
    await a.engine.giveUp();
    expect(Object.keys(a.engine.contents).sort()).toEqual(["dom.md", "inbox.md"]);
    expect(a.engine.info.state).toBe("ok");
  });

  test("ACC-11 koniec sesji nie usuwa kolejki", async () => {
    const { make } = await start();
    const a = await make("A");
    a.link.fail = "session";
    await put(a.engine, (f) => ({ ...f, "dom.md": LIST }));
    await a.engine.sync();
    expect(a.engine.info).toMatchObject({ state: "session", pending: 1 });
    a.link.fail = "";
    await a.engine.sync();
    expect(a.engine.info).toMatchObject({ state: "ok", pending: 0 });
  });

  test("SYNC-33 gdy pamięć urządzenia nie działa, zapis się nie udaje, a zmiana czeka na kolejną próbę", async () => {
    const { make } = await start();
    const a = await make("A");
    const update = a.local.update.bind(a.local);
    a.local.update = () => Promise.reject(new DOMException("pełno", "QuotaExceededError"));
    await expect(put(a.engine, (f) => ({ ...f, "dom.md": LIST }))).rejects.toThrow();
    expect(a.engine.contents["dom.md"]).toBe(LIST);
    a.local.update = update;
    await a.engine.flush();
    await a.engine.sync();
    expect(a.engine.info).toMatchObject({ state: "ok", pending: 0 });
    expect((await make("B")).engine.contents["dom.md"]).toBe(LIST);
  });

  test("SYNC-13 „czeka na wysłanie” pojawia się dopiero po chwili", async () => {
    const { server, make } = await start();
    const a = await make("A");
    a.engine.save({ ...a.engine.contents, "dom.md": LIST });
    expect(a.engine.info).toMatchObject({ state: "ok", pending: 1 });
    server.now += SHOW_WAITING_MS;
    a.engine.save(swap("Pranie", "Inne")(a.engine.contents));
    expect(a.engine.info).toMatchObject({ state: "waiting", pending: 2 });
    await a.engine.flush();
    await a.engine.sync();
  });

  test("SYNC-16 ⌘Z i ⌘⇧Z działają też po wysłaniu i nie ruszają cudzych zmian", async () => {
    const { make } = await start();
    const [a, b] = [await make("A"), await make("B")];
    await put(a.engine, (f) => ({ ...f, "dom.md": LIST }));
    await put(a.engine, swap("- [ ] Pranie", "- [x] Pranie"));
    await a.engine.sync();
    await b.engine.sync();
    await put(b.engine, swap("Okna", "Okna z telefonu"));
    await b.engine.sync();
    await a.engine.sync();
    a.engine.undo();
    expect(a.engine.contents["dom.md"]).toBe(LIST.replace("Okna", "Okna z telefonu"));
    a.engine.redo();
    expect(a.engine.contents["dom.md"]).toBe(LIST.replace("Okna", "Okna z telefonu").replace("- [ ] Pranie", "- [x] Pranie"));
    await a.engine.flush();
    await a.engine.sync();
    await b.engine.sync();
    expect(b.engine.contents).toEqual(a.engine.contents);
  });

  test("SYNC-28 dwie karty mają wspólną kolejkę: zmiana z jednej jest od razu w drugiej, nic się nie gubi ani nie podwaja", async () => {
    const { server, make } = await start();
    const listeners: ((w: "lists" | "files" | "gone") => void)[] = [];
    let lock: Promise<void> = Promise.resolve();
    let busy = 0;
    const tab = (): Tabs => {
      let mine: (w: "lists" | "files" | "gone") => void = () => undefined;
      return {
        post: (w) => listeners.filter((l) => l !== mine).forEach((l) => l(w)), on: (fn) => { listeners.push((mine = fn)); }, close: () => undefined,
        alone: (run) => (lock = lock.catch(() => undefined).then(async () => { expect(++busy).toBe(1); try { await run(); } finally { busy--; } })),
      };
    };
    const local = new MemoryLocal();
    const [x, y] = [await make("A", local, tab()), await make("A", local, tab())];
    await put(x.engine, (f) => ({ ...f, "dom.md": LIST }));
    await y.engine.flush();
    expect(y.engine.contents["dom.md"]).toBe(LIST);
    x.link.fail = y.link.fail = "before";
    for (let i = 0; i < 20; i++) {
      x.engine.save(swap("- [ ] Okna\n", `- [ ] Okna\n- [ ] x${i}\n`)(x.engine.contents));
      y.engine.save(swap("- [ ] Pranie\n", `- [ ] Pranie\n- [ ] y${i}\n`)(y.engine.contents));
      if (i % 3 === 0) await Promise.all([x.engine.flush(), y.engine.flush()]);
    }
    await Promise.all([x.engine.flush(), y.engine.flush()]);
    x.link.fail = y.link.fail = "";
    server.sent = 0;
    await Promise.all([x.engine.sync(), y.engine.sync()]);
    await Promise.all([x.engine.flush(), y.engine.flush()]);
    const b = await make("B");
    for (const e of [x.engine, y.engine]) expect(e.contents).toEqual(b.engine.contents);
    const names = [...b.engine.contents["dom.md"]!.matchAll(/\] ([xy]\d+)/g)].map((m) => m[1]);
    expect(new Set(names).size).toBe(40);
    expect(names).toHaveLength(40);
    expect(server.sent).toBe(40); // każda wysłana raz
  });

  test("SYNC-29 po odtworzeniu serwera z kopii urządzenie samo dosyła potwierdzone zmiany", async () => {
    const { server, make } = await start();
    const a = await make("A");
    const copy = server.account.backup();
    await put(a.engine, (f) => ({ ...f, "dom.md": LIST }));
    await a.engine.sync();
    server.now += 1000;
    server.account.restore(copy, server.now);
    await a.engine.sync();
    expect((await make("B")).engine.contents["dom.md"]).toBe(LIST);
  });

  test("SAFE-19 uszkodzona kopia na urządzeniu naprawia się z serwera, a niewysłana zmiana zostaje", async () => {
    const { server, make } = await start();
    const a = await make("A");
    await put(a.engine, (f) => ({ ...f, "dom.md": LIST }));
    await a.engine.sync();
    (await a.local.read()).files.find((f) => f.path === "dom.md")!.content = "# Dom\n\n- [ ] Pra\n";
    const again = new Engine(a.local, a.link, undefined, undefined, () => server.now);
    await again.open();
    expect(again.contents["dom.md"]).toBe("# Dom\n\n- [ ] Pra\n");
    await put(again, (f) => ({ ...f, "inbox.md": "# Inbox\n- [ ] Z kolejki\n" }));
    await again.sync();
    expect(again.contents).toEqual({ "inbox.md": "# Inbox\n- [ ] Z kolejki\n", "dom.md": LIST });
    expect((await make("B")).engine.contents).toEqual(again.contents);
  });
});
