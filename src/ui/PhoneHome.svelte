<script lang="ts">
  import { flushSync } from "svelte";
  import { reo } from "../app/reo.svelte";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";
  import ListRow from "./ListRow.svelte";
  import NewListRow from "./NewListRow.svelte";

  /** Ekran „Listy” na iPhonie – to samo co pasek boczny na Macu: Szukaj, Inbox, listy, Ostatnio usunięte. */
  /** Szukaj: ekran wyszukiwania z klawiaturą od razu (fokus w tym samym stuknięciu – inaczej iOS nie pokaże klawiatury). */
  function openSearch() {
    store.search("");
    store.view = "search";
    store.phoneScreen = "list";
    flushSync();
    document.querySelector<HTMLInputElement>('input[aria-label="Szukaj zadań"]')?.focus();
  }
  const lists = $derived(reo.arrange("lists", store.userLists, (l) => l.path));
</script>

<!-- Ten sam układ co pasek boczny na Macu: Szukaj, Inbox, listy, Ostatnio usunięte, stopka „Nowa lista” + ustawienia. -->
<div class="home">
  <h1 class="sr">Listy</h1>
  <button class="row" onclick={openSearch}>
    <span class="ico"><Icon name="search" size={24} /></span>
    <span class="grow">Szukaj</span>
  </button>
  <button class="row" onclick={() => store.go("inbox")}>
    <span class="ico"><Icon name="inbox" size={24} stroke="var(--accent)" /></span>
    <span class="grow">Inbox</span><span class="count">{store.count("inbox") || ""}</span>
  </button>
  <div class="gap" aria-hidden="true"></div>
  {#each lists as l (l.path)}
    <ListRow {l} phone />
  {/each}
  {#if store.newList}<NewListRow phone />{/if}
  {#if store.notes.length}
    <div class="gap" aria-hidden="true"></div>
    {#each store.notes as n (n.path)}
      <button class="row" onclick={() => store.go(n.path)}>
        <span class="ico"><Icon name="note" size={24} stroke="var(--muted)" /></span>
        <span class="grow ellipsis">{n.name}</span>
      </button>
    {/each}
  {/if}
  {#if store.trash.length}
    <div class="gap" aria-hidden="true"></div>
    <button class="row" onclick={() => store.go("trash")}>
      <span class="ico"><Icon name="trash" size={24} stroke="var(--muted)" /></span>
      <span class="grow">Ostatnio usunięte</span><span class="count">{store.trash.length}</span>
    </button>
  {/if}
</div>
<button class="fab" aria-label="Nowe zadanie w Inbox" onclick={() => { store.go("inbox"); store.openInline(""); }}><Icon name="plus" size={26} /></button>
<div class="foot">
  <button class="btn link tall" onclick={() => (store.newList = true)}><Icon name="plus" size={20} />Nowa lista</button>
  <span class="grow"></span>
  <button class="ibtn tall" aria-label="Ustawienia" onclick={() => (store.settingsOpen = true)}><Icon name="gear" size={20} /></button>
</div>

<style>
  .home { min-height: 100dvh; box-sizing: border-box; background: var(--side); padding: calc(56px + env(safe-area-inset-top)) 16px 160px; display: flex; flex-direction: column; gap: 4px; font-size: 17px; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .row { display: flex; align-items: center; gap: 8px; min-height: 56px; margin: 0 -8px; padding: 0 8px; border-radius: var(--radius-m); text-align: left; }
  .row:active { background: var(--bg-hover); }
  .ico { flex: none; width: 32px; display: grid; place-items: center; }
  .grow { flex: 1; min-width: 0; }
  .gap { flex: none; height: 8px; }
  .count { color: var(--faint); }
  .foot { position: fixed; left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: 8px; padding: 8px 16px calc(8px + env(safe-area-inset-bottom)); box-shadow: inset 0 0.5px 0 var(--sep); background: var(--bar); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); font-size: 17px; }
  .tall { height: 40px; }
  .ibtn.tall { width: 40px; border-radius: var(--radius-m); }
  .btn.tall { border-radius: var(--radius-m); padding: 0 12px 0 8px; }
  .fab { position: fixed; right: 20px; bottom: calc(80px + env(safe-area-inset-bottom)); width: 56px; height: 56px; border-radius: var(--radius-l); background: var(--blue); color: var(--on-accent); display: grid; place-items: center; z-index: 10; }
</style>
