import { describe, expect, it } from "vitest";
import { buildLists, isPlainFile } from "../src/app/model";

describe("LIST-08 zwykły plik bez zadań to nie lista", () => {
  it("tekst bez zadań → zwykły plik", () => {
    expect(isPlainFile("# Pomysły\n\nJakiś tekst\n- punkt\n")).toBe(true);
    expect(isPlainFile("---\ntags: x\n---\nTekst")).toBe(true);
  });
  it("choć jedno pole wyboru (także wykonane / usunięte) → lista", () => {
    expect(isPlainFile("Tekst\n- [ ] zadanie\n")).toBe(false);
    expect(isPlainFile("- [x] zrobione\n")).toBe(false);
    expect(isPlainFile("1. [ ] numerowane\n2) [ ] też\n")).toBe(false);
    expect(isPlainFile("- [-] usunięte ❌ 2026-12-01\n")).toBe(false);
  });
  it("plik oznaczony jako lista (kolor, ikona, widok) bez zadań → lista (np. świeżo utworzona w aplikacji)", () => {
    expect(isPlainFile("---\ncolor: red\n---\n# Zakupy\n\n## Warzywa\n")).toBe(false);
    expect(isPlainFile("---\nicon: home\n---\n# Dom\n")).toBe(false);
  });
  it("sam tytuł albo pusty plik → zwykły plik", () => {
    expect(isPlainFile("# Pomysły\n\n")).toBe(true);
    expect(isPlainFile("")).toBe(true);
  });
  it("zwykłe pliki nie trafiają do list, Inbox zawsze jest listą", () => {
    const files = { "inbox.md": "Tylko tekst", "a.md": "# A\n\n- [ ] x", "n.md": "# Notatka\n\ntekst" };
    expect(buildLists(files, "inbox.md").map((l) => l.path).sort()).toEqual(["a.md", "inbox.md"]);
  });
});
