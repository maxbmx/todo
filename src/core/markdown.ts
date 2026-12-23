/**
 * Prosty, bezpieczny podgląd Markdown dla opisu zadania.
 * Obsługuje: akapity, nowe linie, listy (-, *, 1.), pola wyboru, nagłówki, cytaty, bloki kodu,
 * **pogrubienie**, *kursywę*, `kod`, ~~przekreślenie~~, [linki](https://…) i adresy https://….
 * Najpierw escapuje cały HTML, więc żaden znacznik z pliku nie jest wykonywany.
 * Linki tylko http(s) i mailto; otwierają się poza aplikacją.
 */
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const SAFE_URL = /^(https?:\/\/|mailto:)/i;

function inline(raw: string): string {
  // Kod w linii wyjmujemy wcześniej, żeby jego treść nie była formatowana.
  const codes: string[] = [];
  let s = raw.replace(/`([^`]+)`/g, (_, c: string) => {
    codes.push(`<code>${esc(c)}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  const links: string[] = [];
  const keep = (html: string) => {
    links.push(html);
    return `\u0001${links.length - 1}\u0001`;
  };
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text: string, url: string) =>
    SAFE_URL.test(url) ? keep(`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`) : m,
  );
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<>()]+[^\s<>().,;:!?])/g, (_, pre: string, url: string) => `${pre}${keep(`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>`)}`);
  s = esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/__(.+?)__/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/(^|[^\w])_([^_\s][^_]*?)_(?!\w)/g, "$1<em>$2</em>")
    .replace(/~~(.+?)~~/g, "<del>$1</del>");
  return s.replace(/\u0001(\d+)\u0001/g, (_, i: string) => links[Number(i)] ?? "").replace(/\u0000(\d+)\u0000/g, (_, i: string) => codes[Number(i)] ?? "");
}

export function renderMarkdown(text: string): string {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  let para: string[] = [];
  let list: { tag: "ul" | "ol"; items: string[] } | null = null;
  const flushPara = () => {
    if (para.length) out.push(`<p>${para.map(inline).join("<br>")}</p>`);
    para = [];
  };
  const flushList = () => {
    if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${i}</li>`).join("")}</${list.tag}>`);
    list = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (/^\s*```/.test(line)) {
      flushPara();
      flushList();
      const code: string[] = [];
      for (i++; i < lines.length && !/^\s*```/.test(lines[i] ?? ""); i++) code.push(lines[i] ?? "");
      out.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`);
      continue;
    }
    const item = /^\s*(?:([-*+])|(\d+)[.)])\s+(.*)$/.exec(line);
    if (item) {
      flushPara();
      const tag = item[2] ? "ol" : "ul";
      if (!list || list.tag !== tag) {
        flushList();
        list = { tag, items: [] };
      }
      const body = item[3] ?? "";
      const box = /^\[([ xX])\]\s+(.*)$/.exec(body);
      list.items.push(box ? `<span class="md-box">${box[1] === " " ? "☐" : "☑"}</span> ${inline(box[2] ?? "")}` : inline(body));
      continue;
    }
    if (!line.trim()) {
      flushPara();
      flushList();
      continue;
    }
    flushList();
    const h = /^\s*#{1,6}\s+(.*)$/.exec(line);
    if (h) {
      flushPara();
      out.push(`<p><strong>${inline(h[1] ?? "")}</strong></p>`);
      continue;
    }
    const q = /^\s*>\s?(.*)$/.exec(line);
    if (q) {
      flushPara();
      out.push(`<blockquote>${inline(q[1] ?? "")}</blockquote>`);
      continue;
    }
    para.push(line.trim());
  }
  flushPara();
  flushList();
  return out.join("");
}

/** Tekst bez znaczników Markdown (podgląd opisu w jednej linii na liście). */
export function plainText(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/gm, "")
    .replace(/^\s*(?:#{1,6}|>)\s*/gm, "")
    .replace(/(\*\*|__|~~|`)/g, "")
    .replace(/(^|[^\w])[*_]([^*_\n]+)[*_](?!\w)/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
}
