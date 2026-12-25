/** Czas z CSS w milisekundach. Budowanie wersji produkcyjnej skraca `200ms` do `.2s`, więc jednostka ma znaczenie. */
export function cssMs(value: string): number {
  const n = parseFloat(value);
  if (!Number.isFinite(n)) return 0;
  return /[\d.]\s*s\s*$/i.test(value) ? n * 1000 : n;
}

/** Jeden czas i jedna krzywa ruchu dla całej aplikacji: tokeny --dur-anim i --ease (specs/001-general/design/tokens.md). */
export function motion(): { ms: number; ease: string } {
  const css = getComputedStyle(document.documentElement);
  return { ms: cssMs(css.getPropertyValue("--dur-anim")), ease: css.getPropertyValue("--ease").trim() || "ease-out" };
}
