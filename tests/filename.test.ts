import { describe, expect, test } from "vitest";
import { freeName, isSafeName } from "../src/core/filename";
import type { Op } from "../src/core/change";
import { fileText, nodesOf } from "../src/core/outline";
import { setup } from "./sync-helpers";

const BAD = ["../../etc/passwd", "a/b.md", "a\\b.md", "CON.md", "con.MD", "lpt1.md", "nul.txt.md", " .md", ".md", ".ukryty.md", "kropka..md", "spacja .md", "a:b.md", "a\u0000b.md", "a\u202eb.md", "bez-koncowki", `${"ż".repeat(150)}.md`, "Z\u0307o\u0301\u0142c\u0301.md"];

describe("SYNC-32 nazwy plików", () => {
  test("SYNC-32 nazwa niebezpieczna na którymkolwiek komputerze jest odrzucana, a zamiennik jest bezpieczny", () => {
    for (const name of BAD) {
      expect(isSafeName(name), name).toBe(false);
      expect(isSafeName(freeName(name, [])), name).toBe(true);
    }
    for (const name of ["dom.md", "Żółć.md", "🙂.md", "zakupy świąteczne 2026.md", "console.md"]) expect(isSafeName(name), name).toBe(true);
  });

  test("SYNC-32 nazwy różniące się tylko wielkością liter albo zapisem Unicode to ten sam plik", () => {
    expect(freeName("DOM.md", ["dom.md"])).toBe("DOM-2.md");
    expect(freeName("Żółć.md", ["Żółć.md".normalize("NFD")])).toBe("Żółć-2.md");
    expect(freeName("dom.md", ["dom.md", "dom-2.md"])).toBe("dom-3.md");
  });

  test("SYNC-32 konto nie przyjmuje ścieżki spoza folderu ani dwóch plików o tej samej nazwie", () => {
    const s = setup({ "dom.md": "# Dom\n" });
    const ops: Op[] = [...BAD, "DOM.md", "index.md", "Index.md"].map((path, i) => ({ op: "list.add", num: `x${i}`, path, eol: "\n", head: [`# ${i}`] }));
    ops.push({ op: "list.path", num: "x0", path: "../dom.md" });
    s.account.accept({ protocol: 1, id: "zło", dev: "X", seq: 1, base: 0, at: 0, ops }, s.now());
    const names = [...s.account.data.state.files.values()].map((f) => f.path);
    expect(names).toHaveLength(BAD.length + 4);
    expect(names.every(isSafeName)).toBe(true);
    expect(names).not.toContain("index.md");
    expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(names.length);
  });
});

test("SYNC-02 plik z innymi albo mieszanymi końcami linii i znakiem BOM wraca co do bajtu, także po zmianie i cofnięciu", () => {
  const contents = ["\ufeff# A\r\n\n- [ ] x\r\n- [ ] y\n", "# A\r\n- [ ] x\r\n", "# A\n- [ ] x\n", "- [ ] x\r- [ ] y\n", "", "\r\n", "\n\r\n\n"];
  for (const from of contents) {
    for (const to of contents.filter((c) => c !== from)) {
      const s = setup({ "a.md": from });
      const [a, b] = s.devices as [(typeof s.devices)[0], (typeof s.devices)[0]];
      expect(b.contents).toEqual({ "a.md": from });
      a.save({ "a.md": to }, s.now());
      s.send(a);
      s.pull();
      expect(b.contents, JSON.stringify([from, to])).toEqual({ "a.md": to });
      a.undo();
      s.send(a);
      s.pull();
      expect(b.contents, JSON.stringify([to, from])).toEqual({ "a.md": from });
    }
  }
});

