<script lang="ts">
  /** Kolorowe kółko listy z ikoną listy albo emoji  */
  let { color, icon, size = 20 }: { color: string; icon: string; size?: number } = $props();
</script>

<span class="badge" style:width="{size}px" style:height="{size}px" style:background={color} style:font-size="{Math.round(size * 0.55)}px">
  {#if icon === "list" || !icon}
    <svg width={Math.round(size * 0.6)} height={Math.round(size * 0.6)} viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M10 7h8M10 12h8M10 17h8M6 7h.01M6 12h.01M6 17h.01" /></svg>
  {:else}
    {icon}
  {/if}
</span>
