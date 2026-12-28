/** Czyste funkcje pokrycia wymagań testami (bez plików) – używa ich scripts/coverage.mjs i tests/coverage.test.ts. */

const PREFIX = "GEN|TASK|LIST|SEC|DND|UNDO|SRCH|NOTE|SET|SYNC|ACC|AGT|SITE|SAFE";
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
 * Wymagania ze spec.md: `- **TASK-05** …`; wycofane: `- **NOTE-01** (wycofane 2026-12-25) …`; planowane: `- **SYNC-01** (planowane, etap 1) …`.
 * @param {string} spec
 * @returns {{id: string, withdrawn: boolean, planned: boolean}[]}
 */
export function requirementsIn(spec) {
  return [...spec.matchAll(/^- \*\*([A-Z]+-\d{2})\*\* (.*)$/gm)].map((m) => ({ id: m[1], withdrawn: /^\(wycofane \d{4}-\d{2}-\d{2}\)/.test(m[2]), planned: /^\(planowane, etap \d\)/.test(m[2]) }));
}

/** ID z sekcji „Bez testu automatycznego”. @param {string} testsMd @returns {Set<string>} */
export function gapsIn(testsMd) {
  const at = testsMd.indexOf("## Bez testu automatycznego");
  return new Set(at < 0 ? [] : [...testsMd.slice(at).matchAll(/^- ([A-Z]+-\d{2}):/gm)].map((m) => m[1]));
}

/**
 * Tabela obszaru i braki: aktywne wymaganie potrzebuje testu albo wpisu o braku, wycofane i planowane – nie.
 * @param {string} area @param {{id: string, withdrawn: boolean, planned: boolean}[]} reqs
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
    if (!hits.length && r.planned) {
      lines.push(`| ${r.id} | planowane |`);
      continue;
    }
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

/** Kotwica nagłówka jak na GitHubie. @param {string} h */
const slug = (h) => h.toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, "").trim().replace(/ /g, "-");

/**
 * Odwołania w dokumentach: linki (z kotwicami), ścieżki plików w `…` i ID wymagań muszą istnieć.
 * @param {{path: string, text: string}[]} docs @param {Set<string>} ids
 * @param {(path: string) => string | null} read treść pliku, "" dla folderu, null gdy go nie ma
 * @returns {string[]}
 */
export function docProblems(docs, ids, read) {
  const out = [];
  for (const { path, text } of docs) {
    const prose = text.replace(/```[\s\S]*?```/g, "");
    for (const [, target] of prose.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^[a-z]+:/.test(target)) continue;
      const [file, anchor] = target.split("#");
      const full = file ? new URL(file, `file:///${path}`).pathname.slice(1) : path;
      const body = file ? read(decodeURI(full)) : text;
      if (body === null) out.push(`${path}: link do nieistniejącego pliku ${target}`);
      else if (anchor && ![...body.matchAll(/^#+ (.+)$/gm)].some((m) => slug(m[1]) === decodeURI(anchor))) out.push(`${path}: brak nagłówka ${target}`);
    }
    for (const [, file] of prose.matchAll(/`((?:src|e2e|e2e-ios|tests|scripts|specs|public)\/[\w./-]+\.\w+)`/g)) if (read(file) === null) out.push(`${path}: nie ma pliku ${file}`);
    for (const id of new Set(prose.match(ID) ?? [])) if (!ids.has(id)) out.push(`${path}: nieznane wymaganie ${id}`);
  }
  return out;
}

/** Każdy plik testów jest opisany w testing.md. @param {string} testing @param {string[]} files nazwy bez rozszerzeń @returns {string[]} */
export const unlisted = (testing, files) => files.filter((f) => !testing.includes(`\`${f}\``) && !testing.includes(`/${f}.spec.ts\``)).map((f) => `testing.md: brak pliku testów ${f}`);
