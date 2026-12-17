import { addDays, today, type IsoDate } from "../core/dates";
import {
  addSection as addSectionMd, deleteTask as deleteTaskMd, insertTask, moveTaskBefore, newFileContent, removeSection as removeSectionMd,
  renameSection as renameSectionMd, renameTitle, taskBlock, toggleTask as toggleTaskMd, updateTask,
} from "../core/document";
import { mergeText } from "../core/merge";
import { joinTags, writeMeta } from "../core/meta";
import { dailyDigests, taskReminders } from "../core/reminders";
import { parseTask, type Task } from "../core/task";
import { createKV } from "../platform/kv";
import { Notifier } from "../platform/notifications";
import { platformKind, type PlatformKind } from "../platform/os";
import { DemoVault, pickVault, restoreVault, vaultSupport, type SavedVault, type Vault } from "../vault";
import { buildLists, buildTasks, fold, slug, type SmartId, type UiList, type UiTask } from "./model";

export type ViewId = SmartId | "search" | string; // string = ścieżka pliku listy

export interface Settings {
  folder: string; // folder z listami w vaulcie, "" = główny
  digestTime: string; // "" = wyłączony
  hiddenSmart: Partial<Record<SmartId, boolean>>;
  recent: SavedVault[];
}

const DEFAULTS: Settings = { folder: "todo", digestTime: "08:00", hiddenSmart: {}, recent: [] };
const KEY_SETTINGS = "settings.v2";
const KEY_VAULT = "vault.v2";
const HISTORY = 100;

type Snapshot = Record<string, string | null>; // null = plik nie istnieje

export interface Composer {
  title: string;
  notes: string;
  tags: string;
  date: IsoDate | "";
  time: string;
  list: string; // ścieżka
  section: string;
}

export interface DropTarget {
  before: string | null; // id zadania
  drop: string | null; // "sec:<nazwa>" | "day:<data>" | "non:"
  list: string | null; // ścieżka listy w pasku bocznym
}

const kv = createKV();

class Store {
  // ---- dane ----
  vault = $state.raw<Vault | null>(null);
  files = $state.raw<Record<string, string>>({});
  settings = $state<Settings>({ ...DEFAULTS });
  ready = $state(false);
  /** Ekran startowy (wybór vaulta) zakończony. */
  welcomeDone = $state(false);
  error = $state("");
  platform = $state<PlatformKind>("web");
  day = $state<IsoDate>(today());
  saving = $state(false);

  // ---- interfejs ----
  view = $state<ViewId>("today");
  prevView = $state<ViewId>("today");
  query = $state("");
  showDone = $state(false);
  selected = $state<string | null>(null);
  composer = $state<Composer | null>(null);
  confirm = $state<{ kind: "task"; id: string } | { kind: "list"; path: string } | null>(null);
  toast = $state<{ id: number; text: string } | null>(null);
  justDone = $state<string | null>(null);
  /** Sekcja dodana przed chwilą – jej nazwa dostaje fokus, żeby od razu wpisać własną. */
  newSection = $state<{ path: string; name: string } | null>(null);
  settingsOpen = $state(false);
  shortcutsOpen = $state(false);
  listDialog = $state<{ editPath: string | null } | null>(null);
  phoneScreen = $state<"home" | "list">("home");

  // ---- pochodne ----
  inboxPath = $derived(`${this.settings.folder ? `${this.settings.folder}/` : ""}inbox.md`);
  lists = $derived<UiList[]>(buildLists(this.files, this.inboxPath));
  userLists = $derived(this.lists.filter((l) => !l.inbox));
  tasks = $derived<UiTask[]>(buildTasks(this.files));
  current = $derived(this.lists.find((l) => l.path === this.view) ?? null);
  isList = $derived(!!this.current || this.view === "inbox");
  currentPath = $derived(this.view === "inbox" ? this.inboxPath : (this.current?.path ?? null));
  board = $derived(!!this.currentList()?.view && this.currentList()?.view === "board");

