<script lang="ts">
  import { tick } from "svelte";
  import { dnd } from "../app/dnd.svelte";
  import { reo } from "../app/reo.svelte";
  import { reorderDown } from "../app/reorder";
  import type { Group } from "../app/groups";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";
  import InlineAdd from "./InlineAdd.svelte";
  import SectionMenu from "./SectionMenu.svelte";
  import TaskRow from "./TaskRow.svelte";

  /** Tablica (kanban): kolumny = sekcje. Karty się przeciąga, nowe dodaje na dole kolumny. */
  let { groups, phone = false }: { groups: Group[]; phone?: boolean } = $props();
  const path = $derived(store.currentPath);

  let editingCol = $state<string | null>(null);
  let lastClick = { key: "", at: 0 };
  const cols = $derived(reo.arrange("sections", groups, (g) => (g.section ? g.section : `#${g.key}`)));
  const dragTask = $derived(dnd.drag ? store.task(dnd.drag.id) : undefined);
  /** Licznik kolumny zmienia się już w trakcie przeciągania. */
  function count(g: Group): number {
    const left = g.items.filter((t) => !t.done && !dnd.isDragged(t.id)).length;
    return left + (dnd.isOver(g.key) ? (dnd.drag?.ids ?? []).filter((id) => !store.task(id)?.done).length : 0);
  }
  /** Kolumnę przenosi się za nagłówek albo puste miejsce (na iPhonie po przytrzymaniu). */
  function colDown(e: PointerEvent, g: Group) {
    if (!g.section || !path || (e.target as HTMLElement).closest("button, input, textarea, [data-tid], [role=button]")) return;
    const el = e.currentTarget as HTMLElement;
    const p = path;
    const sec = g.section;
    reorderDown(e, {
      key: sec, axis: "x", el, selector: ".board > [data-sec]", attr: "data-sec",
      hold: e.pointerType === "touch" || phone ? 400 : 0, // dur-hold
      keys: () => store.sectionsOf(p).filter(Boolean),
      fixed: true,
      onLift: () => reo.lift(sec, store.sectionsOf(p).filter(Boolean), el, "x"),
      apply: (order, offset) => reo.set("sections", sec, order, offset),
      overSide: (at, list) => reo.overSide(at, list === p ? null : list),
      dropOnList: (list) => void tick().then(() => store.moveSection(p, sec, list)), // po tick sekcja jest już na swoim miejscu
      commit: (order) => void store.reorderSections(p, order),
    });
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
    {#if lifted}<div class="hole" data-sec={g.section} style:height="{reo.box?.height}px"></div>{/if}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <section class="col" class:loose={!g.section} class:over={dnd.isOver(g.key)} class:lifted data-drop={g.key} data-sec={lifted ? undefined : g.section || undefined} onpointerdown={(e) => colDown(e, g)}
      style={lifted ? reo.style("x") : undefined}>
      <h2>
        {#if editingCol === g.section && g.section}
          <input use:focus class="col-input" aria-label="Nazwa sekcji" autocomplete="off" value={g.section}
            onblur={(e) => renameCol(g.section ?? "", (e.target as HTMLInputElement).value)}
            onkeydown={(e) => { const el = e.target as HTMLInputElement; if (e.key === "Enter") el.blur(); if (e.key === "Escape") { el.value = g.section ?? ""; el.blur(); } }} />
        {:else}
          <span class="name ellipsis" role="presentation" title={g.section ? "Kliknij dwa razy, aby zmienić nazwę" : undefined} onclick={() => colClick(g.section ?? "")} ondblclick={() => g.section && (editingCol = g.section)}>{g.section || "Bez sekcji"}</span>
        {/if}
        <span class="count">{count(g) || ""}</span>
        {#if path && g.section && editingCol !== g.section}<SectionMenu {path} section={g.section} />{/if}
      </h2>
      {#each g.items as t (t.id)}
        <TaskRow {t} card {phone} />
      {/each}
      {#if dnd.slotEnd(g.key, g.items.map((t) => t.id))}<div class="slot onboard" style:height="{dnd.drag?.h ?? 40}px"><span class="slot-check"></span><span class="ellipsis">{dragTask?.title}</span></div>{/if}
      {#if store.inline === g.key}
        <div data-flip="inline"><InlineAdd card {phone} /></div>
      {:else}
        <button class="add" data-flip="add:{g.key}" onclick={() => store.openInline(g.section ?? "")}><Icon name="plus" size={16} />Dodaj zadanie</button>
      {/if}
    </section>
  {/each}
  {#if path}
    <button class="btn dashed newcol" onclick={() => path && store.addSection(path)}>+ Nowa sekcja</button>
  {/if}
</div>

<style>
  .board { display: grid; grid-auto-flow: column; grid-auto-columns: var(--col-w); overflow-x: auto; gap: 16px; padding-bottom: 8px; align-items: start; scroll-snap-type: x proximity; }
  .board.dragging { scroll-snap-type: none; }
  .col { position: relative; min-width: 0; border-radius: var(--radius-l); padding: 8px; display: flex; flex-direction: column; gap: 8px; background: var(--side); transition: box-shadow var(--dur-anim); }
  /* Kolumna docelowa: niebieska obwódka. */
  /* Zadania bez sekcji: bez tła kolumny – karty leżą wprost na tablicy, sekcje pozostają „pudełkami”. */
  .col.loose { background: none; }
  .col.loose .name { color: var(--text-muted); }
  .col.over { box-shadow: inset 0 0 0 var(--stroke-target) var(--accent); }
  /* DND-09: uniesiona kolumna w warstwie nad aplikacją; jej miejsce w tablicy trzyma .hole. */
  .col.lifted { position: fixed; pointer-events: none; z-index: var(--z-drag); box-shadow: var(--shadow-lift); opacity: var(--drag-opacity); transition: none; cursor: grabbing; rotate: 2.5deg; animation: coltilt var(--dur-anim) var(--ease); }
  @keyframes coltilt { from { rotate: 0deg; } }
  h2 { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 28px; margin: 0 0 0 4px; font-size: 18px; line-height: 24px; font-weight: 600; }
  .name { flex: 1; min-width: 0; cursor: grab; }
  .count { flex: none; font-size: 14px; color: var(--muted); font-weight: 400; }
  .col-input { flex: 1; min-width: 0; margin: 0; padding: 0; height: 24px; font: inherit; font-weight: 600; background: none; }
  .add { display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 0 8px; border-radius: var(--radius-m); color: var(--blue); font-weight: 500; font-size: 13px; text-align: left; }
  @media (hover: hover) { .add:hover { background: var(--bg-hover); } }
  .newcol { min-height: 44px; border-radius: var(--radius-l); }
  .phone { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; margin: 8px -16px 0; padding: 0 16px 12px; }
  .phone .col { flex: 0 0 var(--col-w-phone); scroll-snap-align: start; }
  .phone.dragging { scroll-snap-type: none; }
  .phone .hole { flex: 0 0 var(--col-w-phone); }
  .phone .newcol { flex: 0 0 160px; min-height: 52px; }
  .phone .count { font-size: 17px; }
  .phone .add { min-height: 40px; font-size: 15px; }
</style>
