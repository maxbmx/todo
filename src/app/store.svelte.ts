import { flushSync } from "svelte";
import { taskCount, taskName } from "../ui/texts";
import { groupsFor } from "./groups";
import { stopLeaving, withMotion } from "./listmotion";
import { doneSound, setSounds } from "./sound";
import { setHaptics } from "../platform/haptics";
import { diffDays, today, type IsoDate } from "../core/dates";
import {
  addSection as addSectionMd, addSubtask as addSubtaskMd, deleteTask as deleteTaskMd, insertTask, moveBlock, moveBlocks, moveSection as moveSectionMd, moveSubtask as moveSubtaskMd, moveTaskBefore, nestBlocks, newFileContent,
  purgeTrash as purgeTrashMd, removeSection as removeSectionMd, renameSection as renameSectionMd, renameTitle, reorderSections, tasksIn, toggleTask as toggleTaskMd, updateTask,
} from "../core/document";
import { INDEX_FILE, parseIndex, writeIndex } from "../core/index-file";
import { mergeText } from "../core/merge";
import { joinTags, readMeta, writeMeta } from "../core/meta";
import type { Task } from "../core/task";
import { createKV } from "../platform/kv";
import { platformKind, type PlatformKind } from "../platform/os";
import { DemoVault, forgetBrowserVaults, pickVault, restoreVault, vaultSupport, type SavedVault, type Vault } from "../vault";
import { account } from "./account.svelte";
import { openCount, buildLists, buildTasks, clampSide, fold, isListFile, isPlainFile, LIST_COLORS, slug, type UiList, type UiTask } from "./model";

/** Po tylu dniach usunięte zadania znikają z plików. */
const TRASH_DAYS = 30;

/** Listy w kolejności z index.md (nazwy plików); nowe (spoza indeksu) na końcu, alfabetycznie. */
function orderLists(lists: UiList[], order: string[]): UiList[] {
  const rank = (p: string) => {
    const i = order.indexOf(p.split("/").pop() ?? p);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...lists].sort((a, b) => rank(a.path) - rank(b.path) || a.name.localeCompare(b.name, "pl"));
}

export type ViewId = "inbox" | "search" | "trash" | string; // string = ścieżka pliku listy

export interface Settings {
  folder: string; // folder z listami w vaulcie, "" = główny
  recent: SavedVault[];
  /** Kolejność list z dawnych wersji (zanim była w index.md); tylko do migracji. */
  listOrder?: string[];
  /** Motyw: jak system, jasny albo ciemny (na tym urządzeniu). */
  theme?: "system" | "light" | "dark";
  /** Pasek boczny schowany (Mac/Windows, ⌘\). */
  sidebarHidden?: boolean;
  /** Szerokość paska bocznego w px (SET-04); brak = domyślna. */
  sidebarWidth?: number;
  /** Dźwięki (SET-05) i wibracje (SET-06); brak = włączone. */
  sounds?: boolean;
  haptics?: boolean;
}

const DEFAULTS: Settings = { folder: "todo", recent: [], theme: "system" };
/** Kolejność list w trybie pokazowym, gdy folder nie ma jeszcze index.md. */
const DEFAULT_ORDER = ["dom.md", "praca.md", "hobby.md"];
/** Wykonane zadanie zostaje na liście 4 s od ostatniego odhaczenia, potem znika w 200 ms. */
const DONE_SHOW_MS = 4_000; // token dur-done
const DONE_FADE_MS = 200; // token dur-anim
const KEY_SETTINGS = "settings.v2";
const KEY_VAULT = "vault.v2";
const HISTORY = 100;

type Snapshot = Record<string, string | null>; // null = plik nie istnieje

export interface NewTasks {
  title: string; // kilka linii = kilka zadań
  notes: string;
  list: string; // ścieżka
  section: string;
}

export interface DropTarget {
  before: string | null; // id zadania
  drop: string | null; // "sec:<nazwa>" | "sub:<id zadania>" (kolejność podzadań) | "non:"
  list: string | null; // ścieżka listy w pasku bocznym
  trash?: boolean; // pole „Usuń” na tablicy (DND-10)
}

const kv = createKV();

class Store {
  // ---- dane ----
  vault = $state.raw<Vault | null>(null);
  files = $state.raw<Record<string, string>>({});
  settings = $state<Settings>({ ...DEFAULTS });
  ready = $state(false);
  /** GEN-11: trwa wczytywanie folderu (szkielet ekranu). */
  loading = $state(false);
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
  /** Wykonane odsłonięte na chwilę (np. otwarcie wykonanego zadania z wyszukiwania), bez zmiany pliku. */
  revealDone = $state(false);
  private active = $state<string | null>(null);
  /** TASK-15: zaznaczone razem (co najmniej 2 zadania główne jednej listy, wśród nich `selected`); inaczej puste. */
  private many = $state.raw<ReadonlySet<string>>(new Set());
  /** Od tego zadania liczy się zakres Shift. */
  private anchor: string | null = null;
  /** Zaznaczone zadanie (w grupie: ostatnio wskazane). Przypisanie zaznacza tylko je. */
  get selected(): string | null {
    return this.active;
  }
  set selected(id: string | null) {
    this.active = this.anchor = id;
    if (this.many.size) this.many = new Set();
  }
  /** Otwarte menu zadania: id i miejsce na ekranie (przycisk ⋯ albo kursor). */
  menu = $state.raw<{ id: string; rect: { left: number; right: number; top: number; bottom: number }; cursor: boolean } | null>(null);
  /** Zadanie, które ma przejść do edycji w miejscu (Enter na zaznaczonym). */
  editing = $state<string | null>(null);
  /** Zadanie edytowane w miejscu: zostaje na liście, nawet gdy ktoś odhaczy je na innym urządzeniu. */
  typing = $state<string | null>(null);
  /** Nowe zadanie wpisywane w miejscu: wiersz na końcu sekcji ("sec:<nazwa>", "sec:" = bez sekcji) albo podzadań ("sub:<id zadania>"). */
  inline = $state<string | null>(null);
  confirm = $state<{ kind: "task"; id: string } | { kind: "list"; path: string } | { kind: "trash" } | null>(null);
  /** Komunikat; `rev` = numer zmiany w historii, którą cofa jego „Cofnij” (brak = komunikat bez cofania). */
  toast = $state<{ id: number; text: string; rev?: number } | null>(null);
  /** Rośnie z każdą nową zmianą w historii ⌘Z – „Cofnij” w komunikacie działa tylko dla zmiany, którą opisuje. */
  private histRev = 0;
  /** Świeżo wykonane zadania: widoczne jeszcze przez chwilę ("show"), potem gasną ("fade"). */
  recentDone = $state<Record<string, "show" | "fade">>({});
  /** Jedno odliczanie na zadanie – nowe odhaczenie zaczyna od nowa, otwarcie zadania je kasuje. */
  private doneTimers = new Map<string, object>();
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
  /** Podfolder z listami; na koncie nie ma folderów (SYNC-32). */
  folder = $derived(this.vault?.kind === "account" ? "" : this.settings.folder);
  inboxPath = $derived(`${this.folder ? `${this.folder}/` : ""}inbox.md`);
  lists = $derived<UiList[]>(buildLists(this.files, this.inboxPath));
  indexPath = $derived(`${this.folder ? `${this.folder}/` : ""}${INDEX_FILE}`);
  listOrder = $derived(this.indexPath in this.files ? parseIndex(this.files[this.indexPath] ?? "") : (this.settings.listOrder?.map((p) => p.split("/").pop() ?? p) ?? DEFAULT_ORDER));
  userLists = $derived(orderLists(this.lists.filter((l) => !l.inbox && !l.deleted), this.listOrder));
  /** Wszystkie zadania najwyższego poziomu, także te w „Ostatnio usuniętych”; podzadania są w `subs`. */
  allTasks = $derived<UiTask[]>(buildTasks(this.files, this.vault?.account && ((p) => this.vault?.account?.file(p))));
  tasks = $derived<UiTask[]>(this.allTasks.filter((t) => !t.deleted));
  /** Kosz: usunięte zadania (z podzadaniami w środku) i pojedyncze usunięte podzadania. */
  trash = $derived<UiTask[]>(this.allTasks.flatMap((t) => (t.deleted ? [t] : t.subs.filter((s) => s.deleted))));
  private byId = $derived(new Map(this.allTasks.flatMap((t) => [t, ...t.subs]).map((t) => [t.id, t])));
  current = $derived(this.lists.find((l) => l.path === this.view) ?? null);
  isList = $derived(!!this.current || this.view === "inbox");
  currentPath = $derived(this.view === "inbox" ? this.inboxPath : (this.current?.path ?? null));
  board = $derived(!!this.currentList()?.view && this.currentList()?.view === "board");
  /** „Pokaż wykonane” bieżącej listy (z pliku) albo odsłonięte na chwilę. */
  showDone = $derived(!!this.currentList()?.showCompleted || this.revealDone);

