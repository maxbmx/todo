import { tokensOf, type ListFile } from "../core/outline";
import { subtasksOf, tasksIn, titleOf, sectionsOf, type TaskRef } from "../core/document";
import { readMeta, splitTags } from "../core/meta";

/** Paleta list: 8 kolorów czytelnych w jasnym i ciemnym motywie (białe ikony na kolorze). */
export const LIST_COLORS = ["#8e8e93", "#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#30b0c7", "#007aff", "#af52de"];
const COLOR_NAMES = ["Szary", "Czerwony", "Pomarańczowy", "Żółty", "Zielony", "Turkusowy", "Niebieski", "Fioletowy"];
export const colorName = (c: string) => COLOR_NAMES[LIST_COLORS.indexOf(c)] ?? c;

/** Kolor z pliku albo najbliższy z palety (starsze listy mogą mieć inne kolory). */
function listColor(value?: string): string {
  if (!value) return "#8e8e93";
  const v = value.toLowerCase();
  if (LIST_COLORS.includes(v)) return v;
  const rgb = (h: string) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(h);
    const n = m ? parseInt(m[1] ?? "0", 16) : 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  if (!/^#?[0-9a-f]{6}$/i.test(v)) return "#8e8e93";
  const [r, g, b] = rgb(v) as [number, number, number];
  let best = LIST_COLORS[0] ?? "#8e8e93";
  let bd = Infinity;
  for (const c of LIST_COLORS) {
    const [r2, g2, b2] = rgb(c) as [number, number, number];
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < bd) [bd, best] = [d, c];
  }
  return best;
}

/** Systemowe ikony list (białe na kolorowym kółku). W pliku: `icon: home` itd. */
export const LIST_ICON: Record<string, string> = {
  list: "M10 7h8M10 12h8M10 17h8M6 7h.01M6 12h.01M6 17h.01",
  home: "M4 11l8-6.5 8 6.5 M6 9.5V19h12V9.5 M10 19v-5h4v5",
  briefcase: "M4 8h16v11H4z M9 8V5.5h6V8 M4 13h16",
  cart: "M3.5 4.5h2.5l2 10.5h10l2-7.5H7 M9.5 19.5h.01 M17 19.5h.01",
  book: "M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z M5 17a3 3 0 0 1 3-3h10",
  heart: "M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10C19.5 15.4 12 20 12 20z",
  star: "M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.87l-5.5 2.88 1.05-6.12L3.1 9.3l6.15-.9z",
  flag: "M5 21V4 M5 4h11l-2 4 2 4H5",
};
/** 8 ikon do wyboru. */
export const LIST_ICON_NAMES: [string, string][] = [["list", "Lista"], ["home", "Dom"], ["briefcase", "Praca"], ["cart", "Zakupy"], ["book", "Nauka"], ["star", "Ulubione"], ["heart", "Zdrowie"], ["flag", "Ważne"]];
/** Starsze ikony i emoji → najbliższa z 8. */
const OLD_ICON = new Map(Object.entries({ plane: "flag", target: "flag", gift: "star", bulb: "star", "🏠": "home", "💼": "briefcase", "🛒": "cart", "✈️": "flag", "🎯": "flag", "📚": "book", "🎁": "star", "💡": "star" }));
export const iconKey = (icon: string) => (LIST_ICON_NAMES.some(([k]) => k === icon) ? icon : (OLD_ICON.get(icon) ?? "list"));

export interface UiList {
  path: string;
  name: string;
  color: string;
  icon: string;
  view: "list" | "board";
  inbox: boolean;
  sections: string[];
  /** Pokazuj wykonane (frontmatter show_completed). */
  showCompleted: boolean;
  /** Lista w „Ostatnio usuniętych” (frontmatter deleted: data). */
  deleted?: string;
}

export interface UiTask {
  id: string;
  ref: TaskRef;
  path: string;
  title: string;
  tags: string[];
  notes: string;
  done: boolean;
  section: string;
  /** W „Ostatnio usuniętych”: zadanie anulowane (- [-] … ❌ data). */
  deleted: boolean;
  /** Id zadania, do którego należy to podzadanie (TASK-13); null = zwykłe zadanie. */
  parent: string | null;
  /** Bezpośrednie podzadania w kolejności z pliku, także wykonane i usunięte. */
  subs: UiTask[];
}

/** Pliki w folderze, które nie są listami. */
export const isListFile = (path: string) => !/(^|\/)index\.md$/i.test(path);

const TASK_LINE = /^\s*(?:[-*+]|\d+[.)])\s+\[.\]/m;

/**
 * LIST-08: zwykły plik, nie lista – bez żadnego pola wyboru i bez oznaczenia listy we frontmatterze
 * (`color`, `icon`, `view`, `show_completed`, `deleted`; listy tworzone w aplikacji mają kolor).
 * Aplikacja go nie pokazuje i nie zmienia. Staje się listą, gdy pojawi się w nim pierwsze zadanie.
 */
