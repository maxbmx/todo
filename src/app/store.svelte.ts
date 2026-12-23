import { addDays, today, type IsoDate } from "../core/dates";
import {
  addSection as addSectionMd, deleteTask as deleteTaskMd, insertTask, moveTaskBefore, newFileContent, removeSection as removeSectionMd,
  renameSection as renameSectionMd, renameTitle, reorderSections, taskBlock, toggleTask as toggleTaskMd, updateTask,
} from "../core/document";
import { mergeText } from "../core/merge";
import { joinTags, writeMeta } from "../core/meta";
import { parseTask, type Task } from "../core/task";
import { createKV } from "../platform/kv";
import { platformKind, type PlatformKind } from "../platform/os";
import { DemoVault, pickVault, restoreVault, vaultSupport, type SavedVault, type Vault } from "../vault";
import { buildLists, buildTasks, fold, LIST_COLORS, slug, type SmartId, type UiList, type UiTask } from "./model";

/** Listy w kolejności z ustawień; nowe (spoza zapisanej kolejności) na końcu, alfabetycznie. */
function orderLists(lists: UiList[], order: string[]): UiList[] {
  const rank = (p: string) => {
    const i = order.indexOf(p);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...lists].sort((a, b) => rank(a.path) - rank(b.path) || a.name.localeCompare(b.name, "pl"));
}

export type ViewId = SmartId | "search" | "trash" | string; // string = ścieżka pliku listy

export interface Settings {
  folder: string; // folder z listami w vaulcie, "" = główny
  digestTime: string; // "" = wyłączony
  hiddenSmart: Partial<Record<SmartId, boolean>>;
  recent: SavedVault[];
  /** Kolejność list w pasku bocznym (ścieżki); nowe listy na końcu. */
  listOrder: string[];
  /** Pasek boczny schowany (Mac/Windows, ⌘\). */
  sidebarHidden?: boolean;
}