  /** `made`: zmiana trafiła do silnika synchronizacji (tryb konta), więc on ją cofa. */
  private history: { before: Snapshot; after: Snapshot; made?: boolean }[] = [];
  private redoStack: { before: Snapshot; after: Snapshot; made?: boolean }[] = [];
  private known: Record<string, string> = {}; // ostatnio zapisana/wczytana treść (baza do scalania)
  private stopWatch: (() => void) | null = null;
  private reloadBusy = false;

  currentList(): UiList | null {
    if (this.view === "inbox") return this.lists.find((l) => l.inbox) ?? { path: this.inboxPath, name: "Inbox", color: "#007aff", icon: "list", view: "list", inbox: true, sections: [], showCompleted: false };
    return this.current;
  }

  // ================= start i vault =================
  async init(): Promise<void> {
    this.platform = await platformKind().catch(() => "web" as const);
    const saved = await kv.get<Settings>(KEY_SETTINGS);
    if (saved) this.settings = { ...DEFAULTS, ...saved, recent: saved.recent ?? [] };
    this.applyFeedback();
    const params = new URLSearchParams(location.search);
    if (params.has("demo")) {
      // Testy stanu wczytywania: ?demo&delay=<ms> opóźnia wczytanie przykładowego folderu.
      const delay = Number(params.get("delay")) || 0;
      if (delay) {
        this.ready = true;
        this.loading = true;
        await new Promise((r) => setTimeout(r, delay));
      }
      const demo = new DemoVault();
      // Dostęp testów e2e do plików trybu pokazowego (odczyt, zmiana z zewnątrz, błąd zapisu). Tylko ?demo.
      (window as unknown as { __demo?: DemoVault }).__demo = demo;
      await this.open(demo, false);
      this.welcomeDone = true;
    } else {
      const saved = await kv.get<SavedVault>(KEY_VAULT);
      account.gone = () => void this.opening.then(() => this.closeAccount());
      const vault = account.enabled ? ((await account.fromLogin()) ?? (saved?.kind === "account" ? await account.restore(saved) : null)) : null;
      if (vault) await this.openAccount(vault);
      else {
        const folder = await restoreVault(saved);
        if (folder) {
          await this.open(folder, false);
          this.welcomeDone = true;
        }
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

  /** Trwające otwieranie konta: wylogowanie, które przyjdzie w trakcie, musi na nie poczekać. */
  private opening: Promise<void> = Promise.resolve();
  private async openAccount(vault: Vault): Promise<void> {
    this.opening = this.open(vault, !account.shared); // z cudzego urządzenia nic nie zapamiętujemy (SYNC-15)
    await this.opening;
    this.welcomeDone = true;
  }

  /** Po wylogowaniu: ekran startowy i nic na ekranie z poprzedniego konta. */
  async closeAccount(): Promise<void> {
    this.stopWatch?.();
    this.vault = null;
    this.files = {};
    this.history = [];
    this.redoStack = [];
    this.selected = null;
    this.settingsOpen = false;
    this.welcomeDone = false;
    this.view = "inbox";
    this.phoneScreen = "home";
    await kv.set(KEY_VAULT, undefined);
  }

  async openDemo(): Promise<void> {
    await this.open(new DemoVault(), true);
  }

  async reopen(saved: SavedVault): Promise<boolean> {
    const v = await restoreVault(saved, true);
    if (!v) {
      this.flash("Nie mam dostępu do tego folderu. Wybierz go ponownie.", false);
      return false;
    }
    await this.open(v, true);
    return true;
  }

  private async open(vault: Vault, remember: boolean): Promise<void> {
    this.loading = true;
    try {
      await this.openInner(vault, remember);
    } finally {
      this.loading = false;
    }
  }

  private async openInner(vault: Vault, remember: boolean): Promise<void> {
    this.stopWatch?.();
    this.vault = vault;
    this.files = {};
    this.known = {};
    this.stamps = {};
    this.history = [];
    this.redoStack = [];
    this.forgetDone([...this.doneTimers.keys()]);
    this.selected = null;
    this.error = "";
    if (remember && vault.kind !== "demo") {
      await kv.set(KEY_VAULT, vault.saved());
    }
    if (remember && vault.kind !== "demo" && vault.kind !== "account") {
      const recent = [vault.saved(), ...this.settings.recent.filter((r) => JSON.stringify(r) !== JSON.stringify(vault.saved()))].slice(0, 5);
      this.settings.recent = recent;
      await this.saveSettings();
      if (vault.kind === "browser") void forgetBrowserVaults(recent.flatMap((v) => (v.kind === "browser" ? [v.id] : []))).catch(() => undefined);
    }
    await this.reload(true);
    await this.seedDefaults();
    await this.purgeTrash();
    this.watch();
    if (!(typeof this.view === "string" && this.view.endsWith(".md") && this.view in this.files) && this.view !== "trash") this.view = "inbox";
  }

  private watch(): void {
    this.stopWatch?.();
    if (!this.vault) return;
    this.stopWatch = this.vault.watch(this.folder, () => void this.reload());
  }

  async setFolder(folder: string): Promise<void> {
    this.settings.folder = folder;
    await this.saveSettings();
    this.history = [];
    this.view = "inbox";
    await this.reload(true);
    await this.seedDefaults();
    await this.purgeTrash();
    this.watch();
  }

  /**
   * Pusty folder (odczytany bez błędu, bez żadnego pliku .md) dostaje trzy listy na start: Dom, Praca, Hobby.
   * Nigdy przy błędzie odczytu – niedostępny folder to nie pusty folder.
   */
  private async seedDefaults(): Promise<void> {
    if (!this.vault || this.vault.kind === "demo" || this.error || Object.keys(this.files).length) return;
    const dir = this.folder ? `${this.folder}/` : "";
    const lists: [string, string, string, string][] = [["dom", "Dom", "#ff9500", "home"], ["praca", "Praca", "#007aff", "briefcase"], ["hobby", "Hobby", "#af52de", "star"]];
    const files: Record<string, string> = {};
    for (const [file, name, color, icon] of lists) files[`${dir}${file}.md`] = writeMeta(newFileContent(name), { color, icon });
    // Na start kilka przykładowych zadań w Domu.
    const dom = `${dir}dom.md`;
    files[dom] = `${(files[dom] ?? "").trimEnd()}\n\n- [ ] Posprzątać kuchnię\n- [ ] Kupić ręcznik papierowy\n- [ ] Wymienić żarówkę w garderobie\n`;
    files[this.indexPath] = writeIndex(lists.map(([file, name]) => ({ name, file: `${file}.md` })));
    await this.commit(files);
    this.history = [];
  }

  async saveSettings(): Promise<void> {
    await kv.set(KEY_SETTINGS, $state.snapshot(this.settings));
  }

  /** Czas i rozmiar plików przy ostatnim odczycie: niezmienionych nie czytamy od nowa. */
  private stamps: Record<string, string> = {};
  private reloadAgain = false;

  /**
   * Wczytuje pliki listy z vaulta; zmiany z zewnątrz (Obsidian, iCloud) zastępują to, co na ekranie.
   * Odczyt trwa, a użytkownik w tym czasie pracuje: plik zmieniony w aplikacji po rozpoczęciu odczytu zostaje taki, jak na ekranie.
   */
  async reload(force = false): Promise<void> {
    if (!this.vault) return;
    if (this.vault.account) {
      // Silnik ma zawsze aktualne pliki, także ze zmianami jeszcze niewysłanymi: nie ma czego scalać.
      this.files = this.vault.account.contents();
      this.error = "";
      if (typeof this.view === "string" && this.view.endsWith(".md") && !(this.view in this.files)) this.view = "inbox";
      return;
    }
    if (this.reloadBusy) return void (this.reloadAgain = true); // zmiana w trakcie odczytu: sprawdzimy jeszcze raz
    this.reloadBusy = true;
    try {
      const files = this.files;
      const known = { ...this.known };
      const unsaved = (p: string) => p in files && known[p] !== files[p];
      const listed = await this.vault.list(this.folder);
      if (!force && !listed.length && Object.keys(known).length) throw new Error("folder z listami jest pusty albo niedostępny");
      const next: Record<string, string> = {};
      for (const f of listed) {
        const stamp = `${f.mtime}:${f.size}`;
        const same = !force && f.mtime > 0 && this.stamps[f.path] === stamp && known[f.path] !== undefined;
        next[f.path] = unsaved(f.path) ? (files[f.path] ?? "") : same ? (known[f.path] ?? "") : await this.vault.read(f.path);
        this.stamps[f.path] = stamp;
      }
      // Pliki ze zmianami, których nie ma jeszcze na dysku (także nowe i skasowane w tym czasie z zewnątrz), zostają.
      for (const p of Object.keys(files)) if (!(p in next) && unsaved(p)) next[p] = files[p] ?? "";
      const touched = (p: string) => this.files[p] !== files[p] || this.known[p] !== known[p];
      for (const p of new Set([...Object.keys(next), ...Object.keys(files), ...Object.keys(this.files)])) {
        if (touched(p)) {
          if (p in this.files) next[p] = this.files[p] ?? "";
          else delete next[p];
          delete this.stamps[p];
        } else if (!unsaved(p)) {
          if (p in next) this.known[p] = next[p] ?? "";
          else {
            delete this.known[p];
            delete this.stamps[p];
          }
        }
      }
      const paths = Object.keys(next);
      if (force || paths.length !== Object.keys(this.files).length || paths.some((p) => next[p] !== this.files[p])) this.files = next;
      this.error = "";
    } catch (err) {
      this.error = `Nie udało się odczytać vaulta: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      this.reloadBusy = false;
    }
    if (this.reloadAgain) {
      this.reloadAgain = false;
      await this.reload();
    }
  }

  // ================= zapis, historia =================
  /**
   * Zmienia pliki i zapisuje je w vaulcie. Gdy plik zmienił się w międzyczasie z zewnątrz,
   * scala obie wersje (nic nie ginie). Każda zmiana trafia do historii ⌘Z.
   */
  private async commit(changes: Snapshot): Promise<void> {
    const after = this.keepLists(changes);
    const before: Snapshot = {};
    for (const p of Object.keys(after)) before[p] = p in this.files ? (this.files[p] ?? "") : null;
    this.history.push({ before, after });
    if (this.history.length > HISTORY) this.history.shift();
    const entry = this.history[this.history.length - 1]!;
    this.histRev++;
    // Nowa zmiana: komunikat o poprzedniej znika, żeby jego „Cofnij” nie cofnęło czegoś innego niż opisuje.
    if (this.toast?.rev !== undefined) this.toast = null;
    this.redoStack = [];
    const account = this.vault?.account;
    if (account) {
      entry.made = account.save(this.withChanges(after));
      return this.keepAccount();
    }
    await this.apply(after);
  }

  private withChanges(snap: Snapshot): Record<string, string> {
    const files = { ...this.files };
    for (const [p, c] of Object.entries(snap)) {
      if (c === null) delete files[p];
      else files[p] = c;
    }
    return files;
  }

  /** Tryb konta: ekran pokazuje to, co silnik, a zapis na urządzeniu jest jeden dla całej akcji. */
  private keepAccount(): Promise<void> {
    const account = this.vault?.account;
    if (!account) return Promise.resolve();
    this.files = account.contents();
    this.saving = true;
    return account.flush().then(
      () => {
        this.saveError = false;
        this.failed = [];
      },
      () => {
        this.saveError = true;
        this.failed = Object.keys(this.files);
      },
    ).finally(() => (this.saving = false));
  }

  /**
   * LIST-08: lista bez oznaczenia we frontmatterze (np. założona w Obsidianie), z której zmiana usuwa ostatnie pole wyboru,
   * dostaje w tym samym kroku `view: list` – inaczej byłaby zwykłym plikiem i zniknęłaby z aplikacji.
   */
  private keepLists(changes: Snapshot): Snapshot {
    const out = { ...changes };
    for (const [p, content] of Object.entries(changes)) {
      if (content === null || !isListFile(p) || p === this.inboxPath || !(p in this.files)) continue;
      if (!isPlainFile(this.files[p] ?? "") && isPlainFile(content)) out[p] = writeMeta(content, { view: "list" });
    }
    return out;
  }

  private queue: Promise<void> = Promise.resolve();

  private apply(snap: Snapshot): Promise<void> {
    this.files = this.withChanges(snap);
    const paths = Object.keys(snap);
    // Zapisy po kolei; zawsze najnowsza treść (szybkie pisanie nie nadpisze nowszego starszym).
    this.queue = this.queue.then(() => this.persist(paths)).catch(() => undefined);
    return this.queue;
  }

  private async persist(changed: string[]): Promise<void> {
    if (!this.vault) return;
    // Najpierw pliki, których ostatni zapis się nie udał: dopóki cel przeniesienia nie jest zapisany, źródło zostaje na dysku z zadaniem.
    const paths = [...new Set([...this.failed, ...changed])];
    this.saving = true;
    try {
      for (const p of paths) {
        const base = this.known[p];
        const removed = !(p in this.files);
        if (removed ? base === undefined : base === this.files[p]) continue;
        const disk = await this.vault.read(p).catch(() => null);
        if (removed) {
          if (disk !== null && disk !== base) {
            // Ktoś dopisał coś do pliku, zanim go skasowaliśmy: plik zostaje i wraca na ekran.
            this.files = { ...this.files, [p]: disk };
            this.known[p] = disk;
            this.flash("Lista zmieniła się w innej aplikacji, więc jej plik został", false);
            continue;
          }
          await this.vault.remove(p);
          delete this.known[p];
          continue;
        }
        let content = this.files[p] ?? "";
        if (disk !== null && disk !== base && disk !== content) {
          // Plik zmieniono albo utworzono w międzyczasie z zewnątrz (Obsidian, iCloud): połącz obie wersje.
          content = mergeText(base ?? "", content, disk).content;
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
    if (this.vault?.account) return this.keepAccount();
    const paths = [...new Set([...Object.keys(this.files), ...Object.keys(this.known)])].filter((p) => this.files[p] !== this.known[p]);
    this.queue = this.queue.then(() => this.persist(paths)).catch(() => undefined);
    return this.queue;
  }

  /** „Cofnij” w komunikacie: cofa dokładnie zmianę, którą komunikat opisuje (jeśli nic nowszego jej nie przykryło). */
  async undoToast(): Promise<void> {
    const t = this.toast;
    this.toast = null;
    if (t?.rev !== undefined && t.rev === this.histRev) await this.undo();
  }

  async undo(): Promise<void> {
    const h = this.history.pop();
    if (!h) return;
    this.redoStack.push(h);
    this.histRev++;
    // Odwrotna kolejność plików niż przy zmianie: znów najpierw ten, do którego zadanie wraca.
    const account = this.vault?.account;
    if (account && h.made) account.undo();
    const saving = account ? this.keepAccount() : this.apply(Object.fromEntries(Object.entries(h.before).reverse()));
    this.afterHistory(); // od razu, nie po zapisie – komunikat o cofniętej zmianie nie może cofnąć kolejnej
    await saving;
  }

  async redo(): Promise<void> {
    const h = this.redoStack.pop();
    if (!h) return;
    this.history.push(h);
    this.histRev++;
    const account = this.vault?.account;
    if (account && h.made) account.redo();
    const saving = account ? this.keepAccount() : this.apply(h.after);
    this.afterHistory();
    await saving;
  }

  private afterHistory(): void {
    this.toast = null;
    this.confirm = null;
    this.forgetDone([...this.doneTimers.keys()].filter((id) => !this.task(id)?.done));
    if (this.many.size || !this.task(this.selected)) this.selected = null; // po ⌘Z id powtórzonych tytułów mogą wskazywać inne zadania
    if (typeof this.view === "string" && this.view.endsWith(".md") && !(this.view in this.files)) this.view = "inbox";
  }

  flash(text: string, undoable = true): void {
    const id = Date.now();
    this.toast = { id, text, rev: undoable ? this.histRev : undefined };
    setTimeout(() => {
      if (this.toast?.id === id) this.toast = null;
    }, 6000);
  }

  // ================= widoki =================
  task(id: string | null): UiTask | undefined {
    return id ? this.byId.get(id) : undefined;
  }

  /** Podzadania widoczne pod zadaniem: bez usuniętych; wykonane jak zadania (TASK-14). */
  subsOf(t: UiTask): UiTask[] {
    if (t.deleted || !this.isList) return [];
    return t.subs.filter((s) => !s.deleted && (this.showDone || !s.done || s.id in this.recentDone || s.id === this.typing));
  }

  /** Tekst zadania do wyszukiwania, liczony raz; zmiana pliku (także nazwy listy) tworzy nowe obiekty zadań. */
  private folded = new WeakMap<UiTask, string>();
  private matches(t: UiTask, q: string): boolean {
    let text = this.folded.get(t);
    if (text === undefined) this.folded.set(t, (text = fold(`${t.title} ${t.notes} ${t.tags.join(" ")} ${this.listOf(t.path)?.name ?? ""}`)));
    return text.includes(q);
  }
  /** Wyszukiwanie: zadania i podzadania, bez usuniętych. */
  private find(text: string): UiTask[] {
    const q = fold(text.trim());
    return q ? this.tasks.flatMap((t) => [t, ...t.subs.filter((s) => !s.deleted)]).filter((t) => this.matches(t, q)) : [];
  }

  listOf(path: string): UiList | undefined {
    return this.lists.find((l) => l.path === path);
  }

  inView(id: ViewId): (t: UiTask) => boolean {
    const path = id === "inbox" ? this.inboxPath : id;
    return (t) => t.path === path;
  }

  count(id: ViewId): number {
    if (id === "trash") return this.trash.length;
    const f = this.inView(id);
    return openCount(this.tasks.filter(f));
  }

  visible(): UiTask[] {
    if (this.view === "trash") return this.trash;
    if (this.view === "search") return this.find(this.query);
    const f = this.inView(this.view);
    return this.tasks.filter((t) => f(t) && (this.showDone || !t.done || t.id in this.recentDone || t.id === this.typing));
  }

  /** Sekcje w kolejności nagłówków w pliku (SEC-06); "" = zadania bez sekcji, zawsze pierwsze. */
  sectionsOf(path: string): string[] {
    const inFile = [...new Set(this.listOf(path)?.sections ?? [])];
    return this.tasks.some((t) => t.path === path && !t.section) ? ["", ...inFile] : inFile;
  }

  /** Pozycje paska bocznego w kolejności na ekranie (GEN-13). */
  navOrder(): ViewId[] {
    return ["inbox", ...this.userLists.map((l) => l.path), ...(this.trash.length ? ["trash"] : [])];
  }

  go(view: ViewId): void {
    stopLeaving();
    this.menu = null;
    this.view = view;
    this.prevView = view;
    this.query = "";
    this.selected = null;
    this.inline = null;
    this.revealDone = false;
    this.phoneScreen = "list";
  }

  /** Wyniki okna wyszukiwania: tytuł, notatki i nazwa listy, bez polskich znaków i wielkości liter. */
  get sqHits(): UiTask[] {
    return this.find(this.sq).slice(0, 20);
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

  /** Otwiera wynik: jego listę z zaznaczonym zadaniem (wykonane – z włączonym pokazywaniem wykonanych). */
  openHit(t: UiTask | undefined): void {
    if (!t) return;
    this.closeSearch();
    this.go(t.path === this.inboxPath ? "inbox" : t.path);
    if (t.done || this.task(t.parent)?.done) this.revealDone = true;
    this.selected = t.id;
    // Znalezione zadanie może być poza ekranem (np. w dalszej kolumnie tablicy).
    queueMicrotask(() => requestAnimationFrame(() => this.reveal(t.id, true)));
  }

  /** Przewija do zadania. Id zawiera znak \u0000, którego nie da się zapisać w selektorze CSS, więc porównujemy atrybut. */
  reveal(id: string, smooth = false): void {
    const el = [...document.querySelectorAll<HTMLElement>("[data-tid]")].find((e) => e.dataset.tid === id);
    el?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: smooth ? "smooth" : "auto" });
  }

  /** SET-04: szerokość paska bocznego w trakcie przeciągania uchwytu; zapis dopiero po puszczeniu. */
  sideWidth(px: number, save: boolean): void {
    this.settings.sidebarWidth = clampSide(px, window.innerWidth);
    if (save) void this.saveSettings();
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
    this.showInline(`sec:${section}`);
  }

  /** „Dodaj podzadanie”: wiersz na końcu podzadań tego zadania. */
  openSub(id: string): void {
    this.showInline(`sub:${id}`);
  }

  private showInline(key: string): void {
    this.selected = null;
    this.inline = key;
    // iOS pokazuje klawiaturę tylko przy fokusie w tym samym stuknięciu: najpierw wiersz w DOM, potem fokus od razu.
    flushSync();
    const el = document.querySelector<HTMLInputElement>("[data-inline-input]");
    // Na dotyku przewija system: tylko on wie, ile zasłoni klawiatura (inaczej pole na dole listy było pod nią).
    if (matchMedia("(pointer: coarse)").matches) return void el?.focus();
    el?.focus({ preventScroll: true });
    requestAnimationFrame(() => el?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }

  /** Zapisuje wiersz nowego zadania (Enter albo kliknięcie obok). */
  async submitInline(text: string, keepOpen: boolean): Promise<void> {
    const key = this.inline;
    if (!keepOpen) this.inline = null;
    const path = this.currentPath;
    if (!key || !path || !text.trim()) return;
    if (key.startsWith("sub:")) return this.addSubtask(key.slice(4), text);
    await this.addTasks({ title: text, notes: "", list: path, section: key.slice(4) });
  }

  async addTasks(c: NewTasks): Promise<void> {
    const titles = c.title.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!titles.length) return;
    let content = this.ensureFile(c.list);
    for (const title of titles) {
      const task: Task = { indent: "", done: false, text: title };
      content = insertTask(content, task, c.section, titles.length === 1 ? c.notes : "");
    }
    let saving: Promise<void> | undefined;
    withMotion(() => (saving = this.commit({ [c.list]: content })));
    await saving;
  }

  async addSubtask(parent: string, title: string): Promise<void> {
    const t = this.task(parent);
    const clean = title.replace(/\s+/g, " ").trim();
    if (!t || t.parent || !clean) return;
    let saving: Promise<void> | undefined;
    withMotion(() => (saving = this.commit({ [t.path]: addSubtaskMd(this.files[t.path] ?? "", t.ref, clean) })));
    await saving;
  }

  /** Podzadania odhaczone razem z zadaniem – ponowne otwarcie zadania w ciągu dur-done otwiera też je. */
  private closedWith = new Map<string, string[]>();

  /**
   * Odhacza albo otwiera. Odhaczenie zadania odhacza też jego otwarte podzadania (jeden krok ⌘Z); odwrotnie nie.
   * Zadanie z zaznaczonej grupy pociąga pozostałe zaznaczone w tym samym stanie (TASK-16).
   */
  async toggle(id: string): Promise<void> {
    const t = this.task(id);
    if (!t || t.deleted) return;
    const willBeDone = !t.done;
    const tasks = this.groupOf(id).map((x) => this.task(x)).filter((x): x is UiTask => !!x && !x.deleted && x.done === t.done && x.path === t.path);
    const subs = tasks.map((x) => x.subs.filter((s) => !s.deleted && (willBeDone ? !s.done : s.done && (this.closedWith.get(x.id) ?? []).includes(s.id))));
    const all = [...tasks, ...subs.flat()];
    let content = this.files[t.path] ?? "";
    for (const x of all) content = toggleTaskMd(content, x.ref, this.day);
    const saving = this.commit({ [t.path]: content });
    const ids = all.map((x) => x.id); // id zależy od treści, nie od statusu, więc po odhaczeniu jest to samo
    if (!willBeDone) this.forgetDone(ids);
    else {
      this.keepDone(ids);
      tasks.forEach((x, i) => { if (subs[i]?.length) this.closedWith.set(x.id, subs[i].map((s) => s.id)); });
      doneSound();
      // Komunikat od razu, zanim zapis się skończy – inaczej jego „Cofnij” mogłoby dotyczyć następnej zmiany.
      const extra = all.length - tasks.length;
      this.flash(`Wykonano ${tasks.length > 1 ? taskCount(tasks.length) : taskName(t)}${extra ? ` i podzadania (${extra})` : ""}`);
    }
    await saving;
  }

  /** Wykonane zostają widoczne przez dur-done, potem gasną w dur-anim – odhaczone razem znikają razem. Każde wywołanie liczy od nowa. */
  private keepDone(ids: string[]): void {
    this.forgetDone(ids);
    const mark = {}; // odliczanie, do którego należy zadanie; nowsze odhaczenie ma własne
    const mine = () => ids.filter((id) => this.doneTimers.get(id) === mark);
    const show = (state: "show" | "fade", of: string[]) => (this.recentDone = { ...this.recentDone, ...Object.fromEntries(of.map((id) => [id, state])) });
    for (const id of ids) this.doneTimers.set(id, mark);
    show("show", ids);
    setTimeout(() => {
      if (!mine().length) return;
      show("fade", mine());
      setTimeout(() => mine().length && withMotion(() => this.forgetDone(mine())), DONE_FADE_MS);
    }, DONE_SHOW_MS);
  }

  private forgetDone(ids: string[]): void {
    const gone = new Set(ids);
    for (const id of ids) {
      this.doneTimers.delete(id);
      this.closedWith.delete(id);
    }
    if (ids.some((id) => id in this.recentDone)) this.recentDone = Object.fromEntries(Object.entries(this.recentDone).filter(([id]) => !gone.has(id)));
  }

  /** Zmienia pola zadania. Zwraca nowe id (zmienia się przy zmianie tytułu). */
  async update(id: string, patch: { title?: string; notes?: string }): Promise<string | null> {
    const t = this.task(id);
    if (!t) return null;
    const task: Task = { ...t.ref.task };
    // Tytuł zmienia się z zachowaniem tagów i pól Obsidian Tasks, których interfejs nie pokazuje.
    if (patch.title !== undefined) task.text = joinTags(patch.title, t.tags.join(" ")) || t.ref.task.text;
    const content = updateTask(this.files[t.path] ?? "", t.ref, task, patch.notes);
    // commit zmienia pliki od razu (synchronicznie), zapis na dysk trwa w tle.
    const saving = this.commit({ [t.path]: content });
    const same = [...this.byId.values()].find((x) => x.path === t.path && x.ref.line === t.ref.line);
    if (this.selected === id) this.selected = same?.id ?? null;
    // Nowy tytuł = nowe id zadania i jego podzadań: odliczanie i lista odhaczonych razem przechodzą na nowe.
    if (same && same.id !== id && id in this.recentDone) {
      const closed = this.closedWith.get(id) ?? [];
      const pairs = [[id, same.id] as const, ...t.subs.map((x, i) => [x.id, same.subs[i]?.id ?? ""] as const)].filter(([a, b]) => b && a in this.recentDone);
      this.forgetDone(pairs.map(([a]) => a));
      this.keepDone(pairs.map(([, b]) => b));
      if (closed.length) this.closedWith.set(same.id, pairs.filter(([a]) => closed.includes(a)).map(([, b]) => b));
    }
    await saving;
    return same?.id ?? null;
  }

  /** Każde „Usuń” (menu, klawisz, przesunięcie, kosz): zadanie od razu do kosza z „Cofnij”; na zawsze – po potwierdzeniu. */
  async askRemove(id: string): Promise<void> {
    if (this.task(id)?.deleted) this.confirm = { kind: "task", id };
    else await this.remove(id);
  }

  /**
   * Usuwa zadanie do „Ostatnio usuniętych”: zostaje na swoim miejscu jako anulowane (- [-] … ❌ data),
   * tak jak w Obsidian Tasks. Zadanie, które już tam jest, znika z pliku na zawsze.
   * Gdy było zaznaczone, zaznacza się następne widoczne (przy ostatnim – poprzednie).
   */
  async remove(id: string): Promise<void> {
    const t = this.task(id);
    if (!t) return;
    const at = this.selected === id ? this.order().indexOf(id) : -1;
    if (this.selected === id) this.selected = null;
    this.confirm = null;
    let saving: Promise<void> | undefined;
    withMotion(() => (saving = this.commit(t.deleted ? { [t.path]: deleteTaskMd(this.files[t.path] ?? "", t.ref) } : this.toTrash([t]))));
    if (at >= 0) {
      const left = this.order();
      this.selected = left[Math.min(at, left.length - 1)] ?? null;
    }
    this.flash(`${t.deleted ? "Usunięto na zawsze" : "Usunięto"} ${taskName(t)}`);
    await saving;
  }

  // ---- zaznaczanie wielu (Mac i Windows, TASK-15) ----
  isSelected(id: string): boolean {
    return this.many.size ? this.many.has(id) : this.active === id;
  }
  /** Ile zadań jest zaznaczonych razem (0 = najwyżej jedno). */
  get groupSize(): number {
    return this.many.size;
  }
  /** Zadania, których dotyczy działanie na `id`: cała grupa, gdy do niej należy, inaczej tylko ono. */
  groupOf(id: string): string[] {
    return this.many.has(id) ? [...this.many] : [id];
  }
  private rows(): string[] {
    return groupsFor(this, this.board).flatMap((g) => g.items.map((t) => t.id));
  }
  private setGroup(ids: string[], active: string): void {
    this.many = new Set(ids.length > 1 ? ids : []);
    this.active = active;
  }
  /** Shift i kliknięcie: od początku zakresu do `id`, w kolejności na ekranie. */
  selectTo(id: string): void {
    const rows = this.rows();
    const from = rows.indexOf(this.anchor ?? "");
    const to = rows.indexOf(id);
    if (from < 0 || to < 0) return void (this.selected = id);
    this.setGroup(rows.slice(Math.min(from, to), Math.max(from, to) + 1), id);
  }
  /** Shift i ↑ ↓. Zwraca zadanie, które ma być widoczne. */
  extend(step: 1 | -1): string | null {
    const rows = this.rows();
    const i = rows.indexOf(this.active ?? "");
    const to = rows[Math.max(0, Math.min(rows.length - 1, i + step))];
    if (i < 0 || !to) return null;
    this.selectTo(to);
    return to;
  }
  /** ⌘ / Ctrl i kliknięcie: dodaje albo odejmuje jedno zadanie. */
  selectToggle(id: string): void {
    const rows = this.rows();
    const now = new Set(this.many.size ? this.many : this.active && rows.includes(this.active) ? [this.active] : []);
    if (!now.delete(id)) now.add(id);
    const left = rows.filter((x) => now.has(x));
    if (left.length < 2) return void (this.selected = left[0] ?? null);
    this.anchor = now.has(id) ? id : (left[0] ?? null);
    this.setGroup(left, this.anchor ?? id);
  }
  /** Zaznaczone jest tylko to, co widać: zadanie, które zniknęło (np. wykonane po 4 s), wypada z zaznaczenia. */
  pruneSelection(): void {
    if (!this.active) return;
    const seen = new Set(this.order());
    if (!this.many.size) {
      if (!seen.has(this.active)) this.selected = null;
      return;
    }
    const left = [...this.many].filter((x) => seen.has(x));
    if (left.length === this.many.size) return;
    if (left.length < 2) this.selected = left[0] ?? null;
    else this.setGroup(left, seen.has(this.active) ? this.active : (left[left.length - 1] ?? this.active));
  }

  /** Id zadań w kolejności na ekranie – po nich chodzą strzałki. */
  order(): string[] {
    return groupsFor(this, this.board).flatMap((g) => g.items.flatMap((t) => [t.id, ...this.subsOf(t).map((s) => s.id)]));
  }

  /** Zmiany plików: zadania zostają na swoim miejscu, oznaczone jako usunięte (`- [-] … ❌ dzisiaj`). */
  private toTrash(items: UiTask[], extra: Snapshot = {}): Snapshot {
    const out: Snapshot = { ...extra };
    const read = (p: string) => (p in out ? (out[p] ?? "") : (this.files[p] ?? ""));
    for (const t of items) {
      if (t.deleted) continue;
      const trashed: Task = { ...t.ref.task, status: "-", done: true, cancelledDate: this.day, doneDate: t.done ? (t.ref.task.doneDate ?? this.day) : undefined };
      out[t.path] = updateTask(read(t.path), t.ref, trashed);
    }
    return out;
  }

  /** Przywraca zadanie z „Ostatnio usuniętych” na to samo miejsce (razem z usuniętą listą, jeśli trzeba). */
  async restore(id: string): Promise<void> {
    const t = this.task(id);
    if (!t?.deleted) return;
    const wasDone = !!t.ref.task.doneDate;
    const task: Task = { ...t.ref.task, status: wasDone ? "x" : " ", done: wasDone, cancelledDate: undefined };
    let content = updateTask(this.files[t.path] ?? "", t.ref, task);
    const list = this.listOf(t.path);
    if (list?.deleted) content = writeMeta(content, { deleted: undefined });
    let saving: Promise<void> | undefined;
    withMotion(() => (saving = this.commit({ [t.path]: content })));
    if (this.selected === id) this.selected = null;
    this.flash(`Przywrócono ${taskName(t)} do listy „${list?.name ?? "Inbox"}”`);
    await saving;
  }

  /** Opróżnia „Ostatnio usunięte”: usuwa usunięte zadania i pliki usuniętych list (można cofnąć). */
  async emptyTrash(): Promise<void> {
    const out: Snapshot = {};
    const byFile = new Map<string, UiTask[]>();
    for (const t of this.trash) byFile.set(t.path, [...(byFile.get(t.path) ?? []), t]);
    for (const [p, items] of byFile) {
      let content = this.files[p] ?? "";
      for (const t of [...items].sort((a, b) => b.ref.line - a.ref.line)) content = deleteTaskMd(content, t.ref);
      out[p] = content;
    }
    for (const l of this.lists) if (l.deleted) out[l.path] = null;
    this.confirm = null;
    this.selected = null;
    const any = Object.keys(out).length > 0;
    const saving = any ? this.commit(out) : undefined;
    this.flash("Opróżniono Ostatnio usunięte", any);
    await saving;
  }

  /**
   * Czyszczenie kosza przy wczytaniu folderu: zadania usunięte ponad 30 dni temu znikają z plików,
   * a usunięte listy, w których nic więcej nie zostało, są usuwane. Poza historią ⌘Z.
   */
  private async purgeTrash(): Promise<void> {
    if (!this.vault || this.vault.kind === "demo" || this.vault.kind === "account" || this.error) return; // na koncie kosz czyści serwer (SYNC-17)
    const out: Snapshot = {};
    for (const [p, content] of Object.entries(this.files)) {
      if (!isListFile(p)) continue;
      const next = purgeTrashMd(content, p, this.day, TRASH_DAYS);
      const deleted = readMeta(next).deleted;
      const empty = !tasksIn({ path: p, content: next }).length;
      if (deleted && empty && p !== this.inboxPath && diffDays(deleted, this.day) >= TRASH_DAYS) out[p] = null;
      else if (next !== content) out[p] = next;
    }
    if (!Object.keys(out).length) return;
    await this.commit(out);
    this.history = [];
    this.redoStack = [];
  }

  /** „Przenieś do…”: zadanie albo podzadanie (z opisem, statusem i podzadaniami) na koniec wybranej sekcji wybranej listy. */
  async moveTo(id: string, list: string, section: string): Promise<void> {
    const t = this.task(id);
    if (!t || (list === t.path && section === t.section && !t.parent)) return;
    const same = list === t.path;
    const m = moveBlock(this.files[t.path] ?? "", same ? null : this.ensureFile(list), t.ref, section);
    if (!m) return;
    const wasSelected = this.selected === id;
    // Najpierw plik docelowy: przerwany zapis może zostawić zadanie w dwóch miejscach, ale nigdy w żadnym.
    let saving: Promise<void> | undefined;
    withMotion(() => (saving = this.commit(same ? { [list]: m.to } : { [list]: m.to, [t.path]: m.from })));
    if (wasSelected) this.selected = this.tasks.filter((x) => x.path === list && x.section === section && x.ref.task.text === t.ref.task.text).pop()?.id ?? null;
    this.flash(`Przeniesiono ${taskName(t)} do „${this.listOf(list)?.name ?? "Inbox"}${section ? ` › ${section}` : ""}”`);
    await saving;
  }

  /** DND-13: upuszczenie zaznaczonej grupy – w sekcji, na liście w pasku bocznym albo na koszu; jeden krok ⌘Z. */
  async moveGroup(ids: string[], target: DropTarget): Promise<void> {
    const tasks = ids.map((x) => this.task(x)).filter((x): x is UiTask => !!x && !x.deleted && !x.parent);
    const path = tasks[0]?.path;
    if (!path || tasks.some((t) => t.path !== path)) return;
    const n = taskCount(tasks.length);
    if (target.trash) {
      let saving: Promise<void> | undefined;
      withMotion(() => (saving = this.commit(this.toTrash(tasks))));
      this.selected = null;
      this.flash(`Usunięto ${n}`);
      return saving;
    }
    if (target.drop?.startsWith("sub:")) return this.nest(tasks, target.drop.slice(4), target.before);
    const list = target.list ?? path;
    const section = target.list ? "" : target.drop?.startsWith("sec:") ? target.drop.slice(4) : null;
    if (section === null || target.list === path) return;
    const src = this.files[path] ?? "";
    const before = target.before ? this.task(target.before) : undefined;
    const m = moveBlocks(src, list === path ? null : this.ensureFile(list), tasks.map((t) => t.ref), section, before?.path === path && !ids.includes(before.id) ? before.ref : null);
    if (!m || (list === path && m.to === src)) return;
    const saving = this.commit(list === path ? { [path]: m.to } : { [list]: m.to, [path]: m.from }); // najpierw plik docelowy, jak w moveTo
    this.selected = null;
    if (list !== path || tasks.some((t) => t.section !== section)) this.flash(`Przeniesiono ${n} do „${this.listOf(list)?.name ?? "Inbox"}${section ? ` › ${section}` : ""}”`);
    await saving;
  }

  /** DND-11: zadania stają się podzadaniami innego zadania z tej samej listy; jeden krok ⌘Z. */
  private async nest(tasks: UiTask[], parentId: string, beforeId: string | null): Promise<void> {
    const parent = this.task(parentId);
    const first = tasks[0];
    if (!first || !parent || parent.deleted || parent.parent || tasks.some((t) => t.path !== parent.path)) return;
    const before = this.task(beforeId);
    const content = nestBlocks(this.files[parent.path] ?? "", tasks.map((t) => t.ref), parent.ref, before?.parent === parentId ? before.ref : null);
    if (content === null) return;
    const saving = this.commit({ [parent.path]: content });
    if (tasks.some((t) => t.id === this.selected)) this.selected = null;
    this.flash(`Przeniesiono ${tasks.length > 1 ? taskCount(tasks.length) : taskName(first)} pod ${taskName(parent)}`);
    await saving;
  }

  /** Przenosi zadanie: do listy (pasek boczny), do sekcji albo – podzadanie – w obrębie jego zadania. */
  async move(id: string, target: DropTarget): Promise<void> {
    const t = this.task(id);
    if (!t) return;
    const src = this.files[t.path] ?? "";
    const before = target.before ? this.task(target.before) : undefined;
    if (target.list) return target.list === t.path && !t.parent ? undefined : this.moveTo(id, target.list, "");
    if (target.drop?.startsWith("sub:")) {
      if (target.drop.slice(4) !== t.parent) return this.nest([t], target.drop.slice(4), target.before);
      const siblings = this.task(t.parent)?.subs ?? [];
      const content = moveSubtaskMd(src, t.ref, before?.parent === t.parent && before.id !== id ? before.ref : null, siblings.map((s) => s.ref));
      if (content !== src) await this.commit({ [t.path]: content });
      return;
    }
    if (target.drop?.startsWith("sec:")) {
      const section = target.drop.slice(4);
      const path = this.currentPath ?? t.path;
      if (path !== t.path) return;
      const ref = before && before.path === path && before.id !== id ? before.ref : null;
      if (!t.parent) return this.commit({ [path]: moveTaskBefore(src, t.ref, ref, section) });
      // DND-11: podzadanie staje się zwykłym zadaniem w miejscu upuszczenia.
      const m = moveBlocks(src, null, [t.ref], section, ref);
      if (!m) return;
      const wasSelected = this.selected === id;
      const saving = this.commit({ [path]: m.to });
      if (wasSelected) this.selected = null;
      this.flash(`Przeniesiono ${taskName(t)} do „${this.listOf(path)?.name ?? "Inbox"}${section ? ` › ${section}` : ""}”`);
      await saving;
    }
  }

  // ================= listy i sekcje =================
  async createList(o: { name: string; color: string; icon: string; view: "list" | "board"; sections: string[] }): Promise<void> {
    const folder = this.folder;
    const base = slug(o.name);
    const at = (n: number) => `${folder ? `${folder}/` : ""}${base}${n > 1 ? `-${n}` : ""}.md`;
    // Na Macu i Windows „Dom.md” i „dom.md” to ten sam plik; index.md trzyma kolejność list.
    const taken = new Set([...Object.keys(this.files), this.indexPath].map((p) => p.toLowerCase()));
    let n = 1;
    while (taken.has(at(n).toLowerCase())) n++;
    const path = at(n);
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
    if (this.many.size) this.selected = null;
    const content = writeMeta(this.ensureFile(path), { view: board ? "board" : undefined });
    if (content !== this.files[path]) await this.commit({ [path]: content });
  }

  /** Usuwa listę: plik zostaje z `deleted: data`, zadania trafiają do „Ostatnio usuniętych” i mogą wrócić. */
  async deleteList(path: string): Promise<void> {
    const name = this.listOf(path)?.name ?? "";
    const items = this.tasks.filter((t) => t.path === path);
    const snap = this.toTrash(items);
    snap[path] = writeMeta(snap[path] ?? this.files[path] ?? "", { deleted: this.day });
    const saving = this.commit(snap);
    this.confirm = null;
    this.go("inbox");
    this.phoneScreen = "home"; // na telefonie wracamy do ekranu list
    this.flash(`Usunięto listę „${name}”`);
    await saving;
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

  /** Kolejność list w pasku bocznym (przeciąganie) – zapis w index.md, więc taka sama na każdym urządzeniu. */
  async reorderLists(order: string[]): Promise<void> {
    const byPath = new Map(this.lists.map((l) => [l.path, l]));
    const entries = order.map((p) => byPath.get(p)).filter((l): l is UiList => !!l && !l.inbox).map((l) => ({ name: l.name, file: l.path.split("/").pop() ?? l.path }));
    await this.commit({ [this.indexPath]: writeIndex(entries) });
  }

  /** „Pokaż wykonane” zapisane we frontmatter listy (show_completed). */
  async toggleShowDone(): Promise<void> {
    const path = this.currentPath;
    if (!path) return;
    const on = !this.showDone;
    this.revealDone = false;
    const content = writeMeta(this.ensureFile(path), { showCompleted: on });
    if (content !== this.files[path]) await this.commit({ [path]: content });
  }

  private applyFeedback(): void {
    setSounds(this.settings.sounds !== false);
    setHaptics(this.settings.haptics !== false);
  }

  /** Dźwięki albo wibracje na tym urządzeniu; działa od razu. */
  async setFeedback(kind: "sounds" | "haptics", enabled: boolean): Promise<void> {
    this.settings[kind] = enabled;
    this.applyFeedback();
    await this.saveSettings();
  }

  /** Motyw na tym urządzeniu. */
  async setTheme(theme: "system" | "light" | "dark"): Promise<void> {
    this.settings.theme = theme;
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

  /** SEC-07: cała sekcja na koniec innej listy; jeden krok ⌘Z. Widok zostaje na liście, z której wyszła. */
  async moveSection(path: string, name: string, list: string): Promise<void> {
    if (list === path) return;
    const m = moveSectionMd(this.files[path] ?? "", this.ensureFile(list), name);
    if (!m) return;
    this.selected = null;
    let saving: Promise<void> | undefined;
    withMotion(() => (saving = this.commit({ [list]: m.to, [path]: m.from }))); // najpierw plik docelowy, jak w moveTo
    this.flash(`Przeniesiono sekcję „${name}” do „${this.listOf(list)?.name ?? "Inbox"}”${m.title === name ? "" : ` jako „${m.title}”`}`);
    await saving;
  }

  async removeSection(path: string, name: string): Promise<void> {
    const saving = this.commit({ [path]: removeSectionMd(this.files[path] ?? "", name) });
    this.flash(`Usunięto sekcję „${name}”`);
    await saving;
  }

}

export const store = new Store();
