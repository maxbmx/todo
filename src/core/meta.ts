/**
 * Ustawienia listy zapisane w nagłówku YAML pliku (frontmatter), żeby kolor, ikona
 * i widok listy były takie same na każdym urządzeniu i nie przeszkadzały Obsidianowi.
 *
 * ---
 * color: "#007aff"
 * icon: list
 * view: board
 * show_completed: true
 * deleted: 2026-12-23
 * ---
 */
export interface ListMeta {
  color?: string;
  icon?: string; // jedna z ikon listy (starsze pliki: emoji)
  view?: "list" | "board";
  /** Pokazuj wykonane zadania (brak = ukryte). */
  showCompleted?: boolean;
  /** Lista usunięta (w „Ostatnio usuniętych”) tego dnia. */
  deleted?: string;
}

const FRONT = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const KEYS = ["color", "icon", "view", "showCompleted", "deleted"] as const;
/** Nazwa klucza w pliku (YAML w stylu Obsidiana). */
const FILE_KEY: Record<(typeof KEYS)[number], string> = { color: "color", icon: "icon", view: "view", showCompleted: "show_completed", deleted: "deleted" };

function unquote(v: string): string {
  const t = v.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return t.slice(1, -1);
  return t;
}

export function readMeta(content: string): ListMeta {
  const m = FRONT.exec(content);
  if (!m) return {};
  const meta: ListMeta = {};
  for (const line of (m[1] ?? "").split(/\r?\n/)) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (!kv) continue;
    const key = KEYS.find((k) => FILE_KEY[k] === kv[1]);
    if (!key) continue;
    const value = unquote(kv[2] ?? "");
    if (!value) continue;
    if (key === "view") meta.view = value === "board" ? "board" : "list";
    else if (key === "showCompleted") meta.showCompleted = value === "true";
    else meta[key] = value;
  }
  return meta;
}

/** Ustawia (albo usuwa – wartość undefined) klucze we frontmatterze, zachowując pozostałe linie. */
export function writeMeta(content: string, patch: ListMeta): string {
  const eol = content.includes("\r\n") ? "\r\n" : "\n";
  const m = FRONT.exec(content);
  const lines = m ? (m[1] ?? "").split(/\r?\n/) : [];
  const body = m ? content.slice(m[0].length) : content;
  for (const key of KEYS) {
    if (!(key in patch)) continue;
    const raw = patch[key];
    const value = raw === false ? undefined : raw === true ? "true" : raw;
    const name = FILE_KEY[key];
    const at = lines.findIndex((l) => new RegExp(`^${name}:`).test(l));
    const line = value === undefined || value === "" ? null : `${name}: ${key === "color" ? `"${value}"` : value}`;
    if (at >= 0) {
      if (line) lines[at] = line;
      else lines.splice(at, 1);
    } else if (line) lines.push(line);
  }
  const meaningful = lines.filter((l) => l.trim() !== "");
  if (!meaningful.length) return body;
  return `---${eol}${lines.join(eol)}${eol}---${eol}${body}`;
}

/** Rozdziela tytuł i tagi (#słowo) – w pliku tagi stoją w treści zadania, w aplikacji osobno. */
export function splitTags(text: string): { title: string; tags: string[] } {
  const tags = [...text.matchAll(/(?:^|\s)(#[\p{L}\p{N}_/-]+)/gu)].map((m) => m[1] ?? "");
  const title = text.replace(/(?:^|\s)#[\p{L}\p{N}_/-]+/gu, " ").replace(/\s+/g, " ").trim();
  return { title, tags };
}

/** Składa treść zadania z tytułu i tagów (tagi na końcu, jak w Obsidianie). */
export function joinTags(title: string, tags: string | string[]): string {
  const list = (Array.isArray(tags) ? tags : tags.split(/[\s,]+/))
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t.startsWith("#") ? t : `#${t}`))
    .filter((t) => t.length > 1);
  return [title.replace(/\s+/g, " ").trim(), ...new Set(list)].filter(Boolean).join(" ");
}
