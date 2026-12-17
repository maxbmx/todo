import { describe, expect, it } from "vitest";
import { tasksIn } from "../src/core/document";
import { anytimeView, inboxView, logbookView, todayView, upcomingView } from "../src/core/views";
import { mergeText } from "../src/core/merge";

const files = [
  { path: "todo/inbox.md", content: "# Inbox\n- [ ] Bez daty\n- [ ] Na dziś ⏳ 2026-12-16\n" },
  { path: "todo/praca.md", content: "# Praca\n- [ ] Zaległe 📅 2026-12-10\n- [ ] Pilne ⏫ ⏳ 2026-12-16\n- [ ] Później 📅 2026-12-20\n- [ ] Kiedyś\n- [ ] Od stycznia 🛫 2027-01-02\n- [x] Zrobione ✅ 2026-12-15\n" },
];
const all = files.flatMap(tasksIn);
const day = "2026-12-16";

describe("views", () => {
  it("Dziś: zaległe osobno, priorytet pierwszy", () => {
    const g = todayView(all, day);
    expect(g.map((x) => x.key)).toEqual(["overdue", "today"]);
    expect(g[1]!.items.map((r) => r.task.text)).toEqual(["Pilne", "Na dziś"]);
  });
  it("Nadchodzące grupuje po dniu", () => {
    expect(upcomingView(all, day).map((g) => g.key)).toEqual(["2026-12-20"]);
  });
  it("Inbox, Kiedykolwiek, Zrobione", () => {
    expect(inboxView(all).length).toBe(2);
    expect(anytimeView(all, day, new Map()).flatMap((g) => g.items.map((r) => r.task.text))).toEqual(["Kiedyś"]);
    expect(logbookView(all).map((r) => r.task.text)).toEqual(["Zrobione"]);
  });
});

describe("mergeText", () => {
  const base = "# A\n- [ ] Jeden\n- [ ] Dwa\n";
  it("łączy rozłączne zmiany", () => {
    const local = "# A\n- [x] Jeden ✅ 2026-12-16\n- [ ] Dwa\n";
    const remote = "# A\n- [ ] Jeden\n- [ ] Dwa\n- [ ] Trzy\n";
    expect(mergeText(base, local, remote)).toEqual({ content: "# A\n- [x] Jeden ✅ 2026-12-16\n- [ ] Dwa\n- [ ] Trzy\n", conflicts: 0 });
  });
  it("konflikt zachowuje obie wersje", () => {
    const local = "# A\n- [ ] Jeden\n- [ ] Dwa\n- [ ] Lokalne\n";
    const remote = "# A\n- [ ] Jeden\n- [ ] Dwa\n- [ ] Zdalne\n";
    const out = mergeText(base, local, remote);
    expect(out.content).toContain("Lokalne");
    expect(out.content).toContain("Zdalne");
  });
});

describe("mergeText po zadaniach", () => {
  it("odhaczenie + dopisanie bez duplikatów (obie kolejności)", () => {
    const base = "# Inbox\n- [ ] A\n";
    const done = "# Inbox\n- [x] A ✅ 2026-12-16\n";
    const added = "# Inbox\n- [ ] A\n- [ ] B\n";
    expect(mergeText(base, added, done).content).toBe("# Inbox\n- [x] A ✅ 2026-12-16\n- [ ] B\n");
    expect(mergeText(base, done, added).content).toBe("# Inbox\n- [x] A ✅ 2026-12-16\n- [ ] B\n");
  });
  it("usunięcie lokalne + zmiana innego zadania zdalnie", () => {
    const base = "- [ ] A\n- [ ] B\n";
    expect(mergeText(base, "- [ ] B\n", "- [ ] A\n- [x] B\n").content).toBe("- [x] B\n");
  });
});

describe("wyszukiwanie", () => {
  it("bez polskich znaków i wielkości liter, po słowach i nazwie listy", async () => {
    const { searchView } = await import("../src/core/views");
    const refs = [
      { path: "todo/dom.md", content: "# Dom\n- [ ] Wybrać płytki do łazienki\n- [x] Zamówić okna\n" },
      { path: "todo/praca.md", content: "# Praca\n- [ ] Oferta dla klienta\n" },
    ].flatMap(tasksIn);
    const titles = new Map([["todo/dom.md", "Dom"], ["todo/praca.md", "Praca"]]);
    expect(searchView(refs, "PLYTKI lazienki", titles)[0]!.items.map((r) => r.task.text)).toEqual(["Wybrać płytki do łazienki"]);
    expect(searchView(refs, "dom", titles).map((g) => g.items.length)).toEqual([1, 1]);
    expect(searchView(refs, "  ", titles)).toEqual([]);
  });
});
