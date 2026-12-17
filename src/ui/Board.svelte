<script lang="ts">
  import { dnd } from "../app/dnd.svelte";
  import type { Group } from "../app/groups";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";
  import TaskRow from "./TaskRow.svelte";

  /** Tablica (kanban): kolumny = sekcje. Karty się przeciąga, nowe dodaje na dole kolumny. */
  let { groups, phone = false }: { groups: Group[]; phone?: boolean } = $props();
  const path = $derived(store.currentPath);

  let adding = $state<string | null>(null);
  let text = $state("");
  let editingCol = $state<string | null>(null);
  let lastClick = { key: "", at: 0 };

  async function submit(sec: string) {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length || !path) return;
    text = "";
    await store.addTasks({ title: lines.join("\n"), notes: "", tags: "", date: "", time: "", list: path, section: sec });
  }
  function colClick(sec: string) {
    if (!sec) return;
    const now = Date.now();
    if (lastClick.key === sec && now - lastClick.at < 450) editingCol = sec;
    lastClick = { key: sec, at: now };
  }
  async function renameCol(from: string, to: string) {
    editingCol = null;
    if (path && to.trim() && to.trim() !== from) await store.renameSection(path, from, to);
  }
  // Nowa sekcja na tablicy: od razu edycja nazwy kolumny.
  $effect(() => {
    const n = store.newSection;
    if (n && n.path === path) {
      editingCol = n.name;
      store.newSection = null;
    }
  });
  const focus = (el: HTMLElement) => {
    el.focus();
    if (el instanceof HTMLInputElement) el.select();
  };
</script>

<div class="board" class:phone class:dragging={!!dnd.drag}>
  {#each groups as g (g.key)}
    <section class="col" class:over={dnd.isOver(g.key)} data-drop={g.key}>
      <h2>
        {#if editingCol === g.section && g.section}
          <input use:focus class="col-input" aria-label="Nazwa sekcji" autocomplete="off" value={g.section}
            onblur={(e) => renameCol(g.section ?? "", (e.target as HTMLInputElement).value)}
            onkeydown={(e) => { const el = e.target as HTMLInputElement; if (e.key === "Enter") el.blur(); if (e.key === "Escape") { el.value = g.section ?? ""; el.blur(); } }} />
        {:else}
          <span class="name" role="presentation" title={g.section ? "Kliknij dwa razy, aby zmienić nazwę" : undefined} onclick={() => colClick(g.section ?? "")} ondblclick={() => g.section && (editingCol = g.section)}>{g.section || "Bez sekcji"}</span>
        {/if}
        <span class="count">{g.items.filter((t) => !t.done).length || ""}</span>
      </h2>
      {#each g.items as t (t.id)}
        <TaskRow {t} card {phone} />
      {/each}
      {#if dnd.slotEnd(g.key, g.items.map((t) => t.id))}<div class="slot" style:height="{dnd.drag?.h ?? 40}px"></div>{/if}
      {#if adding === g.key}
        <div class="inline">
          <!-- svelte-ignore a11y_autofocus -->
          <textarea use:focus rows="2" aria-label="Tytuł nowego zadania" placeholder="Wpisz tytuł zadania" bind:value={text}
            onkeydown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void submit(g.section ?? ""); } if (e.key === "Escape") adding = null; }}></textarea>
          <div class="row-actions">
            <button class="btn primary" disabled={!text.trim()} onclick={() => submit(g.section ?? "")}>Dodaj zadanie</button>
            <button class="ibtn plain" aria-label="Zamknij" onclick={() => (adding = null)}><Icon name="x" size={16} width={2.2} /></button>
          </div>
        </div>
      {:else}
        <button class="btn add" onclick={() => { adding = g.key; text = ""; }}>+ Dodaj zadanie</button>
      {/if}
    </section>
  {/each}
  {#if path}
    <button class="btn dashed newcol" onclick={() => path && store.addSection(path)}>+ Nowa sekcja</button>
  {/if}
</div>

<style>
  .board { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 14px; padding-bottom: 12px; align-items: start; }
  .col { min-width: 0; border-radius: 14px; padding: 10px; display: flex; flex-direction: column; gap: 8px; background: #f2f2f6; transition: background 0.15s; }
  .col.over { background: var(--blue-soft); box-shadow: inset 0 0 0 2px rgba(0, 122, 255, 0.4); }
  h2 { display: flex; justify-content: space-between; align-items: center; margin: 2px 4px; font-size: 13px; }
  .name { cursor: text; }
  .count { color: var(--muted); font-weight: 400; }
  .col-input { flex: 1; min-width: 0; margin: -3px 8px -3px -6px; padding: 2px 6px; border-radius: 6px; font-weight: 600; background: #fff; box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.35); }
  .add { justify-content: flex-start; background: rgba(255, 255, 255, 0.7); font-size: 13px; }
  .inline { display: flex; flex-direction: column; gap: 8px; }
  .inline textarea { padding: 10px 12px; border-radius: 10px; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }
  .row-actions { display: flex; align-items: center; gap: 8px; }
  .row-actions .btn { min-height: 32px; padding: 0 14px; }
  .newcol { min-height: 44px; border-radius: 14px; }
  .phone { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; margin: 8px -16px 0; padding: 0 16px 12px; }
  .phone .col { flex: 0 0 290px; scroll-snap-align: start; }
  .phone.dragging { scroll-snap-type: none; }
  .phone .newcol { flex: 0 0 160px; min-height: 52px; }
  .phone h2 { font-size: 15px; }
  .phone .add { min-height: 40px; font-size: 15px; }
</style>
