import { describe, expect, it } from "vitest";
import { addSection, deleteTask, insertTask, moveBlock, moveTaskBefore, removeSection, renameSection, renameTitle, sectionsOf, tasksIn, toggleTask, updateTask } from "../src/core/document";
import { parseTask, serializeTask } from "../src/core/task";

const t = (text: string) => ({ indent: "", done: false, text });

describe("GEN-08 format – przypadki brzegowe", () => {
  it("zachowuje znacznik, status, identyfikator bloku i anulowanie", () => {
    for (const line of [
      "* [ ] Gwiazdka",
      "+ [ ] Plus",
      "1. [ ] Numerowana",
      "- [/] W toku 📅 2026-12-20",
      "- [-] Anulowane ❌ 2026-12-01",
      "- [ ] Z blokiem 📅 2026-12-20 ^abc-1",
      "\t- [ ] Tabulator",
    ]) {
      expect(serializeTask(parseTask(line)!)).toBe(line);
    }
    expect(parseTask("- [ ] Z blokiem 📅 2026-12-20 ^abc-1")?.due).toBe("2026-12-20");
    expect(parseTask("- [-] Anulowane")?.done).toBe(true);
    expect(parseTask("- [/] W toku")?.done).toBe(false);
  });
  it("puste zadanie i emoji bez spacji (wariant Tasks)", () => {
    expect(parseTask("- [ ]")?.text).toBe("");
    expect(parseTask("- [ ] X 📅2026-12-20")?.due).toBe("2026-12-20");
    expect(parseTask("- [ ] X ⏰ 9:05")?.reminder).toBe("09:05");
  });
  it("CRLF zostaje CRLF", () => {
    const content = "# A\r\n- [ ] Jeden\r\n- [ ] Dwa\r\n";
    const [ref] = tasksIn({ path: "a.md", content });
    expect(toggleTask(content, ref!, "2026-12-16")).toBe("# A\r\n- [x] Jeden ✅ 2026-12-16\r\n- [ ] Dwa\r\n");
  });
  it("zadania w bloku kodu są pomijane", () => {
    const refs = tasksIn({ path: "a.md", content: "# A\n```\n- [ ] kod\n```\n- [ ] prawdziwe\n" });
    expect(refs.map((r) => r.task.text)).toEqual(["prawdziwe"]);
  });
  it("duplikaty: operacja trafia w właściwą linię", () => {
    const content = "- [ ] X\n- [ ] Y\n- [ ] X\n";
    const refs = tasksIn({ path: "a.md", content });
    expect(deleteTask(content, refs[2]!)).toBe("- [ ] X\n- [ ] Y\n");
    expect(updateTask(content, { ...refs[2]!, line: 3 }, t("Z"))).toBe("- [ ] X\n- [ ] Y\n- [ ] Z\n");
  });
});

describe("SEC-01 SEC-02 sekcje", () => {
  const content = "# Praca\n\n- [ ] Bez sekcji\n\n## Sprzedaż\n- [ ] Oferta\n\n## Wdrożenia\n- [ ] Deploy\n";
  it("przypisuje zadania do sekcji", () => {
    expect(tasksIn({ path: "a.md", content }).map((r) => [r.task.text, r.section])).toEqual([
      ["Bez sekcji", ""], ["Oferta", "Sprzedaż"], ["Deploy", "Wdrożenia"],
    ]);
    expect(sectionsOf(content).map((s) => s.title)).toEqual(["Sprzedaż", "Wdrożenia"]);
  });
  it("wstawia na koniec sekcji, nie na koniec pliku", () => {
    expect(insertTask(content, t("Nowa oferta"), "Sprzedaż")).toBe(
      "# Praca\n\n- [ ] Bez sekcji\n\n## Sprzedaż\n- [ ] Oferta\n- [ ] Nowa oferta\n\n## Wdrożenia\n- [ ] Deploy\n",
    );
    expect(insertTask(content, t("Luźne"))).toBe(
      "# Praca\n\n- [ ] Bez sekcji\n- [ ] Luźne\n\n## Sprzedaż\n- [ ] Oferta\n\n## Wdrożenia\n- [ ] Deploy\n",
    );
  });
  it("tworzy brakującą sekcję", () => {
    expect(insertTask("# A\n- [ ] X\n", t("Y"), "Nowa")).toBe("# A\n- [ ] X\n\n## Nowa\n- [ ] Y\n");
  });
  it("przenosi zadanie między sekcjami (kanban)", () => {
    const ref = tasksIn({ path: "a.md", content }).find((r) => r.task.text === "Oferta")!;
    expect(moveBlock(content, null, ref, "Wdrożenia")!.to).toBe(
      "# Praca\n\n- [ ] Bez sekcji\n\n## Sprzedaż\n\n## Wdrożenia\n- [ ] Deploy\n- [ ] Oferta\n",
    );
  });
  it("dodaje i zmienia nazwę sekcji, bez duplikatów", () => {
    expect(addSection("# A\n", "Plan")).toBe("# A\n\n## Plan\n");
    expect(addSection("# A\n\n## Plan\n", "Plan")).toBe("# A\n\n## Plan\n");
    expect(renameSection("# A\n## Plan\n", "Plan", "Plan B")).toBe("# A\n## Plan B\n");
  });
  it("nowy plik: odstęp pod tytułem", () => {
    expect(insertTask("# Dom\n\n", t("Płytki"))).toBe("# Dom\n\n- [ ] Płytki\n");
    expect(insertTask("", t("Pierwsze"))).toBe("- [ ] Pierwsze\n");
  });
});

