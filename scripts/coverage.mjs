#!/usr/bin/env node
/*
 * Pokrycie wymagań testami (specs/README.md).
 * - Każde ID wymagania (`**TASK-05**` w specs/0NN-nazwa/spec.md) musi występować w nazwie testu
 *   (e2e/*.spec.ts: test("…"), tests/*.test.ts: describe/it("…")) albo w sekcji
 *   „Bez testu automatycznego” w tests.md obszaru.
 * - Tabela w tests.md (między <!-- coverage:start/end -->) musi być aktualna.
 * Użycie: node scripts/coverage.mjs        – sprawdza (kod 1 przy błędzie)
 *         node scripts/coverage.mjs --write – przepisuje tabele w tests.md
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const write = process.argv.includes("--write");
const ID = /\b(GEN|TASK|LIST|SEC|DND|UNDO|SRCH|NOTE|SET)-\d{2}\b/g;

const tests = [];
for (const [dir, re] of [["e2e", /\.spec\.ts$/], ["tests", /\.test\.ts$/]]) {
  for (const f of readdirSync(join(root, dir)).filter((n) => re.test(n)).sort()) {
    const src = readFileSync(join(root, dir, f), "utf8");
    for (const m of src.matchAll(/\b(?:test|it|describe)\(\s*"((?:[^"\\]|\\.)*)"/g)) {
      const ids = [...new Set(m[1].match(ID) ?? [])];
      if (ids.length) tests.push({ file: `${dir}/${f}`, title: m[1].replace(/\\(.)/g, "$1"), ids });
    }
  }
}

const problems = [];
const areas = readdirSync(join(root, "specs")).filter((d) => /^\d{3}-/.test(d)).sort();
const known = new Set();
for (const area of areas) {
  const spec = readFileSync(join(root, "specs", area, "spec.md"), "utf8");
  const reqs = [...spec.matchAll(/^- \*\*([A-Z]+-\d{2})\*\* (.*)$/gm)].map((m) => ({ id: m[1], text: m[2] }));
  reqs.forEach((r) => known.add(r.id));
  const testsPath = join(root, "specs", area, "tests.md");
  const testsMd = readFileSync(testsPath, "utf8");
  const gapsPart = testsMd.slice(testsMd.indexOf("## Bez testu automatycznego"));
  const gaps = new Set([...gapsPart.matchAll(/^- ([A-Z]+-\d{2}):/gm)].map((m) => m[1]));

  const lines = ["| Wymaganie | Testy |", "| --- | --- |"];
  for (const r of reqs) {
    const hits = tests.filter((t) => t.ids.includes(r.id));
    if (!hits.length && !gaps.has(r.id)) problems.push(`${area}: ${r.id} nie ma testu ani wpisu w „Bez testu automatycznego”`);
    const cell = hits.length ? hits.map((t) => `\`${t.file}\`: ${t.title.replace(/\|/g, "\\|")}`).join("<br>") : "— (zob. niżej)";
    lines.push(`| ${r.id} | ${cell} |`);
  }
  const start = "<!-- coverage:start -->";
  const end = "<!-- coverage:end -->";
  const i = testsMd.indexOf(start);
  const j = testsMd.indexOf(end);
  if (i < 0 || j < 0) {
    problems.push(`${area}/tests.md: brak znaczników ${start} / ${end}`);
    continue;
  }
  const next = `${testsMd.slice(0, i + start.length)}\n${lines.join("\n")}\n${testsMd.slice(j)}`;
  if (next !== testsMd) {
    if (write) writeFileSync(testsPath, next);
    else problems.push(`${area}/tests.md: tabela nieaktualna – uruchom: node scripts/coverage.mjs --write`);
  }
}
for (const t of tests) for (const id of t.ids) if (!known.has(id)) problems.push(`${t.file}: „${t.title}” – nieznane wymaganie ${id}`);

if (problems.length) {
  console.error(problems.map((p) => `✗ ${p}`).join("\n"));
  process.exit(1);
}
console.log(`✓ ${known.size} wymagań, ${tests.length} testów z ID${write ? " – tabele zapisane" : ""}`);
