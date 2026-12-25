import { describe, expect, it } from "vitest";
import { buildTasks } from "../src/app/model";
import { addSubtask, moveBlock, moveSection, moveSubtask, subtasksOf, tasksIn, updateTask } from "../src/core/document";
import { mergeText } from "../src/core/merge";

const refs = (c: string) => tasksIn({ path: "l.md", content: c });
const ref = (c: string, text: string) => refs(c).find((r) => r.task.text === text)!;
const tree = (c: string) => buildTasks({ "l.md": c }).map((t) => [t.title, ...t.subs.map((s) => `${s.title}${s.done ? "✓" : ""}`)].join(">"));

describe("TASK-13 regresja: blok zadania", () => {
  it("pusta linia w opisie nie odcina podzadań", () => {
    const c = "- [ ] Alfa\n    - [ ] pod\n- [ ] Beta\n";
    const r = ref(c, "Alfa");
    const out = updateTask(c, r, r.task, "jeden\n\ndwa");
    expect(tree(out)).toEqual(["Alfa>pod", "Beta"]);
    expect(ref(out, "Alfa").notes).toBe("jeden\ndwa");
  });
  it("pusta linia w bloku kodu w opisie należy do zadania: dodanie i przeniesienie", () => {
    const c = "- [ ] Alfa\n    ```\n    a\n\n    - [ ] to nie zadanie\n    ```\n- [ ] Beta\n";
    expect(addSubtask(c, ref(c, "Alfa"), "pod")).toBe(c.replace("- [ ] Beta", "    - [ ] pod\n- [ ] Beta"));
    const m = moveBlock(c, "# Cel\n", ref(c, "Alfa"), "")!;
    expect(m.from).toBe("- [ ] Beta\n");
    expect(m.to).toContain("    a\n\n    - [ ] to nie zadanie\n    ```\n");
  });
  it("niezamknięty blok kodu nie wciąga reszty pliku", () => {
    const c = "- [ ] Alfa\n    ```\n    a\n\n- [ ] Beta\n";
    expect(moveBlock(c, "", ref(c, "Alfa"), "")!.from).toContain("- [ ] Beta");
  });
  it("mieszane tabulatory i spacje: przeniesienie podzadania zachowuje drzewo", () => {
    const c = "- [ ] P\n  - [ ] s\n\tnotatka\n\t- [ ] g\n";
    expect(tree(moveBlock(c, "", ref(c, "s"), "")!.to)).toEqual(["s>g"]);
  });
  it.each([["    ", "  "], ["\t", "  "], ["  ", "\t"]])("różne wcięcia rodzeństwa (%j, %j): zmiana kolejności nie chowa podzadania", (p, q) => {
    const c = `- [ ] P\n${p}- [ ] a\n${p}  opis\n${q}- [ ] b\n`;
    const sib = subtasksOf(c, refs(c)).get(0);
    if (sib?.length !== 2) return; // drugie jest głębsze: to wnuk, nie rodzeństwo
    expect(tree(moveSubtask(c, sib[0]!, null, sib))).toEqual(["P>b>a"]);
    expect(tree(moveSubtask(c, sib[1]!, sib[0]!, sib))).toEqual(["P>b>a"]);
  });
});

describe("SEC-07 regresja: dwa nagłówki o tej samej nazwie", () => {
  it("przenoszą się oba, bo na ekranie to jedna sekcja", () => {
    const m = moveSection("## A\n\n- [ ] a1\n\n## B\n\n- [ ] b\n\n## A\n\n- [ ] a2\n", "# C\n", "A")!;
    expect(m.from).toBe("## B\n\n- [ ] b\n");
    expect(m.to).toBe("# C\n\n## A\n\n- [ ] a1\n\n## A\n\n- [ ] a2\n");
  });
});

