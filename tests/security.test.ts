import { describe, expect, it } from "vitest";
import { buildLists, buildTasks } from "../src/app/model";
import { insertTask, removeSection, renameSection, tasksIn } from "../src/core/document";
import { renderMarkdown } from "../src/core/markdown";
import capabilities from "../src-tauri/capabilities/default.json";
import indexHtml from "../index.html?raw";
import tauri from "../src-tauri/tauri.conf.json";

/** Jedyne znaczniki i atrybuty, które może wytworzyć podgląd opisu. */
const SAFE = /^(?:[^<>]|<\/?(?:p|br|strong|em|del|code|pre|ul|ol|li|blockquote)>|<span class="md-box">|<\/span>|<a href="(?:https?:\/\/|mailto:)[^"<>]*" target="_blank" rel="noopener noreferrer">|<\/a>)*$/i;

describe("GEN-15 obca treść w plikach", () => {
  it("losowo 20 000 opisów: podgląd ma tylko dozwolone znaczniki i adresy", () => {
    const parts = ["<img src=x onerror=alert(1)>", "\"", "'", "`", "*", "**", "_", "[a](https://x\" onmouseover=\"a)", "[a](javascript:alert(1))", "https://a.b/\"onclick=x", "\u0001", "0", "1", "\u0000", "<script>", "&lt;", "[", "](", ")", "https://", "mailto:a", " ", "\n", "- ", "> ", "# ", "~~", "```\n"];
    let seed = 5;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let i = 0; i < 20_000; i++) {
      const text = Array.from({ length: 1 + rnd(9) }, () => parts[rnd(parts.length)]).join("");
      const html = renderMarkdown(text);
      if (!SAFE.test(html) || html.includes("undefined")) expect.fail(`${JSON.stringify(text)} → ${html}`);
    }
  });
  it("regresja: kod w adresie zostaje zwykłym tekstem, a kod w opisie dalej działa", () => {
    expect(renderMarkdown("https://a.pl/`x`y")).toBe('<p><a href="https://a.pl/`x`y" target="_blank" rel="noopener noreferrer">https://a.pl/`x`y</a></p>');
    expect(renderMarkdown("`a<b` i [`kod`](https://a.pl)")).toBe('<p><code>a&lt;b</code> i <a href="https://a.pl" target="_blank" rel="noopener noreferrer"><code>kod</code></a></p>');
  });
  it("złośliwie długi opis nie zawiesza aplikacji", () => {
    const t0 = performance.now();
    for (const s of ["[", "[a](", "[a", "*a", "_a", "`", "~~a", "**", "https://a."]) renderMarkdown(s.repeat(20_000 / s.length));
    expect(performance.now() - t0).toBeLessThan(500);
  });
  it("regresja: ikona i nazwa pliku jak wbudowane pola obiektu", () => {
    expect(buildLists({ "constructor.md": "---\nicon: constructor\ncolor: toString\n---\n" }, "i.md")[0]).toMatchObject({ icon: "list", color: "#8e8e93", name: "constructor" });
    expect(buildTasks({ "__proto__.md": "- [ ] a\n" })).toHaveLength(1);
  });
  it("aplikacja na komputer: linki tylko http(s) i mailto, pliki bez dostępu spoza wybranego folderu", () => {
    const opener = capabilities.permissions.find((p) => typeof p === "object" && p.identifier === "opener:allow-open-url") as { allow: { url: string }[] };
    expect(opener.allow.map((a) => a.url)).toEqual(["https://*", "http://*", "mailto:*"]);
    expect(capabilities.permissions.filter((p) => /fs:(default|scope|allow-.*(home|app|document|desktop|download))/.test(typeof p === "string" ? p : p.identifier))).toEqual([]);
    for (const csp of [tauri.app.security.csp, indexHtml]) for (const rule of ["default-src 'self'", "script-src 'self';", "object-src 'none'", "base-uri 'none'", "form-action 'none'"]) expect(csp).toContain(rule);
  });
  it("akcje GitHuba są przypięte do konkretnej wersji (SHA)", () => {
    const files = Object.values(import.meta.glob<string>("../.github/workflows/*.yml", { query: "?raw", import: "default", eager: true }));
    expect(files.length).toBeGreaterThanOrEqual(4);
    for (const f of files) for (const m of f.matchAll(/uses: (\S+)/g)) expect(m[1]).toMatch(/@[0-9a-f]{40}$/);
  });
});

describe("SEC-02 nagłówek w bloku kodu to nie sekcja", () => {
  const c = "# L\n\n- [ ] A\n  ```\n  tekst\n  ```\n\n```\n## B\n```\n\n## B\n\n- [ ] b\n";
  it("zmiana nazwy, usunięcie i nowe zadanie dotyczą prawdziwej sekcji", () => {
    expect(renameSection(c, "B", "C")).toBe(c.replace("```\n\n## B", "```\n\n## C"));
    expect(removeSection(c, "B")).toContain("```\n## B\n```");
    const out = insertTask(c, { indent: "", done: false, text: "nowe" }, "B");
    expect(tasksIn({ path: "", content: out }).map((r) => `${r.section}:${r.task.text}`)).toEqual([":A", "B:b", "B:nowe"]);
  });
});

it("GEN-09 zmiana jednej listy nie czyta od nowa pozostałych", () => {
  const files = { "a.md": "- [ ] a\n", "b.md": "- [ ] b\n" };
  const one = buildTasks(files);
  const two = buildTasks({ ...files, "b.md": "- [ ] b2\n" });
  expect(two[0]).toBe(one[0]);
  expect(two.map((t) => t.title)).toEqual(["a", "b2"]);
});
