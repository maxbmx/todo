<script lang="ts">
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";

  /** Ustawienia (MVP): folder z listami jak w Obsidianie, stan zapisu, ostatnio otwierane foldery. */
  let { phone = false }: { phone?: boolean } = $props();
  const close = () => (store.settingsOpen = false);
  const vaultName = (r: (typeof store.settings.recent)[number]) => (r.kind === "desktop" ? (r.path.split(/[\\/]/).filter(Boolean).pop() ?? r.path) : r.kind === "browser" ? r.name : "Przykładowe listy");
  const folderName = $derived(store.settings.folder ? `${store.vault?.name ?? ""} › ${store.settings.folder}` : (store.vault?.name ?? "Nie wybrano"));
  const isCurrent = (r: (typeof store.settings.recent)[number]) => JSON.stringify(r) === JSON.stringify(store.vault?.saved());
  const bad = $derived(!!store.error || store.saveError);
  const status = $derived(store.saving ? "Zapisywanie…" : store.vault?.kind === "demo" ? "Tryb pokazowy (bez zapisu)" : "Zapisano w plikach");
  let page = $state<"main" | "vault">("main");
</script>

<div class="overlay" role="presentation" onclick={(e) => e.target === e.currentTarget && close()}>
  <div class="dialog set" class:phone role="dialog" aria-label="Ustawienia">
    <div class="bar" class:sheetbar={phone}>
      {#if page === "vault"}<button class="btn link back" onclick={() => (page = "main")}><Icon name="back" size={20} />Wstecz</button>{:else}<span></span>{/if}
      <strong>{page === "vault" ? "Otwórz folder" : "Ustawienia"}</strong>
      <button class="btn link" onclick={close}>Gotowe</button>
    </div>
    {#if page === "main"}
      <p class="caps sect">Folder z listami</p>
      <div class="card group">
        <div class="vault">
          <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#5ac8fa" /><path d="M3 10h18" stroke="#ffffff" stroke-opacity="0.5" /></svg>
          <div class="col">
            <strong class="ellipsis">{folderName}</strong>
            <span class="muted small ellipsis" title={store.vault?.location}>{store.vault?.location ?? ""}</span>
          </div>
        </div>
        <div class="item plain">
          <span>Zapis</span>
          {#if bad}<span class="bad">Nie zapisano</span>{:else}<span class="ok">{#if !store.saving && store.vault?.kind !== "demo"}<Icon name="check" size={16} />{/if}{status}</span>{/if}
        </div>
        {#if store.support !== "none"}
          <button class="item" onclick={() => (page = "vault")}>Otwórz inny folder<Icon name="chevron" size={16} stroke="var(--circle)" /></button>
        {/if}
      </div>
      <p class="caps sect">Wygląd</p>
      <div class="card group">
        <div class="item plain">
          <span>Motyw</span>
          <div class="seg theme" role="radiogroup" aria-label="Motyw">
            {#each [["system", "Jak system"], ["light", "Jasny"], ["dark", "Ciemny"]] as [v, label] (v)}
              <button role="radio" aria-checked={(store.settings.theme ?? "system") === v} class:on={(store.settings.theme ?? "system") === v} onclick={() => store.setTheme(v as "system" | "light" | "dark")}>{label}</button>
            {/each}
          </div>
        </div>
      </div>
      <p class="note">Aplikacja zapisuje zadania prosto w plikach .md w tym folderze, tak jak Obsidian. Format zadań jak w Obsidian Tasks, a zmiany z innych aplikacji pojawiają się od razu. Synchronizację między urządzeniami robi iCloud Drive (albo Obsidian Sync), nie aplikacja.</p>
    {:else}
      <p class="lead">Wybierz folder z listami zadań – na przykład folder todo w vaultcie Obsidiana. Każdy plik .md w tym folderze to jedna lista.</p>
      {#if store.settings.recent.length}
        <p class="caps sect">Ostatnio otwierane</p>
        <div class="card group">
          {#each store.settings.recent as r, i (i)}
            <button class="item plain rec" onclick={() => (isCurrent(r) ? (page = "main") : store.reopen(r))}>
              <span class="col"><strong class="ellipsis">{vaultName(r)}</strong><small class="muted small ellipsis">{r.kind === "desktop" ? r.path : r.kind === "browser" ? "Folder w przeglądarce" : "Przykładowe listy"}</small></span>
              <span class="mark">{isCurrent(r) ? "✓" : ""}</span>
            </button>
          {/each}
        </div>
      {/if}
      <button class="open" onclick={() => store.chooseFolder()}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#ffffff" /><path d="M3 10h18" stroke="#ffffff" stroke-opacity="0.5" /></svg>Otwórz folder</button>
      <button class="create" onclick={() => store.chooseFolder()}>Utwórz nowy folder</button>
      <p class="note">Na iPhonie folder wybierasz w aplikacji Pliki, np. iCloud Drive › Obsidian. Na Macu i Windows w zwykłym oknie wyboru folderu.</p>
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
  .group { overflow: hidden; border-radius: 10px; }
  .vault { display: flex; gap: 12px; align-items: center; padding: 12px 14px; border-bottom: 0.5px solid var(--sep); }
  .col { display: flex; flex-direction: column; gap: 1px; min-width: 0; text-align: left; }
  .small { font-size: 12px; }
  .item { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; padding: 0 14px; color: var(--blue); border-bottom: 0.5px solid var(--sep); text-align: left; background: var(--card); }
  .item:last-child { border-bottom: 0; }
  .item.plain { color: var(--text); }
  .bad { color: var(--red); }
  .ok { display: flex; align-items: center; gap: 4px; color: var(--muted); }
  .back { justify-self: start; display: flex; align-items: center; gap: 4px; padding: 0; }
  .lead { margin: 4px; font-size: 17px; line-height: 24px; }
  .rec { min-height: 56px; }
  .mark { color: var(--blue); font-weight: 600; }
  .open { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; border-radius: 12px; background: var(--blue); color: #fff; font-weight: 600; }
  .theme > button { min-height: 28px; font-size: 13px; }
  .theme > button.on { background: var(--card); color: var(--text); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15); }
  .create { min-height: 44px; border-radius: 12px; background: var(--fill); color: var(--blue); font-weight: 500; }
  .note { margin: 4px 14px 0; font-size: 12px; color: var(--muted); line-height: 1.4; }
  .set > * { flex-shrink: 0; }
  .phone { gap: 0; padding-left: 16px; padding-right: 16px; }
  .phone .group { border-radius: 26px; }
  .phone .item { min-height: 52px; padding: 0 18px; font-size: 17px; }
  .phone .vault { padding: 14px 18px; font-size: 17px; }
  .phone .small { font-size: 15px; }
  .phone .sect { margin: 22px 18px 8px; font-size: 17px; font-weight: 600; text-transform: none; letter-spacing: 0; color: var(--faint); }
  .phone .note { margin: 8px 18px 0; font-size: 15px; }
  .phone { width: 100%; height: 100%; max-width: none; max-height: none; border-radius: 0; padding-top: calc(12px + env(safe-area-inset-top)); }
</style>
