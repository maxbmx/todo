<script lang="ts">
  /** Dziesięć kodów odzyskiwania z kopiowaniem i zapisem do pliku. */
  let { codes }: { codes: string[] } = $props();
  let copied = $state(false);
  const text = $derived(`Kody odzyskiwania do Todo\nKażdy działa raz.\n\n${codes.join("\n")}\n`);
  async function copy() {
    await navigator.clipboard.writeText(text).then(() => (copied = true), () => undefined);
  }
  function save() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = "todo-kody-odzyskiwania.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
</script>

<div class="codes" aria-label="Kody odzyskiwania">{#each codes as c (c)}<span>{c}</span>{/each}</div>
<div class="two">
  <button class="btn big" onclick={copy}>{copied ? "Skopiowano" : "Kopiuj"}</button>
  <button class="btn big" onclick={save}>Zapisz plik</button>
</div>

<style>
  .codes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 8px; padding: 18px; border-radius: var(--radius-l); background: var(--card); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 17px; line-height: 24px; text-align: center; user-select: text; -webkit-user-select: text; }
  .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .big { min-height: 44px; font-size: 15px; color: var(--blue); }
</style>
