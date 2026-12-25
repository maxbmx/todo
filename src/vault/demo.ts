import type { SavedVault, Vault, VaultFile } from "./types";

const SAMPLE: Record<string, string> = {
  "todo/inbox.md": "# Inbox\n\n- [ ] Sprawdzić narzędzia do zadań\n- [ ] Porządek w promptach #ai\n  Przejrzeć folder z promptami i usunąć duplikaty\n",
  "todo/praca.md": '---\ncolor: "#007aff"\nicon: briefcase\n---\n# Praca\n\n- [ ] Strategia na 2027\n\n## Sprzedaż\n\n- [ ] Oferta dla klienta – MVP 📅 {{mon}}\n  Wersja z dwoma wariantami cenowymi\n- [ ] Umowa – poprawki 📅 {{yesterday}}\n\n## W toku\n\n- [ ] Telefon do zespołu ⏰ 09:00 📅 {{today}}\n- [ ] Raport tygodniowy 📅 {{tomorrow}}\n  Co tydzień w piątek\n- [x] Nowa umowa wysłana ✅ {{yesterday}}\n',
  "todo/pomysly.md": "# Pomysły\n\nZwykły plik bez zadań – aplikacja go nie pokazuje i nie zmienia.\n\n- aplikacja do przepisów\n- **wycieczka** rowerowa w Beskidy\n",
  "todo/hobby.md": '---\ncolor: "#af52de"\nicon: star\n---\n# Hobby\n\n- [ ] Przegląd roweru przed sezonem\n',
  "todo/dom.md": '---\ncolor: "#ff9500"\nicon: home\n---\n# Dom\n\n- [ ] Posprzątać kuchnię\n- [ ] Kupić ręcznik papierowy\n- [ ] Wymienić żarówkę w garderobie\n',
};

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Vault w pamięci: tryb pokazowy i testy. Nic nie zapisuje na dysku. */
export class DemoVault implements Vault {
  readonly kind = "demo" as const;
  readonly name = "Przykładowy vault";
  readonly location = "Tryb pokazowy – zmiany znikną po zamknięciu";
  private files = new Map<string, { content: string; mtime: number }>();

  constructor(seed: Record<string, string> = SAMPLE, now = new Date()) {
    const day = (n: number) => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
    const monday = (8 - now.getDay()) % 7 || 7;
    const vars: Record<string, string> = { today: day(0), yesterday: day(-1), tomorrow: day(1), mon: day(monday), later: day(6) };
    for (const [path, content] of Object.entries(seed)) {
      this.files.set(path, { content: content.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? k), mtime: 1 });
    }
  }

  async list(folder: string): Promise<VaultFile[]> {
    const prefix = folder ? `${folder}/` : "";
    return [...this.files.entries()]
      .filter(([p]) => p.startsWith(prefix) && !p.slice(prefix.length).includes("/"))
      .map(([path, f]) => ({ path, mtime: f.mtime, size: f.content.length }));
  }
  async folders(): Promise<string[]> {
    return [...new Set([...this.files.keys()].filter((p) => p.includes("/")).map((p) => p.split("/")[0] ?? ""))].sort();
  }
  /** Do testów: odczyt trwa tyle ms (wolny dysk, iCloud). */
  readDelay = 0;
  /** Każdy zapis ma inny czas, także dwa w tej samej milisekundzie. */
  private clock = 1;
  async read(path: string): Promise<string> {
    const f = this.files.get(path);
    if (!f) throw new Error(`Brak pliku ${path}`);
    if (this.readDelay) await new Promise((r) => setTimeout(r, this.readDelay));
    return f.content;
  }
  /** Do testów: każdy zapis kończy się błędem (np. brak dostępu do folderu); tekst = tylko ścieżki, które go zawierają. */
  failWrites: boolean | string = false;
  private guard(path: string): void {
    if (this.failWrites === true || (typeof this.failWrites === "string" && path.includes(this.failWrites))) throw new Error("Brak dostępu do pliku");
  }
  async write(path: string, content: string): Promise<void> {
    this.guard(path);
    this.files.set(path, { content, mtime: ++this.clock });
  }
  async mkdir(): Promise<void> {}
  async remove(path: string): Promise<void> {
    this.guard(path);
    this.files.delete(path);
  }
  /** Do testów: zmiana pliku "z zewnątrz". */
  external(path: string, content: string): void {
    this.files.set(path, { content, mtime: ++this.clock });
    this.listeners.forEach((l) => l());
  }
  private listeners = new Set<() => void>();
  watch(_folder: string, onChange: () => void): () => void {
    this.listeners.add(onChange);
    return () => this.listeners.delete(onChange);
  }
  saved(): SavedVault {
    return { kind: "demo" };
  }
}
