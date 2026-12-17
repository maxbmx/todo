import { afterEach, describe, expect, it, vi } from "vitest";
import { ConflictError, AuthError } from "../src/sync/errors";
import { createRemote } from "../src/sync/providers";
import { contentHash, fromBase64, normalizeServer, toBase64, type RemoteConfig } from "../src/sync/remote";

const base: RemoteConfig = {
  provider: "github", server: "", owner: "jan", repo: "notes", branch: "main", folder: "todo",
  token: "t", username: "", localPath: "",
};

type Handler = (url: URL, init: RequestInit) => Response | Promise<Response>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function stubFetch(handler: Handler) {
  const calls: { url: string; method: string }[] = [];
  vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
    calls.push({ url: input, method: init.method ?? "GET" });
    return handler(new URL(input), init);
  });
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe("pomocnicze", () => {
  it("base64 z polskimi znakami i emoji", () => {
    const text = "Zażółć gęślą jaźń 📅 ✅";
    expect(fromBase64(toBase64(text))).toBe(text);
  });
  it("adres serwera: https wymagane, localhost dozwolony", () => {
    expect(normalizeServer("gitlab.example.com/")).toBe("https://gitlab.example.com");
    expect(normalizeServer("http://localhost:3000")).toBe("http://localhost:3000");
    expect(() => normalizeServer("http://gitea.example.com")).toThrow();
  });
  it("niekompletna konfiguracja = brak źródła", () => {
    expect(createRemote({ ...base, token: "" })).toBeNull();
    expect(createRemote({ ...base, provider: "local" })).toBeNull();
  });
});

describe("GitHub", () => {
  it("lista, odczyt, zapis i konflikt", async () => {
    const files = new Map([["todo/inbox.md", { content: "# Inbox\n", sha: "s1" }]]);
    const calls = stubFetch(async (url, init) => {
      const path = decodeURIComponent(url.pathname.replace("/repos/jan/notes/contents/", ""));
      if (init.method === "PUT") {
        const body = JSON.parse(String(init.body));
        if (files.get(path)?.sha !== body.sha) return json({}, 409);
        files.set(path, { content: fromBase64(body.content), sha: "s2" });
        return json({ content: { sha: "s2" } });
      }
      if (path === "todo") return json([{ type: "file", name: "inbox.md", path: "todo/inbox.md", sha: files.get("todo/inbox.md")!.sha }, { type: "dir", name: "x", path: "todo/x", sha: "d" }]);
      return new Response(files.get(path)?.content ?? "", { status: files.has(path) ? 200 : 404 });
    });
    const remote = createRemote(base)!;
    expect(await remote.listDir()).toMatchObject({ notModified: false, files: [{ path: "todo/inbox.md", sha: "s1" }] });
    expect(await remote.getFile("todo/inbox.md")).toBe("# Inbox\n");
    expect(await remote.putFile("todo/inbox.md", "# Inbox\n- [ ] A\n", "s1")).toBe("s2");
    await expect(remote.putFile("todo/inbox.md", "x", "s1")).rejects.toBeInstanceOf(ConflictError);
    expect(calls.every((c) => c.url.startsWith("https://api.github.com/"))).toBe(true);
  });
  it("brak folderu w istniejącym repo = pusta lista; brak repo = komunikat", async () => {
    stubFetch((url) => (url.pathname.includes("/branches/") ? json({ name: "main" }) : json({}, 404)));
    expect(await createRemote(base)!.listDir()).toEqual({ notModified: false, files: [] });
    stubFetch(() => json({}, 404));
    await expect(createRemote(base)!.listDir()).rejects.toBeInstanceOf(AuthError);
  });
  it("limit zapytań to nie błąd tokenu", async () => {
    stubFetch(() => new Response("", { status: 403, headers: { "x-ratelimit-remaining": "0" } }));
    await expect(createRemote(base)!.listDir()).rejects.toThrow("Limit zapytań");
  });
});

describe("GitLab", () => {
  it("drzewo, plik (base64), tworzenie i aktualizacja z kontrolą wersji", async () => {
    const files = new Map([["todo/inbox.md", { content: "# Inbox\n", blob: "b1", commit: "c1" }]]);
    let n = 1;
    const calls = stubFetch(async (url, init) => {
      expect(url.origin).toBe("https://gitlab.example.com");
      expect(url.pathname).toContain("/api/v4/projects/jan%2Fnotes");
      if (url.pathname.endsWith("/repository/tree")) return json([{ type: "blob", name: "inbox.md", path: "todo/inbox.md", id: "b1" }]);
      const m = /\/repository\/files\/(.+)$/.exec(url.pathname);
      const path = decodeURIComponent(m?.[1] ?? "");
      const file = files.get(path);
      if (!init.method || init.method === "GET") {
        return file ? json({ blob_id: file.blob, last_commit_id: file.commit, content: toBase64(file.content) }) : json({}, 404);
      }
      const body = JSON.parse(String(init.body));
      if (init.method === "PUT" && body.last_commit_id !== file?.commit) return json({}, 400);
      files.set(path, { content: fromBase64(body.content), blob: `b${++n}`, commit: "c9" });
      return json({ file_path: path }, init.method === "POST" ? 201 : 200);
    });
    const remote = createRemote({ ...base, provider: "gitlab", server: "https://gitlab.example.com/" })!;
    expect(await remote.listDir()).toMatchObject({ files: [{ path: "todo/inbox.md", sha: "b1" }] });
    expect(await remote.getFile("todo/inbox.md")).toBe("# Inbox\n");
    const sha = await remote.putFile("todo/inbox.md", "# Inbox\n- [ ] Ł\n", "b1");
    expect(files.get("todo/inbox.md")?.content).toBe("# Inbox\n- [ ] Ł\n");
    await expect(remote.putFile("todo/inbox.md", "x", "b1")).rejects.toBeInstanceOf(ConflictError);
    expect(await remote.putFile("todo/nowa.md", "# Nowa\n")).not.toBe(sha);
    expect(calls.some((c) => c.method === "POST")).toBe(true);
  });
});

