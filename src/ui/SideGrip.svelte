<script lang="ts">
  import { clampSide, SIDE } from "../app/model";
  import { store } from "../app/store.svelte";

  /** SET-04: uchwyt szerokości paska bocznego na jego prawej krawędzi (poza przewijanym obszarem). Dwuklik przywraca domyślną. */
  const shown = $derived(!store.settings.sidebarHidden || store.sbPeek);
  const width = $derived(clampSide(store.settings.sidebarWidth, typeof window === "undefined" ? 1280 : window.innerWidth));
  let from: { x: number; w: number } | null = null;

  function down(e: PointerEvent) {
    if (e.button) return;
    e.preventDefault();
    from = { x: e.clientX, w: width };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (from) store.sideWidth(from.w + e.clientX - from.x, false);
  }
  function up() {
    if (!from) return;
    from = null;
    store.sideWidth(width, true);
  }
  function key(e: KeyboardEvent) {
    const d = e.key === "ArrowRight" ? 16 : e.key === "ArrowLeft" ? -16 : 0;
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    store.sideWidth(width + d, true);
  }
</script>

{#if shown}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div class="grip" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Szerokość paska bocznego" aria-valuemin={SIDE.min} aria-valuemax={SIDE.max} aria-valuenow={width} title="Przeciągnij, aby zmienić szerokość; dwuklik przywraca domyślną"
    onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} ondblclick={() => store.sideWidth(SIDE.base, true)} onkeydown={key}></div>
{/if}

<style>
  .grip { position: absolute; top: 0; bottom: 0; left: calc(var(--side-w) - 4px); width: 8px; z-index: calc(var(--z-bar) + 1); cursor: col-resize; touch-action: none; }
  .grip:focus-visible { outline-offset: -2px; }
</style>
