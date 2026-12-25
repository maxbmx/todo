<script lang="ts">
  import { store } from "../app/store.svelte";

  /**
   * Nowe zadanie w miejscu, jak zwykły wiersz z przerywanym kółkiem (lista i tablica, Mac i iPhone).
   * Enter zapisuje i od razu daje kolejny wiersz, kliknięcie obok zapisuje i zamyka, Esc anuluje.
   */
  let { card = false, phone = false, sub = false }: { card?: boolean; phone?: boolean; sub?: boolean } = $props();
  let text = $state("");
  let skip = false;
</script>

<div class="add" class:card class:phone class:sub>
  <span class="dash" aria-hidden="true"></span>
  <input data-inline-input aria-label={sub ? "Tytuł nowego podzadania" : "Tytuł nowego zadania"} autocomplete="off" enterkeyhint="done" placeholder={sub ? "Nowe podzadanie" : "Nowe zadanie"} bind:value={text}
    onblur={() => { if (skip) { skip = false; return; } const v = text; text = ""; void store.submitInline(v, false); }}
    onkeydown={(e) => {
      if (e.key === "Enter") { e.preventDefault(); const v = text; text = ""; if (v.trim()) void store.submitInline(v, true); else { skip = true; store.inline = null; } }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); skip = true; text = ""; store.inline = null; }
    }} />
</div>

<style>
  .add { display: flex; align-items: center; gap: 10px; min-height: 32px; padding: 6px 10px; margin: 0 -10px; border-radius: var(--radius-m); }
  .dash { flex: none; box-sizing: border-box; width: 20px; height: 20px; border-radius: 50%; border: var(--stroke) dashed var(--accent); }
  input { flex: 1; min-width: 0; height: 20px; outline: none; }
  .card { margin: 0; min-height: 40px; padding: 8px 12px; border-radius: var(--radius-m); background: var(--card); gap: 8px; }
  .phone { margin: 0; padding: 14px 0; gap: 12px; font-size: 17px; border-radius: 0; box-shadow: inset 0 -0.5px 0 var(--sep); }
  .phone .dash { width: 24px; height: 24px; }
  .phone input { height: 24px; }
  .phone.card { padding: 12px; border-radius: var(--radius-m); box-shadow: none; }
  /* Podzadanie na karcie: bez własnej karty, ten sam rząd co pozostałe podzadania. */
  .card.sub { min-height: 28px; padding: 4px 12px 4px 0; background: none; }
  .phone.card.sub { padding: 8px 12px 8px 0; }
</style>