describe("SAFE-22 złośliwe dane", () => {
  const send = (ops: Op[]) => {
    const s = setup({ "dom.md": "# Dom\n\n- [ ] Pierwsze\n- [ ] Drugie\n\n## Sekcja\n\n- [ ] Trzecie\n" });
    const dom = [...s.account.data.state.files.values()][0]!;
    const nums = nodesOf(dom).map((n) => n.node.num);
    const at = JSON.parse(JSON.stringify(ops).replaceAll("$list", dom.num).replaceAll("$1", nums[0]!).replaceAll("$sec", dom.parts[1]!.num)) as Op[];
    s.account.accept({ protocol: 1, id: "zło", dev: "X", seq: 1, base: 9, at: 0, ops: at }, s.now());
    const file = [...s.account.data.state.files.values()][0]!;
    return { text: fileText(file), titles: nodesOf(file).map((n) => n.node.line.trim()), parts: file.parts.length };
  };

  test("SAFE-22 koniec linii w tytule, opisie, nazwie sekcji i listy nie dodaje zadań ani sekcji", () => {
    const evil = "x\n- [ ] Podrzucone\r\n## Podrzucona\n";
    const r = send([
      { op: "task.edit", num: "$1", fields: ["text"], from: "- [ ] Pierwsze", line: `- [ ] ${evil}` },
      { op: "task.notes", num: "$1", from: [], to: [evil, "- [ ] Podrzucone bez wcięcia", "## Podrzucona"] },
      { op: "section.title", num: "$sec", from: "## Sekcja", heading: `## ${evil}` },
      { op: "list.title", num: "$list", from: "Dom", title: evil },
    ]);
    expect(r.parts).toBe(2);
    expect(r.text.split("\n").filter((l) => /^(- \[|## )/.test(l))).toHaveLength(4);
  });

  test("SAFE-22 niezamknięty blok kodu w opisie nie ukrywa zadań pod spodem", () => {
    const r = send([{ op: "task.notes", num: "$1", from: [], to: ["  ```", "  kod"] }]);
    expect(r.titles).toEqual(["- [ ] Pierwsze", "- [ ] Drugie", "- [ ] Trzecie"]);
  });

  test("SAFE-22 czynności na nieznanych i własnych numerach nie psują pliku", () => {
    const place = { list: "$list", part: "", parent: "$1", after: "$1", before: "$1", pad: "zło" };
    const r = send([
      { op: "task.move", num: "$1", place },
      { op: "task.add", num: "$1", place, line: "- [ ] Drugi raz ten sam numer", body: [] },
      { op: "task.add", num: "nowe", place, line: "to nie jest zadanie", body: [] },
      { op: "section.move", num: "$sec", list: "$list", after: "$sec", before: "$sec" },
      { op: "text", list: "$list", from: [], to: [{ num: "$1", line: "- [ ] Podmienione" }, { num: "$1", line: "- [ ] Podwojone" }] },
    ]);
    expect(r.titles).toEqual(["- [ ] Pierwsze", "- [ ] Drugie", "- [ ] Trzecie"]);
  });

  test("SAFE-22 SAFE-15 duży i złośliwy plik nie zatrzymuje konta", () => {
    const files = {
      "duzy.md": `# Duży\n\n${Array.from({ length: 5000 }, (_, i) => `- [ ] Zadanie ${i}\n`).join("")}`,
      "takie-same.md": `# Takie same\n\n${"- [ ] a\n".repeat(5000)}`,
      "spacje.md": `# Spacje\n\n- [ ] ${" ".repeat(200_000)}x\n${"*_`[(".repeat(20_000)}\n`,
    };
    const start = performance.now();
    const s = setup(files);
    const a = s.devices[0]!;
    a.save({ ...a.contents, "takie-same.md": files["takie-same.md"].replace("- [ ] a\n", "- [x] a\n").replace(/- \[ \] a\n$/, "- [ ] b\n") }, s.now());
    s.send(a);
    a.save({ ...a.contents, "duzy.md": files["duzy.md"].split("\n").reverse().join("\n") }, s.now());
    s.send(a);
    expect(performance.now() - start).toBeLessThan(5000);
    expect(a.queue).toHaveLength(0);
  });
});
