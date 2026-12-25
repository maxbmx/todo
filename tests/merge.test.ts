import { describe, expect, it } from "vitest";
import { tasksIn } from "../src/core/document";
import { fold } from "../src/app/model";
import { mergeText } from "../src/core/merge";

describe("GEN-07 mergeText", () => {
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

describe("GEN-07 mergeText po zadaniach", () => {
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

describe("SRCH-02 wyszukiwanie", () => {
  it("bez polskich znaków i wielkości liter", () => {
    expect(fold("Wybrać PŁYTKI do łazienki")).toBe("wybrac plytki do lazienki");
    expect(fold("Sprawdzić").includes(fold("sprawdzic"))).toBe(true);
  });
});

describe("SEC-06 GEN-07 regresja: zmiana nazwy sekcji przy równoczesnej zmianie z zewnątrz", () => {
  const base = "# L\n\n## A\n\n- [ ] a1\n\n## B\n\n- [ ] b1\n";
  const local = base.replace("## A", "## A2");
  const secOf = (md: string, title: string) => tasksIn({ path: "l.md", content: md }).find((t) => t.task.text === title)?.section;
  it.each([
    ["tuż pod nagłówkiem", base.replace("## A\n\n", "## A\n- [ ] a0\n")],
    ["pod pustą linią", base.replace("- [ ] a1", "- [ ] a0\n- [ ] a1")],
    ["na końcu sekcji", base.replace("- [ ] a1\n", "- [ ] a1\n- [ ] a0\n")],
  ])("zadanie dopisane %s zostaje w sekcji", (_, remote) => {
    const out = mergeText(base, local, remote).content;
    expect(out.match(/^## .*/gm)).toEqual(["## A2", "## B"]);
    expect(secOf(out, "a0")).toBe("A2");
    expect(secOf(out, "a1")).toBe("A2");
    expect(secOf(out, "b1")).toBe("B");
  });
});
