<script lang="ts">
  import { store } from "../app/store.svelte";
  import { SEARCH_HINT } from "./texts";
  import Icon from "./Icon.svelte";

  /** Wyszukiwanie na Macu/Windows (⌘K, /): okno na środku, strzałki wybierają, Enter otwiera, Esc zamyka. */
  const hits = $derived(store.sqHits);
  const sel = $derived(Math.min(store.sqi, Math.max(0, hits.length - 1)));

  function key(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      return store.closeSearch();
    }
    if (e.key === "ArrowDown" && hits.length) {
      e.preventDefault();
      store.sqi = Math.min(hits.length - 1, sel + 1);
      return;
    }
    if (e.key === "ArrowUp" && hits.length) {
      e.preventDefault();
      store.sqi = Math.max(0, sel - 1);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      store.openHit(hits[sel]);
    }
  }
</script>

<div class="overlay top" role="presentation" onclick={(e) => e.target === e.currentTarget && store.closeSearch()}>
  <div class="box" role="dialog" aria-label="Szukaj">
    <label class="field">
      <Icon name="search" size={20} />
      <input data-search-input aria-label="Szukaj zadań" placeholder="Szukaj zadań" autocomplete="off" value={store.sq} oninput={(e) => { store.sq = (e.target as HTMLInputElement).value; store.sqi = 0; }} onkeydown={key} />
      <kbd>esc</kbd>
    </label>
    <div class="results">
      {#each hits as t, i (t.id)}
        <button class={["hit", { on: i === sel }]} onclick={() => store.openHit(t)} onpointermove={() => i !== store.sqi && (store.sqi = i)}>
          <span class={["circle", { done: t.done }]}></span>
          <span class="t ellipsis">{t.title}</span>
          <span class="l">{store.listOf(t.path)?.name ?? "Inbox"}</span>
        </button>
      {/each}
      {#if !hits.length}<p class="none">{store.sq.trim() ? "Brak wyników." : SEARCH_HINT}</p>{/if}
    </div>
  </div>
</div>

<style>
  .top { display: flex; align-items: flex-start; justify-content: center; padding-top: 120px; }
  .box { width: 560px; max-width: calc(100% - 40px); background: var(--card); border-radius: var(--radius-l); box-shadow: var(--shadow-dlg); overflow: hidden; }
  .field { display: flex; align-items: center; gap: 8px; padding: 16px; color: var(--muted); box-shadow: inset 0 -0.5px 0 var(--sep); }
  .field input { flex: 1; min-width: 0; font-size: 16px; line-height: 20px; color: var(--text); outline: none; }
  kbd { font: 500 11px/1 -apple-system, system-ui, sans-serif; padding: 4px; border-radius: var(--radius-s); background: var(--fill); color: var(--muted); }
  .results { max-height: 360px; overflow-y: auto; padding: 8px; }
  .hit { display: flex; align-items: center; gap: 8px; width: 100%; padding: 8px; border-radius: var(--radius-s); font-size: 14px; line-height: 20px; text-align: left; }
  .hit.on { background: var(--bg-selected); }
  .circle { flex: none; box-sizing: border-box; width: 16px; height: 16px; border-radius: 50%; border: var(--stroke) solid var(--circle); }
  .circle.done { background: var(--success); border-color: var(--success); }
  .t { flex: 1; min-width: 0; }
  .l { font-size: 12px; line-height: 16px; color: var(--muted); }
  .none { margin: 0; padding: 16px 8px; text-align: center; color: var(--faint); font-size: 13px; line-height: 16px; }
</style>
