import { describe, expect, it } from "vitest";
import { addSubtask, moveBlocks, nestBlocks, subtasksOf, tasksIn } from "../src/core/document";

const refs = (content: string) => tasksIn({ path: "l.md", content });
const ref = (content: string, text: string) => refs(content).find((r) => r.task.text === text)!;
const tree = (content: string) => {
  const all = refs(content);
  const subs = subtasksOf(content, all);
  return all.filter((r) => !r.task.indent).map((r) => [r.task.text, ...(subs.get(r.line) ?? []).map((s) => s.task.text)].join(">"));
};
const L = "# L\n\n- [ ] A\n  opis A\n    - [ ] a1\n        opis a1\n        - [ ] wnuk\n    - [ ] a2\n- [ ] B\n  opis B\n\n## S\n\n- [ ] C\n    - [ ] c1\n";

describe("DND-11 zadanie staje się podzadaniem", () => {
  it("z opisem, na końcu i przed wskazanym podzadaniem", () => {
    expect(nestBlocks(L, [ref(L, "B")], ref(L, "A"))).toBe(L.replace("- [ ] B\n  opis B\n", "    - [ ] B\n      opis B\n"));
    expect(tree(nestBlocks(L, [ref(L, "B")], ref(L, "A"), ref(L, "a2"))!)).toEqual(["A>a1>B>a2", "C>c1"]);
  });
  it("podzadania przenoszonego zadania zostają widoczne: stają się podzadaniami tego samego zadania", () => {
    const out = nestBlocks(L, [ref(L, "A")], ref(L, "C"), ref(L, "c1"))!;
    expect(tree(out)).toEqual(["B", "C>A>a1>a2>c1"]);
    expect(out).toContain("- [ ] C\n    - [ ] A\n      opis A\n    - [ ] a1\n        opis a1\n        - [ ] wnuk\n    - [ ] a2\n    - [ ] c1\n");
  });
  it("podzadanie pod inne zadanie, z głębszym poziomem; kilka naraz", () => {
    const out = nestBlocks(L, [ref(L, "a1")], ref(L, "B"))!;
    expect(tree(out)).toEqual(["A>a2", "B>a1", "C>c1"]);
    expect(out).toContain("- [ ] B\n  opis B\n    - [ ] a1\n        opis a1\n        - [ ] wnuk\n");
    expect(tree(nestBlocks(L, [ref(L, "C"), ref(L, "B")], ref(L, "A"))!)).toEqual(["A>a1>a2>B>C>c1"]);
  });
  it("podzadanie staje się zwykłym zadaniem w wybranym miejscu", () => {
    const out = moveBlocks(L, null, [ref(L, "a1")], "S", ref(L, "C"))!.to;
    expect(tree(out)).toEqual(["A>a2", "B", "a1>wnuk", "C>c1"]);
    expect(out).toContain("- [ ] a1\n    opis a1\n    - [ ] wnuk\n- [ ] C\n");
  });
  it("wcięcie z pliku (tabulator), CRLF i blok kodu z „zadaniem” w opisie", () => {
    const tab = "- [ ] A\n\t- [ ] a1\n- [ ] B\n";
    expect(nestBlocks(tab, [ref(tab, "B")], ref(tab, "A"))).toBe("- [ ] A\n\t- [ ] a1\n\t- [ ] B\n");
    const crlf = "- [ ] A\r\n- [ ] B\r\n";
    expect(nestBlocks(crlf, [ref(crlf, "B")], ref(crlf, "A"))).toBe("- [ ] A\r\n    - [ ] B\r\n");
    const code = "- [ ] A\n- [ ] B\n  ```\n  - [ ] kod\n  ```\n";
    expect(nestBlocks(code, [ref(code, "B")], ref(code, "A"))).toBe("- [ ] A\n    - [ ] B\n      ```\n      - [ ] kod\n      ```\n");
  });
  it("TASK-14 regresja: „Dodaj podzadanie” nie bierze wcięcia z bloku kodu", () => {
    const code = "- [ ] A\n  ```\n  - [ ] kod\n  ```\n";
    expect(addSubtask(code, ref(code, "A"), "a1")).toBe(code + "    - [ ] a1\n");
  });
  it("pod siebie, pod własne podzadanie i przed cudze podzadanie – bez zmian", () => {
    expect(nestBlocks(L, [ref(L, "A")], ref(L, "A"))).toBeNull();
    expect(nestBlocks(L, [ref(L, "A")], ref(L, "a1"))).toBeNull();
    expect(nestBlocks(L, [ref(L, "B")], ref(L, "A"), ref(L, "c1"))).toBeNull();
  });
  it("losowo 3000 przeniesień: żadne zadanie ani linia opisu nie ginie i nie staje się niewidoczne", () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    let c = "# L\n\n- [ ] A\n  opis A\n    - [ ] x\n        opis x\n    - [ ] y\n- [ ] A\n- [ ] B\n\n## S\n\n- [ ] C\n    opis C\n    - [ ] x\n- [ ] D\n";
    const bag = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean).sort();
    const want = bag(c);
    for (let i = 0; i < 3000; i++) {
      const all = refs(c);
      const subs = subtasksOf(c, all);
      const mains = all.filter((r) => !r.task.indent);
      const pick = all[rnd(all.length)]!;
      const parent = mains[rnd(mains.length)]!;
      const under = subs.get(parent.line) ?? [];
      const before = under[rnd(under.length + 1)] ?? null;
      const next = rnd(2) ? nestBlocks(c, [pick], parent, before) : moveBlocks(c, null, [pick], ["", "S"][rnd(2)]!)?.to;
      if (!next) continue;
      expect(bag(next)).toEqual(want);
      expect(tree(next).join(">").split(">")).toHaveLength(8); // każde zadanie widać na jednym z dwóch poziomów
      c = next;
    }
  });
});