  private history: { before: Snapshot; after: Snapshot }[] = [];
  private redoStack: { before: Snapshot; after: Snapshot }[] = [];
  private typing = { key: "", at: 0 };
  private known: Record<string, string> = {}; // ostatnio zapisana/wczytana treść (baza do scalania)
  private stopWatch: (() => void) | null = null;
  private notifier: Notifier | null = null;
  private notifyTimer: ReturnType<typeof setTimeout> | undefined;
  private reloadBusy = false;

  currentList(): UiList | null {
    if (this.view === "inbox") return this.lists.find((l) => l.inbox) ?? { path: this.inboxPath, name: "Inbox", color: "#007aff", icon: "list", view: "list", inbox: true, sections: [] };
    return this.current;
  }

  // ================= start i vault =================
  async init(): Promise<void> {
    this.platform = await platformKind().catch(() => "web" as const);
    const saved = await kv.get<Settings>(KEY_SETTINGS);
    if (saved) this.settings = { ...DEFAULTS, ...saved, hiddenSmart: { ...(saved.hiddenSmart ?? {}) }, recent: saved.recent ?? [] };
    const params = new URLSearchParams(location.search);
    if (params.has("demo")) {
      await this.open(new DemoVault(), false);
      this.welcomeDone = true;
    } else {
      const vault = await restoreVault(await kv.get<SavedVault>(KEY_VAULT));
      if (vault) {
        await this.open(vault, false);
        this.welcomeDone = true;
      }
    }
    this.ready = true;
    setInterval(() => {
      const d = today();
      if (d !== this.day) this.day = d;
    }, 60_000);
  }

  get support() {
    return vaultSupport();
  }

  async chooseVault(): Promise<boolean> {
    const v = await pickVault();
    if (!v) return false;
    await this.open(v, true);
    return true;
  }

  async openDemo(): Promise<void> {
    await this.open(new DemoVault(), true);
  }

  async reopen(saved: SavedVault): Promise<boolean> {
    const v = await restoreVault(saved, true);
    if (!v) {
      this.flash("Nie mam dostępu do tego folderu. Wybierz go ponownie.");
      return false;
    }
    await this.open(v, true);
    return true;
  }

  private async open(vault: Vault, remember: boolean): Promise<void> {
    this.stopWatch?.();
    this.vault = vault;
    this.files = {};
    this.known = {};
    this.history = [];
    this.redoStack = [];
    this.selected = null;
    this.composer = null;
    this.error = "";
    if (remember && vault.kind !== "demo") {
      await kv.set(KEY_VAULT, vault.saved());
      const recent = [vault.saved(), ...this.settings.recent.filter((r) => JSON.stringify(r) !== JSON.stringify(vault.saved()))].slice(0, 5);
      this.settings.recent = recent;
      await this.saveSettings();
    }
    await this.reload(true);
    this.watch();
    if (!this.lists.length || this.view === "today") this.view = "today";
  }

  private watch(): void {
    this.stopWatch?.();
    if (!this.vault) return;
    this.stopWatch = this.vault.watch(this.settings.folder, () => void this.reload());
  }

  async setFolder(folder: string): Promise<void> {
    this.settings.folder = folder;
    await this.saveSettings();
    this.history = [];
    this.view = "today";
    await this.reload(true);
    this.watch();
  }

  async saveSettings(): Promise<void> {
    await kv.set(KEY_SETTINGS, $state.snapshot(this.settings));
    this.scheduleNotifications();
  }

