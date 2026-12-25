import { describe, expect, it } from "vitest";
import { buildTasks } from "../src/app/model";
import { addSubtask, moveBlock, moveSection, moveSubtask, subtasksOf, tasksIn, toggleTask, updateTask } from "../src/core/document";
import { mergeText } from "../src/core/merge";

const refs = (content: string) => tasksIn({ path: "l.md", content });
const ref = (content: string, text: string) => refs(content).find((r) => r.task.text === text)!;
const tree = (content: string) => {
  const all = refs(content);
  const subs = subtasksOf(content, all);
  return Object.fromEntries(all.filter((r) => !r.task.indent).map((r) => [r.task.text, (subs.get(r.line) ?? []).map((s) => s.task.text)]));
};

const TREE = "# L\n\n- [ ] Rodzic\n    opis\n    - [ ] Dziecko\n        opis dziecka\n        - [x] Wnuk ✅ 2026-12-01\n    - [ ] Drugie\n- [ ] Inne\n";

describe("TASK-13 podzadania w pliku", () => {
  it("bezpośrednie podzadania; wnuki i opisy zostają w pliku, ale nie na liście", () => {
    expect(tree(TREE)).toEqual({ Rodzic: ["Dziecko", "Drugie"], Inne: [] });
    expect(ref(TREE, "Rodzic").notes).toBe("opis");
    expect(ref(TREE, "Dziecko").notes).toBe("opis dziecka");
  });
  it.each([["tabulator", "\t"], ["2 spacje", "  "], ["4 spacje", "    "]])("wcięcie: %s", (_, pad) => {
    const c = `- [ ] A\n${pad}- [ ] a1\n${pad}* [x] a2\n${pad}1. [ ] a3\n- [ ] B\n`;
    expect(tree(c)).toEqual({ A: ["a1", "a2", "a3"], B: [] });
    expect(addSubtask(c, ref(c, "A"), "a4")).toBe(c.replace("- [ ] B", `${pad}- [ ] a4\n- [ ] B`));
    // zadanie bez podzadań przejmuje wcięcie z pliku
    expect(addSubtask(c, ref(c, "B"), "b1")).toBe(`${c}${pad}- [ ] b1\n`);
  });
  it("pierwsze podzadanie w pliku: 4 spacje, po opisie; CRLF zostaje", () => {
    expect(addSubtask("- [ ] A\r\n  opis\r\n- [ ] B\r\n", ref("- [ ] A\r\n  opis\r\n- [ ] B\r\n", "A"), "a1")).toBe("- [ ] A\r\n  opis\r\n    - [ ] a1\r\n- [ ] B\r\n");
  });
  it("wcięte zadanie po pustej linii albo pod zwykłym tekstem nie jest podzadaniem", () => {
    expect(tree("- [ ] A\n\n    - [ ] x\n- tekst\n    - [ ] y\n- [ ] B\n")).toEqual({ A: [], B: [] });
  });
  it("zmiana opisu zadania i podzadania nie rusza drzewa", () => {
    const r = ref(TREE, "Rodzic");
    expect(tree(updateTask(TREE, r, r.task, "nowy\nopis"))).toEqual({ Rodzic: ["Dziecko", "Drugie"], Inne: [] });
    const d = ref(TREE, "Dziecko");
    const out = updateTask(TREE, d, d.task, "inny");
    expect(out).toContain("    - [ ] Dziecko\n      inny\n        - [x] Wnuk");
    expect(toggleTask(TREE, d, "2026-12-25")).toBe(TREE.replace("- [ ] Dziecko", "- [x] Dziecko ✅ 2026-12-25"));
  });
  it("regresja: przeniesienie zadania zachowuje całe drzewo i wcięcia", () => {
    const m = moveBlock(TREE, "# Cel\r\n\r\n- [ ] Jest\r\n", ref(TREE, "Rodzic"), "")!;
    expect(m.from).toBe("# L\n\n- [ ] Inne\n");
    expect(m.to).toBe(("# Cel\n\n- [ ] Jest\n" + TREE.split("\n").slice(2, 8).join("\n") + "\n").replace(/\n/g, "\r\n"));
  });
  it("przeniesione podzadanie staje się zwykłym zadaniem, z opisem i wnukami", () => {
    const m = moveBlock(TREE, null, ref(TREE, "Dziecko"), "")!;
    expect(m.from).toBe("# L\n\n- [ ] Rodzic\n    opis\n    - [ ] Drugie\n- [ ] Inne\n- [ ] Dziecko\n    opis dziecka\n    - [x] Wnuk ✅ 2026-12-01\n");
  });
  it("kolejność podzadań: w górę, w dół, na koniec; zawsze z drzewem pod spodem", () => {
    const sib = () => subtasksOf(TREE, refs(TREE)).get(ref(TREE, "Rodzic").line)!;
    const [a, b] = sib();
    const down = moveSubtask(TREE, a!, null, sib());
    expect(tree(down).Rodzic).toEqual(["Drugie", "Dziecko"]);
    expect(down).toContain("    - [ ] Drugie\n    - [ ] Dziecko\n        opis dziecka\n        - [x] Wnuk ✅ 2026-12-01\n- [ ] Inne");
    expect(moveSubtask(TREE, b!, a!, sib())).toBe(down);
    expect(moveSubtask(TREE, b!, null, sib())).toBe(TREE);
  });
  it("te same tytuły w dwóch zadaniach mają osobne id", () => {
    const c = "- [ ] A\n    - [ ] Kupić\n    - [ ] Kupić\n- [ ] B\n    - [ ] Kupić\n- [ ] Kupić\n";
    const all = buildTasks({ "l.md": c });
    const ids = [...all, ...all.flatMap((t) => t.subs)].map((t) => t.id);
    expect(ids).toHaveLength(6);
    expect(new Set(ids).size).toBe(6);
  });
  it("GEN-07 zmiana podzadań o tym samym tytule po obu stronach nie miesza zadań", () => {
    const base = "- [ ] A\n    - [ ] Kupić\n- [ ] B\n    - [ ] Kupić\n";
    const local = "- [ ] A\n    - [x] Kupić ✅ 2026-12-25\n- [ ] B\n    - [ ] Kupić\n";
    const remote = `${base}    - [ ] Nowe\n`;
    expect(mergeText(base, local, remote).content).toBe(`${local}    - [ ] Nowe\n`);
  });
  it("GEN-09 1000 zadań po 5 podzadań: odczyt poniżej 50 ms", () => {
    const c = Array.from({ length: 1000 }, (_, i) => `- [ ] Zadanie ${i}\n${Array.from({ length: 5 }, (_, j) => `    - [ ] Pod ${j}\n`).join("")}`).join("");
    // Najszybszy z 15 pomiarów: mierzymy kod, a nie rozgrzewanie silnika JS i obciążenie maszyny CI (sam odczyt trwa ok. 8 ms).
    let n = 0;
    let all = buildTasks({ "l.md": c });
    const times = Array.from({ length: 15 }, () => {
      const t0 = performance.now();
      all = buildTasks({ "l.md": `${c}${" ".repeat(++n)}` }); // inna treść za każdym razem: mierzymy odczyt, nie pamięć
      return performance.now() - t0;
    }).sort((a, b) => a - b);
    expect(times[0]).toBeLessThan(50);
    expect(all[999]!.subs).toHaveLength(5);
  });
});

