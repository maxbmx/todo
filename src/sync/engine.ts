import { mergeText } from "../core/merge";
import type { TodoFile } from "../core/document";
import type { KV } from "../platform/kv";
import { AuthError, ConflictError, TransientError } from "./errors";
import type { Remote } from "./remote";

export type { Remote } from "./remote";

interface FileState {
  content: string; // aktualna treść lokalna
  base: string; // treść z ostatniej synchronizacji (wspólny przodek do scalania)
  baseSha?: string; // sha tej wersji na GitHubie; brak = plik jeszcze nie wysłany
  dirty: boolean;
}

export type SyncState = "idle" | "syncing" | "offline" | "error" | "unconfigured";
export interface SyncStatus {
  state: SyncState;
  message?: string;
  lastSync?: number;
  conflicts: number;
}

const FILES_KEY = "files";
const ETAG_KEY = "dirEtag";
const MAX_ROUNDS = 3;

/**
 * Offline-first: każda zmiana trafia najpierw do lokalnej kopii, a synchronizacja
 * w tle wysyła ją na GitHuba. Zmiany z obu stron łączy diff3 względem ostatniej
 * wspólnej wersji, więc nic nie ginie przy pracy na kilku urządzeniach.
 */
export class SyncEngine {
  private files: Record<string, FileState> = {};
  private etag?: string;
  private running: Promise<void> | null = null;
  private again = false;
  status: SyncStatus = { state: "unconfigured", conflicts: 0 };

  constructor(
    private readonly kv: KV,
    private remote: Remote | null,
    private readonly onChange: () => void,
  ) {}

  async load(): Promise<void> {
    this.files = (await this.kv.get<Record<string, FileState>>(FILES_KEY)) ?? {};
    this.etag = await this.kv.get<string>(ETAG_KEY);
    if (this.remote) this.status = { state: "idle", conflicts: 0 };
  }

  /** Czyści kopię lokalną (zmiana źródła). Niewysłane zmiany starego źródła są porzucane. */
  async reset(): Promise<void> {
    this.files = {};
    this.etag = undefined;
    await this.persist();
    this.onChange();
  }

  /** Inna karta/okno zapisało stan – wczytaj go, żeby nie nadpisać cudzych zmian. */
  async reloadFromStorage(): Promise<void> {
    if (this.running) return;
    this.files = (await this.kv.get<Record<string, FileState>>(FILES_KEY)) ?? {};
    this.onChange();
  }

  setRemote(remote: Remote | null): void {
    this.remote = remote;
    this.etag = undefined;
    this.setStatus({ state: remote ? "idle" : "unconfigured" });
  }

