<script lang="ts">
  import { onMount } from "svelte";

  let {
    title,
    message = "",
    confirmLabel,
    destructive = true,
    onconfirm,
    oncancel,
  }: { title: string; message?: string; confirmLabel: string; destructive?: boolean; onconfirm: () => void; oncancel: () => void } = $props();

  let confirmButton: HTMLButtonElement | undefined = $state();
  onMount(() => confirmButton?.focus());
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && oncancel()} />

<div class="backdrop" role="presentation" onclick={oncancel}></div>
<div class="sheet" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
  <div class="group">
    <div class="head">
      <p id="confirm-title" class="title">{title}</p>
      {#if message}<p class="message">{message}</p>{/if}
    </div>
    <button bind:this={confirmButton} class:destructive onclick={onconfirm}>{confirmLabel}</button>
  </div>
  <button class="cancel" onclick={oncancel}>Anuluj</button>
</div>

<style>
  .backdrop { position: fixed; inset: 0; z-index: 40; background: rgba(0, 0, 0, 0.32); animation: fade 0.2s var(--ease); }
  .sheet {
    position: fixed; z-index: 41; left: 50%; bottom: calc(10px + env(safe-area-inset-bottom)); transform: translateX(-50%);
    width: min(420px, calc(100% - 20px)); display: grid; gap: 8px; animation: rise 0.32s var(--ease);
  }
  .group, .cancel { background: var(--bg-elevated); border-radius: 14px; overflow: hidden; }
  .head { padding: 14px 16px; text-align: center; border-bottom: 0.5px solid var(--separator); }
  .title { margin: 0; font-size: 0.85em; font-weight: 600; color: var(--label-2); }
  .message { margin: 4px 0 0; font-size: 0.8em; color: var(--label-2); }
  button { width: 100%; min-height: 56px; font-size: 1.1em; color: var(--blue); }
  button.destructive { color: var(--red); }
  .cancel { font-weight: 600; }
  button:active { background: var(--fill); }
  @media (min-width: 701px) and (pointer: fine) {
    .sheet { bottom: auto; top: 50%; transform: translate(-50%, -50%); width: 300px; }
    button { min-height: 44px; font-size: 1em; }
  }
  @keyframes fade { from { opacity: 0; } }
  @keyframes rise { from { opacity: 0; transform: translate(-50%, 24px); } }
</style>