describe("GEN-07 regresja: łączenie zmian z podzadaniami", () => {
  it("to samo podzadanie dodane pod dwoma zadaniami nie ginie", () => {
    const base = "- [ ] A\n- [ ] B\n";
    const local = "- [x] A ✅ 2026-12-25\n    - [ ] Mleko\n- [x] B ✅ 2026-12-25\n    - [ ] Mleko\n";
    expect(tree(mergeText(base, local, "- [ ] A\n- [ ] B 📅 2026-12-30\n").content).filter((t) => t.includes("Mleko"))).toHaveLength(2);
  });
  it("odhaczenia podzadań o tej samej nazwie zostają przy swoich zadaniach", () => {
    const base = "- [ ] A\n    - [ ] m\n- [ ] B\n    - [ ] m\n";
    const local = "- [x] A\n    - [x] m\n- [x] B\n    - [x] m\n";
    expect(tree(mergeText(base, local, "- [ ] A\n    - [ ] m\n    - [ ] n\n- [ ] B\n    - [ ] m\n").content)).toEqual(["A>m✓>n", "B>m✓"]);
  });
  it("nowe podzadanie zostaje pod swoim zadaniem, gdy z zewnątrz doszło zadanie obok", () => {
    expect(tree(mergeText("- [ ] A\n- [ ] B\n", "- [ ] A\n    - [ ] s\n- [ ] B\n", "- [ ] A\n- [ ] X\n- [ ] B\n").content)).toEqual(["A>s", "X", "B"]);
  });
  it("nowe zadanie nie przejmuje podzadania dodanego z zewnątrz do poprzedniego", () => {
    expect(tree(mergeText("- [ ] A\n", "- [ ] A\n- [ ] N\n", "- [ ] A\n    - [ ] z\n").content)).toEqual(["A>z", "N"]);
  });
  it("końce linii CRLF zostają", () => {
    expect(mergeText("- [ ] A\r\n- [ ] B\r\n", "- [x] A\r\n- [ ] B\r\n", "- [ ] A\r\n- [ ] B\r\n- [ ] C\r\n").content).toBe("- [x] A\r\n- [ ] B\r\n- [ ] C\r\n");
  });
  it("usunięcie po jednej i zmiana po drugiej stronie: zmienione zadanie zostaje", () => {
    expect(mergeText("- [ ] A\n- [ ] B\n", "- [ ] B\n", "- [x] A\n- [ ] B\n").content).toContain("- [x] A");
    expect(mergeText("- [ ] A\n- [ ] B\n", "- [x] A\n- [ ] B\n", "- [ ] B\n").content).toContain("- [x] A");
  });
});

describe("GEN-07 łączenie losowych zmian (3000 przypadków)", () => {
  it("żadne nowe zadanie nie ginie, a podzadania zostają pod swoim zadaniem", () => {
    let seed = 11;
    const rnd = (n: number) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
    type Node = { text: string; done: boolean; subs: { text: string; done: boolean }[] };
    const write = (t: Node[]) => "# L\n\n" + t.map((n) => `- [${n.done ? "x" : " "}] ${n.text}\n${n.subs.map((s) => `    - [${s.done ? "x" : " "}] ${s.text}\n`).join("")}`).join("");
    for (let round = 0; round < 3000; round++) {
      const base: Node[] = Array.from({ length: 1 + rnd(4) }, (_, i) => ({ text: `Z${i}`, done: false, subs: Array.from({ length: rnd(3) }, (_, j) => ({ text: j ? `p${j}` : "Mleko", done: false })) }));
      const added: [string, string][] = []; // [zadanie, podzadanie albo ""]
      const edit = (side: string): Node[] => {
        const t = structuredClone(base);
        for (let k = 0; k < 1 + rnd(3); k++) {
          const n = t[rnd(t.length)]!;
          const what = rnd(4);
          if (what === 0) n.done = true;
          else if (what === 1 && n.subs.length) n.subs[rnd(n.subs.length)]!.done = true;
          else if (what === 2) { const text = `${side}${round}-${k}`; n.subs.splice(rnd(n.subs.length + 1), 0, { text, done: false }); added.push([n.text, text]); }
          else { const text = `N${side}${k}`; t.splice(rnd(t.length + 1), 0, { text, done: false, subs: [] }); added.push([text, ""]); }
        }
        return t;
      };
      const [local, remote] = [edit("l"), edit("r")];
      const out = mergeText(write(base), write(local), write(remote)).content;
      const got = buildTasks({ "l.md": out });
      const info = `\n--- baza\n${write(base)}--- lokalnie\n${write(local)}--- zdalnie\n${write(remote)}--- wynik\n${out}`;
      for (const [parent, sub] of added) {
        const hits = got.filter((t) => t.title === parent);
        expect(hits.length, parent + info).toBeGreaterThan(0);
        if (sub) expect(hits.some((t) => t.subs.some((s) => s.title === sub)), `${parent} > ${sub}${info}`).toBe(true);
      }
      for (const n of base) expect(got.some((t) => t.title === n.text), n.text + info).toBe(true);
      // odhaczenie po dowolnej stronie zostaje
      for (const n of base) if ([local, remote].some((s) => s.find((x) => x.text === n.text)?.done)) expect(got.some((t) => t.title === n.text && t.done), `odhaczone ${n.text}${info}`).toBe(true);
    }
  });
});
