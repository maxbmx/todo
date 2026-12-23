<script lang="ts">
  import { dnd } from "../app/dnd.svelte";
  import { SMART } from "../app/model";
  import { reo } from "../app/reo.svelte";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";
  import ListRow from "./ListRow.svelte";
  import NewListRow from "./NewListRow.svelte";

  /**
   * Pasek boczny (Mac/Windows): szukaj, Inbox, własne listy (przeciąganie, zmiana nazwy w miejscu),
   * Ostatnio usunięte i stopka z nową listą i ustawieniami.
   */
  const smart = $derived(SMART.filter((s) => s.id !== "inbox" && !store.settings.hiddenSmart[s.id]));
  const lists = $derived(reo.arrange("lists", store.userLists, (l) => l.path));
</script>

<nav class="side" aria-label="Listy">
  <label class="search">
    <Icon name="search" size={16} />
    <input placeholder="Szukaj" aria-label="Szukaj" autocomplete="off" value={store.query} oninput={(e) => store.search((e.target as HTMLInputElement).value)} />
    {#if store.query}<button class="clear" aria-label="Wyczyść" onclick={() => store.search("")}>×</button>{/if}
  </label>
  <button class="nav" class:active={store.view === "inbox"} class:drop={dnd.drag && dnd.target.list === store.inboxPath} data-list={store.inboxPath} onclick={() => store.go("inbox")}>
    <Icon name="inbox" size={20} stroke="#007aff" />
    <span class="grow">Inbox</span>
    <span class="count">{store.count("inbox") || ""}</span>
  </button>
  {#each smart as s (s.id)}
    <button class="nav" class:active={store.view === s.id} onclick={() => store.go(s.id)}>
      <Icon name={s.id} size={20} stroke={s.id === "today" ? "none" : s.color} fill={s.id === "today" ? s.color : "none"} />
      <span class="grow">{s.label}</span>
      <span class="count">{store.count(s.id) || ""}</span>
    </button>
  {/each}
  <div class="gap" aria-hidden="true"></div>
  {#each lists as l (l.path)}
    <ListRow {l} />
  {/each}
  {#if store.newList}<NewListRow />{/if}
  <div class="grow"></div>
  {#if store.trash.length || store.view === "trash"}
    <button class="nav" class:active={store.view === "trash"} onclick={() => store.go("trash")}>
      <Icon name="trash" size={20} stroke="#6e6e73" />
      <span class="grow">Ostatnio usunięte</span>
      <span class="count">{store.trash.length || ""}</span>
    </button>
  {/if}
  <div class="foot">
    <button class="btn link small" onclick={() => (store.newList = true)}><Icon name="plus" size={16} />Nowa lista</button>
    <span class="grow"></span>
    <button class="ibtn" aria-label="Ustawienia" title="Ustawienia (⌘,)" onclick={() => (store.settingsOpen = true)}><Icon name="gear" size={16} /></button>
  </div>
</nav>

<style>
  .side { flex: 0 0 240px; width: 240px; min-width: 0; background: var(--side); box-shadow: inset -0.5px 0 0 #d8d8de; padding: 40px 8px 8px; display: flex; flex-direction: column; gap: 4px; min-height: 0; overflow-y: auto; }
  .search { display: flex; align-items: center; gap: 8px; height: 32px; padding: 0 8px; border-radius: 8px; background: var(--fill); color: var(--muted); margin-bottom: 8px; }
  .search input { flex: 1; font-size: 14px; color: var(--text); }
  .clear { width: 16px; height: 16px; border-radius: 50%; background: #aeaeb2; color: #fff; font-size: 12px; line-height: 16px; }
  .nav { display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; min-height: 28px; padding: 4px 8px; border-radius: 8px; text-align: left; transition: background 0.12s; }
  @media (hover: hover) { .nav:hover { background: rgba(120, 120, 128, 0.1); } }
  .nav.active { background: rgba(120, 120, 128, 0.18); font-weight: 600; }
  .nav.drop { background: rgba(0, 122, 255, 0.08); box-shadow: inset 0 0 0 2px rgba(0, 122, 255, 0.55); }
  .count { font-size: 12px; color: var(--muted); font-weight: 400; }
  .grow { flex: 1; min-width: 0; }
  .gap { flex: none; height: 8px; }
  .foot { display: flex; align-items: center; gap: 8px; padding-top: 8px; }
  .small { font-size: 12px; padding: 0 8px; min-height: 28px; }
</style>
