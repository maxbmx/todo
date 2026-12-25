<script lang="ts">
  import { store } from "../app/store.svelte";

  /** Nowa lista w miejscu (jak nowe zadanie): wpisz nazwę, Enter albo kliknięcie obok tworzy listę, Esc anuluje. */
  let { phone = false }: { phone?: boolean } = $props();
  let skip = false;
  const focus = (el: HTMLInputElement) => {
    queueMicrotask(() => {
      el.focus();
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  };
</script>

<div class={["row", { phone }]} data-newlist>
  <span class="dash" aria-hidden="true"></span>
  <input {@attach focus} aria-label="Nazwa nowej listy" autocomplete="off" enterkeyhint="done" placeholder="Nowa lista"
    onblur={(e) => { if (skip) skip = false; else void store.quickList((e.target as HTMLInputElement).value); }}
    onkeydown={(e) => {
      const el = e.target as HTMLInputElement;
      if (e.key === "Enter") { e.preventDefault(); skip = true; void store.quickList(el.value); }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); skip = true; store.newList = false; }
    }} />
</div>

<style>
  .row { display: flex; align-items: center; gap: 8px; min-height: 28px; padding: 4px 8px; border-radius: var(--radius-m); }
  .dash { flex: none; box-sizing: border-box; width: 20px; height: 20px; border-radius: 50%; border: var(--stroke) dashed var(--accent); }
  input { flex: 1; width: 0; min-width: 0; height: 20px; outline: none; }
  .phone { min-height: 56px; margin: 0 -8px; padding: 0 8px; font-size: 17px; }
  .phone .dash { width: 32px; height: 32px; }
  .phone input { height: 24px; }
</style>
