<script lang="ts">
  import { SMART } from "../app/model";
  import { reo } from "../app/reo.svelte";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";
  import ListRow from "./ListRow.svelte";
  import NewListRow from "./NewListRow.svelte";

  /** Ekran „Listy” na iPhonie – to samo co pasek boczny na Macu. */
  const smart = $derived(SMART.filter((s) => s.id !== "inbox" && !store.settings.hiddenSmart[s.id]));
  const lists = $derived(reo.arrange("lists", store.userLists, (l) => l.path));
</script>

<div class="home">
  <h1>Listy</h1>
  <label class="search">
    <Icon name="search" size={16} />
    <input placeholder="Szukaj" aria-label="Szukaj" autocomplete="off" onfocus={() => { store.search(""); store.view = "search"; store.phoneScreen = "list"; }} />
  </label>
  <button class="row" onclick={() => store.go("inbox")}>
    <span class="ico"><Icon name="inbox" size={24} stroke="#007aff" /></span>
    <span class="grow">Inbox</span><span class="count">{store.count("inbox") || ""}</span>
    <Icon name="chevron" size={16} stroke="#c7c7cc" />
  </button>
  {#each smart as s (s.id)}
    <button class="row" onclick={() => store.go(s.id)}>
      <span class="ico"><Icon name={s.id} size={24} stroke={s.id === "today" ? "none" : s.color} fill={s.id === "today" ? s.color : "none"} /></span>
      <span class="grow">{s.label}</span><span class="count">{store.count(s.id) || ""}</span>
      <Icon name="chevron" size={16} stroke="#c7c7cc" />
    </button>
  {/each}
  <div class="gap" aria-hidden="true"></div>
  {#each lists as l (l.path)}
    <ListRow {l} phone />
  {/each}
  {#if store.newList}<NewListRow phone />{/if}
  {#if store.trash.length}
    <div class="gap" aria-hidden="true"></div>
    <button class="row" onclick={() => store.go("trash")}>
      <span class="ico"><Icon name="trash" size={24} stroke="#6e6e73" /></span>
      <span class="grow">Ostatnio usunięte</span><span class="count">{store.trash.length}</span>
      <Icon name="chevron" size={16} stroke="#c7c7cc" />
    </button>
  {/if}
</div>
<div class="foot">
  <button class="btn link tall" onclick={() => (store.newList = true)}><Icon name="plus" size={20} />Nowa lista</button>
  <span class="grow"></span>
  <button class="ibtn tall" aria-label="Ustawienia" onclick={() => (store.settingsOpen = true)}><Icon name="gear" size={20} /></button>
  <button class="ibtn tall blue" aria-label="Nowe zadanie w Inbox" onclick={() => store.startCompose({ list: store.inboxPath, date: "" })}><Icon name="plus" size={20} /></button>
</div>

<style>
  .home { padding: calc(16px + env(safe-area-inset-top)) 16px 120px; display: flex; flex-direction: column; gap: 4px; font-size: 17px; }
  h1 { margin: 24px 0 8px; font-size: 34px; line-height: 40px; }
  .search { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 8px; border-radius: 10px; background: var(--fill); color: var(--muted); margin-bottom: 8px; }
  .search input { flex: 1; }
  .row { display: flex; align-items: center; gap: 8px; min-height: 56px; margin: 0 -8px; padding: 0 8px; border-radius: 10px; text-align: left; }
  .row:active { background: #f2f2f7; }
  .ico { flex: none; width: 32px; display: grid; place-items: center; }
  .grow { flex: 1; min-width: 0; }
  .gap { flex: none; height: 8px; }
  .count { color: var(--faint); }
  .foot { position: fixed; left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: 8px; padding: 8px 16px calc(8px + env(safe-area-inset-bottom)); box-shadow: inset 0 0.5px 0 var(--sep); background: rgba(255, 255, 255, 0.94); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); font-size: 17px; }
  .tall { height: 40px; }
  .ibtn.tall { width: 40px; border-radius: 10px; }
  .btn.tall { border-radius: 10px; padding: 0 12px 0 8px; }
  .blue { background: var(--blue); color: #fff; }
  @media (hover: hover) { .blue:hover { background: #0a6fe6; } }
</style>
