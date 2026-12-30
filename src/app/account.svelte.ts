/**
 * Konto w aplikacji: logowanie, sesja, stan synchronizacji i ustawienia zabezpieczeń.
 * Bez adresu serwera w konfiguracji konta nie ma wcale, a bez zalogowania nie ma żadnego połączenia (SYNC-01).
 */
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { browserTabs, deviceKey, forgetDeviceKey } from "../sync/browser";
import { Engine, type SyncInfo } from "../sync/engine";
import { Api, Denied, Ended } from "../sync/link";
import { IdbLocal, MemoryLocal, type Local } from "../sync/local";
import type { SavedVault, Vault } from "../vault/types";

const ORIGIN = (import.meta.env.VITE_API_ORIGIN as string | undefined) ?? "";
const POLL_MS = 30_000;
/** Na cudzym urządzeniu zadania znikają z karty po tym czasie, także bez sieci (ACC-10). */
const SHARED_MS = 12 * 3_600_000;

export interface Me {
  email: string;
  dev: string;
  devices: { dev: string; name: string; country: string; used: number; shared: number }[];
  passkeys: { id: string; name: string; created: number; used: number }[];
  factors: { passkey: boolean; totp: boolean; recovery: number };
  reset: number | null;
}

class AccountState {
  readonly enabled = !!ORIGIN;
  id = $state("");
  email = $state("");
  /** „To nie moje urządzenie” (SYNC-15). */
  shared = $state(false);
  info = $state.raw<SyncInfo>({ state: "ok", pending: 0, refused: 0, reason: "", synced: 0 });
  me = $state.raw<Me | null>(null);
  /** Komunikat na ekranie startowym, gdy logowanie się nie dokończyło. */
  problem = $state("");
  private api: Api | null = null;
  private engine: Engine | null = null;
  private local: Local | null = null;
  private watchers = new Set<() => void>();
  private stop: (() => void) | null = null;
  private leaving = false;
  /** Zdalne wylogowanie albo koniec sesji na cudzym urządzeniu: aplikacja ma wrócić do ekranu startowego. */
  gone: () => void = () => undefined;

  // ——— logowanie ———
  /** Przechodzi na stronę logowania. Klucz urządzenia powstaje tutaj, więc sesję odbierze tylko ta przeglądarka (ACC-21). */
  async login(): Promise<void> {
    this.problem = "";
    try {
      const api = new Api(ORIGIN, await deviceKey());
      location.assign((await api.begin()).login);
    } catch (e) {
      this.problem = e instanceof Denied && e.reason === "wait" ? "Za dużo prób. Spróbuj ponownie za godzinę." : "Nie ma połączenia z Todo. Sprawdź internet i spróbuj ponownie.";
    }
  }
  /** Powrót ze strony logowania z jednorazowym kodem w adresie. */
  async fromLogin(): Promise<Vault | null> {
    const code = /^#login=([\w-]+)$/.exec(location.hash)?.[1];
    if (!code) return null;
    history.replaceState(null, "", location.pathname + location.search); // kod nie zostaje w historii
    try {
      const key = await deviceKey();
      const api = new Api(ORIGIN, key);
      const s = await api.call<{ account: string; email: string; shared: boolean }>("/session", { code });
      if (s.shared) await forgetDeviceKey();
      return await this.open(api, s.account, s.email, s.shared);
    } catch (e) {
      this.problem = e instanceof Ended && e.reason === "offline" ? "Nie ma połączenia z Todo. Sprawdź internet i zaloguj się ponownie." : "Logowanie wygasło. Zaloguj się jeszcze raz.";
      return null;
    }
  }
  /** Po ponownym otwarciu aplikacji: kopia z urządzenia, także bez sieci (ACC-09). */
  async restore(saved: SavedVault & { kind: "account" }): Promise<Vault | null> {
    try {
      return await this.open(new Api(ORIGIN, await deviceKey()), saved.id, saved.email, false);
    } catch (e) {
      this.problem = e instanceof Ended && e.reason === "session" ? "Sesja wygasła. Zaloguj się ponownie." : "Nie udało się otworzyć konta bez połączenia. Sprawdź internet i spróbuj ponownie.";
      this.email = saved.email;
      return null;
    }
  }
  private async open(api: Api, id: string, email: string, shared: boolean): Promise<Vault> {
    const name = `todo-account-${id}`;
    const local = shared ? new MemoryLocal() : new IdbLocal(name);
    const engine = new Engine(local, api, shared ? undefined : browserTabs(name), (files) => {
      this.info = engine.info;
      const wiped = engine.info.state === "wiped";
      if (wiped || (shared && engine.info.state === "session")) return void this.away(wiped ? "To urządzenie zostało wylogowane, a zadania z niego usunięte. Są nadal na koncie." : "Sesja wygasła. Zaloguj się ponownie.");
      if (files) for (const w of this.watchers) w();
    });
    await engine.open().catch((e: unknown) => { engine.close(); throw e; });
    this.close();
    [this.api, this.engine, this.local, this.id, this.email, this.shared] = [api, engine, local, id, email, shared];
    this.info = engine.info;
    if (!shared) void navigator.storage?.persist?.().catch(() => undefined); // SYNC-14
    this.keepTalking(api, engine);
    const watchers = this.watchers;
    return {
      kind: "account", name: email, location: email,
      list: async () => Object.keys(engine.contents).map((path) => ({ path, mtime: 0, size: 0 })),
      folders: async () => [],
      read: async (path) => engine.contents[path] ?? "",
      write: async (path, content) => { engine.save({ ...engine.contents, [path]: content }); await engine.flush(); },
      remove: async (path) => { const { [path]: _, ...rest } = engine.contents; engine.save(rest); await engine.flush(); },
      mkdir: async () => undefined,
      watch: (_folder, fn) => { watchers.add(fn); return () => watchers.delete(fn); },
      saved: () => ({ kind: "account", id, email }),
      account: { contents: () => engine.contents, file: (path) => engine.file(path), save: (f) => engine.save(f), undo: () => engine.undo(), redo: () => engine.redo(), flush: () => engine.flush() },
    };
  }

