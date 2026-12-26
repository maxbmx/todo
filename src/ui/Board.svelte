<script lang="ts">
  import { untrack } from "svelte";
  import { dnd } from "../app/dnd.svelte";
  import { reo } from "../app/reo.svelte";
  import { reorderDown } from "../app/reorder";
  import type { Group } from "../app/groups";
  import { openCount } from "../app/model";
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
  /** Licznik kolumny (z podzadaniami) zmienia się już w trakcie przeciągania, gdy widać miejsce upuszczenia. */
  function count(g: Group): number {
    const all = openCount(g.items);
    const { drop, list, trash } = dnd.target;
    if (!dnd.drag || !(drop || list || trash)) return all;
    const moved = dnd.drag.ids.map((id) => store.task(id)).filter((t) => !!t);
    const here = moved.filter((t) => g.items.some((x) => x.id === t.id || x.id === t.parent));
    const into = drop === g.key || g.items.some((t) => drop === `sub:${t.id}`);
    return all - openCount(here) + (into ? openCount(moved) : 0);
  }
  /** Kolumnę przenosi się za nagłówek albo puste miejsce (na iPhonie po przytrzymaniu). */
  function colDown(e: PointerEvent, g: Group) {
    if (!g.section || !path || (e.target as HTMLElement).closest("button, input, textarea, [data-tid], [role=button]")) return;
    const el = e.currentTarget as HTMLElement;
    const p = path;
    const sec = g.section;
    reorderDown(e, {
      kind: "sections", key: sec, axis: "x", el, selector: ".board > [data-sec]", attr: "data-sec",
      hold: e.pointerType === "touch" || phone ? 400 : 0, // dur-hold
      keys: () => store.sectionsOf(p).filter(Boolean),
      ownList: p,
      dropOnList: (list) => void store.moveSection(p, sec, list),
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
  const focus = (el: HTMLInputElement) => untrack(() => {
    el.focus();
    el.select();
  });
</script>

<div class={["board", { phone, dragging: !!dnd.drag }]}>
  {#each groups as g (g.key)}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <section class={["col", { loose: !g.section, dragged: !!g.section && reo.isDragged("sections", g.section) }]} data-drop={g.key} data-sec={g.section || undefined} onpointerdown={(e) => colDown(e, g)}>
      <h2>
        {#if editingCol === g.section && g.section}
          <input {@attach focus} class="col-input" aria-label="Nazwa sekcji" autocomplete="off" value={g.section}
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
  /* Zadania bez sekcji: bez tła kolumny – karty leżą wprost na tablicy, sekcje pozostają „pudełkami”. */
  .col.loose { background: none; }
  .col.loose .name { color: var(--text-muted); }
  /* S-07: przeciągana sekcja zostaje przygaszona na swoim miejscu. */
  .col.dragged { opacity: 0.4; }
  h2 { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 28px; margin: 0 0 0 4px; font-size: 18px; line-height: 24px; font-weight: 600; }
  .name { flex: 1; min-width: 0; cursor: grab; }
  .count { flex: none; font-size: 14px; color: var(--muted); font-weight: 400; }
  .col-input { flex: 1; min-width: 0; margin: 0; padding: 0; height: 24px; font: inherit; font-weight: 600; background: none; }
  .add { display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 0 8px; border-radius: var(--radius-m); color: var(--blue); font-weight: 500; font-size: 13px; text-align: left; }
  @media (hover: hover) { .add:hover { background: var(--bg-hover); } }
  .newcol { min-height: 44px; border-radius: var(--radius-l); }
  .phone { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding: 0 16px; margin: 8px -16px 0; padding: 0 16px 12px; }
  .phone .col { flex: 0 0 var(--col-w-phone); scroll-snap-align: start; }
  /* Bez tła do marginesu równa się karta, nie niewidoczna ramka kolumny. */
  .phone .col.loose { margin-left: -8px; }
  .phone.dragging { scroll-snap-type: none; }
  .phone .newcol { flex: 0 0 160px; scroll-snap-align: end; min-height: 52px; }
  .phone .count { font-size: 17px; }
  .phone .add { min-height: 40px; font-size: 15px; }
</style>
