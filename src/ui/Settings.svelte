<script lang="ts">
  import { store } from "../app/store.svelte";
  import { version } from "../../package.json";
  import { hapticsSupported } from "../platform/haptics";
  import Icon from "./Icon.svelte";
  import Switch from "./Switch.svelte";
  import AccountSettings, { type Page } from "./AccountSettings.svelte";

  /** Ustawienia: folder z listami jak w Obsidianie, stan zapisu, ostatnio otwierane foldery. */
  let { phone = false }: { phone?: boolean } = $props();
  const close = () => (store.settingsOpen = false);
  const vaultName = (r: (typeof store.settings.recent)[number]) => (r.kind === "desktop" ? (r.path.split(/[\\/]/).filter(Boolean).pop() ?? r.path) : r.kind === "browser" ? r.name : "Przykładowe listy");
  const folderName = $derived(store.settings.folder ? `${store.vault?.name ?? ""} › ${store.settings.folder}` : (store.vault?.name ?? "Nie wybrano"));
  const isCurrent = (r: (typeof store.settings.recent)[number]) => JSON.stringify(r) === JSON.stringify(store.vault?.saved());
  const bad = $derived(!!store.error || store.saveError);
  const status = $derived(store.saving ? "Zapisywanie…" : store.vault?.kind === "demo" ? "Tryb pokazowy (bez zapisu)" : "Zapisano w plikach");
  /** SET-06: przełącznik tylko tam, gdzie wibracje działają. */
  const haptics = hapticsSupported();
  let page = $state<"main" | "vault">("main");
  /** Konto zamiast folderu (010-sync): podstrony rysuje AccountSettings. */
  const isAccount = $derived(store.vault?.kind === "account");
  let part = $state<Page>("main");
  const TITLES: Record<Page, string> = { main: "Ustawienia", security: "Zabezpieczenia", devices: "Urządzenia", confirm: "Potwierdź zmianę", totp: "Aplikacja z kodami", codes: "Kody odzyskiwania", email: "Adres e-mail", logout: "Wylogować?" };
  const back = () => { if (page === "vault") page = "main"; else part = part === "security" || part === "devices" || part === "logout" ? "main" : "security"; };
</script>

<div class="overlay" role="presentation" onclick={(e) => e.target === e.currentTarget && close()}>
  <div class={["dialog set", { phone }]} role="dialog" aria-label="Ustawienia">
    <div class={["bar", { sheetbar: phone }]}>
      {#if page === "vault" || part !== "main"}<button class="btn link back" onclick={back}><Icon name="back" size={20} />Wstecz</button>{:else}<span></span>{/if}
      <strong>{page === "vault" ? "Otwórz folder" : TITLES[part]}</strong>
      <button class="btn link" onclick={close}>Gotowe</button>
    </div>
    {#if isAccount}<AccountSettings bind:page={part} />{/if}
    {#if page === "main" && part === "main"}
      {#if !isAccount}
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
      {/if}
      <p class="caps sect">Wygląd</p>
      <div class="card group">
        <div class="item plain">
          <span>Motyw</span>
          <div class="seg theme" role="radiogroup" aria-label="Motyw">
            {#each [["system", "Jak system"], ["light", "Jasny"], ["dark", "Ciemny"]] as [v, label] (v)}
              <button role="radio" aria-checked={(store.settings.theme ?? "system") === v} class={{ on: (store.settings.theme ?? "system") === v }} onclick={() => store.setTheme(v as "system" | "light" | "dark")}>{label}</button>
            {/each}
          </div>
        </div>
      </div>
      <p class="caps sect">{haptics ? "Dźwięki i wibracje" : "Dźwięki"}</p>
      <div class="card group">
        <div class="item plain"><span>Dźwięki</span><Switch label="Dźwięki" checked={store.settings.sounds !== false} onchange={(v) => store.setFeedback("sounds", v)} /></div>
        {#if haptics}
          <div class="item plain"><span>Wibracje</span><Switch label="Wibracje" checked={store.settings.haptics !== false} onchange={(v) => store.setFeedback("haptics", v)} /></div>
        {/if}
      </div>
      {#if !isAccount}<p class="note">Aplikacja zapisuje zadania prosto w plikach .md w tym folderze, tak jak Obsidian. Format zadań jak w Obsidian Tasks, a zmiany z innych aplikacji pojawiają się od razu. Synchronizację między urządzeniami robi iCloud Drive (albo Obsidian Sync), nie aplikacja.</p>{/if}
      <p class="about">Autor: Maksymilian Śleziak, Ageno<br />Wersja {version}</p>
    {:else if page === "vault"}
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
  .group { overflow: hidden; border-radius: var(--radius-m); }
  .vault { display: flex; gap: 12px; align-items: center; padding: 12px 14px; border-bottom: 0.5px solid var(--sep); }
  .col { display: flex; flex-direction: column; gap: 1px; min-width: 0; text-align: left; }
  .small { font-size: 12px; }
  .item { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; padding: 0 14px; color: var(--blue); border-bottom: 0.5px solid var(--sep); text-align: left; background: var(--card); }
  .item:last-child { border-bottom: 0; }
  .item.plain { color: var(--text); }
  .bad { color: var(--red); }
  .ok { display: flex; align-items: center; gap: 4px; color: var(--muted); }
  .back { justify-self: start; display: flex; align-items: center; gap: 4px; padding: 0 8px 0 2px; }
  .lead { margin: 4px; font-size: 17px; line-height: 24px; }
  .rec { min-height: 56px; }
  .mark { color: var(--blue); font-weight: 600; }
  .open { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; border-radius: var(--radius-m); background: var(--blue); color: var(--on-accent); font-weight: 600; }
  .theme > button { font-size: 13px; }
  .create { min-height: 44px; border-radius: var(--radius-m); background: var(--fill); color: var(--blue); font-weight: 500; }
  .note { margin: 4px 14px 0; font-size: 12px; color: var(--muted); line-height: 1.4; }
  .about { margin: 8px 14px 0; font-size: 12px; line-height: 16px; color: var(--muted); text-align: center; }
  .set > * { flex-shrink: 0; }
  .phone { gap: 0; padding-left: 16px; padding-right: 16px; }
  .phone .group { border-radius: var(--radius-l); }
  .phone .item { min-height: 52px; padding: 0 18px; font-size: 17px; }
  .phone .vault { padding: 14px 18px; font-size: 17px; }
  .phone .small { font-size: 15px; }
  .phone .sect { margin: 22px 18px 8px; font-size: 17px; font-weight: 600; text-transform: none; letter-spacing: 0; color: var(--faint); }
  .phone .note { margin: 8px 18px 0; font-size: 15px; }
  .phone .about { margin: 24px 18px; font-size: 15px; line-height: 20px; }
  .phone { width: 100%; height: 100%; max-width: none; max-height: none; border-radius: 0; padding-top: calc(12px + env(safe-area-inset-top)); }
</style>