  /** Stałe połączenie, a gdy go nie ma: co 30 s, po powrocie sieci i po powrocie do aplikacji. */
  private keepTalking(api: Api, engine: Engine): void {
    let ended = false;
    let hangUp: (() => void) | null = null;
    let calling = false;
    let delay = 1000;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const visible = () => document.visibilityState === "visible";
    const call = async () => {
      if (ended || calling || hangUp || !visible() || engine.info.state === "session") return;
      calling = true;
      try {
        const stop = await api.live(() => { delay = 1000; void engine.sync(); }, () => { hangUp = null; again(); void engine.sync(); });
        if (ended) stop(); else hangUp = stop;
      } catch {
        again();
      } finally {
        calling = false;
      }
    };
    const again = () => {
      clearTimeout(timer);
      if (!ended) timer = setTimeout(() => void call(), (delay = Math.min(delay * 2, 60_000)));
    };
    const wake = () => { if (visible()) { void engine.sync(); void call(); } };
    const poll = setInterval(wake, POLL_MS);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    void engine.sync().then(call);
    const end = this.shared ? setTimeout(() => void this.away("Sesja wygasła. Zaloguj się ponownie."), SHARED_MS) : undefined;
    this.stop = () => {
      ended = true;
      clearInterval(poll);
      clearTimeout(end);
      clearTimeout(timer);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
      hangUp?.();
      engine.close();
    };
  }
  private close(): void {
    this.stop?.();
    this.stop = null;
    this.engine = this.api = this.local = null;
    this.me = null;
  }

  // ——— wylogowanie ———
  /** Usuwa z urządzenia wszystko, co dotyczy konta. `send` najpierw wysyła kolejkę; zwraca false, gdy się nie udało (ACC-11). */
  async logout(send: boolean): Promise<boolean> {
    const { api, engine, local } = this;
    if (!api || !engine || !local) return true;
    if (send) {
      await engine.flush();
      await engine.sync();
      if (engine.info.pending || engine.info.refused) return false;
    }
    await api.call("/logout").catch(() => undefined); // bez sieci sesja i tak jest bezużyteczna: klucz znika niżej
    await this.leave();
    return true;
  }
  /** Koniec z zewnątrz: najpierw znika kopia z dysku, potem ekran. */
  private async away(why: string): Promise<void> {
    if (this.leaving) return;
    this.leaving = true;
    await this.leave().catch(() => undefined);
    this.leaving = false;
    this.problem = why;
    this.gone();
  }
  private async leave(): Promise<void> {
    const { local, engine } = this;
    engine?.farewell();
    this.close();
    await local?.clear();
    await forgetDeviceKey();
    this.id = this.email = "";
    this.shared = false;
  }

  // ——— synchronizacja ———
  retry = async (): Promise<void> => { await (this.engine?.info.refused ? this.engine.retry() : this.engine?.sync()); };
  giveUp = async (): Promise<void> => { await this.engine?.giveUp(); };

  // ——— zabezpieczenia; odmowa „confirm” znaczy: najpierw potwierdź drugim składnikiem (ACC-13) ———
  private call = <T,>(path: string, data: Record<string, unknown> = {}): Promise<T> => (this.api ? this.api.call<T>(path, data) : Promise.reject(new Ended("session")));
  async load(): Promise<void> {
    this.me = await this.call<Me>("/me");
    this.email = this.me.email;
  }
  async confirmPasskey(): Promise<void> {
    const optionsJSON = await this.call<Parameters<typeof startAuthentication>[0]["optionsJSON"]>("/confirm/options");
    await this.call("/confirm", { passkey: await startAuthentication({ optionsJSON }) });
  }
  confirmCode = (code: string): Promise<void> => this.call("/confirm", { code });
  async addPasskey(): Promise<void> {
    const optionsJSON = await this.call<Parameters<typeof startRegistration>[0]["optionsJSON"]>("/passkey/options");
    await this.call("/passkey", { passkey: await startRegistration({ optionsJSON }) });
    await this.load();
  }
  removePasskey = async (id: string): Promise<void> => { await this.call("/passkey/remove", { id }); await this.load(); };
  totpStart = () => this.call<{ secret: string; uri: string; keep: string }>("/totp/start");
  totpSave = async (keep: string, code: string): Promise<void> => { await this.call("/totp", { keep, code }); await this.load(); };
  totpRemove = async (): Promise<void> => { await this.call("/totp/remove"); await this.load(); };
  newCodes = async (): Promise<string[]> => { const c = await this.call<string[]>("/recovery"); await this.load(); return c; };
  stopReset = async (): Promise<void> => { await this.call("/reset/stop"); await this.load(); };
  emailStart = (email: string): Promise<void> => this.call("/email/start", { email });
  emailSave = async (code: string): Promise<void> => { await this.call("/email", { code }); await this.load(); };
  logoutDevice = async (dev: string): Promise<void> => { await this.call("/logout", { dev }); await this.load(); };
}
export const account = new AccountState();
