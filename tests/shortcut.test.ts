import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: string[] = [];
let handler: ((e: { state: string }) => Promise<void>) | null = null;
let taken = false;
vi.mock("@tauri-apps/plugin-global-shortcut", () => ({
  isRegistered: async () => taken,
  register: async (keys: string, fn: typeof handler) => { calls.push(keys); handler = fn; },
}));
vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ unminimize: async () => calls.push("unminimize"), show: async () => calls.push("show"), setFocus: async () => calls.push("focus") }),
}));
import { registerQuickEntryShortcut } from "../src/platform/shortcut";

describe("TASK-18 globalny skrót szybkiego dodawania", () => {
  beforeEach(() => { calls.length = 0; handler = null; taken = false; });
  it("pokazuje okno, a potem otwiera nowe zadanie; puszczenie klawisza nic nie robi", async () => {
    await registerQuickEntryShortcut(() => calls.push("nowe"));
    await handler!({ state: "Released" });
    expect(calls).toEqual(["CommandOrControl+Shift+Space"]);
    await handler!({ state: "Pressed" });
    expect(calls.slice(1)).toEqual(["unminimize", "show", "focus", "nowe"]);
  });
  it("nie rejestruje zajętego skrótu", async () => {
    taken = true;
    await registerQuickEntryShortcut(() => undefined);
    expect(calls).toEqual([]);
  });
});
