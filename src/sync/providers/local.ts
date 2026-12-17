import { ConflictError } from "../errors";
import { contentHash, type DirListing, type Remote, type RemoteConfig } from "../remote";

/**
 * Folder na dysku (aplikacja Mac/Windows), np. vault Obsidiana w iCloud lub Dropbox.
 * Ścieżki w aplikacji pozostają względne (np. "todo/inbox.md"), jak w repozytoriach.
 */
export class LocalFolderRemote implements Remote {
  constructor(private readonly cfg: RemoteConfig) {}

  private abs(path: string): string {
    const sep = this.cfg.localPath.includes("\\") ? "\\" : "/";
    return `${this.cfg.localPath.replace(/[\\/]+$/, "")}${sep}${path.split("/").join(sep)}`;
  }

  private dirPath(): string {
    return this.cfg.folder ? `${this.cfg.folder}` : "";
  }

  async listDir(): Promise<DirListing> {
    const fs = await import("@tauri-apps/plugin-fs");
    const dir = this.dirPath();
    const absDir = dir ? this.abs(dir) : this.cfg.localPath;
    if (!(await fs.exists(absDir))) return { notModified: false, files: [] };
    const entries = await fs.readDir(absDir);
    const files = [];
    for (const entry of entries) {
      if (!entry.isFile || !/\.md$/i.test(entry.name)) continue;
      const path = dir ? `${dir}/${entry.name}` : entry.name;
      files.push({ path, sha: await contentHash(await fs.readTextFile(this.abs(path))) });
    }
    return { notModified: false, files };
  }

  async getFile(path: string): Promise<string> {
    const fs = await import("@tauri-apps/plugin-fs");
    return fs.readTextFile(this.abs(path));
  }

  async putFile(path: string, content: string, sha?: string): Promise<string> {
    const fs = await import("@tauri-apps/plugin-fs");
    const target = this.abs(path);
    const exists = await fs.exists(target);
    const current = exists ? await contentHash(await fs.readTextFile(target)) : undefined;
    if (current !== sha) throw new ConflictError("Plik zmienił się na dysku");
    const dir = this.dirPath();
    if (dir && !(await fs.exists(this.abs(dir)))) await fs.mkdir(this.abs(dir), { recursive: true });
    await fs.writeTextFile(target, content);
    return contentHash(content);
  }
}
