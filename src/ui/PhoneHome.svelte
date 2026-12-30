<script lang="ts">
  import { flushSync } from "svelte";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";
  import ListRow from "./ListRow.svelte";
  import NewListRow from "./NewListRow.svelte";
  import SyncLine from "./SyncLine.svelte";

  /** Ekran „Listy” na iPhonie – to samo co pasek boczny na Macu: Szukaj, Inbox, listy, Ostatnio usunięte. */
  /** Szukaj: ekran wyszukiwania z klawiaturą od razu (fokus w tym samym stuknięciu – inaczej iOS nie pokaże klawiatury). */
  function openSearch() {
    store.search("");
    store.view = "search";
    store.phoneScreen = "list";
    flushSync();
    document.querySelector<HTMLInputElement>('input[aria-label="Szukaj zadań"]')?.focus();
  }
  /** LIST-03: dwa stuknięcia w puste miejsce ekranu = nowa lista. */
  const dbl = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest("h1, button, input, [data-lrow], [data-newlist]")) store.newList = true; };
</script>

<!-- LIST-10: ta sama kolejność co w pasku bocznym na Macu, grupy w kartach; u góry tytuł i ustawienia, na dole „Nowa lista”. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="home" ondblclick={dbl}>
  <div class="head">
    <h1>Listy</h1>
    <button class="ibtn tall" aria-label="Ustawienia" onclick={() => (store.settingsOpen = true)}><Icon name="gear" size={20} /></button>
  </div>
  <SyncLine phone />
  <div class="card">
    <button class="row" onclick={openSearch}>
      <span class="ico"><Icon name="search" size={24} /></span>
      <span class="grow">Szukaj</span>
    </button>
    <button class="row" onclick={() => store.go("inbox")}>
      <span class="ico"><Icon name="inbox" size={24} stroke="var(--accent)" /></span>
      <span class="grow">Inbox</span><span class="count">{store.count("inbox") || ""}</span>
    </button>
  </div>
  {#if store.userLists.length || store.newList}
    <div class="card">
      {#each store.userLists as l (l.path)}
        <ListRow {l} phone />
      {/each}
      {#if store.newList}<NewListRow phone />{/if}
    </div>
  {/if}
  {#if store.trash.length}
    <div class="card">
      <button class="row" onclick={() => store.go("trash")}>
        <span class="ico"><Icon name="trash" size={24} stroke="var(--muted)" /></span>
        <span class="grow">Ostatnio usunięte</span><span class="count">{store.trash.length}</span>
      </button>
    </div>
  {/if}
</div>
<button class="fab" aria-label="Nowe zadanie w Inbox" onclick={() => { store.go("inbox"); store.openInline(""); }}><Icon name="plus" size={26} /></button>
<div class="foot">
  <button class="btn link tall" onclick={() => (store.newList = true)}><Icon name="plus" size={20} />Nowa lista</button>
</div>

<style>
  .home { min-height: 100dvh; box-sizing: border-box; background: var(--side); padding: calc(8px + env(safe-area-inset-top)) 16px 160px; display: flex; flex-direction: column; gap: 16px; font-size: 17px; }
  .head { display: flex; align-items: center; justify-content: space-between; margin-top: 12px; }
  h1 { margin: 0; font-size: 32px; line-height: 40px; font-weight: 700; }
  .card { display: flex; flex-direction: column; }
  .row { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 0 12px; text-align: left; position: relative; }
  .row:first-child { border-top-left-radius: inherit; border-top-right-radius: inherit; }
  .row:last-child { border-bottom-left-radius: inherit; border-bottom-right-radius: inherit; }
  .row:not(:last-child)::after { content: ""; position: absolute; left: 56px; right: 0; bottom: 0; height: 0.5px; background: var(--sep); }
  .row:active { background: var(--bg-hover); }
  .ico { flex: none; width: 32px; display: grid; place-items: center; }
  .grow { flex: 1; min-width: 0; }
  .count { color: var(--muted); }
  .foot { position: fixed; left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: 8px; padding: 8px 16px calc(8px + env(safe-area-inset-bottom)); box-shadow: inset 0 0.5px 0 var(--sep); background: var(--bar); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); font-size: 17px; }
  .tall { height: 40px; }
  .ibtn.tall { width: 40px; background: var(--card); }
  .btn.tall { border-radius: var(--radius-m); padding: 0 12px 0 8px; }
  .fab { position: fixed; right: 20px; bottom: calc(80px + env(safe-area-inset-bottom)); width: 56px; height: 56px; border-radius: var(--radius-l); background: var(--blue); color: var(--on-accent); display: grid; place-items: center; z-index: var(--z-bar); }
</style>
