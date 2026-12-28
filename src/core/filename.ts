/** Nazwy plików, które da się zapisać na każdym komputerze i które nie wychodzą poza folder (SYNC-32). */
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;
const FORBIDDEN = /[<>:"/\\|?*\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/;

/** Czy to bezpieczna nazwa pliku listy (sama nazwa, bez folderu). Sprawdza ją serwer i osobno urządzenie przed zapisem. */
export function isSafeName(name: string): boolean {
  const stem = name.replace(/\.md$/i, "");
  return name === name.normalize("NFC") && /\.md$/i.test(name) && stem.trim() === stem && stem !== "" && !stem.startsWith(".") && !stem.endsWith(".") && !FORBIDDEN.test(name) && !RESERVED.test(name) && new TextEncoder().encode(name).length <= 200;
}

/** Klucz porównania nazw: na Macu i Windows „Dom.md” i „dom.md” to ten sam plik. */
export const nameKey = (name: string): string => name.normalize("NFC").toLowerCase();

/** Bezpieczna i wolna nazwa najbliższa podanej; zajęta dostaje kolejny numer. */
export function freeName(name: string, taken: Iterable<string>): string {
  let stem = name.normalize("NFC").replace(/\.md$/i, "").split(/[\\/]/).pop()!.replace(new RegExp(FORBIDDEN, "g"), "").replace(/^[.\s]+|[.\s]+$/g, "");
  while (new TextEncoder().encode(stem).length > 180) stem = [...stem].slice(0, -1).join("").trimEnd();
  if (!stem) stem = "lista";
  if (RESERVED.test(stem)) stem = `${stem.split(".")[0]}-lista`;
  const used = new Set([...taken].map(nameKey));
  for (let n = 1; ; n++) {
    const out = `${stem}${n > 1 ? `-${n}` : ""}.md`;
    if (!used.has(nameKey(out))) return out;
  }
}
