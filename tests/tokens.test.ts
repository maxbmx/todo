import { describe, expect, it } from "vitest";
import componentsDoc from "../specs/001-general/design/components.md?raw";
import doc from "../specs/001-general/design/tokens.md?raw";

/* GEN-01 GEN-02: tokeny w specs/001-general/design/tokens.md i src/ui/styles.css są te same; komponenty używają tylko tokenów i skal. */

const css = Object.values(import.meta.glob<string>("../src/ui/styles.css", { query: "?raw", import: "default", eager: true }))[0] ?? "";
const components = import.meta.glob<string>("../src/ui/*.svelte", { query: "?raw", import: "default", eager: true });
const norm = (v: string) => v.trim().replace(/\s+/g, " ").toLowerCase();

function block(start: string): Record<string, string> {
  const i = css.indexOf(start);
  if (i < 0) throw new Error(`brak bloku ${start}`);
  const body = css.slice(i, css.indexOf("}", i));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, norm(m[2]!)]));
}
const light = block(":root {");
const darkSystem = block(':root:not([data-theme="light"])');
const darkChosen = block(':root[data-theme="dark"]');

const table = doc.slice(doc.indexOf("<!-- tokens:start -->"), doc.indexOf("<!-- tokens:end -->"));
const rows = [...table.matchAll(/^\| `([\w-]+)` \| ([^|]+) \| ([^|]+) \|/gm)].map((m) => ({ name: m[1]!, light: norm(m[2]!), dark: norm(m[3]!) }));

/** Style komponentów (bloki <style> w .svelte) i styles.css poza blokami tokenów. */
const sources: [string, string][] = [
  ...Object.entries(components).map(([path, s]): [string, string] => {
    const i = s.indexOf("<style>");
    return [path.split("/").pop()!, i < 0 ? "" : s.slice(i)];
  }),
  ["styles.css", css.slice(css.indexOf("* { box-sizing"))],
];
const scale = (marker: string) => {
  const i = doc.indexOf(`<!-- scale:${marker} -->`);
  const line = doc.slice(i).split("\n")[1] ?? "";
  return line;
};

describe("GEN-01 GEN-02 tokeny", () => {
  it("tabela w tokens.md = tokeny w styles.css (jasny i ciemny)", () => {
    expect(rows.map((r) => r.name).sort()).toEqual(Object.keys(light).sort());
    for (const r of rows) {
      expect(light[r.name], r.name).toBe(r.light);
      expect(darkChosen[r.name] ?? light[r.name], `${r.name} (ciemny)`).toBe(r.dark);
    }
  });

  it("ciemny „Jak system” = ciemny wybrany w Ustawieniach", () => {
    expect(darkSystem).toEqual(darkChosen);
  });

  it("w stylach komponentów nie ma kolorów zapisanych wprost", () => {
    const found = sources.flatMap(([f, s]) => [...s.matchAll(/#[0-9a-f]{3,8}\b|rgba?\(/gi)].map((m) => `${f}: ${m[0]}`));
    expect(found).toEqual([]);
  });

  it("ruch: tylko dur-anim i ease, bez czasów i krzywych wpisanych wprost", () => {
    const bad = sources.flatMap(([f, s]) =>
      [...s.matchAll(/(?:transition|animation)(?:-duration|-timing-function)?:\s*([^;}]+)/g)]
        .map((m) => m[1]!)
        .filter((v) => !/^none\b/.test(v.trim()) && /\b\d*\.?\d+m?s\b(?!\S)|\bease(-in|-out|-in-out)?\b|cubic-bezier|linear\b/.test(v.replace(/var\(--[\w-]+\)/g, "").replace(/\b0s\b/g, "")))
        .map((v) => `${f}: ${v.trim()}`),
    );
    expect(bad).toEqual([]);
  });

  it("rozmiary tekstu i zaokrąglenia są ze skal w tokens.md", () => {
    const sizes = scale("font-size");
    const radii = scale("radius");
    const allowed = (line: string, v: string) => line.includes(`\`${v}\``) || line.split(/[\s,:;()]+/).includes(v.replace(/px$/, ""));
    const bad: string[] = [];
    for (const [f, s] of sources) {
      for (const m of s.matchAll(/font-size:\s*([^;}]+)/g)) {
        const v = m[1]!.trim().replace(/\s*!important$/, "");
        if (!allowed(sizes, v)) bad.push(`${f}: font-size ${v}`);
      }
      for (const m of s.matchAll(/border-radius:\s*([^;}]+)/g)) {
        for (const v of m[1]!.trim().split(/\s+/)) if (!allowed(radii, v)) bad.push(`${f}: border-radius ${v}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("warstwy: z-index tylko z tokenów z-*", () => {
    const bad = sources.flatMap(([f, s]) => [...s.matchAll(/z-index:\s*([^;}]+)/g)].map((m) => m[1]!.trim()).filter((v) => !/^(var\(--z-[a-z]+\)|calc\(var\(--z-[a-z]+\) [+-] [12]\))$/.test(v)).map((v) => `${f}: ${v}`));
    expect(bad).toEqual([]);
  });

  it("odstępy (gap, padding, margin) są ze skali w tokens.md", () => {
    const line = scale("space");
    const ok = new Set((/: ([\d., ]+)\./.exec(line)?.[1] ?? "").split(",").map((v) => v.trim()));
    expect(ok.size).toBeGreaterThan(8);
    const bad = sources.flatMap(([f, s]) =>
      [...s.matchAll(/(?:^|[\s;{])(?:gap|(?:padding|margin)(?:-[a-z]+)?):\s*([^;}]+)/g)].flatMap((m) => [...m[1]!.matchAll(/-?([\d.]+)px/g)].filter((v) => !ok.has(v[1]!)).map((v) => `${f}: ${m[0]!.trim()} (${v[0]})`)),
    );
    expect(bad).toEqual([]);
  });

  it("components.md opisuje każdy komponent z src/ui i tylko istniejące", () => {
    const real = Object.keys(components).map((p) => p.split("/").pop()!).sort();
    const listed = [...new Set([...componentsDoc.matchAll(/src\/ui\/(\w+\.svelte)/g)].map((m) => m[1]!))].sort();
    expect(listed).toEqual(real);
  });
});
