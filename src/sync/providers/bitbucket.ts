import { ConflictError } from "../errors";
import { ensureOk, httpFetch } from "../http";
import { contentHash, encodePath, type DirListing, type Remote, type RemoteConfig } from "../remote";

/**
 * Bitbucket Cloud API 2.0. Bitbucket nie podaje wersji pojedynczych plików,
 * więc wersją jest skrót treści, a "ETag" to ostatni commit gałęzi.
 */
export class BitbucketRemote implements Remote {
  private readonly api = "https://api.bitbucket.org/2.0";
  private cache = new Map<string, string>();
  private head?: string;

  constructor(private readonly cfg: RemoteConfig) {}

  private get repoUrl(): string {
    return `${this.api}/repositories/${encodeURIComponent(this.cfg.owner)}/${encodeURIComponent(this.cfg.repo)}`;
  }

  private headers(): Record<string, string> {
    const auth = this.cfg.username
      ? `Basic ${btoa(unescape(encodeURIComponent(`${this.cfg.username}:${this.cfg.token}`)))}`
      : `Bearer ${this.cfg.token}`;
    return { Authorization: auth, Accept: "application/json" };
  }

  private async branchHead(): Promise<string> {
    const res = await httpFetch(`${this.repoUrl}/refs/branches/${encodeURIComponent(this.cfg.branch)}`, { headers: this.headers() });
    await ensureOk(res, { notFound: "Nie znaleziono repozytorium lub gałęzi – sprawdź nazwy i dostęp tokenu" });
    return ((await res.json()) as { target: { hash: string } }).target.hash;
  }

  async listDir(etag?: string): Promise<DirListing> {
    const head = await this.branchHead();
    this.head = head;
    if (etag && etag === head) return { notModified: true };
    const res = await httpFetch(`${this.repoUrl}/src/${head}/${encodePath(this.cfg.folder)}/?pagelen=100`, { headers: this.headers() });
    if (res.status === 404) return { notModified: false, files: [], etag: head };
    await ensureOk(res);
    const json = (await res.json()) as { values: { type: string; path: string }[] };
    const paths = json.values.filter((v) => v.type === "commit_file" && /\.md$/i.test(v.path)).map((v) => v.path);
    this.cache.clear();
    const files = [];
    for (const path of paths) {
      const content = await this.fetchRaw(head, path);
      this.cache.set(path, content);
      files.push({ path, sha: await contentHash(content) });
    }
    return { notModified: false, files, etag: head };
  }

  private async fetchRaw(commit: string, path: string): Promise<string> {
    const res = await httpFetch(`${this.repoUrl}/src/${commit}/${encodePath(path)}`, { headers: this.headers() });
    await ensureOk(res);
    return res.text();
  }

  async getFile(path: string): Promise<string> {
    const cached = this.cache.get(path);
    if (cached !== undefined) return cached;
    return this.fetchRaw(this.head ?? (await this.branchHead()), path);
  }

  async putFile(path: string, content: string, sha?: string): Promise<string> {
    const head = await this.branchHead();
    if (sha) {
      const current = await this.fetchRaw(head, path).catch(() => null);
      if (current === null || (await contentHash(current)) !== sha) throw new ConflictError("Plik zmienił się na serwerze");
    }
    const form = new FormData();
    form.append(path, new Blob([content], { type: "text/plain" }), path.split("/").pop());
    form.append("message", `todo: ${path.split("/").pop()}`);
    form.append("branch", this.cfg.branch);
    form.append("parents", head);
    const res = await httpFetch(`${this.repoUrl}/src`, { method: "POST", headers: this.headers(), body: form });
    await ensureOk(res);
    this.cache.set(path, content);
    return contentHash(content);
  }
}
