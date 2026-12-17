<script lang="ts">
  import { SMART } from "../app/model";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";

  /** Ustawienia: vault (jak w Obsidianie), folder z listami, skrót dnia, widoczne listy. */
  let { phone = false }: { phone?: boolean } = $props();
  let screen = $state<"main" | "folder">("main");
  let folders = $state<string[]>([]);
  let advanced = $state(false);

  async function openFolder() {
    folders = (await store.vault?.folders().catch(() => [])) ?? [];
    screen = "folder";
  }
  async function pick() {
    if (await store.chooseVault()) await openFolder();
  }
  async function setFolder(f: string) {
    await store.setFolder(f);
    screen = "main";
  }
  const close = () => (store.settingsOpen = false);
  const vaultName = (r: (typeof store.settings.recent)[number]) => (r.kind === "desktop" ? (r.path.split(/[\\/]/).filter(Boolean).pop() ?? r.path) : r.kind === "browser" ? r.name : "Przykładowy vault");
</script>

<div class="overlay" role="presentation" onclick={(e) => e.target === e.currentTarget && close()}>
  <div class="dialog set" class:phone role="dialog" aria-label="Ustawienia">
    <div class="bar" class:sheetbar={phone}>
      {#if screen !== "main"}<button class="btn link" onclick={() => (screen = "main")}><Icon name="back" size={16} width={2.2} />Wstecz</button>{:else}<span></span>{/if}
      <strong>{screen === "main" ? "Ustawienia" : "Folder z listami"}</strong>
      <button class="btn link" onclick={close}>Gotowe</button>
    </div>

    {#if screen === "main"}
      <p class="caps sect">Vault</p>
      <div class="card group">
        <div class="vault">
          <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#5ac8fa" /></svg>
          <div class="col">
            <strong>{store.vault?.name ?? "Nie wybrano"}</strong>
            <span class="muted small ellipsis" title={store.vault?.location}>{store.vault?.location ?? ""}</span>
            <span class="muted small">Listy zadań w folderze: {store.settings.folder || "(główny folder vaulta)"}</span>
          </div>
        </div>
        {#if store.support !== "none"}
          <button class="item" onclick={pick}>Otwórz inny vault…<Icon name="chevron" size={14} stroke="#c7c7cc" width={2.5} /></button>
        {/if}
        {#each store.settings.recent.filter((r) => JSON.stringify(r) !== JSON.stringify(store.vault?.saved())) as r, i (i)}
          <button class="item plain" onclick={() => store.reopen(r)}>{vaultName(r)}<span class="muted small">ostatnio otwierany</span></button>
        {/each}
        <button class="item" onclick={openFolder}>Zmień folder z listami…<Icon name="chevron" size={14} stroke="#c7c7cc" width={2.5} /></button>
      </div>
      <p class="note">Aplikacja zapisuje zadania prosto w plikach .md w tym folderze, tak jak Obsidian. Synchronizację między urządzeniami robi iCloud Drive (albo Obsidian Sync), nie aplikacja.</p>

      <p class="caps sect">Powiadomienia</p>
      <div class="card group">
        <label class="item plain">
          <span class="row"><Icon name="bell" size={18} stroke="#ff9500" width={2} />Skrót dnia</span>
          <input type="time" aria-label="Godzina skrótu dnia" value={store.settings.digestTime} onchange={(e) => { store.settings.digestTime = (e.target as HTMLInputElement).value; void store.saveSettings(); }} />
        </label>
      </div>
      <p class="note">Codzienne podsumowanie zadań na dziś. Wyczyść godzinę, żeby wyłączyć. Przypomnienia o godzinie ustawiasz w zadaniu.</p>

      <p class="caps sect">Listy na pasku bocznym</p>
      <div class="card group">
        {#each SMART as s (s.id)}
          {@const on = !store.settings.hiddenSmart[s.id]}
          <button class="item plain" role="switch" aria-checked={on} onclick={() => { store.settings.hiddenSmart[s.id] = on; void store.saveSettings(); }}>
            <span class="row"><Icon name={s.id} size={20} stroke={s.id === "today" ? "none" : s.color} fill={s.id === "today" ? s.color : "none"} />{s.label}</span>
            <span class="switch" class:on><span></span></span>
          </button>
        {/each}
      </div>
      <p class="note">Wyłączone listy znikają z paska bocznego. Zadania zostają na swoich listach.</p>

      <button class="caps sect adv" onclick={() => (advanced = !advanced)}>Zaawansowane {advanced ? "▴" : "▾"}</button>
      {#if advanced}
        <div class="card group">
          <div class="item plain"><span>Format zadań</span><span class="muted">Obsidian Tasks</span></div>
          <div class="item plain"><span>Zmiany plików z zewnątrz</span><span class="muted">Odświeżane od razu</span></div>
          <button class="item plain" onclick={() => store.openDemo()}><span>Otwórz przykładowy vault</span><span class="muted">bez zapisu</span></button>
        </div>
      {/if}
      {#if !phone}
        <p class="caps sect">Pomoc</p>
        <div class="card group"><button class="item plain" onclick={() => { close(); store.shortcutsOpen = true; }}><span class="row"><Icon name="keyboard" size={18} stroke="#6e6e73" />Skróty klawiszowe</span><span class="muted">?</span></button></div>
      {/if}
    {:else}
      <p class="lead">W którym folderze vaulta trzymać listy zadań?</p>
      <div class="card group">
        {#each [...new Set([store.settings.folder, "todo", ...folders])].filter((f) => f !== "") as f (f)}
          <button class="item plain" class:sel={store.settings.folder === f} onclick={() => setFolder(f)}>
            <span class="col"><strong>{f}</strong><small class="muted">{folders.includes(f) ? "istniejący folder" : "utworzę nowy folder"}</small></span>
            {#if store.settings.folder === f}<Icon name="check" size={16} />{/if}
          </button>
        {/each}
        <button class="item plain" class:sel={store.settings.folder === ""} onclick={() => setFolder("")}><span class="col"><strong>(główny folder vaulta)</strong><small class="muted">każdy plik .md w vaulcie to lista</small></span></button>
      </div>
      <p class="note">Każdy plik .md w tym folderze to jedna lista (np. inbox.md → Inbox). Inne pliki vaulta zostają nietknięte.</p>
    {/if}
  </div>
</div>

<style>
  .set { width: 480px; max-width: calc(100vw - 24px); background: var(--bg-2); padding: 12px 16px 22px; display: flex; flex-direction: column; gap: 8px; }
  .bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; min-height: 44px; }
  .bar > :last-child { justify-self: end; }
  .bar > :first-child { justify-self: start; }
  .bar strong { font-size: 16px; }
  .sect { margin: 10px 12px 0; text-align: left; }
  .adv { background: none; }
  .group { overflow: hidden; border-radius: 10px; }
  .vault { display: flex; gap: 12px; align-items: center; padding: 12px 14px; border-bottom: 0.5px solid var(--sep); }
  .col { display: flex; flex-direction: column; gap: 1px; min-width: 0; text-align: left; }
  .small { font-size: 12px; }
  .item { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; padding: 0 14px; color: var(--blue); border-bottom: 0.5px solid var(--sep); text-align: left; background: #fff; }
  .item:last-child { border-bottom: 0; }
  .item.plain { color: var(--text); }
  .item.sel { background: #e8f1ff; }
  .row { display: flex; align-items: center; gap: 8px; }
  .note { margin: 4px 14px 0; font-size: 12px; color: var(--muted); line-height: 1.4; }
  .lead { margin: 4px 2px; font-size: 17px; }
  input[type="time"] { padding: 4px 10px; border-radius: 7px; background: var(--fill); }
  .switch { flex: none; position: relative; width: 44px; height: 26px; border-radius: 99px; background: rgba(120, 120, 128, 0.24); transition: background 0.2s; }
  .switch.on { background: var(--green); }
  .switch span { position: absolute; top: 2px; left: 2px; width: 22px; height: 22px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25); transition: left 0.2s; }
  .switch.on span { left: 20px; }
  .set > * { flex-shrink: 0; }
  .phone { gap: 0; padding-left: 16px; padding-right: 16px; }
  .phone .group { border-radius: 26px; }
  .phone .item { min-height: 52px; padding: 0 18px; font-size: 17px; }
  .phone .vault { padding: 14px 18px; font-size: 17px; }
  .phone .small { font-size: 15px; }
  .phone .sect { margin: 22px 18px 8px; font-size: 17px; font-weight: 600; text-transform: none; letter-spacing: 0; color: var(--faint); }
  .phone .note { margin: 8px 18px 0; font-size: 15px; }
  .phone .lead { margin: 8px 18px; }
  .phone .switch { width: 63px; height: 28px; }
  .phone .switch span { width: 37px; height: 24px; border-radius: 99px; }
  .phone .switch.on span { left: 24px; }
  .phone input[type="time"] { -webkit-appearance: none; appearance: none; flex: none; height: 34px; line-height: 34px; padding: 0 12px; border-radius: 99px; font-size: 17px; }
  .phone { width: 100%; height: 100%; max-width: none; max-height: none; border-radius: 0; padding-top: calc(12px + env(safe-area-inset-top)); }
</style>
