import { describe, expect, it } from "vitest";
import { joinTags, readMeta, splitTags, writeMeta } from "../src/core/meta";
import { renameTitle, insertTask, tasksIn, titleOf } from "../src/core/document";
import { parseTask } from "../src/core/task";

describe("LIST-04 LIST-06 frontmatter listy", () => {
  it("czyta kolor, ikonę i widok", () => {
    const c = '---\ncolor: "#ff9500"\nicon: 🏠\nview: board\naliases: [x]\n---\n# Dom\n';
    expect(readMeta(c)).toEqual({ color: "#ff9500", icon: "🏠", view: "board" });
  });
  it("brak frontmattera = puste ustawienia", () => {
    expect(readMeta("# Inbox\n- [ ] a\n")).toEqual({});
  });
  it("dopisuje frontmatter i zachowuje inne klucze", () => {
    const c = "---\naliases: [x]\n---\n# Dom\n";
    const out = writeMeta(c, { color: "#34c759", view: "board" });
    expect(out).toBe('---\naliases: [x]\ncolor: "#34c759"\nview: board\n---\n# Dom\n');
    expect(readMeta(out).color).toBe("#34c759");
  });
  it("tworzy frontmatter w pliku bez niego i usuwa pusty", () => {
    const out = writeMeta("# Praca\n", { icon: "list" });
    expect(out).toBe("---\nicon: list\n---\n# Praca\n");
    expect(writeMeta(out, { icon: undefined })).toBe("# Praca\n");
  });
  it("tytuł i zadania działają z frontmatterem", () => {
    const c = writeMeta("# Praca\n", { color: "#007aff" });
    expect(titleOf({ path: "todo/praca.md", content: c })).toBe("Praca");
    const added = insertTask(c, parseTask("- [ ] Zadanie")!, "");
    expect(tasksIn({ path: "p", content: added }).map((r) => r.task.text)).toEqual(["Zadanie"]);
    expect(added.startsWith("---\n")).toBe(true);
  });
  it("dodaje tytuł pod frontmatterem, gdy go nie ma", () => {
    expect(renameTitle("---\nicon: list\n---\n- [ ] a\n", "Nowa")).toBe("---\nicon: list\n---\n# Nowa\n\n- [ ] a\n");
  });
});

describe("TASK-01 tagi", () => {
  it("oddziela tagi od tytułu", () => {
    expect(splitTags("Kupić #dom mleko #zakupy/spożywcze")).toEqual({ title: "Kupić mleko", tags: ["#dom", "#zakupy/spożywcze"] });
  });
  it("składa tytuł z tagami bez duplikatów", () => {
    expect(joinTags("Kupić mleko", "dom #dom, zakupy")).toBe("Kupić mleko #dom #zakupy");
    expect(joinTags("Sam tytuł", "")).toBe("Sam tytuł");
  });
});

describe("LIST-05 UNDO-05 frontmatter: show_completed i deleted", () => {
  it("zapis i odczyt, nieznane klucze zostają", async () => {
    const { readMeta, writeMeta } = await import("../src/core/meta");
    const src = "---\ntags: projekt\n---\n# Dom\n";
    const a = writeMeta(src, { showCompleted: true, deleted: "2026-12-23" });
    expect(a).toContain("show_completed: true");
    expect(a).toContain("deleted: 2026-12-23");
    expect(a).toContain("tags: projekt");
    expect(readMeta(a)).toMatchObject({ showCompleted: true, deleted: "2026-12-23" });
    const b = writeMeta(a, { showCompleted: false, deleted: undefined });
    expect(b).toBe(src);
  });
});
