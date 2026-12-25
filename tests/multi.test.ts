import { describe, expect, it } from "vitest";
import { moveBlock, moveBlocks, tasksIn } from "../src/core/document";
import { taskCount } from "../src/ui/texts";

const refs = (content: string) => tasksIn({ path: "l.md", content });
const pick = (content: string, ...texts: string[]) => refs(content).filter((r) => texts.includes(r.task.text));
const L = "# L\n\n- [ ] A\n  opis A\n    - [ ] a1\n- [ ] B\n- [ ] C\n\n## S\n\n- [ ] D\n- [ ] E\n";

describe("DND-13 przenoszenie kilku zadań", () => {
  it("rozrzucone zadania z opisem i podzadaniami trafiają obok siebie, w kolejności z pliku", () => {
    const out = moveBlocks(L, null, pick(L, "A", "C", "E").reverse(), "S", pick(L, "D")[0])!;
    expect(out.to).toBe("# L\n\n- [ ] B\n\n## S\n\n- [ ] A\n  opis A\n    - [ ] a1\n- [ ] C\n- [ ] E\n- [ ] D\n");
    expect(out.from).toBe(out.to);
  });
  it("na koniec sekcji i między plikami", () => {
    expect(moveBlocks(L, null, pick(L, "A", "D"), "S")!.to).toBe("# L\n\n- [ ] B\n- [ ] C\n\n## S\n\n- [ ] E\n- [ ] A\n  opis A\n    - [ ] a1\n- [ ] D\n");
    const out = moveBlocks(L, "# M\n\n- [ ] X\n", pick(L, "B", "E"), "")!;
    expect(out.to).toBe("# M\n\n- [ ] X\n- [ ] B\n- [ ] E\n");
    expect(out.from).toBe("# L\n\n- [ ] A\n  opis A\n    - [ ] a1\n- [ ] C\n\n## S\n\n- [ ] D\n");
  });
  it("powtórzone tytuły: przenosi dokładnie wskazane", () => {
    const c = "# L\n\n- [ ] A\n- [ ] A\n  drugi\n- [ ] B\n- [ ] A\n  trzeci\n";
    const [, second, , third] = refs(c);
    expect(moveBlocks(c, "", [second!, third!], "")).toEqual({ from: "# L\n\n- [ ] A\n- [ ] B\n", to: "- [ ] A\n  drugi\n- [ ] A\n  trzeci\n" });
  });
  it("cel wewnątrz grupy, brak zadania i pusta grupa nic nie zmieniają", () => {
    const [a] = pick(L, "A");
    expect(moveBlocks(L, null, pick(L, "A", "B"), "", a)).toBeNull();
    expect(moveBlocks(L, null, [], "")).toBeNull();
    expect(moveBlocks(L, null, [a!, { ...a!, raw: "- [ ] nie ma", line: 99 }], "S")).toBeNull();
  });
  it("jedno zadanie daje to samo co moveBlock; CRLF zostaje", () => {
    const crlf = L.replace(/\n/g, "\r\n");
    for (const c of [L, crlf]) for (const r of refs(c).filter((x) => !x.task.indent)) expect(moveBlocks(c, null, [r], "S")).toEqual(moveBlock(c, null, r, "S"));
    const out = moveBlocks(crlf, null, pick(crlf, "A", "B"), "S")!;
    expect(out.to.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });
  it("200 z 1000 zadań poniżej 50 ms", () => {
    const big = "# L\n\n" + Array.from({ length: 1000 }, (_, i) => `- [ ] Zadanie ${i}\n`).join("") + "\n## S\n";
    const group = refs(big).filter((_, i) => i % 5 === 0);
    const times = Array.from({ length: 15 }, () => {
      const t0 = performance.now();
      expect(tasksIn({ path: "l.md", content: moveBlocks(big, null, group, "S")!.to })).toHaveLength(1000);
      return performance.now() - t0;
    });
    expect(times.sort((a, b) => a - b)[0]).toBeLessThan(50);
  });
});

it("UNDO-04 liczba zadań w komunikacie", () => {
  expect([1, 2, 4, 5, 12, 14, 21, 22, 25, 112, 122].map(taskCount)).toEqual(["1 zadanie", "2 zadania", "4 zadania", "5 zadań", "12 zadań", "14 zadań", "21 zadań", "22 zadania", "25 zadań", "112 zadań", "122 zadania"]);
});
