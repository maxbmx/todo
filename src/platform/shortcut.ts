/** Globalny skrót szybkiego dodawania na Mac/Windows – działa także, gdy aplikacja jest w tle. */
export const QUICK_ENTRY_SHORTCUT = "CommandOrControl+Shift+Space";

export async function registerQuickEntryShortcut(onTrigger: () => void): Promise<void> {
  const [{ register, isRegistered }, { getCurrentWindow }] = await Promise.all([
    import("@tauri-apps/plugin-global-shortcut"),
    import("@tauri-apps/api/window"),
  ]);
  if (await isRegistered(QUICK_ENTRY_SHORTCUT)) return;
  await register(QUICK_ENTRY_SHORTCUT, async (event) => {
    if (event.state !== "Pressed") return;
    const win = getCurrentWindow();
    await win.unminimize();
    await win.show();
    await win.setFocus();
    onTrigger();
  });
}
