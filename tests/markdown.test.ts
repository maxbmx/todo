import { describe, expect, it } from "vitest";
import { renderMarkdown } from "../src/core/markdown";

describe("TASK-08 podgląd Markdown w opisie", () => {
  it("formatowanie, listy i linki", () => {
    const html = renderMarkdown("Sprawdzić **dwa odcienie** i *próbki*\n\n- odcień A\n- [x] odcień B\n\n[sklep](https://example.com/a?b=1&c=2) `kod`");
    expect(html).toContain("<strong>dwa odcienie</strong>");
    expect(html).toContain("<em>próbki</em>");
    expect(html).toContain("<ul><li>odcień A</li><li><span class=\"md-box\">☑</span> odcień B</li></ul>");
    expect(html).toContain('<a href="https://example.com/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">sklep</a>');
    expect(html).toContain("<code>kod</code>");
  });
  it("HTML nie jest wykonywany, niebezpieczne linki zostają tekstem", () => {
    const html = renderMarkdown('<img src=x onerror=alert(1)> [x](javascript:alert(1)) <script>a</script>');
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script");
    expect(html).not.toContain('href="javascript');
    expect(html).toContain("&lt;img");
  });
  it("blok kodu i adres bez nawiasów", () => {
    const html = renderMarkdown("```\n**nie** <b>\n```\nhttps://example.com.");
    expect(html).toContain("<pre><code>**nie** &lt;b&gt;</code></pre>");
    expect(html).toContain('<a href="https://example.com"');
  });
});

describe("TASK-08 opis w jednej linii na liście", () => {
  it("bez znaczników", async () => {
    const { plainText } = await import("../src/core/markdown");
    expect(plainText("Wersja z **dwoma** _wariantami_\n\n- tani\n- [x] drogi\n[cennik](https://e.com)")).toBe("Wersja z dwoma wariantami tani drogi cennik");
  });
});
