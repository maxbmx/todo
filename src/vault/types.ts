import type { ListFile } from "../core/outline";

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
  readonly kind: "desktop" | "browser" | "demo" | "account";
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
  /** Konto: cała akcja zapisuje się naraz, a zmiany z innych urządzeń są od razu w `contents()`. */
  readonly account?: AccountVault;
}

/** Tryb konta (010-sync). Folder nie ma tych możliwości: zapisuje pliki pojedynczo. */
export interface AccountVault {
  contents(): Record<string, string>;
  /** Ten sam plik z numerami zadań. */
  file(path: string): ListFile | undefined;
  /** Zmienia pliki na ekranie od razu; `false` = nic się nie zmieniło. Potem trzeba poczekać na `flush()`. */
  save(files: Record<string, string>): boolean;
  undo(): boolean;
  redo(): boolean;
  /** Trwały zapis na urządzeniu; odrzuca, gdy się nie uda. */
  flush(): Promise<void>;
}

export type SavedVault = { kind: "desktop"; path: string } | { kind: "browser"; id: string; name: string } | { kind: "demo" } | { kind: "account"; id: string; email: string };

export const join = (folder: string, name: string) => (folder ? `${folder.replace(/\/+$/, "")}/${name}` : name);
export const isMarkdown = (name: string) => /\.md$/i.test(name) && !name.startsWith(".");
