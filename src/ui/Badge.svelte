<script lang="ts">
  import { iconKey, LIST_ICON } from "../app/model";

  /** Kolorowe kółko listy z białą ikoną systemową (linia 1 px). */
  let { color, icon, size = 20 }: { color: string; icon: string; size?: number } = $props();
  const glyph = $derived(Math.round(size * 0.6));
</script>

<span class="badge" style:width="{size}px" style:height="{size}px" style:background={color}>
  <svg width={glyph} height={glyph} viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width={24 / glyph} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={LIST_ICON[iconKey(icon)]} /></svg>
</span>