describe("Gitea / Forgejo / Codeberg", () => {
  it("lista, raw, POST dla nowego i PUT dla istniejącego", async () => {
    const files = new Map([["todo/inbox.md", { content: "# Inbox\n", sha: "g1" }]]);
    const calls = stubFetch(async (url, init) => {
      expect(url.origin).toBe("https://codeberg.org");
      const rest = decodeURIComponent(url.pathname.replace("/api/v1/repos/jan/notes/", ""));
      if (rest === "contents/todo") return json([{ type: "file", name: "inbox.md", path: "todo/inbox.md", sha: "g1" }]);
      if (rest.startsWith("raw/")) return new Response(files.get(rest.slice(4))?.content ?? "", { status: 200 });
      const path = rest.replace("contents/", "");
      const body = JSON.parse(String(init.body));
      if (init.method === "PUT" && files.get(path)?.sha !== body.sha) return json({}, 422);
      files.set(path, { content: fromBase64(body.content), sha: "g2" });
      return json({ content: { sha: "g2" } }, init.method === "POST" ? 201 : 200);
    });
    const remote = createRemote({ ...base, provider: "gitea", server: "" })!;
    expect(await remote.listDir()).toMatchObject({ files: [{ sha: "g1" }] });
    expect(await remote.getFile("todo/inbox.md")).toBe("# Inbox\n");
    expect(await remote.putFile("todo/inbox.md", "zmiana", "g1")).toBe("g2");
    await expect(remote.putFile("todo/inbox.md", "x", "g1")).rejects.toBeInstanceOf(ConflictError);
    await remote.putFile("todo/nowy.md", "# Nowy\n");
    expect(calls.find((c) => c.url.includes("nowy.md"))?.method).toBe("POST");
  });
});

describe("Bitbucket", () => {
  it("wersja = skrót treści, ETag = commit gałęzi, zapis formularzem", async () => {
    let head = "h1";
    const files = new Map([["todo/inbox.md", "# Inbox\n"]]);
    let posted: FormData | null = null;
    stubFetch(async (url, init) => {
      const rest = url.pathname.replace("/2.0/repositories/jan/notes/", "");
      if (rest === "refs/branches/main") return json({ target: { hash: head } });
      if (rest === `src/${head}/todo/`) return json({ values: [{ type: "commit_file", path: "todo/inbox.md" }, { type: "commit_directory", path: "todo/x" }] });
      if (rest.startsWith(`src/${head}/`)) return new Response(files.get(decodeURIComponent(rest.slice(`src/${head}/`.length))) ?? "", { status: 200 });
      if (rest === "src" && init.method === "POST") {
        posted = init.body as FormData;
        files.set("todo/inbox.md", await (posted.get("todo/inbox.md") as Blob).text());
        head = "h2";
        return new Response("", { status: 201 });
      }
      return json({}, 404);
    });
    const remote = createRemote({ ...base, provider: "bitbucket" })!;
    const listing = await remote.listDir();
    expect(listing).toMatchObject({ etag: "h1", files: [{ path: "todo/inbox.md", sha: await contentHash("# Inbox\n") }] });
    expect(await remote.listDir("h1")).toEqual({ notModified: true });
    const sha = await remote.putFile("todo/inbox.md", "# Inbox\n- [ ] B\n", await contentHash("# Inbox\n"));
    expect(sha).toBe(await contentHash("# Inbox\n- [ ] B\n"));
    expect(posted!.get("branch")).toBe("main");
    expect(posted!.get("parents")).toBe("h1");
    await expect(remote.putFile("todo/inbox.md", "x", await contentHash("stara"))).rejects.toBeInstanceOf(ConflictError);
  });
  it("e-mail + token = Basic, sam token = Bearer", async () => {
    const auths: string[] = [];
    stubFetch((_url, init) => {
      auths.push((init.headers as Record<string, string>).Authorization ?? "");
      return json({ target: { hash: "h" }, values: [] });
    });
    await createRemote({ ...base, provider: "bitbucket", username: "max@example.com" })!.listDir();
    await createRemote({ ...base, provider: "bitbucket" })!.listDir();
    expect(auths[0]).toMatch(/^Basic /);
    expect(auths.at(-1)).toBe("Bearer t");
  });
});
