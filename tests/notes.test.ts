import { describe, expect, it } from "vitest";
import { buildLists, buildNotes, isNote } from "../src/app/model";

describe("NOTE-01 NOTE-03 notatki – plik bez pól wyboru to notatka, nie lista", () => {
  it("tekst bez zadań → notatka", () => {
    expect(isNote("# Pomysły\n\nJakiś tekst\n- punkt\n")).toBe(true);
    expect(isNote("---\ntags: x\n---\nTekst")).toBe(true);
  });
  it("choć jedno pole wyboru (także wykonane / usunięte) → lista", () => {
    expect(isNote("Tekst\n- [ ] zadanie\n")).toBe(false);
    expect(isNote("- [x] zrobione\n")).toBe(false);
    expect(isNote("- [-] usunięte ❌ 2026-12-01\n")).toBe(false);
  });
  it("plik oznaczony jako lista (kolor, ikona, widok) bez zadań → lista (np. świeżo utworzona w aplikacji)", () => {
    expect(isNote("---\ncolor: red\n---\n# Zakupy\n\n## Warzywa\n")).toBe(false);
    expect(isNote("---\nicon: home\n---\n# Dom\n")).toBe(false);
  });
  it("wyczyszczona notatka (sam tytuł, pusty plik) zostaje notatką", () => {
    expect(isNote("# Pomysły\n\n")).toBe(true);
    expect(isNote("")).toBe(true);
  });
  it("notatki nie trafiają do list, Inbox nigdy nie jest notatką", () => {
    const files = { "inbox.md": "Tylko tekst", "a.md": "# A\n\n- [ ] x", "n.md": "# Notatka\n\ntekst" };
    expect(buildLists(files, "inbox.md").map((l) => l.path).sort()).toEqual(["a.md", "inbox.md"]);
    expect(buildNotes(files, "inbox.md")).toEqual([{ path: "n.md", name: "Notatka" }]);
  });
});
