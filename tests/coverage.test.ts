import { describe, expect, it } from "vitest";
import { areaTable, badIds, docProblems, gapsIn, requirementsIn, testsIn, unlisted } from "../scripts/coverage-lib.mjs";

const spec = "- **SET-01** Aktywne\n- **SET-02** Bez testu\n- **SET-03** (wycofane 2026-12-25) Dawne\n";
const reqs = requirementsIn(spec);

describe("pokrycie wymagań testami", () => {
  it("aktywne z testem jest w porządku, bez testu to błąd, wycofane nie potrzebuje testu", () => {
    const tests = testsIn("e2e/a.spec.ts", 'test("SET-01: działa", () => {});');
    const { lines, problems } = areaTable("009", reqs, tests, new Set());
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("SET-02");
    expect(lines).toContain("| SET-03 | wycofane |");
  });
  it("wpis w „Bez testu automatycznego” zamyka brak", () => {
    const gaps = gapsIn("## Bez testu automatycznego\n\n- SET-02: powód\n");
    expect(areaTable("009", reqs, testsIn("a", 'test("SET-01", 1)'), gaps).problems).toEqual([]);
  });
  it("planowane nie potrzebuje testu, a bez oznaczenia już tak", () => {
    const planned = requirementsIn("- **SYNC-01** (planowane, etap 1) Kolejka\n");
    expect(areaTable("010", planned, [], new Set())).toEqual({ lines: ["| Wymaganie | Testy |", "| --- | --- |", "| SYNC-01 | planowane |"], problems: [] });
    expect(areaTable("010", requirementsIn("- **SYNC-01** Kolejka\n"), [], new Set()).problems).toHaveLength(1);
  });
  it("test z ID wycofanym albo nieznanym to błąd", () => {
    expect(badIds(reqs, testsIn("a", 'test("SET-03: stare", 1); it("SET-09: nieznane", 1); test("SET-01: ok", 1)'))).toHaveLength(2);
  });
});

describe("odwołania w dokumentach", () => {
  const files: Record<string, string> = { "specs/a.md": "# A\n## Rejestr ustaleń", "src/x.ts": "" };
  const check = (text: string) => docProblems([{ path: "specs/b/c.md", text }], new Set(["SET-01"]), (p) => files[p] ?? null);
  it("istniejące linki, kotwice, pliki i ID są w porządku", () => {
    expect(check("[a](../a.md#rejestr-ustaleń) `src/x.ts` SET-01 [w](https://example.com)")).toEqual([]);
  });
  it("brakujący plik, kotwica, ścieżka i ID to błędy", () => {
    expect(check("[a](../z.md) [b](../a.md#nic) `src/y.ts` SET-09")).toHaveLength(4);
  });
  it("plik testów spoza testing.md to błąd", () => {
    expect(unlisted("`task`, `e2e/dnd.spec.ts`", ["task", "dnd", "nowy"])).toEqual(["testing.md: brak pliku testów nowy"]);
  });
});
