<script lang="ts">
  import { store } from "../app/store.svelte";
  import { account } from "../app/account.svelte";
  import Icon from "./Icon.svelte";

  /** Start bez vaulta – jak w Obsidianie: wybierz folder z notatkami, potem folder z listami. */
  let step = $state<"vault" | "folder">("vault");
  let folders = $state<string[]>([]);
  let busy = $state(false);
  const name = (r: (typeof store.settings.recent)[number]) => (r.kind === "desktop" ? (r.path.split(/[\\/]/).filter(Boolean).pop() ?? r.path) : r.kind === "browser" ? r.name : "Przykładowy vault");

  /** SYNC-14: Safari i aplikacja z ekranu początkowego mają na iPhonie osobną pamięć, więc najpierw ekran początkowy. */
  const addFirst = /iPhone|iPad/.test(navigator.userAgent) && !window.matchMedia("(display-mode: standalone)").matches;

  async function pick() {
    busy = true;
    try {
      if (await store.chooseVault()) {
        folders = (await store.vault?.folders().catch(() => [])) ?? [];
        step = "folder";
      }
    } finally {
      busy = false;
    }
  }
  async function done(folder: string) {
    await store.setFolder(folder);
    store.welcomeDone = true;
  }
</script>

<div class="welcome">
  <div class="box">
    <img src="./icon.svg" alt="" width="72" height="72" />
    {#if step === "vault"}
      <h1>Todo</h1>
      <p class="muted">Listy zadań w zwykłych plikach Markdown. {account.enabled ? "Zaloguj się, żeby mieć je na każdym urządzeniu, albo wskaż" : "Wskaż"} folder z notatkami – na przykład vault Obsidiana w iCloud Drive. Aplikacja zapisuje zadania prosto w nim.</p>
      {#if account.enabled}
        {#if account.problem}<p class="warn" role="alert">{account.problem}</p>{/if}
        <button class="btn primary big" onclick={() => account.login()}>Zaloguj się</button>
        {#if addFirst}<p class="muted small">Najpierw dodaj Todo do ekranu początkowego: Udostępnij, potem „Do ekranu początkowego”. Tam zalogujesz się raz, a zadania zostaną na telefonie.</p>{/if}
      {/if}
      {#if store.support !== "none"}
        <button class={["btn big", { primary: !account.enabled }]} disabled={busy} onclick={pick}><Icon name="folder" size={18} />Otwórz folder vaulta…</button>
        {#if store.settings.recent.length}
          <div class="recent card">
            <span class="caps">Ostatnio otwierane</span>
            {#each store.settings.recent as r, i (i)}
              <button class="item" onclick={async () => { if (await store.reopen(r)) store.welcomeDone = true; }}>{name(r)}<Icon name="chevron" size={14} stroke="var(--circle)" /></button>
            {/each}
          </div>
        {/if}
      {:else if !account.enabled}
        <p class="warn">Ta przeglądarka nie pozwala stronom otwierać folderów na dysku. Otwórz ją w aplikacji na Maca lub Windows albo w Chrome lub Edge na komputerze. Aplikacja na iPhone'a jest w przygotowaniu – tu możesz wypróbować przykładowy vault.</p>
      {/if}
      <button class="btn big" onclick={async () => { await store.openDemo(); store.welcomeDone = true; }}>Wypróbuj na przykładowym vaulcie</button>
    {:else}
      <h1>Folder z listami</h1>
      <p class="muted">Vault <strong>{store.vault?.name}</strong>. W którym jego folderze trzymać listy zadań? Każdy plik .md tam to jedna lista.</p>
      <div class="recent card">
        {#each [...new Set(["todo", ...folders])] as f (f)}
          <button class="item" onclick={() => done(f)}><span><strong>{f}</strong> <small class="muted">{folders.includes(f) ? "istniejący folder" : "utworzę nowy"}</small></span><Icon name="chevron" size={14} stroke="var(--circle)" /></button>
        {/each}
        <button class="item" onclick={() => done("")}><span><strong>Cały vault</strong> <small class="muted">każdy plik .md to lista</small></span><Icon name="chevron" size={14} stroke="var(--circle)" /></button>
      </div>
    {/if}
  </div>
</div>

<style>
  .welcome { box-sizing: border-box; min-height: 100%; display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; padding: calc(24px + env(safe-area-inset-top)) 20px calc(24px + env(safe-area-inset-bottom)); background: var(--bg-2); }
  .box { width: 100%; max-width: 420px; min-width: 0; display: flex; flex-direction: column; align-items: stretch; gap: 14px; text-align: center; }
  img { align-self: center; border-radius: var(--radius-l); }
  h1 { margin: 0; font-size: 28px; }
  p { margin: 0; line-height: 1.45; }
  .big { min-height: 44px; font-size: 15px; }
  .small { font-size: 13px; }
  .warn { overflow-wrap: anywhere; padding: 12px; border-radius: var(--radius-m); background: color-mix(in srgb, var(--warning) 14%, var(--bg)); color: var(--text); font-size: 13px; text-align: left; }
  .recent { display: flex; flex-direction: column; text-align: left; overflow: hidden; }
  .recent .caps { padding: 10px 14px 4px; }
  .item { display: flex; align-items: center; justify-content: space-between; min-height: 48px; padding: 0 14px; border-top: 0.5px solid var(--sep); text-align: left; }
  @media (hover: hover) { .item:hover { background: var(--bg-hover); } }
</style>
