<script lang="ts">
  import { dnd } from "../app/dnd.svelte";
  import { reo } from "../app/reo.svelte";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";
  import ListRow from "./ListRow.svelte";
  import NewListRow from "./NewListRow.svelte";

  /**
   * Pasek boczny (Mac/Windows): szukaj, Inbox, własne listy (przeciąganie, zmiana nazwy w miejscu),
   * Ostatnio usunięte i stopka z nową listą i ustawieniami.
   */
  const lists = $derived(reo.arrange("lists", store.userLists, (l) => l.path));
  const hidden = $derived(!!store.settings.sidebarHidden);
  let inNav = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Schowany pasek wysuwa się po najechaniu na przycisk i znika po opuszczeniu – ale nie w trakcie przeciągania ani edycji.
  const busy = () => !!dnd.drag || !!reo.kind || !!store.renaming || store.newList || !!document.activeElement?.closest(".side input");
  const leaveSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!inNav && store.sbPeek && !busy()) store.sbPeek = false;
      else if (store.sbPeek && busy()) leaveSoon();
    }, 200);
  };
  /** LIST-03: dwuklik w puste miejsce paska = nowa lista (jak dwuklik w puste miejsce listy = nowe zadanie). */
  const dbl = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest("button, input, [data-lrow], [data-newlist], .foot")) store.newList = true; };
  const label = $derived(hidden ? "Pokaż pasek boczny" : "Ukryj pasek boczny");
</script>

<button class="sbt hov" aria-label={label} title={`${label} (⌘\\)`} onclick={() => { clearTimeout(timer); store.toggleSidebar(); }} onpointerenter={() => { if (hidden) { clearTimeout(timer); store.sbPeek = true; } }} onpointerleave={leaveSoon}><Icon name="sidebar" size={20} /></button>

{#if !hidden || store.sbPeek}
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<nav class="side" class:peek={hidden} aria-label="Listy" ondblclick={dbl} onpointerenter={() => { inNav = true; clearTimeout(timer); }} onpointerleave={() => { inNav = false; if (store.sbPeek) leaveSoon(); }}>
  <button class="nav" title="Szukaj (⌘K)" onclick={() => store.openSearch()}>
    <Icon name="search" size={20} />
    <span class="grow">Szukaj</span>
    <kbd>⌘K</kbd>
  </button>
  <button class="nav" class:active={store.view === "inbox"} class:drop={(dnd.drag && dnd.target.list === store.inboxPath) || reo.list === store.inboxPath} data-list={store.inboxPath} onclick={() => store.go("inbox")}>
    <Icon name="inbox" size={20} stroke="var(--accent)" />
    <span class="grow">Inbox</span>
    <span class="count">{store.count("inbox") || ""}</span>
  </button>
  <div class="gap" aria-hidden="true"></div>
  {#each lists as l (l.path)}
    <ListRow {l} />
  {/each}
  {#if store.newList}<NewListRow />{/if}
  <div class="grow"></div>
  {#if store.trash.length || store.view === "trash"}
    <button class="nav" class:active={store.view === "trash"} onclick={() => store.go("trash")}>
      <Icon name="trash" size={20} stroke="var(--muted)" />
      <span class="grow">Ostatnio usunięte</span>
      <span class="count">{store.trash.length || ""}</span>
    </button>
  {/if}
  <div class="foot">
    <button class="btn link small" title="Nowa lista (⇧⌘N)" onclick={() => (store.newList = true)}><Icon name="plus" size={16} />Nowa lista</button>
    <span class="grow"></span>
    <button class="ibtn" aria-label="Ustawienia" title="Ustawienia (⌘,)" onclick={() => (store.settingsOpen = true)}><Icon name="gear" size={16} /></button>
  </div>
</nav>
{/if}

<style>
  .side { flex: 0 0 var(--side-w); width: var(--side-w); min-width: 0; background: var(--side); box-shadow: inset -0.5px 0 0 var(--side-line); padding: 40px 8px 8px; display: flex; flex-direction: column; gap: 4px; min-height: 0; overflow-y: auto; }
  .side.peek { position: absolute; left: 0; top: 0; bottom: 0; z-index: calc(var(--z-bar) + 1); box-shadow: var(--shadow-pop); }
  .sbt { position: absolute; left: 12px; top: 8px; z-index: calc(var(--z-bar) + 2); display: grid; place-items: center; width: 28px; height: 28px; border-radius: var(--radius-s); color: var(--muted); }
  @media (hover: hover) { .sbt:hover { background: var(--bg-hover); } }
  kbd { font: 500 11px/1 -apple-system, system-ui, sans-serif; padding: 4px; border-radius: var(--radius-s); background: var(--fill); color: var(--muted); opacity: 0; transition: opacity var(--dur-anim); }
  .nav:focus-visible kbd { opacity: 1; }
  @media (hover: hover) { .nav:hover kbd { opacity: 1; } }
  .nav { display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; min-height: 28px; padding: 4px 8px; border-radius: var(--radius-m); text-align: left; transition: background var(--dur-anim); }
  @media (hover: hover) { .nav:hover { background: var(--bg-hover); } }
  .nav.active { background: var(--bg-active); font-weight: 600; }
  .nav.drop { box-shadow: inset 0 0 0 var(--stroke-target) var(--accent); }
  .count { font-size: 12px; color: var(--muted); font-weight: 400; }
  .grow { flex: 1; min-width: 0; }
  .gap { flex: none; height: 8px; }
  .foot { display: flex; align-items: center; gap: 8px; padding-top: 8px; }
  .small { font-size: 12px; padding: 0 8px; min-height: 28px; }
</style>