// Jak w projekcie: na pasku bocznym Inbox i własne listy; listy inteligentne można włączyć w Ustawieniach.
const DEFAULTS: Settings = { folder: "todo", digestTime: "08:00", hiddenSmart: { today: true, upcoming: true, anytime: true, done: true }, recent: [], listOrder: ["todo/dom.md", "todo/praca.md", "todo/hobby.md"] };
/** Wykonane zadanie zostaje na liście 10 s, potem powoli znika przez 4 s. */
export const DONE_SHOW_MS = 4_000; // token dur-done
export const DONE_FADE_MS = 200; // token dur-anim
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
  /** Ostatni zapis do plików się nie udał (zmiany czekają w aplikacji). */
  saveError = $state(false);
  /** Pliki, których ostatni zapis się nie udał – ich zadania pokazują znak „wymaga uwagi” (S-11). */
  failed = $state<string[]>([]);

  // ---- interfejs ----
  view = $state<ViewId>("inbox");
  prevView = $state<ViewId>("inbox");
  query = $state("");
  showDone = $state(false);
  selected = $state<string | null>(null);
  composer = $state<Composer | null>(null);
  /** Nowe zadanie wpisywane w miejscu: wiersz na końcu sekcji ("sec:<nazwa>", "sec:" = bez sekcji). */
  inline = $state<string | null>(null);
  confirm = $state<{ kind: "task"; id: string } | { kind: "list"; path: string } | { kind: "trash" } | null>(null);
  toast = $state<{ id: number; text: string } | null>(null);
  /** Świeżo wykonane zadania: widoczne jeszcze przez chwilę ("show"), potem gasną ("fade"). */
  recentDone = $state<Record<string, "show" | "fade">>({});
  /** Lista, której nazwę właśnie zmieniamy w pasku bocznym. */
  renaming = $state<string | null>(null);
  /** Pole nowej listy w pasku bocznym. */
  newList = $state(false);
  /** Sekcja dodana przed chwilą – jej nazwa dostaje fokus, żeby od razu wpisać własną. */
  newSection = $state<{ path: string; name: string } | null>(null);
  settingsOpen = $state(false);
  shortcutsOpen = $state(false);
  phoneScreen = $state<"home" | "list">("home");
  /** Okno wyszukiwania (⌘K) na Macu: tekst i zaznaczony wynik. */
  searchOpen = $state(false);
  sq = $state("");
  sqi = $state(0);
  /** Schowany pasek boczny wysunięty tymczasowo po najechaniu. */
  sbPeek = $state(false);

  // ---- pochodne ----
  inboxPath = $derived(`${this.settings.folder ? `${this.settings.folder}/` : ""}inbox.md`);
  lists = $derived<UiList[]>(buildLists(this.files, this.inboxPath));
  userLists = $derived(orderLists(this.lists.filter((l) => !l.inbox), this.settings.listOrder));
  /** Wszystkie zadania, także te w „Ostatnio usuniętych”. */
  allTasks = $derived<UiTask[]>(buildTasks(this.files));
  tasks = $derived<UiTask[]>(this.allTasks.filter((t) => !t.deleted));
  trash = $derived<UiTask[]>(this.allTasks.filter((t) => t.deleted));
  current = $derived(this.lists.find((l) => l.path === this.view) ?? null);
  isList = $derived(!!this.current || this.view === "inbox");
  currentPath = $derived(this.view === "inbox" ? this.inboxPath : (this.current?.path ?? null));
  board = $derived(!!this.currentList()?.view && this.currentList()?.view === "board");

  private history: { before: Snapshot; after: Snapshot }[] = [];
  private redoStack: { before: Snapshot; after: Snapshot }[] = [];
  private typing = { key: "", at: 0 };
  private known: Record<string, string> = {}; // ostatnio zapisana/wczytana treść (baza do scalania)
  private stopWatch: (() => void) | null = null;
  private reloadBusy = false;

  currentList(): UiList | null {
    if (this.view === "inbox") return this.lists.find((l) => l.inbox) ?? { path: this.inboxPath, name: "Inbox", color: "#007aff", icon: "list", view: "list", inbox: true, sections: [] };
    return this.current;
  }

  // ================= start i vault =================
  async init(): Promise<void> {
    this.platform = await platformKind().catch(() => "web" as const);
    const saved = await kv.get<Settings>(KEY_SETTINGS);
    if (saved) this.settings = { ...DEFAULTS, ...saved, hiddenSmart: { ...(saved.hiddenSmart ?? DEFAULTS.hiddenSmart) }, recent: saved.recent ?? [], listOrder: saved.listOrder ?? [] };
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

  /** Ustawienia → „Otwórz inny folder”: wybrany folder to od razu folder z listami (każdy plik .md = lista). */
  async chooseFolder(): Promise<boolean> {
    const v = await pickVault();
    if (!v) return false;
    this.settings.folder = "";
    await this.saveSettings();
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
    await this.seedDefaults();
    this.watch();
    if (!(typeof this.view === "string" && this.view.endsWith(".md") && this.view in this.files) && this.view !== "trash") this.view = "inbox";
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
    this.view = "inbox";
    await this.reload(true);
    await this.seedDefaults();
    this.watch();
  }

  /**
   * Pusty folder (odczytany bez błędu, bez żadnego pliku .md) dostaje trzy listy na start: Dom, Praca, Hobby.
   * Nigdy przy błędzie odczytu – niedostępny folder to nie pusty folder.
   */
  private async seedDefaults(): Promise<void> {
    if (!this.vault || this.vault.kind === "demo" || this.error || Object.keys(this.files).length) return;
    const dir = this.settings.folder ? `${this.settings.folder}/` : "";
    const lists: [string, string, string, string][] = [["dom", "Dom", "#ff9500", "home"], ["praca", "Praca", "#007aff", "briefcase"], ["hobby", "Hobby", "#af52de", "star"]];
    const files: Record<string, string> = {};
    for (const [file, name, color, icon] of lists) files[`${dir}${file}.md`] = writeMeta(newFileContent(name), { color, icon });
    // Na start kilka przykładowych zadań w Domu.
    const dom = `${dir}dom.md`;
    files[dom] = `${(files[dom] ?? "").trimEnd()}\n\n- [ ] Posprzątać kuchnię\n- [ ] Kupić ręcznik papierowy\n- [ ] Wymienić żarówkę w garderobie\n`;
    await this.commit(files);
    this.history = [];
    this.settings.listOrder = Object.keys(files);
    await this.saveSettings();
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
      this.saveError = false;
      this.failed = this.failed.filter((p) => !paths.includes(p));
    } catch {
      // Zmiany zostają w aplikacji; pasek nad listą pozwala spróbować ponownie.
      this.saveError = true;
      this.failed = [...new Set([...this.failed, ...paths.filter((p) => this.files[p] !== this.known[p])])];
    } finally {
      this.saving = false;
    }
  }

  /** Ponawia zapis wszystkich plików, które różnią się od tego, co jest na dysku. */
  retrySave(): Promise<void> {
    const paths = [...new Set([...Object.keys(this.files), ...Object.keys(this.known)])].filter((p) => this.files[p] !== this.known[p]);
    this.queue = this.queue.then(() => this.persist(paths)).catch(() => undefined);
    return this.queue;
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
    if (this.selected && !this.allTasks.some((t) => t.id === this.selected)) this.selected = null;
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
    return id ? this.allTasks.find((t) => t.id === id) : undefined;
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
    if (id === "trash") return this.trash.length;
    const f = this.inView(id);
    return this.tasks.filter((t) => !t.done && f(t)).length;
  }

  visible(): UiTask[] {
    if (this.view === "trash") return this.trash;
    const f = this.inView(this.view);
    const showAll = this.view === "done" || this.view === "search" || (this.isList && this.showDone);
    const items = this.tasks.filter((t) => f(t) && (showAll || !t.done || t.id in this.recentDone));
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
    this.inline = null;
    this.showDone = false;
    this.phoneScreen = "list";
  }

  /** Wyniki okna wyszukiwania: tytuł, notatki i nazwa listy, bez polskich znaków i wielkości liter. */
  get sqHits(): UiTask[] {
    const q = fold(this.sq.trim());
    if (!q) return [];
    return this.tasks.filter((t) => fold(`${t.title} ${t.notes} ${t.tags.join(" ")} ${this.listOf(t.path)?.name ?? ""}`).includes(q)).slice(0, 20);
  }

  openSearch(): void {
    this.searchOpen = true;
    this.sq = "";
    this.sqi = 0;
    queueMicrotask(() => requestAnimationFrame(() => document.querySelector<HTMLInputElement>("[data-search-input]")?.focus()));
  }

  closeSearch(): void {
    this.searchOpen = false;
    this.sq = "";
  }

  /** Otwiera wynik: jego listę i szczegóły zadania (wykonane – z włączonym pokazywaniem wykonanych). */
  openHit(t: UiTask | undefined): void {
    if (!t) return;
    this.closeSearch();
    this.go(t.path === this.inboxPath ? "inbox" : t.path);
    if (t.done) this.showDone = true;
    this.selected = t.id;
    // Znalezione zadanie może być poza ekranem (np. w dalszej kolumnie tablicy).
    queueMicrotask(() => requestAnimationFrame(() => document.querySelector(`[data-tid="${CSS.escape(t.id)}"]:not([data-slot])`)?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" })));
  }

  toggleSidebar(): void {
    this.sbPeek = false;
    this.settings.sidebarHidden = !this.settings.sidebarHidden;
    void this.saveSettings();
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

  /** Otwiera wiersz nowego zadania na końcu sekcji bieżącej listy (na iPhonie i Macu tak samo). */
  openInline(section = ""): void {
    if (!this.isList) this.go("inbox");
    this.selected = null;
    this.composer = null;
    this.inline = `sec:${section}`;
    queueMicrotask(() => requestAnimationFrame(() => {
      const el = document.querySelector<HTMLInputElement>("[data-inline-input]");
      el?.focus();
      el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }));
  }

  /** Zapisuje wiersz nowego zadania (Enter albo kliknięcie obok). */
  async submitInline(text: string, keepOpen: boolean): Promise<void> {
    const key = this.inline;
    if (!keepOpen) this.inline = null;
    const path = this.currentPath;
    if (!key || !path || !text.trim()) return;
    await this.addTasks({ title: text, notes: "", tags: "", date: "", time: "", list: path, section: key.slice(4) });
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
      const nid = this.tasks.find((x) => x.path === t.path && x.done && x.ref.task.text === t.ref.task.text)?.id;
      if (!nid) return;
      this.recentDone = { ...this.recentDone, [nid]: "show" };
      setTimeout(() => {
        if (this.recentDone[nid]) this.recentDone = { ...this.recentDone, [nid]: "fade" };
      }, DONE_SHOW_MS);
      setTimeout(() => {
        const { [nid]: _, ...rest } = this.recentDone;
        this.recentDone = rest;
      }, DONE_SHOW_MS + DONE_FADE_MS);
    } else if (t.id in this.recentDone) {
      const { [t.id]: _, ...rest } = this.recentDone;
      this.recentDone = rest;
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

  /**
   * Usuwa zadanie do „Ostatnio usuniętych”: trafia do Inboxu jako anulowane (- [-] … ❌ data),
   * tak jak w Obsidian Tasks. Zadanie, które już tam jest, znika z pliku na zawsze.
   */
  async remove(id: string): Promise<void> {
    const t = this.task(id);
    if (!t) return;
    if (this.selected === id) this.selected = null;
    this.confirm = null;
    if (t.deleted) {
      await this.commit({ [t.path]: deleteTaskMd(this.files[t.path] ?? "", t.ref) });
      return this.flash("Usunięto na zawsze");
    }
    await this.commit(this.toTrash([t]));
    this.flash("Przeniesiono do Ostatnio usuniętych");
  }

  /** Zmiany plików: zadania wyjęte ze swoich list i dopisane do Inboxu jako anulowane. */
  private toTrash(items: UiTask[], drop: string[] = []): Snapshot {
    const out: Snapshot = {};
    const read = (p: string) => (p in out ? (out[p] ?? "") : p === this.inboxPath ? this.ensureFile(p) : (this.files[p] ?? ""));
    for (const t of [...items].sort((a, b) => b.ref.line - a.ref.line)) {
      const src = read(t.path);
      const block = taskBlock(src, t.ref);
      if (!block) continue;
      const [first, ...rest] = block.lines;
      const task = parseTask(first ?? "");
      if (!task) continue;
      out[t.path] = deleteTaskMd(src, t.ref);
      const trashed: Task = { ...task, indent: "", status: "-", done: true, doneDate: undefined, cancelledDate: this.day };
      out[this.inboxPath] = insertTask(read(this.inboxPath), trashed, "", rest.map((l) => l.trim()).join("\n"));
    }
    for (const p of drop) out[p] = null;
    return out;
  }

  /** Przywraca zadanie z „Ostatnio usuniętych” do Inboxu. */
  async restore(id: string): Promise<void> {
    const t = this.task(id);
    if (!t?.deleted) return;
    const task: Task = { ...t.ref.task, status: " ", done: false, cancelledDate: undefined };
    await this.commit({ [t.path]: updateTask(this.files[t.path] ?? "", t.ref, task) });
    if (this.selected === id) this.selected = null;
    this.flash("Przywrócono do Inboxu");
  }

  /** Opróżnia „Ostatnio usunięte” (można cofnąć). */
  async emptyTrash(): Promise<void> {
    const out: Snapshot = {};
    const byFile = new Map<string, UiTask[]>();
    for (const t of this.trash) byFile.set(t.path, [...(byFile.get(t.path) ?? []), t]);
    for (const [p, items] of byFile) {
      let content = this.files[p] ?? "";
      for (const t of [...items].sort((a, b) => b.ref.line - a.ref.line)) content = deleteTaskMd(content, t.ref);
      out[p] = content;
    }
    this.confirm = null;
    this.selected = null;
    if (Object.keys(out).length) await this.commit(out);
    this.flash("Opróżniono Ostatnio usunięte");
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

  async renameList(path: string, name: string): Promise<void> {
    const clean = name.trim();
    if (!clean || path === this.inboxPath) return;
    await this.commit({ [path]: renameTitle(this.files[path] ?? "", clean) });
  }

  async setBoard(path: string, board: boolean): Promise<void> {
    const content = writeMeta(this.ensureFile(path), { view: board ? "board" : undefined });
    if (content !== this.files[path]) await this.commit({ [path]: content });
  }

  /** Usuwa plik listy; jej zadania trafiają do „Ostatnio usuniętych”. */
  async deleteList(path: string): Promise<void> {
    const name = this.listOf(path)?.name ?? "";
    const items = this.tasks.filter((t) => t.path === path);
    await this.commit(this.toTrash(items, [path]));
    this.confirm = null;
    this.go("inbox");
    this.phoneScreen = "home"; // na telefonie wracamy do ekranu list
    this.flash(`Usunięto listę „${name}”`);
  }

  /** Nowa lista z paska bocznego: sama nazwa, kolor i ikonę zmienia się potem dwuklikiem w ikonę. */
  async quickList(name: string): Promise<void> {
    this.newList = false;
    if (!name.trim()) return;
    const color = LIST_COLORS[(this.userLists.length + 5) % LIST_COLORS.length] ?? "#007aff";
    await this.createList({ name: name.trim(), color, icon: "list", view: "list", sections: [] });
  }

  async setLook(path: string, look: { color?: string; icon?: string }): Promise<void> {
    const content = writeMeta(this.ensureFile(path), look);
    if (content !== this.files[path]) await this.commit({ [path]: content });
  }

  /** Kolejność list w pasku bocznym (przeciąganie). */
  async reorderLists(order: string[]): Promise<void> {
    this.settings.listOrder = order;
    await this.saveSettings();
  }

  /** Kolejność sekcji listy (przeciąganie kolumn tablicy albo nagłówków sekcji). */
  async reorderSections(path: string, order: string[]): Promise<void> {
    const content = reorderSections(this.files[path] ?? "", order.filter(Boolean));
    if (content !== this.files[path]) await this.commit({ [path]: content });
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

  // MVP bez dat: aplikacja nie planuje przypomnień (pola dat w plikach zostają nietknięte).
  private scheduleNotifications(): void {}
}

export const store = new Store();