export function isPlainFile(content: string): boolean {
  if (TASK_LINE.test(content)) return false;
  const m = readMeta(content);
  return !(m.color || m.icon || m.view || m.showCompleted || m.deleted);
}

export function buildLists(files: Record<string, string>, inboxPath: string): UiList[] {
  return Object.keys(files)
    .filter((p) => isListFile(p) && (p === inboxPath || !isPlainFile(files[p] ?? "")))
    .map((path) => {
      const content = files[path] ?? "";
      const meta = readMeta(content);
      const inbox = path === inboxPath;
      return {
        path,
        inbox,
        name: inbox ? "Inbox" : titleOf({ path, content }),
        color: inbox ? "#007aff" : listColor(meta.color),
        icon: iconKey(meta.icon ?? "list"),
        view: meta.view ?? "list",
        sections: sectionsOf(content).map((s) => s.title),
        showCompleted: !!meta.showCompleted,
        deleted: inbox ? undefined : meta.deleted,
      };
    })
    .sort((a, b) => Number(b.inbox) - Number(a.inbox) || a.name.localeCompare(b.name, "pl"));
}

/** Zadania ostatnio odczytanych plików: zmiana jednej listy nie czyta od nowa pozostałych (GEN-09). */
const parsed = new Map<string, { content: string; numbered?: ListFile; tasks: UiTask[] }>();

/** Zadania najwyższego poziomu ze wszystkich plików; podzadania są w ich `subs`. */
export function buildTasks(files: Record<string, string>, numbered?: (path: string) => ListFile | undefined): UiTask[] {
  for (const path of parsed.keys()) if (!(path in files)) parsed.delete(path);
  return Object.keys(files).filter(isListFile).flatMap((path) => {
    const content = files[path] ?? "";
    const known = parsed.get(path);
    const file = numbered?.(path);
    if (known?.content === content && known.numbered === file) return known.tasks;
    const tasks = tasksOfFile(path, content, file);
    parsed.set(path, { content, numbered: file, tasks });
    return tasks;
  });
}

function tasksOfFile(path: string, content: string, file?: ListFile): UiTask[] {
  const out: UiTask[] = [];
  const nums = file && tokensOf(file).map((t) => t.num);
  /**
   * Id = miejsce (plik albo zadanie nadrzędne) + treść + które to wystąpienie tej treści.
   * Na koncie zadanie ma stały numer (SYNC-05), więc cudza zmiana tytułu nie przerywa edycji ani zaznaczenia.
   */
  const make = (ref: TaskRef, prefix: string, seen: Map<string, number>, parent: string | null): UiTask => {
    const key = ref.task.text;
    const n = seen.get(key) ?? 0;
    seen.set(key, n + 1);
    const { title, tags } = splitTags(key);
    return { id: nums?.[ref.line] || `${prefix}\u0000${key}\u0000${n}`, ref, path: ref.path, title: title || key, tags, notes: ref.notes, done: ref.task.done, section: ref.section, deleted: ref.task.status === "-", parent, subs: [] };
  };
  const refs = tasksIn({ path, content });
  const subs = subtasksOf(content, refs);
  const seen = new Map<string, number>();
  for (const ref of refs) {
    if (ref.task.indent.length > 0) continue;
    const t = make(ref, path, seen, null);
    const inner = new Map<string, number>();
    t.subs = (subs.get(ref.line) ?? []).map((s) => make(s, t.id, inner, t.id));
    out.push(t);
  }
  return out;
}

/** Do wyszukiwania: bez wielkości liter i polskich znaków („sprawdzic” znajdzie „Sprawdzić”). */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/ł/g, "l");
}

export function slug(name: string): string {
  return (
    fold(name)
      .replace(/ł/g, "l")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "lista"
  );
}

/** SET-04: szerokość paska bocznego – 200–400 px, a na listę zostaje co najmniej 360 px. Zła zapisana wartość = domyślna. */
export const SIDE = { min: 200, max: 400, base: 240, list: 360 };
export function clampSide(px: unknown, windowWidth: number): number {
  const v = typeof px === "number" && Number.isFinite(px) ? px : SIDE.base;
  return Math.round(Math.max(SIDE.min, Math.min(SIDE.max, windowWidth - SIDE.list, v)));
}

/** Ile otwartych zadań pokazuje licznik: zadanie i jego otwarte podzadania. Podzadania wykonanego zadania są schowane razem z nim. */
export const openCount = (tasks: UiTask[]): number => tasks.reduce((n, t) => n + (t.done || t.deleted ? 0 : 1 + t.subs.filter((s) => !s.done && !s.deleted).length), 0);
