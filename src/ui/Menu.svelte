<script lang="ts">
  import type { Snippet } from "svelte";

  /**
   * Menu – jeden wygląd i jedno zachowanie wszędzie (lista, sekcja, zadanie). Leży w warstwie nad aplikacją
   * (position: fixed), więc nie przycina go żaden pojemnik i nie dziedziczy stylu miejsca, z którego je otwarto.
   * Zamyka je klik / stuknięcie obok, Esc, przewinięcie i zmiana rozmiaru okna; ↑ ↓ wybierają pozycję, Enter ją uruchamia.
   */
  let { anchor, at, label, onclose, children }: { anchor: HTMLElement | null; at?: { x: number; y: number } | null; label: string; onclose: () => void; children: Snippet } = $props();
  let el = $state<HTMLElement | null>(null);
  let pos = $state({ left: 0, top: 0, max: 0 });
  const EDGE = 8;
  const GAP = 4;

  /** Pod przyciskiem, wyrównane do jego prawej krawędzi (albo przy kursorze); nad nim, gdy na dole nie ma miejsca. */
  function place() {
    if (!el || !anchor) return;
    const r = at ? { left: at.x, right: at.x, top: at.y, bottom: at.y } : anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.scrollHeight;
    const below = window.innerHeight - r.bottom - GAP - EDGE;
    const above = r.top - GAP - EDGE;
    const up = h > below && above > below;
    const max = Math.max(120, up ? above : below);
    const left = Math.max(EDGE, Math.min(window.innerWidth - w - EDGE, at ? r.left : r.right - w));
    pos = { left, top: up ? r.top - GAP - Math.min(h, max) : r.bottom + GAP, max };
  }
  const items = () => [...(el?.querySelectorAll<HTMLElement>("[role=menuitem]:not(:disabled)") ?? [])];
  function key(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      const back = anchor; // po zamknięciu właściwość może już być pusta
      onclose();
      back?.focus({ preventScroll: true });
    } else if (e.key === "Tab") onclose();
    else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      const all = items();
      const i = all.indexOf(document.activeElement as HTMLElement);
      const n = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : e.key === "ArrowDown" ? i + 1 : i < 0 ? all.length - 1 : i - 1;
      all[Math.max(0, Math.min(all.length - 1, n))]?.focus();
    } else if (e.key !== "Enter" && e.key !== " " && !e.metaKey && !e.ctrlKey) e.stopPropagation(); // litery i Backspace nie uruchamiają skrótów pod menu
  }
  $effect(() => {
    place();
    // Zmiana zawartości (np. wybór listy) zmienia rozmiar menu.
    const ro = new ResizeObserver(place);
    if (el) ro.observe(el);
    el?.focus({ preventScroll: true });
    const out = (e: Event) => {
      const t = e.target as Node | null;
      if (t && !el?.contains(t) && !anchor?.contains(t)) onclose();
    };
    const scroll = (e: Event) => !el?.contains(e.target as Node) && onclose();
    window.addEventListener("pointerdown", out, true);
    window.addEventListener("keydown", key, true);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", onclose);
    return () => {
      ro.disconnect();
      window.removeEventListener("pointerdown", out, true);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", onclose);
    };
  });
</script>

<div class="menu-scrim" role="presentation" onclick={(e) => { e.stopPropagation(); onclose(); }} onpointerdown={(e) => e.stopPropagation()} ondblclick={(e) => e.stopPropagation()} oncontextmenu={(e) => { e.preventDefault(); e.stopPropagation(); onclose(); }}></div>
<div bind:this={el} class="menu" role="menu" tabindex="-1" aria-label={label} style:left="{pos.left}px" style:top="{pos.top}px" style:max-height={pos.max ? `${pos.max}px` : undefined}
  onpointerdown={(e) => e.stopPropagation()} onclick={(e) => e.stopPropagation()} ondblclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()} oncontextmenu={(e) => e.preventDefault()}>
  {@render children()}
</div>

<style>
  .menu-scrim { position: fixed; inset: 0; z-index: calc(var(--z-menu) - 1); }
  .menu { position: fixed; z-index: var(--z-menu); min-width: 210px; max-width: calc(100vw - 16px); padding: 6px; border-radius: var(--radius-l); background: var(--pop); box-shadow: var(--shadow-pop); display: flex; flex-direction: column; overflow-y: auto; overscroll-behavior: contain; font-size: 14px; line-height: normal; font-weight: 400; color: var(--text); text-align: left; cursor: default; }
  .menu:focus { outline: none; }
  :global(.app.phone) .menu { font-size: 17px; }
</style>
