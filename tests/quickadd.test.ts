import { describe, expect, it } from "vitest";
import { parseQuickAdd, slugify } from "../src/core/quickadd";

const day = "2026-12-16"; // środa
const morning = new Date(2026, 11, 16, 8, 0);

describe("parseQuickAdd", () => {
  it("jutro, godzina, priorytet, obszar", () => {
    const r = parseQuickAdd("Zadzwonić do klienta jutro 9:30 !2 +Praca", day, morning);
    expect(r.area).toBe("praca");
    expect(r.task).toMatchObject({ text: "Zadzwonić do klienta", scheduled: "2026-12-17", reminder: "09:30", priority: "⏫" });
  });
  it("termin w dopełniaczu i powtarzanie", () => {
    const r = parseQuickAdd("Faktury do piątku co miesiąc", day, morning);
    expect(r.task).toMatchObject({ text: "Faktury", due: "2026-12-18", recurrence: "every month" });
  });
  it("'do' bez daty zostaje treścią", () => {
    expect(parseQuickAdd("Napisać do Anny", day, morning).task.text).toBe("Napisać do Anny");
  });
  it("sama godzina po czasie = jutro", () => {
    const r = parseQuickAdd("Leki o 7", day, morning);
    expect(r.task).toMatchObject({ text: "Leki", reminder: "07:00", scheduled: "2026-12-17" });
  });
  it("data z kropkami przechodzi na kolejny rok", () => {
    expect(parseQuickAdd("Przegląd 5.01", day, morning).task.scheduled).toBe("2027-01-05");
  });
  it("ten sam dzień tygodnia = za tydzień", () => {
    expect(parseQuickAdd("Spotkanie środa", day, morning).task.scheduled).toBe("2026-12-23");
  });
  it("co 2 tygodnie bez daty startuje dziś", () => {
    expect(parseQuickAdd("Rower serwis co 2 tygodnie", day, morning).task).toMatchObject({ recurrence: "every 2 weeks", scheduled: day });
  });
  it("slugify", () => expect(slugify("Dom – łazienka")).toBe("dom-lazienka"));
});