describe("SEC-07 przeniesienie sekcji do innego pliku", () => {
  const src = "---\ncolor: red\n---\n# L\n\n- [ ] luźne\n\n## A\n\n- [ ] a1\n  opis\n    - [ ] pod\n- [x] a2 ✅ 2026-12-01\n- [-] a3 ❌ 2026-12-02\n\nzwykły tekst 📅\n\n## B\n\n## C\n\n- [ ] c1\n";
  const dst = "# Cel\n\n- [ ] jest\n";
  const count = (...f: string[]) => f.join("\n").split("\n").filter((l) => l.trim()).sort();
  it.each(["A", "B", "C"])("sekcja %s: żadna linia nie ginie, reszta pliku bez zmian", (s) => {
    const m = moveSection(src, dst, s)!;
    expect(count(m.from, m.to)).toEqual(count(src, dst));
    expect(m.from.match(/^## .*/gm)).toEqual(["## A", "## B", "## C"].filter((h) => h !== `## ${s}`));
    expect(m.to.startsWith("# Cel\n\n- [ ] jest\n\n## " + s)).toBe(true);
    expect(m.from.endsWith("\n")).toBe(true);
    expect(m.from).not.toMatch(/\n\n\n/);
  });
  it("cała treść sekcji w tej samej postaci", () => {
    expect(moveSection(src, dst, "A")!.to).toBe("# Cel\n\n- [ ] jest\n\n## A\n\n- [ ] a1\n  opis\n    - [ ] pod\n- [x] a2 ✅ 2026-12-01\n- [-] a3 ❌ 2026-12-02\n\nzwykły tekst 📅\n");
  });
  it("zajęta nazwa dostaje numer, znaki $ w nazwie zostają", () => {
    expect(moveSection("## W toku\n\n- [ ] x\n", "# C\n\n## W toku\n\n## W toku 2\n", "W toku")!.title).toBe("W toku 3");
    expect(moveSection("## $1 $&\n", "## $1 $&\n", "$1 $&")!.to).toContain("## $1 $& 2");
  });
  it("końce linii jak w pliku docelowym; nagłówek w bloku kodu to nie sekcja", () => {
    const code = "## A\n\n```\n## B\n```\n\n## B\n\n- [ ] b\n";
    const m = moveSection(code, "# C\r\n", "B")!;
    expect(m.from).toBe("## A\n\n```\n## B\n```\n");
    expect(m.to).toBe("# C\r\n\r\n## B\r\n\r\n- [ ] b\r\n");
  });
  it("nieznana sekcja: brak zmiany", () => expect(moveSection(src, dst, "Z")).toBeNull());
});
