import { expect, test } from "vitest";
import { align } from "../src/core/align";
import { deriveOps, taskNums } from "../src/core/change";
import { applyOps, emptyState } from "../src/core/apply";
import { fileText, nodesOf, type ListFile } from "../src/core/outline";
import { inverseOps } from "../src/core/undo";
import actions from "./fixtures/actions.json";

/** Zmiany plików nagrane ze wszystkich akcji wykonanych w testach e2e: `b` przed akcją, `a` po niej. */
type Contents = Record<string, string>;
/** Konto zna same nazwy plików, bez folderu. */
const names = (c: Contents): Contents => Object.fromEntries(Object.entries(c).map(([p, t]) => [p.replace("todo/", ""), t]));
const recorded = (actions as unknown as { b: Contents; a: Contents }[]).map(({ b, a }) => ({ b: names(b), a: names(a) }));

let n = 0;
const num = () => `n${++n}`;
const text = (files: Map<string, ListFile>): Contents => Object.fromEntries([...files.values()].map((f) => [f.path, fileText(f)]));
const change = (ops: ReturnType<typeof deriveOps>, seq: number, base = 0) => ({ protocol: 1, id: `z${seq}`, dev: "A", seq, base, at: seq, ops });
const titles = (files: Map<string, ListFile>) => new Map([...files.values()].flatMap((f) => nodesOf(f).map((t) => [t.node.num, t.node.line.trim()] as const)));

test("SYNC-05 SYNC-07 każda akcja aplikacji zamieniona na czynności daje te same pliki co do bajtu", () => {
  expect(recorded.length).toBeGreaterThan(200);
  for (const { b, a } of recorded) {
    const s = emptyState();
    s.files = align(new Map(), b, num);
    applyOps(s, change(deriveOps(s.files, align(s.files, a, num)), 1));
    expect(text(s.files)).toEqual(a);
    expect(new Set(taskNums(s.files)).size).toBe(taskNums(s.files).length);
  }
});

test("SYNC-16 cofnięcie każdej akcji przywraca pliki co do bajtu", () => {
  for (const { b, a } of recorded) {
    const s = emptyState();
    const before = align(new Map(), b, num);
    s.files = before;
    const after = align(before, a, num);
    applyOps(s, change(deriveOps(before, after), 1));
    applyOps(s, { ...change(inverseOps(before, after), 2), undo: true });
    expect(text(s.files)).toEqual(b);
  }
});

test("SYNC-05 akcja nie zmienia numerów zadań, których treść się nie zmieniła", () => {
  for (const { b, a } of recorded) {
    const before = titles(align(new Map(), b, num));
    const files = align(new Map(), b, num);
    const old = titles(files);
    const now = titles(align(files, a, num));
    expect(before.size).toBe(old.size);
    const lines = (m: Map<string, string>) => [...m.values()].reduce((c, l) => c.set(l, (c.get(l) ?? 0) + 1), new Map<string, number>());
    const [x, y] = [lines(old), lines(now)];
    for (const [id, line] of old) if (x.get(line) === 1 && y.get(line) === 1) expect(now.get(id)).toBe(line);
  }
});
