import { ConflictError } from "../errors";
import { ensureOk, httpFetch } from "../http";
import { fromBase64, toBase64, type DirListing, type Remote, type RemoteConfig } from "../remote";

/** GitLab REST API v4 (gitlab.com lub własny serwer). Wersja pliku = blob_id. */
export class GitLabRemote implements Remote {
  constructor(private readonly cfg: RemoteConfig) {}

  private get project(): string {
    return `${this.cfg.server}/api/v4/projects/${encodeURIComponent(`${this.cfg.owner}/${this.cfg.repo}`)}`;
  }

  private headers(json = false): Record<string, string> {
    const h: Record<string, string> = { Authorization: `Bearer ${this.cfg.token}` };
    if (json) h["Content-Type"] = "application/json";
    return h;
  }

  private fileUrl(path: string): string {
    return `${this.project}/repository/files/${encodeURIComponent(path)}`;
  }

  async listDir(): Promise<DirListing> {
    const q = `path=${encodeURIComponent(this.cfg.folder)}&ref=${encodeURIComponent(this.cfg.branch)}&per_page=100`;
    const res = await httpFetch(`${this.project}/repository/tree?${q}`, { headers: this.headers() });
    if (res.status === 404) {
      // Brak folderu – sprawdź, czy istnieje projekt.
      await ensureOk(await httpFetch(this.project, { headers: this.headers() }));
      return { notModified: false, files: [] };
    }
    await ensureOk(res);
    const items = (await res.json()) as { type: string; name: string; path: string; id: string }[];
    const files = items.filter((i) => i.type === "blob" && /\.md$/i.test(i.name)).map((i) => ({ path: i.path, sha: i.id }));
    return { notModified: false, files };
  }

  private async meta(path: string): Promise<{ blob_id: string; last_commit_id: string; content: string } | null> {
    const res = await httpFetch(`${this.fileUrl(path)}?ref=${encodeURIComponent(this.cfg.branch)}`, { headers: this.headers() });
    if (res.status === 404) return null;
    await ensureOk(res);
    return (await res.json()) as { blob_id: string; last_commit_id: string; content: string };
  }

  async getFile(path: string): Promise<string> {
    const meta = await this.meta(path);
    if (!meta) throw new ConflictError("Plik usunięto w międzyczasie");
    return fromBase64(meta.content);
  }

  async putFile(path: string, content: string, sha?: string): Promise<string> {
    const current = await this.meta(path);
    if ((current?.blob_id ?? undefined) !== sha) throw new ConflictError("Plik zmienił się na serwerze");
    const body: Record<string, string> = {
      branch: this.cfg.branch,
      content: toBase64(content),
      encoding: "base64",
      commit_message: `todo: ${path.split("/").pop()}`,
    };
    if (current) body.last_commit_id = current.last_commit_id;
    const res = await httpFetch(this.fileUrl(path), { method: current ? "PUT" : "POST", headers: this.headers(true), body: JSON.stringify(body) });
    if (res.status === 400) throw new ConflictError("Plik zmienił się na serwerze");
    await ensureOk(res);
    const saved = await this.meta(path);
    if (!saved) throw new ConflictError("Plik zniknął po zapisie");
    return saved.blob_id;
  }
}