describe("SEC-03 TASK-07 przestawianie, tytuł i usuwanie sekcji", () => {
  const content = "# A\n- [ ] Jeden\n- [ ] Dwa\n  - [ ] Pod dwa\n- [ ] Trzy\n\n## S\n- [ ] Cztery\n";
  const refs = tasksIn({ path: "a.md", content });
  const by = (t: string) => refs.find((r) => r.task.text === t)!;
  it("przenosi zadanie z podzadaniami przed inne", () => {
    expect(moveTaskBefore(content, by("Dwa"), by("Jeden"), "")).toBe("# A\n- [ ] Dwa\n  - [ ] Pod dwa\n- [ ] Jeden\n- [ ] Trzy\n\n## S\n- [ ] Cztery\n");
  });
  it("na koniec innej sekcji", () => {
    expect(moveTaskBefore(content, by("Jeden"), null, "S")).toBe("# A\n- [ ] Dwa\n  - [ ] Pod dwa\n- [ ] Trzy\n\n## S\n- [ ] Cztery\n- [ ] Jeden\n");
  });
  it("tytuł listy", () => {
    expect(renameTitle(content, "Nowa nazwa").startsWith("# Nowa nazwa\n")).toBe(true);
    expect(renameTitle("- [ ] X\n", "Lista")).toBe("# Lista\n\n- [ ] X\n");
  });
  it("usunięcie sekcji zostawia zadania", () => {
    expect(removeSection(content, "S")).toBe("# A\n- [ ] Jeden\n- [ ] Dwa\n  - [ ] Pod dwa\n- [ ] Trzy\n\n- [ ] Cztery\n");
  });
});

describe("TASK-01 notatki pod zadaniem", () => {
  const content = "# A\n- [ ] Zadanie\n  pierwsza linia\n  druga linia\n  - [ ] Podzadanie\n- [ ] Inne\n";
  it("odczyt notatek, podzadanie nie jest notatką", () => {
    const refs = tasksIn({ path: "a.md", content });
    expect(refs[0]!.notes).toBe("pierwsza linia\ndruga linia");
    expect(refs[1]!.task.text).toBe("Podzadanie");
    expect(refs[2]!.notes).toBe("");
  });
  it("wstawienie z notatkami i zmiana notatek", () => {
    expect(insertTask("# A\n- [ ] X\n", { indent: "", done: false, text: "Nowe" }, "", "linia 1\nlinia 2")).toBe("# A\n- [ ] X\n- [ ] Nowe\n  linia 1\n  linia 2\n");
    const ref = tasksIn({ path: "a.md", content })[0]!;
    expect(updateTask(content, ref, ref.task, "nowa notatka")).toBe("# A\n- [ ] Zadanie\n  nowa notatka\n  - [ ] Podzadanie\n- [ ] Inne\n");
    expect(updateTask(content, ref, ref.task, "")).toBe("# A\n- [ ] Zadanie\n  - [ ] Podzadanie\n- [ ] Inne\n");
  });
  it("usunięcie zadania usuwa notatki i podzadania", () => {
    const ref = tasksIn({ path: "a.md", content })[0]!;
    expect(deleteTask(content, ref)).toBe("# A\n- [ ] Inne\n");
  });
});

