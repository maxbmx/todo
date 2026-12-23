import { isTauri } from "@tauri-apps/api/core";

export type PlatformKind = "ios" | "android" | "macos" | "windows" | "linux" | "web";

export async function platformKind(): Promise<PlatformKind> {
  if (!isTauri()) return "web";
  const { platform } = await import("@tauri-apps/plugin-os");
  const p = platform();
  return p === "ios" || p === "android" || p === "macos" || p === "windows" || p === "linux" ? p : "web";
}

export const isMobile = (p: PlatformKind) => p === "ios" || p === "android";
export const isDesktop = (p: PlatformKind) => p === "macos" || p === "windows" || p === "linux";

/** Otwiera link poza aplikacją: w przeglądarce systemowej (Tauri) albo w nowej karcie. Tylko http(s) i mailto. */
export async function openExternal(url: string): Promise<void> {
  if (!/^(https?:\/\/|mailto:)/i.test(url)) return;
  if (isTauri()) {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl(url);
  } else window.open(url, "_blank", "noopener,noreferrer");
}
