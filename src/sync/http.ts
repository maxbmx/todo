import { isTauri } from "@tauri-apps/api/core";
import { AuthError, ConflictError, TransientError } from "./errors";

/**
 * fetch dla źródeł: w aplikacji Tauri przez natywne HTTP (bez ograniczeń CORS
 * serwerów, np. własny Gitea), w przeglądarce zwykły fetch.
 */
export async function httpFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const request: RequestInit = { cache: "no-store", ...init };
  if (isTauri()) {
    const { fetch: tauriFetch } = await import("@tauri-apps/plugin-http");
    return tauriFetch(url, request);
  }
  return fetch(url, request);
}

export interface ErrorMessages {
  notFound?: string;
}

/** Zamienia kody HTTP na błędy zrozumiałe dla użytkownika. */
export async function ensureOk(res: Response, messages: ErrorMessages = {}): Promise<Response> {
  if (res.ok || res.status === 304) return res;
  const limited = res.headers.get("x-ratelimit-remaining") === "0" || res.status === 429;
  if (limited) throw new TransientError("Limit zapytań serwera – spróbuję ponownie za chwilę");
  if (res.status === 401) throw new AuthError("Token jest nieprawidłowy lub wygasł");
  if (res.status === 403) throw new AuthError("Token nie ma uprawnień do zapisu w tym repozytorium");
  if (res.status === 404) throw new AuthError(messages.notFound ?? "Nie znaleziono repozytorium – sprawdź nazwę i czy token ma do niego dostęp");
  if (res.status === 409 || res.status === 412 || res.status === 422) throw new ConflictError(`Konflikt wersji (${res.status})`);
  if (res.status >= 500) throw new TransientError(`Serwer chwilowo niedostępny (${res.status})`);
  throw new Error(`Błąd serwera (${res.status})`);
}
