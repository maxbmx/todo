import { isTauri } from "@tauri-apps/api/core";
import { today, type IsoDate } from "../core/dates";
import {
  addSection, deleteTask, insertTask, taskBlock, moveTaskBefore, newFileContent, removeSection, renameSection, renameTitle, sectionsOf, tasksIn, titleOf,
  toggleTask, updateTask, type TaskRef,
} from "../core/document";
import { parseQuickAdd, slugify } from "../core/quickadd";
import { dailyDigests, taskReminders } from "../core/reminders";
import type { Task } from "../core/task";
import { createKV } from "../platform/kv";
import { Notifier } from "../platform/notifications";
import { platformKind, type PlatformKind } from "../platform/os";
import { SyncEngine, type SyncStatus } from "../sync/engine";
import { createRemote } from "../sync/providers";
import type { RemoteConfig } from "../sync/remote";

export type ViewKind = "inbox" | "today" | "upcoming" | "anytime" | "logbook" | "area" | "search";
export interface View {
  kind: ViewKind;
  path?: string;
}

export interface Settings extends RemoteConfig {
  digestTime: string; // GG:MM porannego skrótu, "" = wyłączony
}

export interface ListPrefs {
  board: boolean; // widok tablicy (kolumny = sekcje)
  showDone: boolean;
}

const SETTINGS_KEY = "settings";
const PREFS_KEY = "listPrefs";
const SYNC_DEBOUNCE_MS = 1200;
const SYNC_INTERVAL_MS = 60_000;
const RESCHEDULE_DEBOUNCE_MS = 1000;
const UNDO_MS = 6000;

export const DEFAULT_SETTINGS: Settings = {
  provider: "github", server: "", owner: "", repo: "", branch: "main", folder: "todo",
  token: "", username: "", localPath: "", digestTime: "08:00",
};
const DEFAULT_PREFS: ListPrefs = { board: false, showDone: false };

const kv = createKV();

class AppStore {
  version = $state(0);
  status = $state<SyncStatus>({ state: "unconfigured", conflicts: 0 });
  settings = $state<Settings>({ ...DEFAULT_SETTINGS });
  prefs = $state<Record<string, ListPrefs>>({});
  view = $state<View>({ kind: "today" });
  query = $state("");
  day = $state<IsoDate>(today());
  platform = $state<PlatformKind>("web");
  ready = $state(false);
  /** Ostatnia operacja do cofnięcia (np. usunięcie gestem). */
  undo = $state<{ label: string; run: () => Promise<void> } | null>(null);

  private engine = new SyncEngine(kv, null, () => this.changed());
  private notifier: Notifier | null = null;
  private syncTimer: ReturnType<typeof setTimeout> | undefined;
  private rescheduleTimer: ReturnType<typeof setTimeout> | undefined;
  private undoTimer: ReturnType<typeof setTimeout> | undefined;

  files = $derived.by(() => (this.version, this.engine.list()));
  /** Pliki parsowane tylko po zmianie treści (ważne przy dużych listach). */
  private parsed = new Map<string, { content: string; refs: TaskRef[] }>();
  all = $derived<TaskRef[]>(
    this.files.flatMap((f) => {
      const hit = this.parsed.get(f.path);
      if (hit && hit.content === f.content) return hit.refs;
      const refs = tasksIn(f);
      this.parsed.set(f.path, { content: f.content, refs });
      return refs;
    }),
  );
  titles = $derived(new Map(this.files.map((f) => [f.path, titleOf(f)])));
  inboxPath = $derived(`${this.settings.folder ? `${this.settings.folder}/` : ""}inbox.md`);
  areas = $derived(this.files.filter((f) => f.path !== this.inboxPath).map((f) => ({ path: f.path, title: titleOf(f) })));

