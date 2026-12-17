import { ConflictError } from "../errors";
import { ensureOk, httpFetch } from "../http";
import { encodePath, toBase64, type DirListing, type Remote, type RemoteConfig } from "../remote";

/** GitHub Contents API. ETag sprawdza zmiany tanio (304 nie zużywa limitu). */
export class GitHubRemote implements Remote {
  private readonly api = "https://api.github.com";
  constructor(private readonly cfg: RemoteConfig) {}

  private contentsUrl(path: string): string {
    return `${this.api}/repos/${encodeURIComponent(this.cfg.owner)}/${encodeURIComponent(this.cfg.repo)}/contents/${encodePath(path)}`;
  }

  private headers(accept = "application/vnd.github+json"): Record<string, string> {
    return { Accept: accept, Authorization: `Bearer ${this.cfg.token}`, "X-GitHub-Api-Version": "2022-11-28" };
  }

  private ref(): string {
    return `ref=${encodeURIComponent(this.cfg.branch)}`;
  }

  async listDir(etag?: string): Promise<DirListing> {
    const headers = this.headers();
    if (etag) headers["If-None-Match"] = etag;
    const res = await httpFetch(`${this.contentsUrl(this.cfg.folder)}?${this.ref()}`, { headers });
    if (res.status === 404) return this.emptyIfRepoExists();
    await ensureOk(res);
    if (res.status === 304) return { notModified: true };
    const items = (await res.json()) as { type: string; name: string; path: string; sha: string }[];
    if (!Array.isArray(items)) return { notModified: false, files: [] };
    const files = items.filter((i) => i.type === "file" && /\.md$/i.test(i.name)).map((i) => ({ path: i.path, sha: i.sha }));
    return { notModified: false, files, etag: res.headers.get("ETag") ?? undefined };
  }

  /** Brak folderu to nie błąd (powstanie przy pierwszym zapisie), ale brak repozytorium albo gałęzi – tak. */
  private async emptyIfRepoExists(): Promise<DirListing> {
    const res = await httpFetch(`${this.api}/repos/${encodeURIComponent(this.cfg.owner)}/${encodeURIComponent(this.cfg.repo)}/branches/${encodeURIComponent(this.cfg.branch)}`, { headers: this.headers() });
    await ensureOk(res, { notFound: "Nie znaleziono repozytorium lub gałęzi – sprawdź nazwy i dostęp tokenu" });
    return { notModified: false, files: [] };
  }

  async getFile(path: string): Promise<string> {
    const res = await httpFetch(`${this.contentsUrl(path)}?${this.ref()}`, { headers: this.headers("application/vnd.github.raw+json") });
    await ensureOk(res);
    return res.text();
  }

  async putFile(path: string, content: string, sha?: string): Promise<string> {
    const name = path.split("/").pop();
    const res = await httpFetch(this.contentsUrl(path), {
      method: "PUT",
      headers: { ...this.headers(), "Content-Type": "application/json" },
      body: JSON.stringify({ message: `todo: ${name}`, content: toBase64(content), branch: this.cfg.branch, sha }),
    });
    if (res.status === 404 && sha) throw new ConflictError("Plik usunięto w międzyczasie");
    await ensureOk(res);
    const json = (await res.json()) as { content: { sha: string } };
    return json.content.sha;
  }
}

