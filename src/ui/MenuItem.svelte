<script lang="ts">
  import type { Snippet } from "svelte";

  /** Pozycja menu; `danger` = akcja niszcząca (tekst `red`). */
  let { onclick, danger = false, children }: { onclick: () => void; danger?: boolean; children: Snippet } = $props();
</script>

<button role="menuitem" tabindex="-1" class={["mi", { danger }]} {onclick}>{@render children()}</button>

<style>
  .mi { flex: none; display: flex; justify-content: space-between; gap: 16px; text-align: left; padding: 8px 10px; border-radius: var(--radius-s); transition: background var(--dur-anim); }
  @media (hover: hover) { .mi:hover { background: var(--bg-hover); } }
  .mi.danger { color: var(--red); }
</style>
