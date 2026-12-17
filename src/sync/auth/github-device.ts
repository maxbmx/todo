import { isTauri } from "@tauri-apps/api/core";
import { httpFetch } from "../http";

/**
 * Logowanie przez GitHub bez wpisywania tokenu (OAuth Device Flow aplikacji GitHub App).
 * Użytkownik dostaje krótki kod, zatwierdza go na github.com, a aplikacja odbiera token.
 * GitHub nie zezwala na te zapytania z przeglądarki (brak CORS), więc wersja webowa
 * używa małego pośrednika (worker/oauth-proxy.js); aplikacja natywna łączy się bezpośrednio.
 */
export const GITHUB_CLIENT_ID: string = import.meta.env.VITE_GITHUB_CLIENT_ID ?? "";
const PROXY: string = (import.meta.env.VITE_OAUTH_PROXY ?? "").replace(/\/+$/, "");

export function githubLoginAvailable(): boolean {
  return !!GITHUB_CLIENT_ID && (isTauri() || !!PROXY);
}

function base(): string {
  return isTauri() ? "https://github.com" : PROXY;
}

export interface DeviceCode {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  expiresAt: number;
  interval: number;
}

async function post(path: string, body: Record<string, string>): Promise<Record<string, unknown>> {
  const res = await httpFetch(`${base()}${path}`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`GitHub: błąd logowania (${res.status})`);
  return (await res.json()) as Record<string, unknown>;
}

export async function requestDeviceCode(): Promise<DeviceCode> {
  const json = await post("/login/device/code", { client_id: GITHUB_CLIENT_ID });
  return {
    deviceCode: String(json.device_code),
    userCode: String(json.user_code),
    verificationUri: String(json.verification_uri ?? "https://github.com/login/device"),
    expiresAt: Date.now() + Number(json.expires_in ?? 900) * 1000,
    interval: Number(json.interval ?? 5),
  };
}

/** Czeka, aż użytkownik zatwierdzi kod. Zwraca token albo rzuca błąd (odmowa, wygaśnięcie, anulowanie). */
export async function waitForToken(code: DeviceCode, signal: AbortSignal): Promise<string> {
  let interval = code.interval;
  while (Date.now() < code.expiresAt) {
    await sleep(interval * 1000, signal);
    const json = await post("/login/oauth/access_token", {
      client_id: GITHUB_CLIENT_ID,
      device_code: code.deviceCode,
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
    });
    if (typeof json.access_token === "string") return json.access_token;
    if (json.error === "slow_down") interval += 5;
    else if (json.error === "access_denied") throw new Error("Logowanie odrzucone na GitHubie");
    else if (json.error === "expired_token") break;
    else if (json.error !== "authorization_pending") throw new Error(`GitHub: ${String(json.error_description ?? json.error)}`);
  }
  throw new Error("Kod wygasł – spróbuj ponownie");
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), reject(new DOMException("Anulowano", "AbortError"))), { once: true });
  });
}
