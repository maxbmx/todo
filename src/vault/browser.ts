import type { SavedVault, Vault, VaultFile } from "./types";
import { isMarkdown } from "./types";

/* Vault w przeglądarce (Chrome, Edge) przez File System Access API. Safari tego nie obsługuje. */

type Dir = FileSystemDirectoryHandle & {
  values(): AsyncIterable<FileSystemHandle>;
  queryPermission(o: { mode: "readwrite" }): Promise<PermissionState>;
  requestPermission(o: { mode: "readwrite" }): Promise<PermissionState>;
};

const DB = "todo-vault";
function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("handles");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction("handles", mode);
      const req = run(tx.objectStore("handles"));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      tx.oncomplete = tx.onabort = () => open.result.close();
    };
  });
}

/** Tylko „nie ma takiego pliku / folderu”. Brak zgody albo błąd dysku to nie to samo co pusty folder. */
const missing = (err: unknown): boolean => err instanceof DOMException && err.name === "NotFoundError";

export const browserVaultSupported = () => typeof window !== "undefined" && "showDirectoryPicker" in window;

export class BrowserVault implements Vault {
  readonly kind = "browser" as const;
  readonly name: string;
  readonly location: string;
  constructor(private root: Dir, private id: string) {
    this.name = root.name;
    this.location = `${root.name} (folder w przeglądarce)`;
  }

  private async dir(folder: string, create = false): Promise<Dir | null> {
    let d: Dir = this.root;
    for (const part of folder.split("/").filter(Boolean)) {
      try {
        d = (await d.getDirectoryHandle(part, { create })) as Dir;
      } catch (err) {
        if (missing(err)) return null;
        throw err;
      }
    }
    return d;
  }

  private async file(path: string, create = false): Promise<FileSystemFileHandle> {
    const parts = path.split("/");
    const name = parts.pop() ?? path;
    const d = await this.dir(parts.join("/"), create);
    if (!d) throw new Error(`Brak folderu dla ${path}`);
    return d.getFileHandle(name, { create });
  }

  async list(folder: string): Promise<VaultFile[]> {
    const d = await this.dir(folder);
    if (!d) return [];
    const out: VaultFile[] = [];
    for await (const h of d.values()) {
      if (h.kind !== "file" || !isMarkdown(h.name)) continue;
      const f = await (h as FileSystemFileHandle).getFile();
      out.push({ path: folder ? `${folder}/${h.name}` : h.name, mtime: f.lastModified, size: f.size });
    }
    return out;
  }

  async folders(): Promise<string[]> {
    const out: string[] = [];
    for await (const h of this.root.values()) if (h.kind === "directory" && !h.name.startsWith(".")) out.push(h.name);
    return out.sort((a, b) => a.localeCompare(b, "pl"));
  }

  async read(path: string): Promise<string> {
    return (await (await this.file(path)).getFile()).text();
  }

  async write(path: string, content: string): Promise<void> {
    const w = await (await this.file(path, true)).createWritable();
    await w.write(content);
    await w.close();
  }

  async remove(path: string): Promise<void> {
    const parts = path.split("/");
    const name = parts.pop() ?? path;
    const d = await this.dir(parts.join("/"));
    await d?.removeEntry(name).catch((err: unknown) => {
      if (!missing(err)) throw err;
    });
  }

  async mkdir(folder: string): Promise<void> {
    await this.dir(folder, true);
  }

  watch(_folder: string, onChange: () => void): () => void {
    // Przeglądarka nie powiadamia o zmianach: sprawdzaj co 2 s, gdy kartę widać, i po powrocie do niej.
    const timer = setInterval(() => document.visibilityState === "visible" && onChange(), 2000);
    const vis = () => document.visibilityState === "visible" && onChange();
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", vis);
    };
  }

  saved(): SavedVault {
    return { kind: "browser", id: this.id, name: this.name };
  }
}

export async function pickBrowserVault(): Promise<BrowserVault | null> {
  try {
    const root = (await (window as unknown as { showDirectoryPicker(o: object): Promise<Dir> }).showDirectoryPicker({ mode: "readwrite", id: "todo-vault" })) as Dir;
    const id = `vault-${Date.now()}`;
    await idb("readwrite", (s) => s.put(root, id));
    return new BrowserVault(root, id);
  } catch {
    return null; // anulowano
  }
}

/** Zapomina dostęp do folderów, których nie ma już na liście ostatnio otwieranych. */
export async function forgetBrowserVaults(keep: string[]): Promise<void> {
  const keys = await idb("readonly", (s) => s.getAllKeys());
  for (const k of keys) if (!keep.includes(String(k))) await idb("readwrite", (s) => s.delete(k));
}

/** Przywraca folder po odświeżeniu strony. Uprawnienie do zapisu przeglądarka może chcieć potwierdzić kliknięciem. */
export async function restoreBrowserVault(id: string, ask = false): Promise<BrowserVault | null> {
  try {
    const root = (await idb<Dir | undefined>("readonly", (s) => s.get(id) as IDBRequest<Dir | undefined>)) ?? null;
    if (!root) return null;
    let perm = await root.queryPermission({ mode: "readwrite" });
    if (perm !== "granted" && ask) perm = await root.requestPermission({ mode: "readwrite" });
    return perm === "granted" ? new BrowserVault(root, id) : null;
  } catch {
    return null;
  }
}
