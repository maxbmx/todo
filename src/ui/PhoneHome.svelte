<script lang="ts">
  import { SMART } from "../app/model";
  import { store } from "../app/store.svelte";
  import Badge from "./Badge.svelte";
  import Icon from "./Icon.svelte";

  /** Ekran „Listy” na iPhonie – to samo co pasek boczny na Macu. */
  const smart = $derived(SMART.filter((s) => !store.settings.hiddenSmart[s.id]));
  const status = $derived(store.error ? "Błąd zapisu" : store.saving ? "Zapisywanie…" : store.vault?.kind === "demo" ? "Tryb pokazowy" : "Zapisano w vaulcie");
</script>

<div class="home">
  <h1>Listy</h1>
  <label class="search">
    <Icon name="search" size={16} width={2} />
    <input placeholder="Szukaj" aria-label="Szukaj" autocomplete="off" onfocus={() => { store.search(""); store.view = "search"; store.phoneScreen = "list"; }} />
  </label>
  {#each smart as s (s.id)}
    <button class="row" onclick={() => store.go(s.id)}>
      <Icon name={s.id} size={26} stroke={s.id === "today" ? "none" : s.color} fill={s.id === "today" ? s.color : "none"} />
      <span class="grow">{s.label}</span><span class="count">{store.count(s.id) || ""}</span>
      <Icon name="chevron" size={14} stroke="#c7c7cc" width={2.4} />
    </button>
  {/each}
  <p class="caps label">Moje listy</p>
  {#each store.userLists as l (l.path)}
    <button class="row" onclick={() => store.go(l.path)}>
      <Badge color={l.color} icon={l.icon} size={30} />
      <span class="grow ellipsis">{l.name}</span><span class="count">{store.count(l.path) || ""}</span>
      <Icon name="chevron" size={14} stroke="#c7c7cc" width={2.4} />
    </button>
  {/each}
</div>
<div class="foot">
  <button class="btn link tall" onclick={() => (store.listDialog = { editPath: null })}><Icon name="plusCircle" size={22} width={2} />Nowa lista</button>
  <span class="status ellipsis" class:err={!!store.error}>{status}</span>
  <button class="ibtn tall" aria-label="Ustawienia" onclick={() => (store.settingsOpen = true)}><Icon name="gear" size={22} /></button>
  <button class="ibtn tall blue" aria-label="Nowe zadanie w Inbox" onclick={() => store.startCompose({ list: store.inboxPath, date: "" })}><Icon name="plus" size={22} width={2.4} /></button>
</div>

<style>
  .home { padding: calc(16px + env(safe-area-inset-top)) 16px 120px; display: flex; flex-direction: column; gap: 2px; font-size: 17px; }
  h1 { margin: 24px 0 12px; font-size: 34px; }
  .search { display: flex; align-items: center; gap: 8px; min-height: 38px; padding: 0 10px; border-radius: 10px; background: var(--fill); color: var(--muted); margin-bottom: 10px; }
  .search input { flex: 1; }
  .row { display: flex; align-items: center; gap: 12px; min-height: 50px; margin: 0 -8px; padding: 0 8px; border-radius: 10px; text-align: left; }
  .row:active { background: #f2f2f7; }
  .grow { flex: 1; min-width: 0; }
  .count { color: var(--faint); }
  .label { margin: 16px 0 4px; font-size: 13px; }
  .foot { position: fixed; left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: 6px; padding: 8px 16px calc(8px + env(safe-area-inset-bottom)); border-top: 0.5px solid var(--sep); background: rgba(255, 255, 255, 0.94); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); font-size: 15px; }
  .tall { height: 40px; }
  .ibtn.tall { width: 40px; border-radius: 10px; }
  .btn.tall { border-radius: 10px; padding: 0 12px 0 10px; }
  .blue { background: var(--blue); color: #fff; }
  @media (hover: hover) { .blue:hover { background: #0a6fe6; } }
  .status { flex: 1; text-align: center; font-size: 12px; color: #1b7a33; }
  .status.err { color: var(--red); }
</style>
