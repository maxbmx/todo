import type { SavedVault, Vault, VaultFile } from "./types";
import { isMarkdown, join } from "./types";

type Fs = typeof import("@tauri-apps/plugin-fs");

/** Vault na dysku komputera (Mac, Windows, Linux) przez Tauri: dostęp tylko do folderu wybranego w oknie dialogowym. */
export class DesktopVault implements Vault {
  readonly kind = "desktop" as const;
  readonly name: string;
  constructor(readonly location: string, private fs: Fs) {
    this.name = location.split(/[\\/]/).filter(Boolean).pop() ?? location;
  }

  private abs(path: string): string {
    const sep = this.location.includes("\\") && !this.location.includes("/") ? "\\" : "/";
    return path ? `${this.location.replace(/[\\/]+$/, "")}${sep}${path.split("/").join(sep)}` : this.location;
  }

  async list(folder: string): Promise<VaultFile[]> {
    const dir = this.abs(folder);
    if (!(await this.fs.exists(dir))) return [];
    const entries = await this.fs.readDir(dir);
    const files = entries.filter((e) => e.isFile && isMarkdown(e.name));
    return Promise.all(
      files.map(async (e) => {
        const path = join(folder, e.name);
        let mtime = 0;
        let size = 0;
        try {
          const info = await this.fs.stat(this.abs(path));
          mtime = info.mtime?.getTime() ?? 0;
          size = info.size;
        } catch {
          /* brak dostępu do metadanych nie blokuje odczytu */
        }
        return { path, mtime, size };
      }),
    );
  }

  async folders(): Promise<string[]> {
    const entries = await this.fs.readDir(this.location);
    return entries.filter((e) => e.isDirectory && !e.name.startsWith(".")).map((e) => e.name).sort((a, b) => a.localeCompare(b, "pl"));
  }

  read(path: string): Promise<string> {
    return this.fs.readTextFile(this.abs(path));
  }

  async write(path: string, content: string): Promise<void> {
    await this.fs.writeTextFile(this.abs(path), content);
  }

  async remove(path: string): Promise<void> {
    if (await this.fs.exists(this.abs(path))) await this.fs.remove(this.abs(path));
  }

  async mkdir(folder: string): Promise<void> {
    if (folder && !(await this.fs.exists(this.abs(folder)))) await this.fs.mkdir(this.abs(folder), { recursive: true });
  }

  watch(folder: string, onChange: () => void): () => void {
    let stop: (() => void) | null = null;
    let cancelled = false;
    this.fs
      .watch(this.abs(folder), () => onChange(), { recursive: false, delayMs: 250 })
      .then((unwatch) => (cancelled ? unwatch() : (stop = unwatch)))
      .catch(() => {
        // Gdy system nie obsługuje obserwowania folderu: sprawdzaj co 3 s.
        const timer = setInterval(onChange, 3000);
        stop = () => clearInterval(timer);
        if (cancelled) stop();
      });
    return () => {
      cancelled = true;
      stop?.();
    };
  }

  saved(): SavedVault {
    return { kind: "desktop", path: this.location };
  }
}

export async function pickDesktopVault(): Promise<DesktopVault | null> {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const picked = await open({ directory: true, recursive: true, title: "Wybierz folder vaulta" });
  if (!picked || Array.isArray(picked)) return null;
  return new DesktopVault(picked, await import("@tauri-apps/plugin-fs"));
}

export async function restoreDesktopVault(path: string): Promise<DesktopVault | null> {
  const fs = await import("@tauri-apps/plugin-fs");
  try {
    if (!(await fs.exists(path))) return null;
    return new DesktopVault(path, fs);
  } catch {
    return null; // brak uprawnień (np. folder przeniesiony) – trzeba wybrać ponownie
  }
}
