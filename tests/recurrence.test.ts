import { describe, expect, it } from "vitest";
import { nextOccurrence, parseRule } from "../src/core/recurrence";
import { toggleTask, tasksIn } from "../src/core/document";

describe("recurrence", () => {
  it("parseRule", () => {
    expect(parseRule("every week")).toEqual({ kind: "interval", every: 1, unit: "week" });
    expect(parseRule("every 3 days")).toEqual({ kind: "interval", every: 3, unit: "day" });
    expect(parseRule("every weekday")).toEqual({ kind: "weekday" });
    expect(parseRule("every week on Monday")).toBeNull();
  });
  it("przesuwa daty względem terminu", () => {
    const next = nextOccurrence({ indent: "", done: true, text: "X", recurrence: "every week", scheduled: "2026-12-18", due: "2026-12-20" }, "2026-12-21");
    expect(next).toMatchObject({ done: false, scheduled: "2026-12-25", due: "2026-12-27" });
  });
  it("miesiąc z końcem miesiąca", () => {
    const next = nextOccurrence({ indent: "", done: false, text: "Faktury", recurrence: "every month", due: "2027-01-31" }, "2027-01-31");
    expect(next?.due).toBe("2027-02-28");
  });
  it("dni robocze przeskakują weekend", () => {
    const next = nextOccurrence({ indent: "", done: false, text: "X", recurrence: "every weekday", scheduled: "2026-12-18" }, "2026-12-18");
    expect(next?.scheduled).toBe("2026-12-21");
  });
  it("odhaczenie wstawia nowe wystąpienie nad zrobionym", () => {
    const content = "# A\n- [ ] Raport 🔁 every week 📅 2026-12-18\n";
    const [ref] = tasksIn({ path: "todo/a.md", content });
    const out = toggleTask(content, ref!, "2026-12-17");
    expect(out).toBe("# A\n- [ ] Raport 🔁 every week 📅 2026-12-25\n- [x] Raport 🔁 every week 📅 2026-12-18 ✅ 2026-12-17\n");
  });
});
