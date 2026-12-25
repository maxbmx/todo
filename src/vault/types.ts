/** Folder z notatkami (vault), tak jak w Obsidianie. Aplikacja czyta i zapisuje w nim pliki .md. */
export interface VaultFile {
  /** Ścieżka względem vaulta, np. "todo/inbox.md". */
  path: string;
  /** Czas modyfikacji (ms) – do wykrywania zmian z zewnątrz; 0, gdy nieznany. */
  mtime: number;
  /** Rozmiar w bajtach; razem z `mtime` mówi, czy plik trzeba czytać od nowa. */
  size: number;
}

export interface Vault {
  readonly kind: "desktop" | "browser" | "demo";
  /** Nazwa folderu (np. "second-brain"). */
  readonly name: string;
  /** Pełna ścieżka do pokazania (na komputerze) albo opis. */
  readonly location: string;
  /** Pliki .md bezpośrednio w podfolderze (folder "" = główny folder vaulta). */
  list(folder: string): Promise<VaultFile[]>;
  /** Podfoldery pierwszego poziomu (do wyboru folderu z listami). */
  folders(): Promise<string[]>;
  read(path: string): Promise<string>;
  write(path: string, content: string): Promise<void>;
  mkdir(folder: string): Promise<void>;
  remove(path: string): Promise<void>;
  /** Powiadamia o zmianach plików z zewnątrz (Obsidian, iCloud). Zwraca funkcję wyłączającą. */
  watch(folder: string, onChange: () => void): () => void;
  /** Dane do ponownego otwarcia po restarcie aplikacji. */
  saved(): SavedVault;
}

export type SavedVault = { kind: "desktop"; path: string } | { kind: "browser"; id: string; name: string } | { kind: "demo" };

export const join = (folder: string, name: string) => (folder ? `${folder.replace(/\/+$/, "")}/${name}` : name);
export const isMarkdown = (name: string) => /\.md$/i.test(name) && !name.startsWith(".");
