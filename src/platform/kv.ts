import { isTauri } from "@tauri-apps/api/core";

/** Prosty magazyn klucz–wartość: plik w katalogu danych aplikacji (Tauri) albo localStorage (przeglądarka). */
export interface KV {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
}

class LocalStorageKV implements KV {
  async get<T>(key: string): Promise<T | undefined> {
    try {
      const raw = localStorage.getItem(key);
      return raw === null || raw === "undefined" ? undefined : (JSON.parse(raw) as T);
    } catch {
      return undefined; // uszkodzony wpis nie może zablokować startu aplikacji
    }
  }
  async set(key: string, value: unknown): Promise<void> {
    try {
      if (value === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      // Pełna pamięć lub tryb prywatny: zgłoś, ale nie wysypuj aplikacji.
      console.warn("Nie udało się zapisać danych lokalnie", err);
    }
  }
}

class TauriKV implements KV {
  private store = import("@tauri-apps/plugin-store").then((m) => m.load("todo.json", { autoSave: 200, defaults: {} }));
  async get<T>(key: string): Promise<T | undefined> {
    return (await this.store).get<T>(key);
  }
  async set(key: string, value: unknown): Promise<void> {
    await (await this.store).set(key, value);
  }
}

export function createKV(): KV {
  return isTauri() ? new TauriKV() : new LocalStorageKV();
}
