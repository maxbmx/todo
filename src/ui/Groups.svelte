<script lang="ts">
  import { dnd } from "../app/dnd.svelte";
  import { reo } from "../app/reo.svelte";
  import { reorderDown } from "../app/reorder";
  import type { Group } from "../app/groups";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";
  import InlineAdd from "./InlineAdd.svelte";
  import Menu from "./Menu.svelte";
  import MenuItem from "./MenuItem.svelte";
  import MoreIcon from "./MoreIcon.svelte";
  import TaskRow from "./TaskRow.svelte";

  /** Widok listy: grupy (sekcje, dni, Zaległe) z zadaniami. */
  let { groups, phone = false }: { groups: Group[]; phone?: boolean } = $props();
  // Nazwa listy pod tytułem tylko w wynikach wyszukiwania; w koszu nie (lista mogła już nie istnieć w plikach).
  const showList = $derived(store.view === "search");
  const path = $derived(store.currentPath);
  const shown = $derived(reo.arrange("sections", groups, (g) => (g.kind === "section" ? (g.section ?? "") : `#${g.key}`)));
  /** Otwarte menu sekcji: klucz grupy i przycisk, przy którym stoi. */
  let secMenu = $state<{ key: string; anchor: HTMLElement } | null>(null);
  /** Sekcję przenosi się za nagłówek (kliknięcie w nazwę dalej ją edytuje). */
  function secDown(e: PointerEvent, g: Group) {
    if (g.kind !== "section" || !g.section || !path || (e.target as HTMLElement).closest("button")) return;
    if (e.target === document.activeElement) return; // pole z fokusem: ruch myszą zaznacza tekst nazwy
    const el = (e.currentTarget as HTMLElement).closest<HTMLElement>("section");
    if (!el) return;
    const p = path;
    const sec = g.section;
    reorderDown(e, {
      key: sec, axis: "y", el, selector: "main > [data-sec]", attr: "data-sec",
      hold: e.pointerType === "touch" || phone ? 400 : 0, // dur-hold
      keys: () => store.sectionsOf(p).filter(Boolean),
      fixed: true,
      onLift: () => reo.lift(sec, store.sectionsOf(p).filter(Boolean), el, "y"),
      apply: (order, offset) => reo.set("sections", sec, order, offset),
      commit: (order) => void store.reorderSections(p, order),
    });
  }

  async function rename(g: Group, value: string) {
    if (path && g.section && value.trim() && value.trim() !== g.section) await store.renameSection(path, g.section, value);
  }
  const addIn = (g: Group) => store.openInline(g.section ?? "");
  /** Nowa sekcja: zaznacza nazwę, żeby od razu wpisać własną. */
  function fresh(el: HTMLInputElement, name: string) {
    const n = store.newSection;
    if (n && n.name === name && n.path === path) {
      store.newSection = null;
      queueMicrotask(() => {
        el.focus();
        el.select();
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    }
  }
</script>

{#each shown as g (g.key)}
  {@const lifted = g.kind === "section" && reo.isDragged("sections", g.section ?? "")}
  {#if lifted}<div class="hole" data-sec={g.section} style:height="{reo.box?.height}px"></div>{/if}
  <section class="group" class:over={dnd.isOver(g.key)} class:lifted data-drop={g.key} data-sec={g.kind === "section" && !lifted ? g.section : undefined}
    style={lifted ? reo.style("y") : undefined}>
    {#if g.kind === "section"}
      <h2 class="hdr sec" onpointerdown={(e) => secDown(e, g)}>
        <input use:fresh={g.section ?? ""} class="edit grow" aria-label="Nazwa sekcji" autocomplete="off" value={g.title} title="Kliknij, aby zmienić nazwę, przeciągnij, aby przenieść"
          onblur={(e) => rename(g, (e.target as HTMLInputElement).value)}
          onkeydown={(e) => { const el = e.target as HTMLInputElement; if (e.key === "Enter") el.blur(); if (e.key === "Escape") { el.value = g.title; el.blur(); } }} />
        <button class="ibtn plain" aria-label="Więcej: {g.title}" title="Więcej" aria-haspopup="menu" aria-expanded={secMenu?.key === g.key} onclick={(e) => (secMenu = secMenu?.key === g.key ? null : { key: g.key, anchor: e.currentTarget })}><MoreIcon /></button>
      </h2>
      {#if secMenu?.key === g.key}
        <Menu anchor={secMenu.anchor} label="Menu sekcji {g.title}" onclose={() => (secMenu = null)}>
          <MenuItem onclick={() => { secMenu = null; addIn(g); }}>Dodaj zadanie</MenuItem>
          <hr />
          <MenuItem danger onclick={() => { secMenu = null; if (path) void store.removeSection(path, g.section ?? ""); }}>Usuń sekcję</MenuItem>
        </Menu>
      {/if}
    {/if}
    {#each g.items as t (t.id)}
      <TaskRow {t} {phone} {showList} />
    {/each}
    {#if store.inline === g.key}<InlineAdd {phone} />{/if}
    {#if dnd.slotEnd(g.key, g.items.map((t) => t.id))}<div class="slot" style:height="{dnd.drag?.h ?? 32}px"><span class="slot-check"></span><span class="ellipsis">{store.task(dnd.drag?.id ?? null)?.title}</span></div>{/if}
  </section>
{/each}

<style>
  .group { position: relative; margin: 0 -8px 8px; padding: 0 8px 4px; border-radius: var(--radius-m); transition: box-shadow var(--dur-anim); }
  /* Ramka celu jako warstwa nad wierszami (wiersze mają własne tło i warstwę, które zasłaniały obwódkę). */
  :global(.phone) .group.over::after { inset: 0 -8px; }
  .group.over::after { content: ""; position: absolute; inset: 0; border: var(--stroke-target) solid var(--accent); border-radius: inherit; pointer-events: none; z-index: calc(var(--z-raised) + 1); }
  /* DND-09: uniesiona sekcja leży w warstwie nad aplikacją, a jej miejsce trzyma .hole (z marginesem nagłówka, który w sekcji wychodzi na zewnątrz). */
  .hole { margin: 16px -8px 8px; }
  :global(.phone) .hole { margin: 16px 0 0; }
  .group.lifted h2 { margin-top: 0; }
  .group.lifted { position: fixed; z-index: var(--z-drag); margin: 0; background: var(--card); box-shadow: var(--shadow-lift); transition: none; cursor: grabbing; }
  h2 { position: relative; display: flex; align-items: center; gap: 4px; margin: 16px 0 4px; padding-bottom: 4px; font-size: 18px; line-height: 24px; font-weight: 600; color: var(--text); }
  .hdr.sec { cursor: grab; }
  .grow { flex: 1; min-width: 0; }
  .sec input { font-weight: 600; }
  :global(.phone) .group { margin: 0; padding: 0; }
</style>
