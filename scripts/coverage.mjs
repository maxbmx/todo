#!/usr/bin/env node
/*
 * Pokrycie wymagań testami (specs/README.md).
 * - Każde ID wymagania (`**TASK-05**` w specs/0NN-nazwa/spec.md) musi występować w nazwie testu
 *   (e2e i e2e-account: test("…"), tests i server/test: describe/it("…")) albo w sekcji
 *   „Bez testu automatycznego” w tests.md obszaru.
 * - Wymaganie wycofane (`- **NOTE-01** (wycofane RRRR-MM-DD) …`) nie potrzebuje testu, a żaden test nie może mieć jego ID.
 * - Wymaganie planowane (`- **SYNC-01** (planowane, etap 1) …`) nie potrzebuje testu do wdrożenia; wtedy oznaczenie się usuwa.
 * - Tabela w tests.md (między <!-- coverage:start/end -->) musi być aktualna.
 * - Linki, pliki i ID wymienione w dokumentach istnieją, a każdy plik testów jest w testing.md.
 * Użycie: node scripts/coverage.mjs        – sprawdza (kod 1 przy błędzie)
 *         node scripts/coverage.mjs --write – przepisuje tabele w tests.md
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { areaTable, badIds, docProblems, gapsIn, requirementsIn, testsIn, unlisted } from "./coverage-lib.mjs";

const root = join(import.meta.dirname, "..");
const write = process.argv.includes("--write");

const tests = [];
for (const [dir, re] of [["e2e", /\.spec\.ts$/], ["e2e-account", /\.spec\.ts$/], ["tests", /\.test\.ts$/], ["server/test", /\.test\.ts$/]]) {
  for (const f of readdirSync(join(root, dir)).filter((n) => re.test(n) && n !== "coverage.test.ts").sort()) tests.push(...testsIn(`${dir}/${f}`, readFileSync(join(root, dir, f), "utf8")));
}

const problems = [];
const known = [];
for (const area of readdirSync(join(root, "specs")).filter((d) => /^\d{3}-/.test(d)).sort()) {
  const reqs = requirementsIn(readFileSync(join(root, "specs", area, "spec.md"), "utf8"));
  known.push(...reqs);
  const testsPath = join(root, "specs", area, "tests.md");
  const testsMd = readFileSync(testsPath, "utf8");
  const table = areaTable(area, reqs, tests, gapsIn(testsMd));
  problems.push(...table.problems);
  const start = "<!-- coverage:start -->";
  const end = "<!-- coverage:end -->";
  const i = testsMd.indexOf(start);
  const j = testsMd.indexOf(end);
  if (i < 0 || j < 0) {
    problems.push(`${area}/tests.md: brak znaczników ${start} / ${end}`);
    continue;
  }
  const next = `${testsMd.slice(0, i + start.length)}\n${table.lines.join("\n")}\n${testsMd.slice(j)}`;
  if (next !== testsMd) {
    if (write) writeFileSync(testsPath, next);
    else problems.push(`${area}/tests.md: tabela nieaktualna – uruchom: node scripts/coverage.mjs --write`);
  }
}
problems.push(...badIds(known, tests));

const read = (path) => {
  const full = join(root, path);
  return existsSync(full) ? (statSync(full).isDirectory() ? "" : readFileSync(full, "utf8")) : null;
};
const docs = [...readdirSync(join(root, "specs"), { recursive: true }).map((f) => `specs/${String(f).replaceAll("\\", "/")}`).filter((f) => f.endsWith(".md") && !f.endsWith("_template.md")), "AGENTS.md", "README.md", "SECURITY.md", ".specify/memory/constitution.md"];
problems.push(...docProblems(docs.map((path) => ({ path, text: read(path) })), new Set(known.map((r) => r.id)), read));
const testFiles = [...readdirSync(join(root, "e2e")).filter((f) => f.endsWith(".spec.ts")), ...readdirSync(join(root, "tests")).filter((f) => f.endsWith(".test.ts"))];
problems.push(...unlisted(read("specs/001-general/testing.md"), testFiles.map((f) => f.split(".")[0])));

if (problems.length) {
  console.error(problems.map((p) => `✗ ${p}`).join("\n"));
  process.exit(1);
}
const planned = known.filter((r) => r.planned).length;
const active = known.filter((r) => !r.withdrawn && !r.planned).length;
console.log(`✓ ${active} wymagań (planowane: ${planned}, wycofane: ${known.length - active - planned}), ${tests.length} testów z ID${write ? " – tabele zapisane" : ""}`);