  /** Wczytuje pliki listy z vaulta; zmiany z zewnątrz (Obsidian, iCloud) zastępują to, co na ekranie. */
  async reload(force = false): Promise<void> {
    if (!this.vault || this.reloadBusy) return;
    this.reloadBusy = true;
    try {
      const listed = await this.vault.list(this.settings.folder);
      const next: Record<string, string> = {};
      let changed = force || listed.length !== Object.keys(this.files).length;
      for (const f of listed) {
        const pending = f.path in this.files && this.known[f.path] !== this.files[f.path];
        const content = pending ? (this.files[f.path] ?? "") : await this.vault.read(f.path);
        next[f.path] = content;
        if (this.files[f.path] !== content) changed = true;
      }
      // Pliki utworzone w aplikacji, jeszcze nie zapisane, zostają.
      for (const p of Object.keys(this.files)) if (!(p in next) && this.known[p] === undefined) next[p] = this.files[p] ?? "";
      if (changed) {
        for (const [p, c] of Object.entries(next)) if (this.known[p] === undefined || this.known[p] === this.files[p]) this.known[p] = c;
        this.files = next;
        this.scheduleNotifications();
      }
      this.error = "";
    } catch (err) {
      this.error = `Nie udało się odczytać vaulta: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      this.reloadBusy = false;
    }
  }

  // ================= zapis, historia =================
  /**
   * Zmienia pliki i zapisuje je w vaulcie. Gdy plik zmienił się w międzyczasie z zewnątrz,
   * scala obie wersje (nic nie ginie). Każda zmiana trafia do historii ⌘Z.
   */
  private async commit(after: Snapshot, opts: { typingKey?: string } = {}): Promise<void> {
    const before: Snapshot = {};
    for (const p of Object.keys(after)) before[p] = p in this.files ? (this.files[p] ?? "") : null;
    const now = Date.now();
    const coalesce = opts.typingKey && this.typing.key === opts.typingKey && now - this.typing.at < 1000 && this.history.length;
    if (coalesce) {
      const last = this.history[this.history.length - 1]!;
      last.after = { ...last.after, ...after };
    } else {
      this.history.push({ before, after });
      if (this.history.length > HISTORY) this.history.shift();
    }
    this.typing = { key: opts.typingKey ?? "", at: now };
    this.redoStack = [];
    await this.apply(after);
  }

  private queue: Promise<void> = Promise.resolve();

  private apply(snap: Snapshot): Promise<void> {
    const files = { ...this.files };
    for (const [p, c] of Object.entries(snap)) {
      if (c === null) delete files[p];
      else files[p] = c;
    }
    this.files = files;
    this.scheduleNotifications();
    const paths = Object.keys(snap);
    // Zapisy po kolei; zawsze najnowsza treść (szybkie pisanie nie nadpisze nowszego starszym).
    this.queue = this.queue.then(() => this.persist(paths)).catch(() => undefined);
    return this.queue;
  }

  private async persist(paths: string[]): Promise<void> {
    if (!this.vault) return;
    this.saving = true;
    try {
      for (const p of paths) {
        if (!(p in this.files)) {
          if (p in this.known) await this.vault.remove(p);
          delete this.known[p];
          continue;
        }
        let content = this.files[p] ?? "";
        if (this.known[p] === content) continue;
        let disk: string | null = null;
        try {
          disk = await this.vault.read(p);
        } catch {
          disk = null;
        }
        const base = this.known[p];
        if (disk !== null && base !== undefined && disk !== base && disk !== content) {
          // Plik zmieniono w międzyczasie z zewnątrz (Obsidian, iCloud): połącz obie wersje.
          content = mergeText(base, content, disk).content;
          this.files = { ...this.files, [p]: content };
        }
        if (p.includes("/")) await this.vault.mkdir(p.split("/").slice(0, -1).join("/"));
        await this.vault.write(p, content);
        this.known[p] = content;
      }
      this.error = "";
    } catch (err) {
      this.error = `Nie udało się zapisać: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      this.saving = false;
    }
  }

  async undo(): Promise<void> {
    const h = this.history.pop();
    if (!h) return;
    this.redoStack.push(h);
    this.typing = { key: "", at: 0 };
    await this.apply(h.before);
    this.afterHistory();
  }

  async redo(): Promise<void> {
    const h = this.redoStack.pop();
    if (!h) return;
    this.history.push(h);
    await this.apply(h.after);
    this.afterHistory();
  }

