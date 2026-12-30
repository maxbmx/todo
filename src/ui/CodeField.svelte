<script lang="ts">
  /** Pole kodu: sześć cyfr (telefon sam podpowiada kod z SMS-a albo e-maila) lub kod odzyskiwania. */
  let { label, value = $bindable(""), bad = false, digits = true, focus = true }: { label: string; value?: string; bad?: boolean; digits?: boolean; focus?: boolean } = $props();
  const start = (el: HTMLInputElement) => { if (focus) el.focus(); };
</script>

<label class="field">{label}
  <input {@attach start} bind:value aria-invalid={bad} class={{ bad, digits }} inputmode={digits ? "numeric" : "text"} autocomplete="one-time-code" autocapitalize={digits ? "off" : "characters"} spellcheck="false" maxlength={digits ? 7 : 12} />
</label>

<style>
  .field { display: flex; flex-direction: column; gap: 6px; font-size: 14px; color: var(--muted); text-align: left; }
  input { width: 100%; height: 56px; padding: 0 14px; border: var(--stroke-target) solid transparent; border-radius: var(--radius-m); background: var(--card); color: var(--text); font-size: 20px; font-weight: 500; text-align: center; letter-spacing: 2px; }
  .digits { font-size: 28px; letter-spacing: 8px; }
  input:focus { border-color: var(--accent); }
  .bad { border-color: var(--red); }
</style>
