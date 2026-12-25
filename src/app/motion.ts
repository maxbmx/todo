/** Jeden czas i jedna krzywa ruchu dla całej aplikacji: tokeny --dur-anim i --ease (specs/001-general/design/tokens.md). */
export function motion(): { ms: number; ease: string } {
  const css = getComputedStyle(document.documentElement);
  return { ms: parseFloat(css.getPropertyValue("--dur-anim")) || 0, ease: css.getPropertyValue("--ease").trim() || "ease-out" };
}
