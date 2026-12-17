<script lang="ts">
  import { groupsFor } from "../app/groups";
  import { SMART } from "../app/model";
  import { store } from "../app/store.svelte";
  import Badge from "./Badge.svelte";
  import Board from "./Board.svelte";
  import Composer from "./Composer.svelte";
  import Groups from "./Groups.svelte";
  import Icon from "./Icon.svelte";

  /** Środek okna: nagłówek listy, nowe zadanie, lista albo tablica. Ten sam komponent na Macu i iPhonie. */
  let { phone = false }: { phone?: boolean } = $props();

  const list = $derived(store.currentList());
  const smart = $derived(SMART.find((s) => s.id === store.view));
  const board = $derived(store.isList && list?.view === "board");
  const groups = $derived(groupsFor(store, board));
  const canAdd = $derived(store.view !== "done" && store.view !== "search");
  const doneCount = $derived(store.isList && store.currentPath ? store.tasks.filter((t) => t.done && t.path === store.currentPath).length : 0);
  const compact = $derived(!!store.selected && !phone);
  const title = $derived(list?.name ?? smart?.label ?? (store.view === "search" ? "Szukaj" : ""));
  const empty = $derived(
    !groups.some((g) => g.items.length) && !board
      ? ({ today: "Na dziś nic nie zostało.", upcoming: "Brak zaplanowanych zadań.", anytime: "Brak zadań bez daty.", done: "Brak wykonanych zadań.", search: store.query ? "Brak wyników." : "Wpisz, czego szukasz." } as Record<string, string>)[store.view] ??
          (phone ? "Brak zadań. Stuknij dwa razy, aby dodać." : "Brak zadań. Kliknij dwa razy w puste miejsce, aby dodać.")
      : "",
  );
  let menu = $state(false);

  async function rename(e: Event) {
    const el = e.target as HTMLInputElement;
    if (list && !list.inbox) await store.renameList(list.path, el.value);
  }
  function dbl(e: MouseEvent) {
    if (!canAdd || board || store.composer) return;
    if ((e.target as HTMLElement).closest("button, input, textarea, [role=button], h1, h2, .composer")) return;
    store.startCompose();
  }
  const setView = (b: boolean) => list && store.setBoard(list.path, b);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<main class="main" class:phone ondblclick={dbl}>
  {#if phone}
    <div class="phonebar">
      <button class="back" onclick={() => (store.phoneScreen = "home")}><Icon name="back" size={22} width={2.2} />Listy</button>
      {#if store.isList}
        <button class="ibtn big" aria-label="Więcej" onclick={() => (menu = !menu)}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="18.5" cy="12" r="1.8" /></svg></button>
      {/if}
    </div>
  {/if}
  <header class="head">
    {#if list && !list.inbox}
      <Badge color={list.color} icon={list.icon} size={30} />
      <input class="edit title" style:color={list.color} aria-label="Nazwa listy" autocomplete="off" value={list.name} title="Kliknij, aby zmienić nazwę" onblur={rename} onkeydown={(e) => { const el = e.target as HTMLInputElement; if (e.key === "Enter") el.blur(); if (e.key === "Escape") { el.value = list.name; el.blur(); } }} />
    {:else}
      {#if smart || list}
        <Icon name={smart?.id ?? "inbox"} size={30} stroke={smart?.id === "today" ? "none" : (smart?.color ?? "#007aff")} fill={smart?.id === "today" ? smart.color : "none"} />
      {:else}
        <Icon name="search" size={30} stroke="#6e6e73" />
      {/if}
      <h1 class="title ellipsis">{title}</h1>
    {/if}
    {#if store.isList && !phone}
      <button class="btn eye" class:on={store.showDone} title={store.showDone ? "Ukryj wykonane" : "Pokaż wykonane"} onclick={() => (store.showDone = !store.showDone)}>
        <Icon name="eye" size={16} />{compact ? doneCount : store.showDone ? "Ukryj wykonane" : `Pokaż wykonane (${doneCount})`}
      </button>
      <div class="seg icons" role="group" aria-label="Układ">
        <button class:on={!board} aria-label="Lista" title="Lista" onclick={() => setView(false)}><Icon name="list" size={16} width={2} /></button>
        <button class:on={board} aria-label="Tablica" title="Tablica" onclick={() => setView(true)}><Icon name="board" size={16} /></button>
      </div>
      {#if list && !list.inbox}
        <button class="ibtn tall" aria-label="Więcej" title="Więcej" onclick={() => (menu = !menu)}><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="18.5" cy="12" r="1.7" /></svg></button>
      {/if}
    {/if}
    {#if canAdd && !phone}
      <button class="btn primary tall" title="Nowe zadanie (N)" onclick={() => store.startCompose()}><Icon name="plus" size={14} width={2.4} />{compact ? "Nowe" : "Nowe zadanie"}</button>
    {/if}
    {#if menu}
      <div class="menu listmenu" role="menu">
        {#if phone}
          <button role="menuitem" onclick={() => { store.showDone = !store.showDone; menu = false; }}>{store.showDone ? "Ukryj wykonane" : `Pokaż wykonane (${doneCount})`}</button>
          <button role="menuitem" onclick={() => { setView(!board); menu = false; }}>{board ? "Pokaż jako listę" : "Pokaż jako tablicę"}</button>
        {/if}
        {#if list && !list.inbox}<button role="menuitem" onclick={() => { store.listDialog = { editPath: list.path }; menu = false; }}>Informacje o liście…</button>{/if}
        <button role="menuitem" onclick={() => { if (store.currentPath) void store.addSection(store.currentPath); menu = false; }}>Nowa sekcja</button>
        {#if list && !list.inbox}
          <hr />
          <button role="menuitem" class="danger" onclick={() => { store.confirm = { kind: "list", path: list.path }; menu = false; }}>Usuń listę…</button>
        {/if}
      </div>
    {/if}
  </header>
  {#if store.view === "search" && phone}
    <label class="psearch"><Icon name="search" size={16} width={2} /><input aria-label="Szukaj zadań" placeholder="Szukaj zadań" autocomplete="off" value={store.query} oninput={(e) => store.search((e.target as HTMLInputElement).value)} /></label>
  {/if}

  {#if store.composer && !phone}<Composer />{/if}

  {#if board}
    <Board {groups} {phone} />
  {:else}
    <Groups {groups} {phone} />
    {#if empty}<p class="empty">{empty}</p>{/if}
    {#if store.isList && store.currentPath}
      <button class="btn newsec" onclick={() => store.currentPath && store.addSection(store.currentPath)}>+ Nowa sekcja</button>
    {/if}
  {/if}
  {#if phone && canAdd}
    <button class="fab" aria-label="Nowe zadanie" onclick={() => store.startCompose()}><Icon name="plus" size={26} width={2.2} /></button>
  {/if}
</main>

<style>
  .main { flex: 1 1 0; min-width: 0; padding: 40px 44px 60px; overflow-y: auto; position: relative; }
  .head { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 18px; }
  .title { flex: 1 1 160px; min-width: 0; margin: 0; font-size: 28px; font-weight: 700; }
  input.title { margin-left: -6px; }
  .eye, .tall { height: 32px; }
  .eye { font-size: 12px; color: var(--text-2); }
  .eye.on { background: var(--blue-soft); color: var(--blue); }
  .ibtn.tall { width: 32px; }
  .seg.icons > button { height: 28px; }
  .listmenu { right: 0; top: calc(100% + 6px); }
  .listmenu .danger { color: var(--red); }
  .empty { margin: 110px 0 0; text-align: center; color: var(--faint); }
  .newsec { margin-top: 18px; font-size: 13px; }
  /* Telefon */
  .phone { flex: 1 0 auto; overflow: visible; padding: calc(8px + env(safe-area-inset-top)) 16px 120px; font-size: 17px; }
  .phonebar { display: flex; align-items: center; justify-content: space-between; min-height: 44px; }
  .back { display: flex; align-items: center; gap: 2px; color: var(--blue); margin-left: -6px; min-height: 44px; }
  .ibtn.big { width: 40px; height: 40px; border-radius: 10px; }
  .phone .head { margin: 4px 0 8px; }
  .phone .title { font-size: 34px; }
  .psearch { display: flex; align-items: center; gap: 8px; min-height: 38px; padding: 0 10px; border-radius: 10px; background: var(--fill); color: var(--muted); margin-bottom: 8px; }
  .psearch input { flex: 1; color: var(--text); }
  .phone .newsec { min-height: 40px; padding: 0 14px; border-radius: 10px; font-size: 15px; }
  .fab { position: fixed; right: 20px; bottom: calc(24px + env(safe-area-inset-bottom)); width: 56px; height: 56px; border-radius: 16px; background: var(--blue); color: #fff; box-shadow: 0 4px 14px rgba(0, 122, 255, 0.4); display: grid; place-items: center; z-index: 10; }
</style>
