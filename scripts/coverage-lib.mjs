/** Czyste funkcje pokrycia wymagań testami (bez plików) – używa ich scripts/coverage.mjs i tests/coverage.test.ts. */

const PREFIX = "GEN|TASK|LIST|SEC|DND|UNDO|SRCH|NOTE|SET";
const ID = new RegExp(`\\b(?:${PREFIX})-\\d{2}\\b`, "g");

/**
 * Testy z ID w nazwie: test("…"), it("…"), describe("…").
 * @param {string} file @param {string} src
 * @returns {{file: string, title: string, ids: string[]}[]}
 */
export function testsIn(file, src) {
  const out = [];
  for (const m of src.matchAll(/\b(?:test|it|describe)\(\s*"((?:[^"\\]|\\.)*)"/g)) {
    const ids = [...new Set(m[1].match(ID) ?? [])];
    if (ids.length) out.push({ file, title: m[1].replace(/\\(.)/g, "$1"), ids });
  }
  return out;
}

/**
 * Wymagania ze spec.md: `- **TASK-05** …`; wycofane: `- **NOTE-01** (wycofane 2026-12-25) …`.
 * @param {string} spec
 * @returns {{id: string, withdrawn: boolean}[]}
 */
export function requirementsIn(spec) {
  return [...spec.matchAll(/^- \*\*([A-Z]+-\d{2})\*\* (.*)$/gm)].map((m) => ({ id: m[1], withdrawn: /^\(wycofane \d{4}-\d{2}-\d{2}\)/.test(m[2]) }));
}

/** ID z sekcji „Bez testu automatycznego”. @param {string} testsMd @returns {Set<string>} */
export function gapsIn(testsMd) {
  const at = testsMd.indexOf("## Bez testu automatycznego");
  return new Set(at < 0 ? [] : [...testsMd.slice(at).matchAll(/^- ([A-Z]+-\d{2}):/gm)].map((m) => m[1]));
}

/**
 * Tabela obszaru i braki: aktywne wymaganie potrzebuje testu albo wpisu o braku, wycofane – nie.
 * @param {string} area @param {{id: string, withdrawn: boolean}[]} reqs
 * @param {{file: string, title: string, ids: string[]}[]} tests @param {Set<string>} gaps
 * @returns {{lines: string[], problems: string[]}}
 */
export function areaTable(area, reqs, tests, gaps) {
  const lines = ["| Wymaganie | Testy |", "| --- | --- |"];
  const problems = [];
  for (const r of reqs) {
    if (r.withdrawn) {
      lines.push(`| ${r.id} | wycofane |`);
      continue;
    }
    const hits = tests.filter((t) => t.ids.includes(r.id));
    if (!hits.length && !gaps.has(r.id)) problems.push(`${area}: ${r.id} nie ma testu ani wpisu w „Bez testu automatycznego”`);
    lines.push(`| ${r.id} | ${hits.length ? hits.map((t) => `\`${t.file}\`: ${t.title.replace(/\|/g, "\\|")}`).join("<br>") : "— (zob. niżej)"} |`);
  }
  return { lines, problems };
}

/**
 * Testy z nieznanym albo wycofanym ID.
 * @param {{id: string, withdrawn: boolean}[]} reqs @param {{file: string, title: string, ids: string[]}[]} tests
 * @returns {string[]}
 */
export function badIds(reqs, tests) {
  const known = new Map(reqs.map((r) => [r.id, r.withdrawn]));
  return tests.flatMap((t) =>
    t.ids.flatMap((id) => (!known.has(id) ? [`${t.file}: „${t.title}” – nieznane wymaganie ${id}`] : known.get(id) ? [`${t.file}: „${t.title}” – wymaganie ${id} jest wycofane`] : [])),
  );
}
