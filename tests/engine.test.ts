import { describe, expect, it } from "vitest";
import { SyncEngine, type Remote } from "../src/sync/engine";
import { ConflictError } from "../src/sync/errors";
import type { DirListing } from "../src/sync/remote";
import type { KV } from "../src/platform/kv";

class MemKV implements KV {
  data = new Map<string, unknown>();
  async get<T>(k: string) { return this.data.get(k) as T | undefined; }
  async set(k: string, v: unknown) { this.data.set(k, structuredClone(v)); }
}

class FakeRemote implements Remote {
  files = new Map<string, { content: string; sha: string }>();
  n = 0;
  puts = 0;
  failNextPut = false;
  write(path: string, content: string) { this.files.set(path, { content, sha: `s${++this.n}` }); }
  async listDir(): Promise<DirListing> {
    return { notModified: false, files: [...this.files].map(([path, f]) => ({ path, sha: f.sha })) };
  }
  async getFile(path: string) { return this.files.get(path)!.content; }
  async putFile(path: string, content: string, sha?: string) {
    this.puts++;
    const cur = this.files.get(path);
    if (this.failNextPut) { this.failNextPut = false; throw new ConflictError("x"); }
    if (cur && cur.sha !== sha) throw new ConflictError("sha");
    if (!cur && sha) throw new ConflictError("missing");
    this.write(path, content);
    return this.files.get(path)!.sha;
  }
}

async function device(remote: FakeRemote) {
  const e = new SyncEngine(new MemKV(), remote, () => {});
  await e.load();
  return e;
}

describe("SyncEngine", () => {
  it("pobiera, wysyła i łączy zmiany z dwóch urządzeń", async () => {
    const remote = new FakeRemote();
    remote.write("todo/inbox.md", "# Inbox\n- [ ] A\n");
    const mac = await device(remote);
    const iphone = await device(remote);
    await mac.sync();
    await iphone.sync();
    expect(mac.get("todo/inbox.md")).toBe("# Inbox\n- [ ] A\n");

    await mac.edit("todo/inbox.md", "# Inbox\n- [x] A ✅ 2026-12-16\n");
    await iphone.edit("todo/inbox.md", "# Inbox\n- [ ] A\n- [ ] B\n");
    await mac.sync();
    await iphone.sync();
    await mac.sync();
    const expected = "# Inbox\n- [x] A ✅ 2026-12-16\n- [ ] B\n";
    expect(remote.files.get("todo/inbox.md")!.content).toBe(expected);
    expect(mac.get("todo/inbox.md")).toBe(expected);
    expect(iphone.pendingCount()).toBe(0);
  });

  it("offline: zmiany czekają i idą po powrocie sieci", async () => {
    const remote = new FakeRemote();
    const e = await device(remote);
    const realList = remote.listDir.bind(remote);
    remote.listDir = async () => { throw new TypeError("Failed to fetch"); };
    await e.edit("todo/praca.md", "# Praca\n- [ ] X\n");
    await e.sync();
    expect(e.status.state).toBe("offline");
    expect(e.pendingCount()).toBe(1);
    remote.listDir = realList;
    await e.sync();
    expect(e.status.state).toBe("idle");
    expect(remote.files.get("todo/praca.md")!.content).toBe("# Praca\n- [ ] X\n");
  });

  it("konflikt przy zapisie ponawia w kolejnej rundzie", async () => {
    const remote = new FakeRemote();
    remote.write("todo/inbox.md", "# Inbox\n");
    const e = await device(remote);
    await e.sync();
    await e.edit("todo/inbox.md", "# Inbox\n- [ ] Nowe\n");
    remote.failNextPut = true;
    await e.sync();
    expect(remote.files.get("todo/inbox.md")!.content).toBe("# Inbox\n- [ ] Nowe\n");
    expect(e.pendingCount()).toBe(0);
  });

  it("usunięty zdalnie plik bez zmian znika lokalnie", async () => {
    const remote = new FakeRemote();
    remote.write("todo/stary.md", "# Stary\n");
    const e = await device(remote);
    await e.sync();
    remote.files.delete("todo/stary.md");
    await e.sync();
    expect(e.get("todo/stary.md")).toBeUndefined();
  });
});

describe("magazyn lokalny", () => {
  it("brak ETag i uszkodzony wpis nie blokują startu", async () => {
    const store = new Map<string, string>();
    (globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    } as Storage;
    const { createKV } = await import("../src/platform/kv");
    const kv = createKV();
    await kv.set("dirEtag", undefined);
    expect(await kv.get("dirEtag")).toBeUndefined();
    store.set("files", "{uszkodzone");
    expect(await kv.get("files")).toBeUndefined();
    store.set("x", "undefined");
    expect(await kv.get("x")).toBeUndefined();
  });
});
