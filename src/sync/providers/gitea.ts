import { ConflictError } from "../errors";
import { ensureOk, httpFetch } from "../http";
import { encodePath, toBase64, type DirListing, type Remote, type RemoteConfig } from "../remote";

/** Gitea / Forgejo / Codeberg – API zgodne w dużej części z GitHub Contents API. */
export class GiteaRemote implements Remote {
  constructor(private readonly cfg: RemoteConfig) {}

  private get repoUrl(): string {
    return `${this.cfg.server}/api/v1/repos/${encodeURIComponent(this.cfg.owner)}/${encodeURIComponent(this.cfg.repo)}`;
  }

  private headers(json = false): Record<string, string> {
    const h: Record<string, string> = { Authorization: `token ${this.cfg.token}`, Accept: "application/json" };
    if (json) h["Content-Type"] = "application/json";
    return h;
  }

  private ref(): string {
    return `ref=${encodeURIComponent(this.cfg.branch)}`;
  }

  async listDir(): Promise<DirListing> {
    const res = await httpFetch(`${this.repoUrl}/contents/${encodePath(this.cfg.folder)}?${this.ref()}`, { headers: this.headers() });
    if (res.status === 404) {
      await ensureOk(await httpFetch(this.repoUrl, { headers: this.headers() }));
      return { notModified: false, files: [] };
    }
    await ensureOk(res);
    const items = (await res.json()) as { type: string; name: string; path: string; sha: string }[];
    const files = (Array.isArray(items) ? items : [])
      .filter((i) => i.type === "file" && /\.md$/i.test(i.name))
      .map((i) => ({ path: i.path, sha: i.sha }));
    return { notModified: false, files };
  }

  async getFile(path: string): Promise<string> {
    const res = await httpFetch(`${this.repoUrl}/raw/${encodePath(path)}?${this.ref()}`, { headers: this.headers() });
    await ensureOk(res);
    return res.text();
  }

  async putFile(path: string, content: string, sha?: string): Promise<string> {
    const body = { content: toBase64(content), branch: this.cfg.branch, message: `todo: ${path.split("/").pop()}`, sha };
    const res = await httpFetch(`${this.repoUrl}/contents/${encodePath(path)}`, {
      method: sha ? "PUT" : "POST",
      headers: this.headers(true),
      body: JSON.stringify(body),
    });
    if (res.status === 404 && sha) throw new ConflictError("Plik usunięto w międzyczasie");
    await ensureOk(res);
    const json = (await res.json()) as { content: { sha: string } };
    return json.content.sha;
  }
}