  list(): TodoFile[] {
    return Object.entries(this.files)
      .map(([path, f]) => ({ path, content: f.content }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  get(path: string): string | undefined {
    return this.files[path]?.content;
  }

  pendingCount(): number {
    return Object.values(this.files).filter((f) => f.dirty).length;
  }

  async edit(path: string, content: string): Promise<void> {
    const prev = this.files[path];
    this.files = { ...this.files, [path]: { content, base: prev?.base ?? "", baseSha: prev?.baseSha, dirty: true } };
    await this.persist();
    this.onChange();
  }

  /** Jedna synchronizacja naraz; prośba w trakcie uruchamia kolejną rundę. */
  sync(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = this.runLoop().finally(() => (this.running = null));
    return this.running;
  }

  private async runLoop(): Promise<void> {
    let rounds = 0;
    do {
      this.again = false;
      await this.syncOnce();
    } while (this.again && ++rounds < MAX_ROUNDS);
  }

  private async syncOnce(): Promise<void> {
    if (!this.remote) return this.setStatus({ state: "unconfigured" });
    this.setStatus({ state: "syncing" });
    try {
      const conflicts = await this.reconcile(this.remote);
      this.setStatus({ state: "idle", lastSync: Date.now(), conflicts });
    } catch (err) {
      // fetch bez sieci rzuca TypeError; chwilowe problemy serwera traktujemy jak brak sieci (ponowienie później).
      const offline = err instanceof TypeError || err instanceof TransientError;
      const message = err instanceof AuthError || err instanceof TransientError ? err.message : String((err as Error)?.message ?? err);
      this.setStatus({ state: offline ? "offline" : "error", message: offline && err instanceof TypeError ? "Brak połączenia" : message });
    }
  }

  private async reconcile(remote: Remote): Promise<number> {
    const listing = await remote.listDir(this.etag);
    let conflicts = 0;
    if (listing.notModified) {
      for (const path of this.dirtyPaths()) conflicts += await this.syncFileSafe(remote, path, this.files[path]?.baseSha);
    } else {
      const remoteShas = new Map(listing.files.map((f) => [f.path, f.sha]));
      const paths = new Set([...remoteShas.keys(), ...Object.keys(this.files)]);
      for (const path of paths) conflicts += await this.syncFileSafe(remote, path, remoteShas.get(path));
      this.etag = listing.etag;
    }
    await this.persist();
    this.onChange();
    return conflicts;
  }

  private dirtyPaths(): string[] {
    return Object.entries(this.files).filter(([, f]) => f.dirty).map(([p]) => p);
  }

  private async syncFileSafe(remote: Remote, path: string, remoteSha: string | undefined): Promise<number> {
    try {
      return await this.syncFile(remote, path, remoteSha);
    } catch (err) {
      if (!(err instanceof ConflictError)) throw err;
      // Ktoś zapisał w międzyczasie: w kolejnej rundzie pobierz świeżą listę i scal ponownie.
      this.etag = undefined;
      this.again = true;
      return 0;
    }
  }

  /** Zwraca liczbę konfliktów rozwiązanych przez zachowanie obu wersji. */
  private async syncFile(remote: Remote, path: string, remoteSha: string | undefined): Promise<number> {
    const local = this.files[path];
    if (!local) return this.pull(remote, path, remoteSha);
    if (!remoteSha) return this.handleMissingRemote(remote, path, local);
    if (remoteSha === local.baseSha) return local.dirty ? this.push(remote, path, local.content, remoteSha, local.content) : 0;

    const remoteContent = await remote.getFile(path);
    if (!local.dirty) return this.store(path, remoteContent, remoteSha), 0;
    const merged = mergeText(local.base, local.content, remoteContent);
    await this.push(remote, path, merged.content, remoteSha, local.content);
    return merged.conflicts;
  }

  private async pull(remote: Remote, path: string, remoteSha: string | undefined): Promise<number> {
    if (!remoteSha) return 0;
    this.store(path, await remote.getFile(path), remoteSha);
    return 0;
  }

  /** Pliku nie ma na GitHubie: nowy lokalny → wyślij; usunięty zdalnie → usuń lokalnie, chyba że ma zmiany. */
  private async handleMissingRemote(remote: Remote, path: string, local: FileState): Promise<number> {
    if (local.dirty) return this.push(remote, path, local.content, undefined, local.content);
    const { [path]: _removed, ...rest } = this.files;
    this.files = rest;
    return 0;
  }

  /** `localSnapshot` = treść lokalna, z której powstało `content`; służy do wykrycia edycji w trakcie wysyłki. */
  private async push(remote: Remote, path: string, content: string, sha: string | undefined, localSnapshot: string): Promise<number> {
    const newSha = await remote.putFile(path, content, sha);
    const current = this.files[path];
    // Jeśli w trakcie wysyłki użytkownik zmienił plik, zostaje on "brudny" do kolejnej rundy.
    const changedMeanwhile = current !== undefined && current.content !== localSnapshot && current.dirty;
    this.files = {
      ...this.files,
      [path]: { content: changedMeanwhile ? current.content : content, base: content, baseSha: newSha, dirty: changedMeanwhile },
    };
    if (changedMeanwhile) this.again = true;
    return 0;
  }

  private store(path: string, content: string, sha: string): void {
    this.files = { ...this.files, [path]: { content, base: content, baseSha: sha, dirty: false } };
  }

  private async persist(): Promise<void> {
    await this.kv.set(FILES_KEY, this.files);
    await this.kv.set(ETAG_KEY, this.etag);
  }

  private setStatus(patch: Partial<SyncStatus>): void {
    this.status = { ...this.status, conflicts: 0, message: undefined, ...patch };
    this.onChange();
  }
}
