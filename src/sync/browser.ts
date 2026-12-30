/** Części silnika, które istnieją tylko w przeglądarce: klucz urządzenia i porozumienie między kartami. */
import type { Tabs } from "./engine";

const DB = "todo-device";
function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((ok, no) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("key");
    open.onerror = () => no(open.error);
    open.onsuccess = () => {
      const t = open.result.transaction("key", mode);
      const r = run(t.objectStore("key"));
      t.oncomplete = () => { open.result.close(); ok(r.result); };
      t.onabort = () => { open.result.close(); no(t.error); };
    };
  });
}
/** Klucz urządzenia. Nie da się go odczytać ani skopiować, nawet z poziomu tej strony (SAFE-05). */
export async function deviceKey(): Promise<CryptoKeyPair> {
  const old = await store<CryptoKeyPair | undefined>("readonly", (s) => s.get("key") as IDBRequest<CryptoKeyPair | undefined>);
  if (old) return old;
  const key = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"])) as CryptoKeyPair;
  await store("readwrite", (s) => s.put(key, "key"));
  return key;
}
export const forgetDeviceKey = (): Promise<unknown> => store("readwrite", (s) => s.delete("key"));

/** Karty tej samej przeglądarki: wspólny kanał i jedna rozmowa z serwerem naraz (SYNC-28). */
export function browserTabs(name: string): Tabs {
  const channel = "BroadcastChannel" in window ? new BroadcastChannel(name) : null;
  return {
    post: (what) => channel?.postMessage(what),
    on: (fn) => { if (channel) channel.onmessage = (e: MessageEvent<"lists" | "files" | "gone">) => fn(e.data); },
    // Bez blokad (stare przeglądarki) dwie karty mogą wysłać to samo: serwer i tak wykona to raz (SYNC-04).
    alone: (run) => (navigator.locks ? navigator.locks.request(name, run) as Promise<void> : run()),
    close: () => channel?.close(),
  };
}
