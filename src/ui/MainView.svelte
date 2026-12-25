<script lang="ts">
  import { groupsFor } from "../app/groups";
  import { store } from "../app/store.svelte";
  import Badge from "./Badge.svelte";
  import Board from "./Board.svelte";
  import Groups from "./Groups.svelte";
  import Icon from "./Icon.svelte";
  import LookPicker from "./LookPicker.svelte";
  import NoteView from "./NoteView.svelte";

  /** Środek okna: nagłówek listy, nowe zadanie, lista albo tablica. Ten sam komponent na Macu i iPhonie. */
  let { phone = false }: { phone?: boolean } = $props();

  const list = $derived(store.currentList());
  const board = $derived(store.isList && list?.view === "board");
  const groups = $derived(groupsFor(store, board));
  const canAdd = $derived(store.isList);
  const trash = $derived(store.view === "trash");
  const doneCount = $derived(store.isList && store.currentPath ? store.tasks.filter((t) => t.done && t.path === store.currentPath).length : 0);
  const note = $derived(store.currentNote);
  const title = $derived(list?.name ?? note?.name ?? (store.view === "search" ? "Szukaj" : trash ? "Ostatnio usunięte" : ""));
  const empty = $derived(
    !groups.some((g) => g.items.length) && !board
      ? ({ trash: "Nic tu nie ma.", search: store.query ? "Brak wyników." : "Wpisz, czego szukasz." } as Record<string, string>)[store.view] ??
          (store.inline ? "" : phone ? "Brak zadań. Stuknij dwa razy w puste miejsce, aby dodać." : "Brak zadań. Kliknij dwa razy w puste miejsce, aby dodać.")
      : "",
  );
  let menu = $state(false);
  // Menu zamyka stuknięcie gdziekolwiek poza nim (także gdy rodzic tworzy własny kontekst dla position: fixed) i Esc.
  $effect(() => {
    if (!menu) return;
    const out = (e: Event) => {
      const el = e.target as Element | null;
      if (!el?.closest(".listmenu, [aria-label='Więcej']")) menu = false;
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && (menu = false);
    window.addEventListener("pointerdown", out, true);
    window.addEventListener("keydown", esc, true);
    return () => {
      window.removeEventListener("pointerdown", out, true);
      window.removeEventListener("keydown", esc, true);
    };
  });
  let look = $state(false);

  async function rename(e: Event) {
    const el = e.target as HTMLInputElement;
    if (list && !list.inbox) await store.renameList(list.path, el.value);
  }
  /** Sekcja, do której dodaje „+”: bez sekcji, a na tablicy bez kolumny „Bez sekcji” – pierwsza kolumna. */
  const topSec = () => {
    const secs = store.currentPath ? store.sectionsOf(store.currentPath) : [];
    return !board || secs.includes("") || !secs.length ? "" : (secs[0] ?? "");
  };
  const addHere = () => store.openInline(topSec());
  /** Dwuklik w puste miejsce: nowe zadanie w sekcji pod kursorem, a pod wszystkimi – w ostatniej. */
  function dbl(e: MouseEvent) {
    if (!canAdd || board) return;
    const el = e.target as HTMLElement;
    if (el.closest("button, input, textarea, [role=button], h1, h2")) return;
    const g = el.closest<HTMLElement>("[data-drop^='sec:']");
    if (g) return store.openInline((g.dataset.drop ?? "sec:").slice(4));
    const secs = store.currentPath ? store.sectionsOf(store.currentPath).filter(Boolean) : [];
    store.openInline(secs[secs.length - 1] ?? "");
  }
  const setView = (b: boolean) => list && store.setBoard(list.path, b);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<main class="main" class:phone ondblclick={dbl}>
  {#if phone}
    <div class="phonebar">
      <button class="back" onclick={() => (store.phoneScreen = "home")}><Icon name="back" size={22} />Listy</button>
      {#if trash && store.trash.length}
        <button class="btn link danger tall" onclick={() => (store.confirm = { kind: "trash" })}>Opróżnij</button>
      {/if}
      {#if store.isList}
        <button class="ibtn big" aria-label="Więcej" onclick={() => (menu = !menu)}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="18.5" cy="12" r="1.8" /></svg></button>
      {/if}
    </div>
  {/if}
  {#if store.saveError}
    <div class="saveerr" role="alert">
      <Icon name="alert" size={16} />
      <span class="grow">{phone ? "Nie udało się zapisać zmian w plikach. Zmiany czekają w aplikacji." : "Nie udało się zapisać zmian w plikach. Zmiany są bezpieczne w aplikacji."}</span>
      <button class="btn link" onclick={() => store.retrySave()}>{phone ? "Ponów" : "Spróbuj ponownie"}</button>
    </div>
  {/if}
  <header class="head">
    {#if list && !list.inbox}
      <!-- Ikona listy: kolor i ikona (na iPhonie stuknięcie, na Macu dwuklik) -->
      <span class="lookwrap">
        <button class="lookbtn" aria-label="Zmień kolor i ikonę" title="Kolor i ikona" onclick={() => phone && (look = true)} ondblclick={() => (look = true)}><Badge color={list.color} icon={list.icon} size={32} /></button>
        {#if look}<LookPicker l={list} onclose={() => (look = false)} />{/if}
      </span>
      <input class="edit title" aria-label="Nazwa listy" autocomplete="off" value={list.name} title="Kliknij, aby zmienić nazwę" onblur={rename} onkeydown={(e) => { const el = e.target as HTMLInputElement; if (e.key === "Enter") el.blur(); if (e.key === "Escape") { el.value = list.name; el.blur(); } }} />
    {:else}
      {#if trash}
        <Icon name="trash" size={32} stroke="var(--muted)" />
      {:else if list}
        <Icon name="inbox" size={32} stroke="var(--accent)" />
      {:else if note}
        <Icon name="note" size={32} stroke="var(--muted)" />
      {:else}
        <Icon name="search" size={32} stroke="var(--muted)" />
      {/if}
      <h1 class="title ellipsis">{title}</h1>
    {/if}
    {#if trash && store.trash.length && !phone}
      <button class="btn link danger tall" onclick={() => (store.confirm = { kind: "trash" })}>Opróżnij</button>
    {/if}
    {#if store.isList && !phone}
      <div class="seg icons" role="group" aria-label="Układ">
        <button class:on={!board} aria-label="Lista" title="Lista" onclick={() => setView(false)}><Icon name="list" size={16} /></button>
        <button class:on={board} aria-label="Tablica" title="Tablica" onclick={() => setView(true)}><Icon name="board" size={16} /></button>
      </div>
      <button class="ibtn tall" aria-label="Więcej" title="Więcej" onclick={() => (menu = !menu)}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="18.5" cy="12" r="1.7" /></svg></button>
    {/if}
    {#if canAdd && !phone}
      <button class="ibtn tall primary" aria-label="Dodaj nowe zadanie" title="Nowe zadanie (⌘N)" onclick={addHere}><Icon name="plus" size={16} /></button>
    {/if}
    {#if menu}
      <div class="scrim" role="presentation" onclick={() => (menu = false)}></div>
      <div class="menu listmenu" role="menu">
        <button role="menuitem" onclick={() => { void store.toggleShowDone(); menu = false; }}>{store.showDone ? "Ukryj wykonane zadania" : `Pokaż wykonane zadania${doneCount ? ` (${doneCount})` : ""}`}</button>
        {#if phone}
          <button role="menuitem" onclick={() => { setView(!board); menu = false; }}>{board ? "Pokaż jako listę" : "Pokaż jako tablicę"}</button>
        {/if}
        <button role="menuitem" onclick={() => { if (store.currentPath) void store.addSection(store.currentPath); menu = false; }}>Dodaj nową sekcję</button>
        {#if list && !list.inbox}
          <hr />
          <button role="menuitem" class="danger" onclick={() => { store.confirm = { kind: "list", path: list.path }; menu = false; }}>Usuń listę…</button>
        {/if}
      </div>
    {/if}
  </header>
  {#if store.view === "search" && phone}
    <label class="psearch"><Icon name="search" size={16} /><input aria-label="Szukaj zadań" placeholder="Szukaj zadań" autocomplete="off" value={store.query} oninput={(e) => store.search((e.target as HTMLInputElement).value)} /></label>
  {/if}

  {#if note}
    <NoteView path={note.path} {phone} />
  {:else if board}
    <Board {groups} {phone} />
  {:else}
    <Groups {groups} {phone} />
    {#if empty}<p class="empty">{empty}</p>{/if}
  {/if}
  {#if phone && canAdd}
    <button class="fab" aria-label="Nowe zadanie" onclick={addHere}><Icon name="plus" size={26} /></button>
  {/if}
</main>

<style>
  .main { flex: 1 1 0; min-width: 0; padding: 40px 16px 56px; overflow-y: auto; position: relative; }
  .head { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 16px; }
  /* Tytuł i pole nazwy mają tę samą wysokość, więc przełączanie list nic nie przesuwa. */
  .title { flex: 1 1 160px; min-width: 0; height: 36px; margin: 0; font-size: 28px; line-height: 36px; font-weight: 700; }
  input.title { margin-left: -8px; padding: 0 8px; box-sizing: border-box; }
  .tall { height: 32px; }
  .ibtn.tall { width: 32px; }
  .ibtn.primary { background: var(--blue); color: var(--on-accent); }
  @media (hover: hover) { .ibtn.primary:hover { filter: brightness(1.1); } }
  .scrim { position: fixed; inset: 0; z-index: 19; }
  .lookwrap { position: relative; display: inline-grid; }
  .lookbtn { display: inline-grid; border-radius: 50%; }
  .seg.icons { gap: 0; padding: 4px; border-radius: var(--radius-m); }
  .seg.icons > button { width: 36px; height: 32px; border-radius: var(--radius-s); }
  .listmenu { right: 0; top: calc(100% + 6px); }
  .listmenu .danger { color: var(--red); }
  .saveerr { display: flex; align-items: center; gap: 8px; padding: 8px 16px; margin: 0 0 16px; border-radius: var(--radius-m); background: color-mix(in srgb, var(--danger) 12%, var(--bg)); color: var(--danger); font-size: 13px; line-height: 16px; }
  .saveerr .grow { flex: 1; }
  .saveerr .btn { font-size: 13px; }
  .empty { margin: 110px 0 0; text-align: center; color: var(--faint); }
  /* Telefon */
  .phone { flex: 1 0 auto; overflow: visible; padding: calc(8px + env(safe-area-inset-top)) 16px 120px; font-size: 17px; }
  .phonebar { display: flex; align-items: center; justify-content: space-between; min-height: 44px; }
  .back { display: flex; align-items: center; gap: 2px; color: var(--blue); margin-left: -6px; min-height: 44px; }
  .ibtn.big { width: 40px; height: 40px; border-radius: var(--radius-m); }
  .phone .head { margin: 4px 0 8px; }
  .phone .title { height: 40px; font-size: 32px; line-height: 40px; }
  .psearch { display: flex; align-items: center; gap: 8px; min-height: 38px; padding: 0 10px; border-radius: var(--radius-m); background: var(--fill); color: var(--muted); margin-bottom: 8px; }
  .psearch input { flex: 1; color: var(--text); }
  .fab { position: fixed; right: 20px; bottom: calc(24px + env(safe-area-inset-bottom)); width: 56px; height: 56px; border-radius: var(--radius-l); background: var(--blue); color: var(--on-accent); display: grid; place-items: center; z-index: 10; }
</style>
