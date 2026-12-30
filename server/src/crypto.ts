/** Skróty, losowe tokeny i podpis urządzenia. Same standardowe algorytmy z WebCrypto. */
const text = new TextEncoder();
export const b64 = (b: ArrayBuffer | Uint8Array): string => btoa(Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), (c) => String.fromCharCode(c)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export const token = (bytes = 32): string => b64(crypto.getRandomValues(new Uint8Array(bytes)));
export const sha = async (s: string): Promise<string> => b64(await crypto.subtle.digest("SHA-256", text.encode(s)));

const hmacKey = (secret: string) => crypto.subtle.importKey("raw", text.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
/** Skrót z sekretem serwera: krótkiego kodu nie da się odgadnąć z samej bazy. */
export const seal = async (secret: string, value: string): Promise<string> => b64(await crypto.subtle.sign("HMAC", await hmacKey(secret), text.encode(value)));
export function same(a: string, b: string): boolean {
  const [x, y] = [text.encode(a), text.encode(b)];
  return x.length === y.length && crypto.subtle.timingSafeEqual(x, y);
}

const aesKey = (secret: string) => crypto.subtle.importKey("raw", unb64(secret), "AES-GCM", false, ["encrypt", "decrypt"]);
/** Szyfrowanie z przypisaniem do właściciela: wiersza nie da się podstawić innemu kontu. */
export async function encrypt(secret: string, value: string, owner: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return `${b64(iv)}.${b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: text.encode(owner) }, await aesKey(secret.split(",")[0]!.trim()), text.encode(value)))}`;
}
export async function decrypt(secret: string, value: string, owner: string): Promise<string> {
  const [iv = "", data = ""] = value.split(".");
  // Kilka kluczy po przecinku: wymiana klucza głównego bez przerwy (SAFE-02).
  for (const k of secret.split(",")) {
    try {
      return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv), additionalData: text.encode(owner) }, await aesKey(k.trim()), unb64(data)));
    } catch { /* następny */ }
  }
  throw new Error("nie da się odszyfrować");
}

/** Kod o równo rozłożonych cyfrach. */
export function digits(n = 6): string {
  let out = "";
  while (out.length < n) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 250 && out.length < n) out += b % 10;
  return out;
}
/** Kod odzyskiwania: 8 znaków bez łatwych do pomylenia, 40 bitów. */
export function recoveryCode(): string {
  const set = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const c = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => set[b % 32]).join("");
  return `${c.slice(0, 4)}-${c.slice(4)}`;
}
export const cleanRecovery = (s: string): string => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

// ——— klucz urządzenia (SAFE-05) ———
export interface DeviceKey { kty: "EC"; crv: "P-256"; x: string; y: string }
export function deviceKey(v: unknown): DeviceKey | null {
  const k = v as DeviceKey | null;
  const part = (s: unknown) => typeof s === "string" && /^[\w-]{43}$/.test(s);
  return k && k.kty === "EC" && k.crv === "P-256" && part(k.x) && part(k.y) ? { kty: "EC", crv: "P-256", x: k.x, y: k.y } : null;
}
/** Stały numer urządzenia: skrót klucza (RFC 7638). */
export const deviceId = (k: DeviceKey): Promise<string> => sha(JSON.stringify({ crv: k.crv, kty: k.kty, x: k.x, y: k.y }));

/** Znacznik z czasem serwera: podpis jest świeży także wtedy, gdy zegar urządzenia jest zły. */
export async function nonce(secret: string, now: number): Promise<string> {
  const t = now.toString(36);
  return `${t}.${await seal(secret, `nonce:${t}`)}`;
}
export const NONCE_MS = 300_000;
/** Sprawdza podpis żądania: metoda, adres, treść i znacznik. `proof` = `znacznik~podpis`. */
export async function signed(secret: string, key: DeviceKey, proof: string | null, method: string, url: string, body: string, now: number): Promise<boolean> {
  const [n = "", sig = ""] = (proof ?? "").split("~");
  const t = n.split(".")[0] ?? "";
  const at = parseInt(t, 36);
  if (!(at <= now && now - at < NONCE_MS) || !same(n, await nonce(secret, at)) || !/^[\w-]{86}$/.test(sig)) return false;
  try {
    const k = await crypto.subtle.importKey("jwk", key, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, unb64(sig), text.encode(await proofText(method, url, n, body)));
  } catch {
    return false;
  }
}
export const proofText = async (method: string, url: string, n: string, body: string): Promise<string> => [method, url, n, await sha(body)].join("\n");
