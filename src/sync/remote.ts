/** To, czego silnik synchronizacji potrzebuje od źródła plików. */
export interface RemoteFile {
  path: string;
  sha: string; // wersja pliku; zmiana = plik zmieniony
}

export type DirListing = { notModified: true } | { notModified: false; files: RemoteFile[]; etag?: string };

export interface Remote {
  listDir(etag?: string): Promise<DirListing>;
  getFile(path: string): Promise<string>;
  /** Zapisuje plik; `sha` = wersja nadpisywana (brak dla nowego). Zwraca nową wersję. Rzuca ConflictError, gdy plik zmienił się w międzyczasie. */
  putFile(path: string, content: string, sha?: string): Promise<string>;
}

export const PROVIDERS = ["github", "gitlab", "gitea", "bitbucket", "local"] as const;
export type ProviderKind = (typeof PROVIDERS)[number];

export interface RemoteConfig {
  provider: ProviderKind;
  /** Adres serwera dla GitLab/Gitea (np. https://gitlab.com, https://codeberg.org). */
  server: string;
  owner: string; // właściciel / grupa / workspace
  repo: string;
  branch: string;
  folder: string; // np. "todo"
  token: string;
  /** Bitbucket: e-mail lub nazwa użytkownika do tokenu API (Basic Auth). */
  username: string;
  /** Folder na dysku (tylko aplikacja Mac/Windows). */
  localPath: string;
}

export const PROVIDER_LABELS: Record<ProviderKind, string> = {
  github: "GitHub",
  gitlab: "GitLab",
  gitea: "Gitea / Forgejo / Codeberg",
  bitbucket: "Bitbucket",
  local: "Folder na dysku",
};

export const DEFAULT_SERVERS: Partial<Record<ProviderKind, string>> = {
  gitlab: "https://gitlab.com",
  gitea: "https://codeberg.org",
};

export function joinPath(...parts: string[]): string {
  return parts.map((p) => p.replace(/^\/+|\/+$/g, "")).filter(Boolean).join("/");
}

export function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

export function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export function fromBase64(b64: string): string {
  const binary = atob(b64.replace(/\s/g, ""));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

export async function contentHash(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Adres serwera: tylko https (http dopuszczalne dla localhost), bez końcowego ukośnika. */
export function normalizeServer(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, "");
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const parsed = new URL(withScheme);
  const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !local) throw new Error("Adres serwera musi zaczynać się od https://");
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
}