  private afterHistory(): void {
    this.toast = null;
    this.confirm = null;
    if (this.selected && !this.tasks.some((t) => t.id === this.selected)) this.selected = null;
    if (typeof this.view === "string" && this.view.endsWith(".md") && !(this.view in this.files)) this.view = "inbox";
  }

  flash(text: string): void {
    const id = Date.now();
    this.toast = { id, text };
    setTimeout(() => {
      if (this.toast?.id === id) this.toast = null;
    }, 6000);
  }

  // ================= widoki =================
  task(id: string | null): UiTask | undefined {
    return id ? this.tasks.find((t) => t.id === id) : undefined;
  }

  listOf(path: string): UiList | undefined {
    return this.lists.find((l) => l.path === path);
  }

  inView(id: ViewId): (t: UiTask) => boolean {
    const d = this.day;
    const q = fold(this.query.trim());
    switch (id) {
      case "inbox":
        return (t) => t.path === this.inboxPath;
      case "today":
        return (t) => !!t.date && t.date <= d;
      case "upcoming":
        return (t) => !!t.date && t.date > d;
      case "anytime":
        return (t) => !t.date && t.path !== this.inboxPath;
      case "done":
        return (t) => t.done;
      case "search":
        return (t) => !!q && fold(`${t.title} ${t.notes} ${t.tags.join(" ")} ${this.listOf(t.path)?.name ?? ""}`).includes(q);
      default:
        return (t) => t.path === id;
    }
  }

  count(id: ViewId): number {
    if (id === "done") return 0;
    const f = this.inView(id);
    return this.tasks.filter((t) => !t.done && f(t)).length;
  }

