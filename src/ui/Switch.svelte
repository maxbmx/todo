<script lang="ts">
  /** Przełącznik wł. / wył. w ustawieniach. Włączony `accent`, wyłączony `fill-2`; gałka `on-accent`. */
  let { label, checked, onchange }: { label: string; checked: boolean; onchange: (on: boolean) => void } = $props();
</script>

<button class={["switch", { on: checked }]} role="switch" aria-checked={checked} aria-label={label} onclick={() => onchange(!checked)}><span class="knob"></span></button>

<style>
  .switch { flex: none; width: 40px; height: 24px; padding: 2px; border-radius: var(--radius-full); background: var(--fill-2); transition: background var(--dur-anim); }
  .switch.on { background: var(--accent); }
  .knob { display: block; width: 20px; height: 20px; border-radius: 50%; background: var(--on-accent); transition: transform var(--dur-anim) var(--ease); }
  .switch.on .knob { transform: translateX(16px); }
</style>
