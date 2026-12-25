<script lang="ts">
  import { LIST_COLORS, LIST_ICON, LIST_ICON_NAMES, colorName, iconKey, type UiList } from "../app/model";
  import { store } from "../app/store.svelte";

  /** Okienko z kolorem i ikoną listy (po dwukliku w jej ikonę). */
  let { l, onclose }: { l: UiList; onclose: () => void } = $props();
  // Zamyka stuknięcie gdziekolwiek poza okienkiem i Esc (jak każde menu w aplikacji).
  $effect(() => {
    const out = (e: Event) => {
      const el = e.target as Element | null;
      if (!el?.closest(".look")) onclose();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onclose();
    const t = setTimeout(() => window.addEventListener("pointerdown", out, true), 0);
    window.addEventListener("keydown", esc, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pointerdown", out, true);
      window.removeEventListener("keydown", esc, true);
    };
  });
</script>

<div class="scrim" role="presentation" onclick={onclose}></div>
<div class="look" role="dialog" aria-label="Kolor i ikona listy">
  <div class="grid">
    {#each LIST_COLORS as c (c)}
      <button class={["sw", { on: l.color === c }]} aria-label="Kolor: {colorName(c)}" title={colorName(c)} style:background={c} onclick={() => store.setLook(l.path, { color: c })}></button>
    {/each}
  </div>
  <div class="sep"></div>
  <div class="grid">
    {#each LIST_ICON_NAMES as [k, label] (k)}
      <button class={["ic", { on: iconKey(l.icon) === k }]} aria-label={label} title={label} style:background={iconKey(l.icon) === k ? l.color : undefined} onclick={() => store.setLook(l.path, { icon: k })}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={LIST_ICON[k]} /></svg>
      </button>
    {/each}
  </div>
</div>

<style>
  .scrim { position: fixed; inset: 0; z-index: var(--z-menu); }
  .look { position: absolute; left: 0; top: calc(100% + 4px); z-index: calc(var(--z-menu) + 1); padding: 8px; border-radius: var(--radius-m); background: var(--card); box-shadow: var(--shadow-pop); display: flex; flex-direction: column; gap: 8px; }
  .grid { display: grid; grid-template-columns: repeat(4, 28px); gap: 8px; }
  .sep { height: 0.5px; background: var(--sep); }
  .sw, .ic { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; }
  .sw.on { box-shadow: 0 0 0 2px var(--pop), 0 0 0 4px var(--circle); }
  .ic { background: var(--fill); color: var(--text-2); }
  .ic.on { color: var(--on-accent); }
</style>