  visible(): UiTask[] {
    const f = this.inView(this.view);
    const showAll = this.view === "done" || this.view === "search" || (this.isList && this.showDone);
    const items = this.tasks.filter((t) => f(t) && (showAll || !t.done || t.id === this.justDone));
    if (this.view === "done") items.sort((a, b) => (b.ref.task.doneDate ?? "").localeCompare(a.ref.task.doneDate ?? "")).splice(300);
    if (this.view === "today" || this.view === "upcoming") items.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "") || (a.time ?? "99").localeCompare(b.time ?? "99"));
    return items;
  }

  sectionsOf(path: string): string[] {
    const list = this.listOf(path);
    const fromTasks = this.tasks.filter((t) => t.path === path).map((t) => t.section);
    const all = [...new Set([...fromTasks, ...(list?.sections ?? [])])];
    return all.includes("") ? ["", ...all.filter((s) => s)] : all;
  }

  go(view: ViewId): void {
    this.view = view;
    this.prevView = view;
    this.query = "";
    this.selected = null;
    this.composer = null;
    this.showDone = false;
    this.phoneScreen = "list";
  }

  search(q: string): void {
    if (q) {
      if (this.view !== "search") this.prevView = this.view;
      this.view = "search";
    } else if (this.view === "search") this.view = this.prevView;
    this.query = q;
    this.selected = null;
  }

  // ================= zadania =================
  private ensureFile(path: string): string {
    if (path in this.files) return this.files[path] ?? "";
    return path === this.inboxPath ? newFileContent("Inbox") : newFileContent(path.split("/").pop()?.replace(/\.md$/, "") ?? "Lista");
  }

  startCompose(opts: Partial<Composer> = {}): void {
    const list = opts.list ?? (this.isList ? (this.currentPath ?? this.inboxPath) : this.inboxPath);
    const date = opts.date ?? (this.view === "today" ? this.day : this.view === "upcoming" ? addDays(this.day, 1) : "");
    this.composer = { title: "", notes: "", tags: "", time: "", section: "", ...opts, list, date };
    this.selected = null;
  }

  async addTasks(c: Composer): Promise<void> {
    const titles = c.title.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!titles.length) return;
    let content = this.ensureFile(c.list);
    for (const title of titles) {
      const task: Task = { indent: "", done: false, text: joinTags(title, c.tags) };
      if (c.date) task.due = c.date;
      if (c.time) task.reminder = c.time.padStart(5, "0");
      content = insertTask(content, task, c.section, titles.length === 1 ? c.notes : "");
    }
    await this.commit({ [c.list]: content });
  }

  async toggle(id: string): Promise<void> {
    const t = this.task(id);
    if (!t) return;
    const content = toggleTaskMd(this.files[t.path] ?? "", t.ref, this.day);
    const willBeDone = !t.done;
    await this.commit({ [t.path]: content });
    if (willBeDone) {
      this.flash("Wykonane");
      const nid = this.tasks.find((x) => x.path === t.path && x.done && x.ref.task.text === t.ref.task.text)?.id ?? null;
      this.justDone = nid;
      setTimeout(() => {
        if (this.justDone === nid) this.justDone = null;
      }, 900);
    }
  }

  /** Zmienia pola zadania. Zwraca nowe id (zmienia się przy zmianie tytułu). */
  async update(id: string, patch: { title?: string; tags?: string; notes?: string; date?: IsoDate | ""; time?: string }, typing = false): Promise<string | null> {
    const t = this.task(id);
    if (!t) return null;
    const task: Task = { ...t.ref.task };
    if (patch.title !== undefined || patch.tags !== undefined) {
      task.text = joinTags(patch.title ?? t.title, patch.tags ?? t.tags.join(" ")) || t.ref.task.text;
    }
    if (patch.date !== undefined) {
      if (!patch.date) {
        delete task.due;
        delete task.scheduled;
        delete task.reminder;
      } else if (task.scheduled) task.scheduled = patch.date;
      else task.due = patch.date;
    }
    if (patch.time !== undefined) {
      task.reminder = patch.time ? patch.time.padStart(5, "0") : undefined;
      if (patch.time && !task.due && !task.scheduled) task.due = this.day;
    }
    const content = updateTask(this.files[t.path] ?? "", t.ref, task, patch.notes);
    // commit zmienia pliki od razu (synchronicznie), zapis na dysk trwa w tle.
    const saving = this.commit({ [t.path]: content }, typing ? { typingKey: `${t.path}|${t.ref.line}` } : {});
    const same = this.tasks.find((x) => x.path === t.path && x.ref.line === t.ref.line);
    if (this.selected === id) this.selected = same?.id ?? null;
    await saving;
    return same?.id ?? null;
  }

  async remove(id: string): Promise<void> {
    const t = this.task(id);
    if (!t) return;
    await this.commit({ [t.path]: deleteTaskMd(this.files[t.path] ?? "", t.ref) });
    if (this.selected === id) this.selected = null;
    this.confirm = null;
    this.flash("Usunięto zadanie");
  }

  /** Przenosi zadanie: do listy (pasek boczny), do sekcji (przed innym zadaniem albo na koniec) albo na dzień. */
  async move(id: string, target: DropTarget): Promise<void> {
    const t = this.task(id);
    if (!t) return;
    const src = this.files[t.path] ?? "";
    const before = target.before ? this.task(target.before) : undefined;
    if (target.list && target.list !== t.path) {
      const block = taskBlock(src, t.ref);
      if (!block) return;
      const dest = this.ensureFile(target.list);
      const [first, ...rest] = block.lines;
      const task = parseTask(first ?? "");
      if (!task) return;
      const destContent = insertTask(dest, task, "", rest.map((l) => l.trim()).join("\n"));
      const wasSelected = this.selected === id;
      await this.commit({ [t.path]: deleteTaskMd(src, t.ref), [target.list]: destContent });
      if (wasSelected) {
        const moved = this.tasks.filter((x) => x.path === target.list && x.ref.task.text === task.text);
        this.selected = moved[moved.length - 1]?.id ?? null;
      }
      this.flash(`Przeniesiono do listy „${this.listOf(target.list)?.name ?? "Inbox"}”`);
      return;
    }
    if (target.drop?.startsWith("day:")) {
      await this.update(id, { date: target.drop.slice(4) });
      return;
    }
    if (target.drop?.startsWith("sec:")) {
      const section = target.drop.slice(4);
      const path = this.currentPath ?? t.path;
      if (path !== t.path) return;
      const ref = before && before.path === path && before.id !== id ? before.ref : null;
      await this.commit({ [path]: moveTaskBefore(src, t.ref, ref, section) });
    }
  }

  // ================= listy i sekcje =================
  async createList(o: { name: string; color: string; icon: string; view: "list" | "board"; sections: string[] }): Promise<void> {
    const folder = this.settings.folder;
    let base = slug(o.name);
    let path = `${folder ? `${folder}/` : ""}${base}.md`;
    for (let i = 2; path in this.files; i++) path = `${folder ? `${folder}/` : ""}${base}-${i}.md`;
    let content = writeMeta(newFileContent(o.name.trim()), { color: o.color, icon: o.icon, view: o.view === "board" ? "board" : undefined });
    for (const s of o.sections) content = addSectionMd(content, s);
    await this.commit({ [path]: content });
    this.go(path);
  }

  async editList(path: string, o: { name: string; color: string; icon: string; view: "list" | "board" }): Promise<void> {
    let content = this.files[path] ?? this.ensureFile(path);
    if (path !== this.inboxPath) content = renameTitle(content, o.name);
    content = writeMeta(content, { color: o.color, icon: o.icon, view: o.view === "board" ? "board" : undefined });
    await this.commit({ [path]: content });
  }

  async renameList(path: string, name: string): Promise<void> {
    const clean = name.trim();
    if (!clean || path === this.inboxPath) return;
    await this.commit({ [path]: renameTitle(this.files[path] ?? "", clean) });
  }

  async setBoard(path: string, board: boolean): Promise<void> {
    const content = writeMeta(this.ensureFile(path), { view: board ? "board" : undefined });
    if (content !== this.files[path]) await this.commit({ [path]: content });
  }

  async deleteList(path: string): Promise<void> {
    const name = this.listOf(path)?.name ?? "";
    await this.commit({ [path]: null });
    this.confirm = null;
    this.go("inbox");
    this.phoneScreen = "home"; // na telefonie wracamy do ekranu list
    this.flash(`Usunięto listę „${name}”`);
  }

  async addSection(path: string): Promise<string> {
    const existing = this.sectionsOf(path);
    let name = "Nowa sekcja";
    for (let i = 2; existing.includes(name); i++) name = `Nowa sekcja ${i}`;
    this.newSection = { path, name };
    await this.commit({ [path]: addSectionMd(this.ensureFile(path), name) });
    return name;
  }

  async renameSection(path: string, from: string, to: string): Promise<void> {
    const clean = to.trim();
    if (!clean || clean === from) return;
    await this.commit({ [path]: renameSectionMd(this.files[path] ?? "", from, clean) });
  }

  async removeSection(path: string, name: string): Promise<void> {
    await this.commit({ [path]: removeSectionMd(this.files[path] ?? "", name) });
    this.flash(`Usunięto sekcję „${name}”`);
  }

  // ================= powiadomienia =================
  private scheduleNotifications(): void {
    clearTimeout(this.notifyTimer);
    this.notifyTimer = setTimeout(() => void this.reschedule(), 1000);
  }

  private async reschedule(): Promise<void> {
    if (!this.vault) return;
    this.notifier ??= new Notifier(this.platform);
    const refs = this.tasks.map((t) => t.ref);
    const now = new Date();
    const planned = [...taskReminders(refs, now), ...(this.settings.digestTime ? dailyDigests(refs, now, this.day, this.settings.digestTime) : [])];
    if (planned.length) await this.notifier.ensurePermission().catch(() => false);
    await this.notifier.replaceAll(planned).catch(() => undefined);
  }
}

export const store = new Store();
