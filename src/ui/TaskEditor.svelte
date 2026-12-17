<script lang="ts">
  import { onMount, untrack } from "svelte";
  import type { TaskRef } from "../core/document";
  import type { Priority, Task } from "../core/task";
  import Checkbox from "./Checkbox.svelte";
  import ConfirmSheet from "./ConfirmSheet.svelte";
  import Icon from "./Icon.svelte";
  import { addDays } from "../core/dates";
  import { RECURRENCE_OPTIONS, daysLeft } from "./format";
  import { app } from "./store.svelte";

  let { ref, onclose }: { ref: TaskRef; onclose: () => void } = $props();

  // Edycja na kopii; zapis przy zamknięciu karty.
  let draft = $state<Task>(untrack(() => ({ ...ref.task })));
  let area = $state(untrack(() => ref.path));
  let section = $state(untrack(() => ref.section));
  const sections = $derived(app.sections(area));
  let titleInput: HTMLTextAreaElement | undefined = $state();

  /** Pole treści rośnie razem z tekstem (długie zadania). */
  function autosize() {
    if (!titleInput) return;
    titleInput.style.height = "auto";
    titleInput.style.height = `${titleInput.scrollHeight}px`;
  }
  let card: HTMLElement | undefined = $state();

  const PRIORITY_OPTIONS: { value: Priority | undefined; label: string }[] = [
    { value: undefined, label: "–" },
    { value: "🔽", label: "Niski" },
    { value: "🔼", label: "Średni" },
    { value: "⏫", label: "Wysoki" },
    { value: "🔺", label: "Pilny" },
  ];

  const QUICK_DAYS: { label: string; days: number | null }[] = [
    { label: "Dziś", days: 0 },
    { label: "Jutro", days: 1 },
    { label: "Za tydzień", days: 7 },
    { label: "Bez daty", days: null },
  ];

  const changed = () => JSON.stringify(draft) !== JSON.stringify(ref.task) || area !== ref.path || section !== ref.section;
  const clean = (v: string | undefined) => (v ? v : undefined);

  async function close(save = true) {
    if (save && draft.text.trim() && changed()) {
      const next: Task = { ...draft, scheduled: clean(draft.scheduled), due: clean(draft.due), reminder: clean(draft.reminder), recurrence: clean(draft.recurrence) };
      await app.update(ref, next, area, sections.includes(section) ? section : "");
    }
    onclose();
  }

  let confirming = $state(false);
  async function remove() {
    confirming = false;
    await app.remove(ref);
    onclose();
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") { e.preventDefault(); void close(); }
    if (e.key === "Enter" && e.target === titleInput) { e.preventDefault(); void close(); }
  }

  onMount(() => {
    titleInput?.focus();
    autosize();
    const outside = (e: PointerEvent) => {
      if (confirming || !card || card.contains(e.target as Node)) return;
      if ((e.target as Element).closest?.("[role=alertdialog], .backdrop")) return;
      void close();
    };
    setTimeout(() => document.addEventListener("pointerdown", outside), 0);
    return () => document.removeEventListener("pointerdown", outside);
  });
</script>

