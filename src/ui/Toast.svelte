<script lang="ts">
  import { fly } from "svelte/transition";
  import { prefersReducedMotion } from "./gestures";
  import { app } from "./store.svelte";
</script>

{#if app.undo}
  <div class="toast" role="status" transition:fly={{ y: 24, duration: prefersReducedMotion() ? 0 : 240 }}>
    <span>{app.undo.label}</span>
    <button onclick={() => app.runUndo()}>Cofnij</button>
  </div>
{/if}

<style>
  .toast {
    position: fixed; z-index: 30; left: 50%; bottom: calc(96px + env(safe-area-inset-bottom)); translate: -50% 0;
    display: flex; align-items: center; gap: 16px; padding: 10px 10px 10px 18px; border-radius: 14px;
    background: color-mix(in srgb, var(--label) 88%, transparent); color: var(--bg);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); box-shadow: var(--shadow-card); font-size: 0.92em;
  }
  button { color: var(--yellow); font-weight: 600; padding: 6px 10px; min-height: 36px; border-radius: 8px; }
  @media (min-width: 701px) { .toast { bottom: 24px; } }
</style>