  async init(): Promise<void> {
    this.platform = await platformKind();
    this.notifier = new Notifier(this.platform);
    this.settings = normalizeSettings({ ...DEFAULT_SETTINGS, ...((await kv.get<Partial<Settings>>(SETTINGS_KEY)) ?? {}) });
    this.prefs = (await kv.get<Record<string, ListPrefs>>(PREFS_KEY)) ?? {};
    await this.engine.load();
    this.engine.setRemote(createRemote(this.settings));
    this.ready = true;
    this.changed();
    void this.engine.sync();
    setInterval(() => this.tick(), SYNC_INTERVAL_MS);
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && this.tick());
    window.addEventListener("online", () => this.tick());
    // Ta sama aplikacja otwarta w drugiej karcie: wczytaj jej zmiany.
    window.addEventListener("storage", (e) => e.key === "files" && void this.engine.reloadFromStorage());
  }

  get canUseLocalFolder(): boolean {
    return isTauri() && (this.platform === "macos" || this.platform === "windows" || this.platform === "linux");
  }

  private tick(): void {
    this.day = today();
    void this.engine.sync();
  }

  private changed(): void {
    this.version++;
    this.status = { ...this.engine.status };
    clearTimeout(this.rescheduleTimer);
    this.rescheduleTimer = setTimeout(() => void this.reschedule(), RESCHEDULE_DEBOUNCE_MS);
  }

  private async reschedule(): Promise<void> {
    if (!this.notifier) return;
    const now = new Date();
    const all = this.engine.list().flatMap(tasksIn);
    const planned = taskReminders(all, now);
    if (this.settings.digestTime) planned.push(...dailyDigests(all, now, today(now), this.settings.digestTime));
    await this.notifier.replaceAll(planned).catch(() => undefined);
  }

  private scheduleSync(): void {
    clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => void this.engine.sync(), SYNC_DEBOUNCE_MS);
  }

  private content(path: string): string {
    return this.engine.get(path) ?? "";
  }

  private async write(path: string, content: string): Promise<void> {
    if (content === this.engine.get(path)) return;
    await this.engine.edit(path, content);
    this.scheduleSync();
  }

  pending(): number {
    return (this.version, this.engine.pendingCount());
  }

  syncNow(): void {
    void this.engine.sync();
  }

  async saveSettings(next: Settings): Promise<void> {
    const keys = ["provider", "server", "owner", "repo", "branch", "folder", "localPath"] as const;
    const sourceChanged = keys.some((k) => next[k] !== this.settings[k]);
    this.settings = normalizeSettings({ ...next });
    await kv.set(SETTINGS_KEY, $state.snapshot(this.settings));
    // Inne źródło = inne pliki: nie mieszaj kopii lokalnej starego źródła z nowym.
    if (sourceChanged) await this.engine.reset();
    this.engine.setRemote(createRemote(this.settings));
    void this.notifier?.ensurePermission();
    await this.engine.sync();
  }

  prefsFor(path: string | undefined): ListPrefs {
    return { ...DEFAULT_PREFS, ...(path ? this.prefs[path] : undefined) };
  }

  async setPrefs(path: string, patch: Partial<ListPrefs>): Promise<void> {
    this.prefs = { ...this.prefs, [path]: { ...this.prefsFor(path), ...patch } };
    await kv.set(PREFS_KEY, $state.snapshot(this.prefs));
  }

  sections(path: string): string[] {
    return (this.version, sectionsOf(this.content(path)).map((s) => s.title));
  }

  /** Dodaje zadanie z szybkiego wpisu. Bez "+lista": aktualna lista (i sekcja) albo Inbox; w "Dziś" domyślnie na dziś. */
  async quickAdd(input: string, section = ""): Promise<void> {
    if (!input.trim()) return;
    const { task, area, areaTitle } = parseQuickAdd(input, this.day);
    if (!task.text) return;
    if (this.view.kind === "today" && !task.scheduled && !task.due) task.scheduled = this.day;
    const currentArea = this.view.kind === "area" ? this.view.path : undefined;
    const path = area ? await this.ensureArea(area, areaTitle) : currentArea ?? this.inboxPath;
    const base = this.engine.get(path) ?? newFileContent(path === this.inboxPath ? "Inbox" : areaTitle ?? "Lista");
    await this.write(path, insertTask(base, task, area ? "" : section));
  }

  async ensureArea(slugOrTitle: string, title?: string): Promise<string> {
    const slug = slugify(slugOrTitle) || "lista";
    const path = `${this.settings.folder ? `${this.settings.folder}/` : ""}${slug}.md`;
    if (this.engine.get(path) === undefined) await this.write(path, newFileContent((title ?? slugOrTitle).trim()));
    return path;
  }

  async toggle(ref: TaskRef): Promise<void> {
    await this.write(ref.path, toggleTask(this.content(ref.path), ref, today()));
  }

  async update(ref: TaskRef, task: Task, targetPath = ref.path, targetSection = ref.section): Promise<void> {
    if (targetPath === ref.path && targetSection === ref.section) {
      return this.write(ref.path, updateTask(this.content(ref.path), ref, task));
    }
    if (targetPath === ref.path) {
      const updated = updateTask(this.content(ref.path), ref, task);
      const moved = tasksIn({ path: ref.path, content: updated }).find((r) => r.line === ref.line);
      return this.write(ref.path, moved ? moveTaskBefore(updated, moved, null, targetSection) : updated);
    }
    await this.write(targetPath, insertTask(this.engine.get(targetPath) ?? "", { ...task, indent: "" }, targetSection));
    await this.write(ref.path, deleteTask(this.content(ref.path), ref));
  }

  async move(ref: TaskRef, section: string): Promise<void> {
    if (section === ref.section) return;
    await this.write(ref.path, moveTaskBefore(this.content(ref.path), ref, null, section));
  }

  /** Przestawia zadanie przed inne (albo na koniec sekcji, gdy before = null). */
  async reorder(ref: TaskRef, before: TaskRef | null, section: string): Promise<void> {
    if (before && before.line === ref.line) return;
    await this.write(ref.path, moveTaskBefore(this.content(ref.path), ref, before, section));
  }

  async renameList(path: string, title: string): Promise<void> {
    await this.write(path, renameTitle(this.content(path), title));
  }

  async removeSection(path: string, title: string): Promise<void> {
    await this.write(path, removeSection(this.content(path), title));
  }

  async remove(ref: TaskRef): Promise<void> {
    const block = taskBlock(this.content(ref.path), ref);
    await this.write(ref.path, deleteTask(this.content(ref.path), ref));
    // Cofnięcie wstawia blok z powrotem w to samo miejsce, nie nadpisując innych zmian.
    if (block) this.offerUndo("Usunięto zadanie", () => this.write(ref.path, restoreLines(this.content(ref.path), block.start, block.lines)));
  }

  async addSection(path: string, title: string): Promise<void> {
    await this.write(path, addSection(this.content(path), title));
  }

  async renameSection(path: string, from: string, to: string): Promise<void> {
    await this.write(path, renameSection(this.content(path), from, to));
  }

  private offerUndo(label: string, run: () => Promise<void>): void {
    clearTimeout(this.undoTimer);
    this.undo = { label, run };
    this.undoTimer = setTimeout(() => (this.undo = null), UNDO_MS);
  }

  async runUndo(): Promise<void> {
    const action = this.undo;
    this.undo = null;
    await action?.run();
  }
}

/** Naprawia wklejony adres w polu repozytorium (np. "github.com/jan/notatki"). */
function normalizeSettings(s: Settings): Settings {
  const repo = s.repo.trim().replace(/^https?:\/\//, "").replace(/\.git$/, "").replace(/\/+$/, "");
  if (!repo.includes("/")) return { ...s, repo };
  const parts = repo.split("/").filter(Boolean);
  if (parts[0]?.includes(".")) parts.shift(); // nazwa hosta
  const name = parts.pop() ?? "";
  return { ...s, repo: name, owner: parts.length ? parts.join("/") : s.owner };
}

function restoreLines(content: string, line: number, block: string[]): string {
  const eol = content.includes("\r\n") ? "\r\n" : "\n";
  const lines = content.split(/\r?\n/);
  lines.splice(Math.min(line, lines.length), 0, ...block);
  return lines.join(eol);
}

export const app = new AppStore();
