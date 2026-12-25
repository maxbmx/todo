/**
 * Kolejność list w pliku `index.md`: zwykła lista linków Markdown, czytelna w Obsidianie.
 *
 * # Listy
 *
 * - [Dom](dom.md)
 * - [Praca](praca.md)
 */
export const INDEX_FILE = "index.md";

/** Nazwy plików (względem folderu) w kolejności z indeksu; powtórzenia pomijane. */
export function parseIndex(content: string): string[] {
  const out: string[] = [];
  for (const m of content.matchAll(/^\s*[-*+]\s+\[(?:\\.|[^\]\\])*\]\(([^)\s]+)\)/gm)) {
    let file = m[1] ?? "";
    try {
      file = decodeURI(file);
    } catch {
      /* zostaje jak jest */
    }
    file = file.replace(/^\.\//, "");
    if (file && !out.includes(file)) out.push(file);
  }
  return out;
}

/** Treść `index.md` dla list w podanej kolejności. */
export function writeIndex(entries: { name: string; file: string }[]): string {
  const esc = (t: string) => t.replace(/([[\]\\])/g, "\\$1");
  const link = (f: string) => encodeURI(f);
  return `# Listy\n\n${entries.map((e) => `- [${esc(e.name)}](${link(e.file)})`).join("\n")}\n`;
}
