/**
 * Przeniesienie połączenia na inne urządzenie: ustawienia (z tokenem) szyfrowane
 * PIN-em (PBKDF2 + AES-GCM) i zapisane w linku/kodzie QR. Link nie trafia na żaden
 * serwer – dane są we fragmencie adresu (#), a PIN widać tylko na ekranie źródłowym.
 */
const ITERATIONS = 600_000;
const TTL_MS = 15 * 60_000;
export const CONNECT_PREFIX = "connect=";

const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(text: string): Uint8Array {
  const s = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function key(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations: ITERATIONS, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export function randomPin(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  return String(n % 1_000_000).padStart(6, "0");
}

export async function sealConnection(data: unknown, pin: string, now = Date.now()): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = enc.encode(JSON.stringify({ v: 1, exp: now + TTL_MS, data }));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(pin, salt), plain));
  const out = new Uint8Array(salt.length + iv.length + cipher.length);
  out.set(salt, 0);
  out.set(iv, 16);
  out.set(cipher, 28);
  return b64url(out);
}

export async function openConnection<T>(sealed: string, pin: string, now = Date.now()): Promise<T> {
  let bytes: Uint8Array;
  try {
    bytes = fromB64url(sealed.trim());
  } catch {
    throw new Error("Nieprawidłowy kod połączenia");
  }
  if (bytes.length < 29) throw new Error("Nieprawidłowy kod połączenia");
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(16, 28) }, await key(pin.trim(), bytes.slice(0, 16)), bytes.slice(28));
  } catch {
    throw new Error("Zły PIN");
  }
  const payload = JSON.parse(new TextDecoder().decode(plain)) as { v: number; exp: number; data: T };
  if (payload.exp < now) throw new Error("Kod wygasł – wygeneruj nowy na drugim urządzeniu");
  return payload.data;
}

/** Wyciąga zaszyfrowane dane z linku, fragmentu adresu albo samego kodu. */
export function extractSealed(text: string): string | null {
  const m = /connect=([A-Za-z0-9_-]+)/.exec(text);
  if (m?.[1]) return m[1];
  return /^[A-Za-z0-9_-]{40,}$/.test(text.trim()) ? text.trim() : null;
}

export function connectLink(sealed: string): string {
  const configured = import.meta.env.VITE_PUBLIC_URL as string | undefined;
  const base = configured || (location.protocol.startsWith("http") ? `${location.origin}${location.pathname}` : "");
  return `${base}#${CONNECT_PREFIX}${sealed}`;
}
