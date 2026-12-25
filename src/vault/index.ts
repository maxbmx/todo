import { isTauri } from "@tauri-apps/api/core";
import { browserVaultSupported, forgetBrowserVaults, pickBrowserVault, restoreBrowserVault } from "./browser";
import { DemoVault } from "./demo";
import { pickDesktopVault, restoreDesktopVault } from "./desktop";
import type { SavedVault, Vault } from "./types";

export type { SavedVault, Vault } from "./types";
export { DemoVault, forgetBrowserVaults };

export type VaultSupport = "desktop" | "browser" | "none";

export function vaultSupport(): VaultSupport {
  if (isTauri()) return "desktop";
  return browserVaultSupported() ? "browser" : "none";
}

export async function pickVault(): Promise<Vault | null> {
  const support = vaultSupport();
  if (support === "desktop") return pickDesktopVault();
  if (support === "browser") return pickBrowserVault();
  return null;
}

export async function restoreVault(saved: SavedVault | undefined, ask = false): Promise<Vault | null> {
  if (!saved) return null;
  if (saved.kind === "demo") return new DemoVault();
  if (saved.kind === "desktop" && isTauri()) return restoreDesktopVault(saved.path);
  if (saved.kind === "browser" && browserVaultSupported()) return restoreBrowserVault(saved.id, ask);
  return null;
}
