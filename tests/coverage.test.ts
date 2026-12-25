import { describe, expect, it } from "vitest";
import { areaTable, badIds, gapsIn, requirementsIn, testsIn } from "../scripts/coverage-lib.mjs";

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
  it("test z ID wycofanym albo nieznanym to błąd", () => {
    expect(badIds(reqs, testsIn("a", 'test("SET-03: stare", 1); it("SET-09: nieznane", 1); test("SET-01: ok", 1)'))).toHaveLength(2);
  });
});
