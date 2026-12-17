<script lang="ts">
  import { onMount } from "svelte";
  import { parseQuickAdd } from "../core/quickadd";
  import { RECURRENCE_OPTIONS, shortDate } from "./format";
  import { app } from "./store.svelte";

  let { onclose, onleave, sheet = false, section = "" }: { onclose: () => void; onleave?: (dir: number) => void; sheet?: boolean; section?: string } = $props();

  let value = $state("");
  let input: HTMLTextAreaElement | undefined = $state();
  const preview = $derived(value.trim() ? parseQuickAdd(value, app.day) : null);
  const PRIORITY_LABEL: Record<string, string> = { "🔺": "Pilny", "⏫": "Wysoki", "🔼": "Średni", "🔽": "Niski" };

  async function submit() {
    if (!value.trim()) return onclose();
    // Wklejona lista (kilka linii) = kilka zadań.
    const lines = value.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*+]\s+(?:\[.\]\s*)?|\d+[.)]\s+)/, "").trim()).filter(Boolean);
    for (const line of lines) await app.quickAdd(line, section);
    value = "";
    requestAnimationFrame(autosize); // zostaw pole otwarte – szybkie dopisywanie kolejnych zadań
    input?.focus();
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === "Enter") { e.preventDefault(); void submit(); }
    if (e.key === "Escape") { e.preventDefault(); onclose(); }
    // Strzałki z pustego pola przechodzą do listy zadań.
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !value && onleave) { e.preventDefault(); onleave(e.key === "ArrowDown" ? 1 : -1); }
  }

  /** Pole rośnie razem z tekstem. */
  function autosize() {
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
  }

  onMount(() => input?.focus());
</script>

<div class="entry" class:sheet>
  <div class="field">
    <span class="box" aria-hidden="true"></span>
    <!-- textarea zamiast input: przeglądarka nie podsuwa tu kodów SMS, haseł ani danych z autouzupełniania -->
    <textarea
      class="wrap"
      bind:this={input}
      bind:value
      rows="1"
      onkeydown={onKeydown}
      oninput={autosize}
      onblur={() => !value.trim() && !sheet && onclose()}
      placeholder="Nowe zadanie"
      aria-label="Nowe zadanie"
      enterkeyhint="done"
      autocomplete="off"
      spellcheck="true"
    ></textarea>
  </div>
  {#if section}<p class="target">Sekcja: {section}</p>{/if}
  {#if preview}
    <div class="chips" aria-live="polite">
      {#if preview.task.scheduled}<span>Kiedy: {shortDate(preview.task.scheduled, app.day)}</span>{/if}
      {#if preview.task.due}<span class="due">Termin: {shortDate(preview.task.due, app.day)}</span>{/if}
      {#if preview.task.reminder}<span>⏰ {preview.task.reminder}</span>{/if}
      {#if preview.task.priority}<span>{PRIORITY_LABEL[preview.task.priority]}</span>{/if}
      {#if preview.task.recurrence}<span>{RECURRENCE_OPTIONS.find((o) => o.value === preview.task.recurrence)?.label ?? preview.task.recurrence}</span>{/if}
      {#if preview.area}<span>Lista: {preview.area}</span>{/if}
    </div>
  {:else}
    <p class="hint">np. „Zadzwonić do klienta jutro 9:30 !2 +praca” · „Faktury do piątku co miesiąc”</p>
  {/if}
  {#if sheet}
    <div class="sheet-actions">
      <button onclick={onclose}>Anuluj</button>
      <button class="primary" onclick={submit} disabled={!value.trim()}>Dodaj</button>
    </div>
  {/if}
</div>

<style>
  .entry { margin: 4px -14px 10px; padding: 10px 14px; border-radius: 12px; background: var(--bg-elevated); box-shadow: var(--shadow-card); }
  .field { display: flex; align-items: center; gap: 10px; }
  .box { width: 16px; height: 16px; border-radius: 4px; border: 1.5px solid var(--label-3); flex: none; }
  textarea { flex: 1; border: 0; outline: 0; background: none; font: inherit; font-size: 1.05em; padding: 4px 0; resize: none; overflow: hidden; color: var(--label); line-height: 1.35; box-sizing: border-box; overflow-wrap: anywhere; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 0 26px; }
  .chips span { font-size: 0.8em; padding: 2px 8px; border-radius: 99px; background: var(--fill-selected); color: var(--blue); }
  .chips .due { background: color-mix(in srgb, var(--red) 14%, transparent); color: var(--red); }
  .target { margin: 6px 0 0 26px; font-size: 0.78em; color: var(--label-2); }
  .hint { margin: 6px 0 0 26px; font-size: 0.78em; color: var(--label-3); }
  .sheet { margin: 0; box-shadow: none; padding: 16px 16px calc(16px + env(safe-area-inset-bottom)); border-radius: 14px 14px 0 0; }
  .sheet textarea { font-size: 1.1em; }
  .sheet .box { width: 22px; height: 22px; border-radius: 6px; }
  .sheet-actions { display: flex; justify-content: space-between; margin-top: 14px; }
  .sheet-actions button { min-height: 44px; padding: 0 16px; border-radius: 10px; color: var(--blue); font-size: 1em; }
  .sheet-actions .primary { background: var(--blue); color: white; font-weight: 600; }
  .sheet-actions .primary:disabled { opacity: 0.4; }
</style>
