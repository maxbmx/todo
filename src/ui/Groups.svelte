<script lang="ts">
  import { dnd } from "../app/dnd.svelte";
  import { reo } from "../app/reo.svelte";
  import { reorderDown } from "../app/reorder";
  import type { Group } from "../app/groups";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";
  import InlineAdd from "./InlineAdd.svelte";
  import TaskRow from "./TaskRow.svelte";

  /** Widok listy: grupy (sekcje, dni, Zaległe) z zadaniami. */
  let { groups, phone = false }: { groups: Group[]; phone?: boolean } = $props();
  // Nazwa listy pod tytułem tylko w wynikach wyszukiwania; w koszu nie (lista mogła już nie istnieć w plikach).
  const showList = $derived(store.view === "search");
  const path = $derived(store.currentPath);
  const shown = $derived(reo.arrange("sections", groups, (g) => (g.kind === "section" ? (g.section ?? "") : `#${g.key}`)));
  let secMenu = $state<string | null>(null);
  // Menu sekcji zamyka stuknięcie gdziekolwiek poza nim i Esc (jak menu listy).
  $effect(() => {
    if (!secMenu) return;
    const out = (e: Event) => {
      const el = e.target as Element | null;
      if (!el?.closest(".secmenu, .hdr.sec .ibtn")) secMenu = null;
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && (secMenu = null);
    window.addEventListener("pointerdown", out, true);
    window.addEventListener("keydown", esc, true);
    return () => {
      window.removeEventListener("pointerdown", out, true);
      window.removeEventListener("keydown", esc, true);
    };
  });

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
    {#if g.kind === "header"}
      <h2 class="hdr" class:danger={g.danger}>{g.title}</h2>
    {:else if g.kind === "section"}
      <h2 class="hdr sec" onpointerdown={(e) => secDown(e, g)}>
        <input use:fresh={g.section ?? ""} class="edit grow" aria-label="Nazwa sekcji" autocomplete="off" value={g.title} title="Kliknij, aby zmienić nazwę, przeciągnij, aby przenieść"
          onblur={(e) => rename(g, (e.target as HTMLInputElement).value)}
          onkeydown={(e) => { const el = e.target as HTMLInputElement; if (e.key === "Enter") el.blur(); if (e.key === "Escape") { el.value = g.title; el.blur(); } }} />
        <button class="ibtn plain" aria-label="Więcej: {g.title}" title="Więcej" onclick={() => (secMenu = secMenu === g.key ? null : g.key)}><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18.5" cy="12" r="1.6" /></svg></button>
        {#if secMenu === g.key}
          <div class="scrim" role="presentation" onclick={() => (secMenu = null)}></div>
          <div class="menu secmenu" role="menu">
            <button role="menuitem" onclick={() => { secMenu = null; addIn(g); }}>Dodaj zadanie</button>
            <hr />
            <button role="menuitem" class="danger" onclick={() => { secMenu = null; if (path) void store.removeSection(path, g.section ?? ""); }}>Usuń sekcję</button>
          </div>
        {/if}
      </h2>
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
  .group.over::after { content: ""; position: absolute; inset: 0; border: var(--stroke-target) solid var(--accent); border-radius: inherit; pointer-events: none; z-index: 3; }
  /* DND-09: uniesiona sekcja leży w warstwie nad aplikacją, a jej miejsce trzyma .hole (z marginesem nagłówka, który w sekcji wychodzi na zewnątrz). */
  .hole { margin: 16px -8px 8px; }
  :global(.phone) .hole { margin: 16px 0 0; }
  .group.lifted h2 { margin-top: 0; }
  .group.lifted { position: fixed; z-index: 100; margin: 0; background: var(--card); box-shadow: var(--shadow-lift); transition: none; cursor: grabbing; }
  h2 { position: relative; display: flex; align-items: center; gap: 4px; margin: 16px 0 4px; padding-bottom: 4px; box-shadow: inset 0 -0.5px 0 var(--sep); font-size: 12px; line-height: 16px; font-weight: 600; color: var(--muted); }
  .hdr.sec { font-size: 15px; line-height: 20px; color: var(--text); cursor: grab; }
  .secmenu { right: 0; top: calc(100% + 4px); }
  .secmenu .danger { color: var(--red); }
  .scrim { position: fixed; inset: 0; z-index: 19; }
  .hdr.danger { color: var(--red); }
  .grow { flex: 1; min-width: 0; }
  .sec input { font-weight: 600; }
  :global(.phone) h2 { font-size: 17px; line-height: 24px; box-shadow: none; }
  :global(.phone) .group { margin: 0; padding: 0; }
</style>
