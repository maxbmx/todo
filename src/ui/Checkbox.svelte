<script lang="ts">
  let { checked, label, onchange }: { checked: boolean; label: string; onchange: () => void } = $props();
</script>

<button class="box" class:checked role="checkbox" aria-checked={checked} aria-label={label} onclick={(e) => { e.stopPropagation(); onchange(); }}>
  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.5l2.6 2.6L12 5.5" /></svg>
</button>

<style>
  .box {
    position: relative;
    flex: none;
    width: 16px;
    height: 16px;
    border-radius: 4px;
    border: 1.5px solid var(--label-3);
    display: grid;
    place-items: center;
    transition: background 0.15s var(--ease), border-color 0.15s var(--ease), transform 0.15s var(--ease);
  }
  /* Większy obszar dotyku niż sama ikona. */
  .box::before { content: ""; position: absolute; inset: -12px; }
  .box:active { transform: scale(0.88); }
  svg { width: 12px; height: 12px; fill: none; stroke: white; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; opacity: 0; }
  .checked { background: var(--blue); border-color: var(--blue); }
  .checked svg { opacity: 1; }
  @media (pointer: coarse) {
    .box { width: 22px; height: 22px; border-radius: 6px; }
    svg { width: 16px; height: 16px; }
  }
</style>