describe("SEC-04 GEN-08 reorderSections", () => {
  it("przestawia sekcje razem z zadaniami i zostawia część bez sekcji na górze", async () => {
    const { reorderSections } = await import("../src/core/document");
    const md = "# Praca\n\n- [ ] Luźne\n\n## A\n- [ ] a1\n  notatka\n\n## B\n- [ ] b1\n\n## C\n- [ ] c1\n";
    expect(reorderSections(md, ["C", "A", "B"])).toBe("# Praca\n\n- [ ] Luźne\n\n## C\n- [ ] c1\n\n## A\n- [ ] a1\n  notatka\n\n## B\n- [ ] b1\n");
    expect(reorderSections(md, ["A", "B", "C"])).toBe(md);
  });
  it("zachowuje CRLF", async () => {
    const { reorderSections } = await import("../src/core/document");
    const md = "# X\r\n\r\n## A\r\n- [ ] a\r\n\r\n## B\r\n- [ ] b\r\n";
    expect(reorderSections(md, ["B", "A"])).toBe("# X\r\n\r\n## B\r\n- [ ] b\r\n\r\n## A\r\n- [ ] a\r\n");
  });
});

describe("UNDO-06 kosz: czyszczenie po 30 dniach", () => {
  it("usuwa tylko zadania usunięte co najmniej 30 dni temu", async () => {
    const { purgeTrash } = await import("../src/core/document");
    const src = "# Dom\n\n- [-] Stare ❌ 2026-11-20\n    notatka\n- [-] Świeże ❌ 2026-11-25\n- [-] Bez daty\n- [ ] Zwykłe\n";
    const out = purgeTrash(src, "todo/dom.md", "2026-12-24");
    expect(out).not.toContain("Stare");
    expect(out).not.toContain("notatka");
    expect(out).toContain("Świeże");
    expect(out).toContain("Bez daty");
    expect(out).toContain("Zwykłe");
    expect(purgeTrash(src, "todo/dom.md", "2026-12-19")).toBe(src);
  });
});

describe("TASK-01 GEN-08 round-trip pól, których MVP nie pokazuje", () => {
  it("odhaczenie zachowuje datę, tag, powtarzanie i przypomnienie", async () => {
    const { toggleTask } = await import("../src/core/document");
    const src = "# Dom\n\n- [ ] Podlać kwiaty #dom 🔁 every week ⏰ 09:00 📅 2026-12-20\n";
    const ref = tasksIn({ path: "a.md", content: src })[0]!;
    const out = toggleTask(src, ref, "2026-12-23");
    expect(out).toContain("#dom");
    expect(out).toContain("🔁 every week");
    expect(out).toContain("📅 2026-12-20");
    expect(out).toContain("✅ 2026-12-23");
    expect(out.match(/Podlać/g)?.length).toBe(1);
  });
});

describe("TASK-01 TASK-12 regresja: niezamknięty blok kodu w opisie nie ukrywa zadań pod spodem", () => {
  const parts = (content: string) => [tasksIn({ path: "a.md", content }).map((r) => r.task.text), sectionsOf(content).map((s) => s.title)];

  it("zadania, podzadania i sekcje pod niezamkniętym blokiem zostają", () => {
    expect(parts("# D\n\n- [ ] A\n  ```\n  kod\n- [ ] B\n\n## S\n\n- [ ] C\n")).toEqual([["A", "B", "C"], ["S"]]);
    expect(parts("- [ ] A\n    - [ ] A1\n      ~~~\n    - [ ] A2\n- [ ] B\n")).toEqual([["A", "A1", "A2", "B"], []]);
    expect(parts("- [ ] A\n  ```\n- [ ] B\n  ```\n- [ ] C\n")).toEqual([["A", "B", "C"], []]);
  });

  it("zamknięty blok dalej jest kodem, także z pustą linią i innym znacznikiem w środku", () => {
    expect(parts("- [ ] A\n  ```\n  - [ ] x\n\n  ~~~\n  ## y\n  ```\n- [ ] B\n")).toEqual([["A", "B"], []]);
    expect(parts("```\n- [ ] x\n## y\n```\n- [ ] B\n")).toEqual([["B"], []]);
    expect(parts("- [ ] A\n\n```\n- [ ] x\n")).toEqual([["A"], []]);
  });
});
