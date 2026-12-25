import { describe, expect, it } from "vitest";
import { parseTask, serializeTask } from "../src/core/task";

describe("TASK-01 GEN-08 parseTask", () => {
  it("parsuje pełną linię Obsidian Tasks", () => {
    const t = parseTask("- [ ] Zadzwonić do klienta #praca ⏰ 09:30 ⏫ 🔁 every week ⏳ 2026-12-18 📅 2026-12-20");
    expect(t).toMatchObject({
      done: false, text: "Zadzwonić do klienta #praca", reminder: "09:30",
      priority: "⏫", recurrence: "every week", scheduled: "2026-12-18", due: "2026-12-20",
    });
  });
  it("pola w dowolnej kolejności i zrobione", () => {
    const t = parseTask("- [x] Wysłać umowę 📅 2026-12-20 ⏫ ✅ 2026-12-16");
    expect(t).toMatchObject({ done: true, text: "Wysłać umowę", priority: "⏫", due: "2026-12-20", doneDate: "2026-12-16" });
  });
  it("zwykła linia to nie zadanie", () => {
    expect(parseTask("# Inbox")).toBeNull();
    expect(parseTask("- zwykła lista")).toBeNull();
  });
  it("nieprawidłowa data zostaje w treści", () => {
    expect(parseTask("- [ ] Coś 📅 2026-02-31")?.text).toBe("Coś 📅 2026-02-31");
  });
  it("zachowuje wcięcie podzadań i round-trip", () => {
    const line = "  - [ ] Podzadanie ⏰ 08:00 🔼 🔁 every 2 weeks ➕ 2026-12-01 🛫 2026-12-02 ⏳ 2026-12-03 📅 2026-12-04";
    expect(serializeTask(parseTask(line)!)).toBe(line);
  });
  it("linki i emoji w treści nie psują parsowania", () => {
    const t = parseTask("- [ ] Notatki z [filmu](https://youtu.be/x) 🎬 📅 2026-12-20");
    expect(t?.text).toBe("Notatki z [filmu](https://youtu.be/x) 🎬");
    expect(t?.due).toBe("2026-12-20");
  });
});

describe("UNDO-01 Ostatnio usunięte (anulowane zadania)", () => {
  it("zapisuje i czyta zadanie anulowane z datą ❌", () => {
    const t = parseTask("- [-] Stare zadanie ❌ 2026-12-22");
    expect(t?.status).toBe("-");
    expect(t?.done).toBe(true);
    expect(t?.cancelledDate).toBe("2026-12-22");
    expect(serializeTask({ ...t!, status: " ", done: false, cancelledDate: undefined })).toBe("- [ ] Stare zadanie");
    expect(serializeTask({ indent: "", done: true, status: "-", text: "Nowe", cancelledDate: "2026-12-23" })).toBe("- [-] Nowe ❌ 2026-12-23");
  });
});
