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