<div class="card" bind:this={card} role="dialog" aria-label="Edycja zadania" tabindex="-1" onkeydown={onKeydown}>
  <div class="head">
    <Checkbox checked={draft.done} label="Zrobione" onchange={() => (draft.done = !draft.done)} />
    <textarea class="title wrap" rows="1" bind:this={titleInput} bind:value={draft.text} placeholder="Nowe zadanie" aria-label="Treść" oninput={autosize}></textarea>
  </div>

  <div class="quick" role="group" aria-label="Szybki wybór dnia">
    {#each QUICK_DAYS as q (q.label)}
      <button class:on={draft.scheduled === (q.days === null ? undefined : addDays(app.day, q.days))} onclick={() => (draft.scheduled = q.days === null ? undefined : addDays(app.day, q.days))}>{q.label}</button>
    {/each}
  </div>

  <div class="fields">
    <label class="field">
      <span>Kiedy</span>
      <input type="date" bind:value={draft.scheduled} />
    </label>
    <label class="field">
      <span>Termin</span>
      <input type="date" bind:value={draft.due} />
      {#if draft.due}<small class:late={draft.due < app.day}>{daysLeft(draft.due, app.day)}</small>{/if}
    </label>
    <label class="field">
      <span><Icon name="bell" size={14} /> Przypomnienie</span>
      <input type="time" bind:value={draft.reminder} />
    </label>
    <label class="field">
      <span><Icon name="repeat" size={14} /> Powtarzaj</span>
      <select bind:value={draft.recurrence}>
        {#each RECURRENCE_OPTIONS as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
        {#if draft.recurrence && !RECURRENCE_OPTIONS.some((o) => o.value === draft.recurrence)}
          <option value={draft.recurrence}>{draft.recurrence}</option>
        {/if}
      </select>
    </label>
    <label class="field">
      <span>Lista</span>
      <select bind:value={area}>
        {#each app.files as f (f.path)}<option value={f.path}>{app.titles.get(f.path)}</option>{/each}
      </select>
    </label>
    {#if sections.length}
      <label class="field">
        <span>Sekcja</span>
        <select bind:value={section}>
          <option value="">Bez sekcji</option>
          {#each sections as s (s)}<option value={s}>{s}</option>{/each}
        </select>
      </label>
    {/if}
  </div>

  <div class="segmented" role="radiogroup" aria-label="Priorytet">
    {#each PRIORITY_OPTIONS as o (o.label)}
      <button role="radio" aria-checked={draft.priority === o.value} class:on={draft.priority === o.value} onclick={() => (draft.priority = o.value)}>{o.label}</button>
    {/each}
  </div>

  <div class="actions">
    <button class="danger" onclick={() => (confirming = true)}><Icon name="trash" size={16} /> Usuń</button>
    <button class="primary" onclick={() => close()}>Gotowe</button>
  </div>
</div>

{#if confirming}
  <ConfirmSheet title="Usunąć zadanie?" message={draft.text} confirmLabel="Usuń zadanie" onconfirm={remove} oncancel={() => (confirming = false)} />
{/if}

<style>
  .card {
    margin: 6px -14px 10px;
    padding: 12px 14px;
    background: var(--bg-elevated);
    border-radius: 12px;
    box-shadow: var(--shadow-card);
    animation: open 0.22s var(--ease);
  }
  @keyframes open { from { opacity: 0; transform: scale(0.98); } }
  .head { display: flex; align-items: center; gap: 10px; }
  .title { flex: 1; border: 0; outline: 0; background: none; font: inherit; font-weight: 600; font-size: 1.05em; padding: 4px 0; resize: none; overflow: hidden; color: var(--label); line-height: 1.35; }
  .quick { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0 0 26px; }
  .quick button { padding: 4px 11px; border-radius: 99px; background: var(--fill); color: var(--label-2); font-size: 0.82em; min-height: 28px; transition: background 0.15s, color 0.15s; }
  .quick button.on { background: var(--blue); color: white; }
  .fields { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px 14px; margin: 12px 0 10px 26px; }
  .field { min-width: 0; }
  .field input, .field select { width: 100%; min-width: 0; box-sizing: border-box; }
  .field { display: flex; flex-direction: column; gap: 3px; font-size: 0.8em; color: var(--label-2); }
  .field span { display: inline-flex; align-items: center; gap: 4px; }
  .field input, .field select {
    font-size: 1.2em; color: var(--label); background: var(--fill); border: 0; border-radius: 7px; padding: 5px 8px; min-height: 30px;
  }
  small { color: var(--label-2); }
  small.late { color: var(--red); }
  .segmented { display: inline-flex; margin-left: 26px; padding: 2px; background: var(--fill); border-radius: 8px; }
  .segmented button { padding: 4px 12px; border-radius: 6px; font-size: 0.85em; color: var(--label-2); }
  .segmented button.on { background: var(--bg-elevated); color: var(--label); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15); }
  .actions { display: flex; justify-content: space-between; margin-top: 12px; padding-left: 26px; }
  .actions button { display: inline-flex; align-items: center; gap: 5px; padding: 6px 12px; border-radius: 8px; min-height: 32px; }
  .danger { color: var(--red); }
  .primary { background: var(--blue); color: white; font-weight: 600; }
  @media (pointer: coarse) {
    .card { margin: 8px 0; }
    .fields { margin-left: 0; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .quick { margin-left: 0; }
    .quick button { min-height: 36px; padding: 6px 14px; }
    .segmented, .actions { margin-left: 0; padding-left: 0; }
    .actions button { min-height: 44px; }
    .segmented button { min-height: 36px; }
  }
</style>
