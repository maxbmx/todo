<script lang="ts">
  import { dnd } from "../app/dnd.svelte";
  import { reo } from "../app/reo.svelte";
  import { reorderDown } from "../app/reorder";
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
  const cols = $derived(reo.arrange("sections", groups, (g) => (g.section ? g.section : `#${g.key}`)));
  const dragTask = $derived(dnd.drag ? store.task(dnd.drag.id) : undefined);
  /** Licznik kolumny zmienia się już w trakcie przeciągania, jak w Trello. */
  function count(g: Group): number {
    const left = g.items.filter((t) => !t.done && t.id !== dnd.drag?.id).length;
    return left + (dragTask && !dragTask.done && dnd.isOver(g.key) ? 1 : 0);
  }
  /** Kolumnę przenosi się za nagłówek albo puste miejsce (na iPhonie po przytrzymaniu). */
  function colDown(e: PointerEvent, g: Group) {
    if (!g.section || !path || (e.target as HTMLElement).closest("button, input, textarea, [data-tid], [role=button]")) return;
    const el = e.currentTarget as HTMLElement;
    const p = path;
    const sec = g.section;
    reorderDown(e, {
      key: sec, axis: "x", el, selector: ".col[data-sec]", attr: "data-sec",
      hold: e.pointerType === "touch" || phone ? 300 : 0,
      keys: () => store.sectionsOf(p).filter(Boolean),
      onLift: () => reo.set("sections", sec, store.sectionsOf(p).filter(Boolean), 0),
      apply: (order, offset) => reo.set("sections", sec, order, offset),
      commit: (order) => void store.reorderSections(p, order),
    });
  }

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
  {#each cols as g (g.key)}
    {@const lifted = !!g.section && reo.isDragged("sections", g.section)}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <section class="col" class:over={dnd.isOver(g.key)} class:lifted data-drop={g.key} data-sec={g.section || undefined} onpointerdown={(e) => colDown(e, g)}
      style:transform={lifted ? `translateX(${reo.offset}px) rotate(2deg)` : undefined}>
      <h2>
        {#if editingCol === g.section && g.section}
          <input use:focus class="col-input" aria-label="Nazwa sekcji" autocomplete="off" value={g.section}
            onblur={(e) => renameCol(g.section ?? "", (e.target as HTMLInputElement).value)}
            onkeydown={(e) => { const el = e.target as HTMLInputElement; if (e.key === "Enter") el.blur(); if (e.key === "Escape") { el.value = g.section ?? ""; el.blur(); } }} />
        {:else}
          <span class="name" role="presentation" title={g.section ? "Kliknij dwa razy, aby zmienić nazwę" : undefined} onclick={() => colClick(g.section ?? "")} ondblclick={() => g.section && (editingCol = g.section)}>{g.section || "Bez sekcji"}</span>
        {/if}
        <span class="count">{count(g) || ""}</span>
      </h2>
      {#each g.items as t (t.id)}
        <TaskRow {t} card {phone} />
      {/each}
      {#if dnd.slotEnd(g.key, g.items.map((t) => t.id))}<div class="slot onboard" style:height="{dnd.drag?.h ?? 40}px"><span class="slot-check"></span><span class="ellipsis">{dragTask?.title}</span></div>{/if}
      {#if adding === g.key}
        <!-- Nowe zadanie jak zwykły wiersz: Enter albo kliknięcie obok zapisuje, Esc anuluje. -->
        <div class="inline">
          <span class="dash" aria-hidden="true"></span>
          <input use:focus aria-label="Tytuł nowego zadania" autocomplete="off" enterkeyhint="done" placeholder="Nowe zadanie" bind:value={text}
            onblur={() => { const sec = g.section ?? ""; if (adding === g.key) { adding = null; void submit(sec); } }}
            onkeydown={(e) => { if (e.key === "Enter") { e.preventDefault(); void submit(g.section ?? ""); } if (e.key === "Escape") { e.preventDefault(); text = ""; adding = null; } }} />
        </div>
      {:else}
        <button class="add" onclick={() => { adding = g.key; text = ""; }}><Icon name="plus" size={16} />Dodaj zadanie</button>
      {/if}
    </section>
  {/each}
  {#if path}
    <button class="btn dashed newcol" onclick={() => path && store.addSection(path)}>+ Nowa sekcja</button>
  {/if}
</div>

<style>
  .board { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 14px; padding-bottom: 12px; align-items: start; }
  .col { position: relative; min-width: 0; border-radius: 14px; padding: 8px; display: flex; flex-direction: column; gap: 8px; background: #f2f2f6; transition: box-shadow 0.15s; }
  /* Kolumna docelowa: niebieska obwódka, jak w Trello. */
  .col.over { box-shadow: inset 0 0 0 2px rgba(0, 122, 255, 0.55); }
  .col.lifted { z-index: 3; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.22); transition: none; cursor: grabbing; }
  h2 { display: flex; justify-content: space-between; align-items: center; margin: 2px 4px; font-size: 13px; }
  .name { cursor: text; }
  .count { color: var(--muted); font-weight: 400; }
  .col-input { flex: 1; min-width: 0; margin: -3px 8px -3px -6px; padding: 2px 6px; border-radius: 6px; font-weight: 600; background: #fff; box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.35); }
  .add { display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 0 8px; border-radius: 8px; color: var(--blue); font-weight: 500; font-size: 13px; text-align: left; }
  @media (hover: hover) { .add:hover { background: rgba(120, 120, 128, 0.1); } }
  .inline { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 8px 12px; border-radius: 10px; background: #fff; }
  .inline input { flex: 1; min-width: 0; }
  .dash { flex: none; box-sizing: border-box; width: 20px; height: 20px; border-radius: 50%; border: 1.5px dashed var(--blue); }
  .newcol { min-height: 44px; border-radius: 14px; }
  .phone { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; margin: 8px -16px 0; padding: 0 16px 12px; }
  .phone .col { flex: 0 0 290px; scroll-snap-align: start; }
  .phone.dragging { scroll-snap-type: none; }
  .phone .newcol { flex: 0 0 160px; min-height: 52px; }
  .phone h2 { font-size: 15px; }
  .phone .add { min-height: 40px; font-size: 15px; }
</style>
