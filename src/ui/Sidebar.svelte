<script lang="ts">
  import { dnd } from "../app/dnd.svelte";
  import { SMART } from "../app/model";
  import { store } from "../app/store.svelte";
  import Badge from "./Badge.svelte";
  import Icon from "./Icon.svelte";

  /** Pasek boczny (Mac/Windows): szukaj, listy inteligentne, moje listy, stopka z ustawieniami. */
  const smart = $derived(SMART.filter((s) => !store.settings.hiddenSmart[s.id]));
  const status = $derived(store.error ? "Błąd zapisu" : store.saving ? "Zapisywanie…" : store.vault?.kind === "demo" ? "Tryb pokazowy" : "Zapisano w vaulcie");
</script>

<nav class="side" aria-label="Listy">
  <label class="search">
    <Icon name="search" size={14} width={2} />
    <input placeholder="Szukaj" aria-label="Szukaj" autocomplete="off" value={store.query} oninput={(e) => store.search((e.target as HTMLInputElement).value)} />
    {#if store.query}<button class="clear" aria-label="Wyczyść" onclick={() => store.search("")}>×</button>{/if}
  </label>
  {#each smart as s (s.id)}
    <button class="nav" class:active={store.view === s.id} class:drop={s.id === "inbox" && dnd.drag && dnd.target.list === store.inboxPath} data-list={s.id === "inbox" ? store.inboxPath : undefined} onclick={() => store.go(s.id)}>
      <Icon name={s.id} size={18} stroke={s.id === "today" ? "none" : s.color} fill={s.id === "today" ? s.color : "none"} />
      <span class="grow">{s.label}</span>
      <span class="count">{store.count(s.id) || ""}</span>
    </button>
  {/each}
  <p class="caps label">Moje listy</p>
  {#each store.userLists as l (l.path)}
    <button class="nav" class:active={store.view === l.path} class:drop={dnd.drag && dnd.target.list === l.path} data-list={l.path} onclick={() => store.go(l.path)}>
      <Badge color={l.color} icon={l.icon} size={20} />
      <span class="grow ellipsis">{l.name}</span>
      <span class="count">{store.count(l.path) || ""}</span>
    </button>
  {/each}
  <div class="grow"></div>
  <div class="foot">
    <button class="btn link small" onclick={() => (store.listDialog = { editPath: null })}><Icon name="plusCircle" size={14} width={2} />Nowa lista</button>
    <span class="status ellipsis" class:err={!!store.error} title={store.error || store.vault?.location}>{status}</span>
    <button class="ibtn" aria-label="Skróty klawiszowe" title="Skróty klawiszowe (?)" onclick={() => (store.shortcutsOpen = true)}><Icon name="keyboard" size={16} /></button>
    <button class="ibtn" aria-label="Ustawienia" title="Ustawienia (⌘,)" onclick={() => (store.settingsOpen = true)}><Icon name="gear" size={16} /></button>
  </div>
</nav>

<style>
  .side { flex: 0 0 236px; background: var(--side); border-right: 0.5px solid #d8d8de; padding: 40px 10px 12px; display: flex; flex-direction: column; gap: 2px; min-height: 0; overflow-y: auto; }
  .search { display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 8px; border-radius: 8px; background: var(--fill); color: var(--muted); margin-bottom: 12px; }
  .search input { flex: 1; font-size: 13px; color: var(--text); }
  .clear { width: 16px; height: 16px; border-radius: 50%; background: #aeaeb2; color: #fff; font-size: 11px; line-height: 16px; }
  .nav { display: flex; align-items: center; gap: 8px; width: 100%; padding: 5px 8px; border-radius: 7px; text-align: left; transition: background 0.12s; }
  @media (hover: hover) { .nav:hover { background: rgba(120, 120, 128, 0.1); } }
  .nav.active { background: rgba(120, 120, 128, 0.18); font-weight: 600; }
  .nav.drop { background: var(--blue-soft); box-shadow: inset 0 0 0 2px var(--blue); }
  .count { font-size: 12px; color: var(--muted); font-weight: 400; }
  .grow { flex: 1; min-width: 0; }
  .label { margin: 18px 8px 4px; font-size: 11px; }
  .foot { display: flex; align-items: center; gap: 4px; border-top: 0.5px solid #d8d8de; padding-top: 8px; }
  .small { font-size: 12px; padding: 0 8px; }
  .status { flex: 1; text-align: center; color: #1b7a33; font-size: 11px; }
  .status.err { color: var(--red); }
</style>
