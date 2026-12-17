<script lang="ts">
  import { dateInfo, shortTime } from "../app/model";
  import { store } from "../app/store.svelte";
  import Badge from "./Badge.svelte";
  import DatePicker from "./DatePicker.svelte";
  import Icon from "./Icon.svelte";

  /** Nowe zadanie: kółko, tytuł, notatki, tagi i przyciski daty, tagu i listy. */
  let { phone = false }: { phone?: boolean } = $props();
  const c = $derived(store.composer!);
  let menu = $state<"date" | "list" | null>(null);
  let titleEl = $state<HTMLTextAreaElement | null>(null);

  $effect(() => {
    titleEl?.focus();
  });

  const dateLabel = $derived(c.date ? `${dateInfo(c.date, store.day).label}${c.time ? `, ${shortTime(c.time)}` : ""}` : "Data i godzina");
  const listName = $derived(store.listOf(c.list)?.name ?? "Inbox");
  const target = $derived(store.listOf(c.list) ?? store.lists.find((l) => l.inbox));

  async function add(keepOpen: boolean) {
    if (!c.title.trim()) {
      if (!keepOpen) store.composer = null;
      return;
    }
    const snapshot = { ...c };
    store.composer = keepOpen ? { ...c, title: "", notes: "", tags: "" } : null;
    menu = null;
    await store.addTasks(snapshot);
    if (keepOpen) titleEl?.focus();
  }
  function key(e: KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void add(!phone);
    }
    if (e.key === "Escape") store.composer = null;
  }
  const autosize = (el: HTMLTextAreaElement) => {
    const fit = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    el.addEventListener("input", fit);
    return { destroy: () => el.removeEventListener("input", fit) };
  };
</script>

{#if phone}
  <div class="overlay-bg" role="presentation" onclick={() => (store.composer = null)}></div>
{/if}
<div class={phone ? "sheet composer phone-sheet" : "composer card-pop"} role="group" aria-label="Nowe zadanie">
  {#if phone}
    <div class="bar">
      <button class="btn" onclick={() => (store.composer = null)}>Anuluj</button>
      <strong>Nowe zadanie</strong>
      <button class="btn primary" disabled={!c.title.trim()} onclick={() => add(false)}>Dodaj</button>
    </div>
  {/if}
  <div class="body">
    <span class="check" aria-hidden="true"></span>
    <div class="fields">
      <textarea bind:this={titleEl} use:autosize rows="1" class="title" aria-label="Tytuł zadania" autocomplete="off" placeholder="Nowe zadanie" bind:value={c.title} onkeydown={key}></textarea>
      <textarea use:autosize rows="1" class="notes" aria-label="Notatki" placeholder="Notatki" bind:value={c.notes}></textarea>
      <input class="tags" aria-label="Tagi" autocomplete="off" placeholder="Dodaj tagi" bind:value={c.tags} onkeydown={key} />
      <div class="chipwrap">
      <div class="chips">
        <button type="button" class="chip" class:on={!!c.date} onclick={() => (menu = menu === "date" ? null : "date")}><Icon name="cal" size={14} width={2} />{dateLabel}</button>
        <button type="button" class="chip" aria-label="Dodaj tag" onclick={() => (c.tags = c.tags ? `${c.tags.replace(/\s*$/, "")} #` : "#")}>#</button>
        <button type="button" class="chip" onclick={() => (menu = menu === "list" ? null : "list")}>
          {#if target}<Badge color={target.color} icon={target.icon} size={14} />{/if}{listName}
        </button>
      </div>
      {#if menu === "date"}
        <div class="pop">
          <DatePicker date={c.date} time={c.time} onDate={(d) => (c.date = d)} onTime={(t) => (c.time = t)} />
          <button class="btn link" onclick={() => (menu = null)}>Gotowe</button>
        </div>
      {:else if menu === "list"}
        <div class="pop list">
          {#each store.lists as l (l.path)}
            <button class="row-btn" onclick={() => { c.list = l.path; c.section = ""; menu = null; }}>
              <Badge color={l.color} icon={l.icon} size={18} /><span>{l.name}</span>{#if l.path === c.list}<Icon name="check" size={14} />{/if}
            </button>
          {/each}
        </div>
      {/if}
      </div>
      {#if c.section}<span class="muted small">Sekcja: {c.section}</span>{/if}
    </div>
    {#if !phone}
      <div class="actions">
        <button class="btn primary" onclick={() => add(true)}>Dodaj</button>
        <button class="btn" onclick={() => (store.composer = null)}>Anuluj</button>
      </div>
    {/if}
  </div>
</div>

<style>
  .card-pop { position: relative; z-index: 5; margin: 0 -14px 14px; padding: 12px 14px; border-radius: 12px; background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06), 0 8px 24px rgba(0, 0, 0, 0.1); }
  .body { display: flex; gap: 12px; }
  .fields { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  .title { font-size: 15px; font-weight: 500; line-height: 20px; }
  .notes { color: var(--text-2); font-size: 13px; }
  .tags { color: var(--blue); font-size: 13px; }
  .chips { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 6px; }
  .actions { display: flex; flex-direction: column; gap: 6px; align-items: stretch; }
  .chipwrap { position: relative; }
  .card-pop .pop { position: absolute; top: calc(100% + 6px); left: 0; z-index: 30; }
  .pop { margin-top: 6px; padding: 10px; border-radius: 12px; background: #fff; box-shadow: var(--shadow-pop); display: flex; flex-direction: column; gap: 8px; align-self: flex-start; }
  .pop.list { padding: 6px; min-width: 220px; gap: 0; }
  .row-btn { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 8px; text-align: left; }
  .row-btn span { flex: 1; }
  .row-btn:hover { background: #f5f5f7; }
  .small { font-size: 12px; }
  .phone-sheet { background: #fff; display: flex; flex-direction: column; gap: 10px; }
  .phone-sheet .title { font-size: 18px; line-height: 24px; }
  .phone-sheet .notes, .phone-sheet .tags { font-size: 15px; }
  .phone-sheet .chip { padding: 9px 14px; font-size: 15px; }
  .phone-sheet .pop { box-shadow: none; background: var(--bg-2); align-self: stretch; }
  .bar { display: flex; justify-content: space-between; align-items: center; min-height: 44px; }
  .bar strong { font-size: 17px; }
  .overlay-bg { position: fixed; inset: 0; z-index: 40; background: rgba(0, 0, 0, 0.25); }
</style>
