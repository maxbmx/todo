/** Rozmowa strony logowania z serwerem oraz ochrona przed robotami (Turnstile, SAFE-06). Działa tylko pod adresem logowania. */
export type Step = { next: "second"; factors: { passkey: boolean; totp: boolean; recovery: number }; recovery?: number } | { next: "setup" } | { next: "codes"; codes: string[] } | { next: "app"; to: string };
class Refusal extends Error {
  constructor(readonly reason: string, readonly left?: number) {
    super(reason);
  }
}
export const page = {
  flow: "",
  app: (import.meta.env.VITE_APP_ORIGIN as string | undefined) ?? "/",
  async call<T = unknown>(path: string, data: Record<string, unknown> = {}): Promise<T> {
    let r: { ok: boolean; data: T; reason?: string; left?: number };
    try {
      const response = await fetch(`/api${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ flow: page.flow, ...data }), cache: "no-store", redirect: "error" });
      if (response.headers.get("x-todo") !== "1") throw new Error();
      r = await response.json();
    } catch {
      throw new Refusal("offline");
    }
    if (!r.ok) throw new Refusal(r.reason === "server" ? "request" : (r.reason ?? "request"), r.left);
    return r.data;
  },
};

interface Turnstile { render(el: HTMLElement, o: Record<string, unknown>): string; reset(id: string): void }
const KEY = (import.meta.env.VITE_TURNSTILE_KEY as string | undefined) ?? "";
/** Odpowiedź jest jednorazowa, więc po każdym użyciu prosimy o nową. */
export const human = {
  id: "",
  ready: null as null | { promise: Promise<string>; done: (v: string) => void },
  wait() {
    let done: (v: string) => void = () => undefined;
    const promise = new Promise<string>((r) => (done = r));
    human.ready = { promise, done };
  },
  show(el: HTMLElement): void {
    if (!KEY) return;
    human.wait();
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.onerror = () => human.ready?.done(""); // blokada reklam albo sieć firmowa: zostaje klucz dostępu (SAFE-21)
    s.onload = () => {
      human.id = (window as unknown as { turnstile: Turnstile }).turnstile.render(el, { sitekey: KEY, appearance: "interaction-only", language: "pl", callback: (v: string) => human.ready?.done(v), "error-callback": () => human.ready?.done("") });
    };
    document.head.append(s);
  },
  async answer(): Promise<string> {
    if (!KEY) return "";
    const v = await human.ready!.promise;
    if (!v) throw new Refusal("human");
    human.wait();
    (window as unknown as { turnstile: Turnstile }).turnstile.reset(human.id);
    return v;
  },
};
