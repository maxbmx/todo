<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import { githubLoginAvailable, requestDeviceCode, waitForToken, type DeviceCode } from "../../sync/auth/github-device";
  import { listRepos, listRootFolders, suggestFolder, type RepoInfo } from "../../sync/discovery";
  import { DEFAULT_SERVERS, PROVIDER_LABELS, type ProviderKind } from "../../sync/remote";
  import { openConnection } from "../../platform/transfer";
  import Icon from "../Icon.svelte";
  import { app, type Settings } from "../store.svelte";
  import QrScanner from "./QrScanner.svelte";

  /**
   * Kreator połączenia: 1) gdzie są pliki, 2) logowanie albo token, 3) repozytorium z listy,
   * 4) folder (podpowiedziany). Alternatywnie: kod z innego urządzenia (QR + PIN).
   */
  let { onclose, initialSealed = "" }: { onclose: () => void; initialSealed?: string } = $props();

  type Step = "source" | "auth" | "repo" | "folder" | "import";
  let step = $state<Step>(untrack(() => (initialSealed ? "import" : "source")));
  let draft = $state<Settings>({ ...app.settings, token: "", owner: "", repo: "", folder: "todo" });
  let busy = $state(false);
  let error = $state("");

  // logowanie GitHub
  let device = $state<DeviceCode | null>(null);
  let copied = $state(false);
  let abort: AbortController | null = null;
  let manualToken = $state(!githubLoginAvailable());

  // repozytoria i foldery
  let repos = $state<RepoInfo[]>([]);
  let query = $state("");
  let manualRepo = $state(false);
  let folders = $state<string[]>([]);
  let newFolder = $state("todo");

  // import z innego urządzenia
  let sealed = $state(untrack(() => initialSealed));
  let pin = $state("");
  let scanning = $state(false);

  const sources: { id: ProviderKind; hint: string }[] = [
    { id: "github", hint: "github.com" },
    { id: "gitlab", hint: "gitlab.com lub własny serwer" },
    { id: "gitea", hint: "Codeberg, Gitea, Forgejo" },
    { id: "bitbucket", hint: "bitbucket.org" },
    { id: "local", hint: "np. vault Obsidiana w iCloud lub Dropbox" },
  ];
  const visibleSources = $derived(sources.filter((s) => s.id !== "local" || app.canUseLocalFolder));
  const filtered = $derived(repos.filter((r) => `${r.owner}/${r.repo}`.toLowerCase().includes(query.trim().toLowerCase())));

  const TOKEN_STEPS: Record<ProviderKind, string[]> = {
    github: [
      "Otwórz stronę tworzenia tokenu (przycisk niżej) i zaloguj się.",
      "Repository access: Only select repositories → wybierz repozytorium z zadaniami.",
      "Permissions → Repository permissions → Contents: Read and write.",
      "Generate token → skopiuj (github_pat_…) i wklej poniżej.",
    ],
    gitlab: ["Otwórz stronę tokenów (przycisk niżej).", "Add new token → zakres api.", "Create → skopiuj (glpat-…) i wklej poniżej."],
    gitea: ["Otwórz Ustawienia → Aplikacje (przycisk niżej).", "Nowy token → repository: Read and Write.", "Wygeneruj → skopiuj i wklej poniżej."],
    bitbucket: ["W repozytorium: Repository settings → Access tokens → Create.", "Uprawnienie Repositories: Write.", "Skopiuj i wklej poniżej."],
    local: [],
  };

  function tokenUrl(): string {
    const server = (draft.server || DEFAULT_SERVERS[draft.provider] || "").replace(/\/+$/, "");
    if (draft.provider === "github") return "https://github.com/settings/personal-access-tokens/new";
    if (draft.provider === "gitlab") return `${server}/-/user_settings/personal_access_tokens`;
    if (draft.provider === "gitea") return `${server}/user/settings/applications`;
    return "https://bitbucket.org/account/settings/";
  }

  function choose(p: ProviderKind) {
    error = "";
    draft.provider = p;
    draft.server = DEFAULT_SERVERS[p] ?? "";
    manualToken = p !== "github" || !githubLoginAvailable();
    step = "auth";
  }

  async function pickLocalFolder() {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const picked = await open({ directory: true, multiple: false, title: "Wybierz folder z notatkami" });
    if (typeof picked === "string") draft.localPath = picked;
  }

  async function startGithubLogin() {
    error = "";
    busy = true;
    try {
      device = await requestDeviceCode();
      abort = new AbortController();
      draft.token = await waitForToken(device, abort.signal);
      device = null;
      await loadRepos();
    } catch (err) {
      if ((err as Error).name !== "AbortError") error = (err as Error).message;
      device = null;
    } finally {
      busy = false;
    }
  }

  async function copyCode() {
    if (!device) return;
    await navigator.clipboard?.writeText(device.userCode).catch(() => undefined);
    copied = true;
    setTimeout(() => (copied = false), 1500);
  }

  async function loadRepos() {
    error = "";
    busy = true;
    draft.token = draft.token.replace(/\s+/g, "");
    try {
      repos = await listRepos(draft);
      manualRepo = repos.length === 0;
      step = "repo";
    } catch (err) {
      error = (err as Error).message;
    } finally {
      busy = false;
    }
  }

  async function chooseRepo(r: RepoInfo) {
    draft.owner = r.owner;
    draft.repo = r.repo;
    draft.branch = r.branch || "main";
    await loadFolders();
  }

  async function loadFolders() {
    busy = true;
    folders = await listRootFolders(draft);
    draft.folder = suggestFolder(folders);
    newFolder = folders.includes(draft.folder) ? "" : draft.folder;
    busy = false;
    step = "folder";
  }

  async function finish() {
    error = "";
    busy = true;
    try {
      await app.saveSettings({ ...draft, folder: draft.folder.trim().replace(/^\/+|\/+$/g, "") });
      if (app.status.state === "error") error = app.status.message ?? "Nie udało się połączyć";
      else onclose();
    } finally {
      busy = false;
    }
  }

  async function importConnection() {
    error = "";
    busy = true;
    try {
      const data = await openConnection<Partial<Settings>>(sealed, pin);
      await app.saveSettings({ ...app.settings, ...data, localPath: "" });
      history.replaceState(null, "", location.pathname + location.search);
      if (app.status.state === "error") error = app.status.message ?? "Nie udało się połączyć";
      else onclose();
    } catch (err) {
      error = (err as Error).message;
    } finally {
      busy = false;
    }
  }

  function back() {
    error = "";
    abort?.abort();
    device = null;
    step = step === "folder" ? "repo" : step === "repo" ? "auth" : "source";
  }

  onDestroy(() => abort?.abort());
  const canClose = $derived(app.status.state !== "unconfigured");
</script>

<div class="backdrop" role="presentation"></div>
<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="setup-title">
  <header>
    {#if step !== "source"}<button class="nav" onclick={back}><Icon name="back" size={20} /> Wstecz</button>{:else}<span></span>{/if}
    <h2 id="setup-title">Połącz z zadaniami</h2>
    {#if canClose}<button class="nav" onclick={onclose}>Anuluj</button>{:else}<span></span>{/if}
  </header>

  {#if error}<p class="error" role="alert">{error}</p>{/if}

  {#if step === "source"}
    <p class="lead">Gdzie są (lub mają być) Twoje pliki z zadaniami?</p>
    <div class="choices">
      {#each visibleSources as s (s.id)}
        <button class="choice" onclick={() => choose(s.id)}>
          <strong>{PROVIDER_LABELS[s.id]}</strong><small>{s.hint}</small><Icon name="back" size={16} />
        </button>
      {/each}
    </div>
    <button class="secondary" onclick={() => (step = "import")}>Mam kod z innego urządzenia</button>

  {:else if step === "auth"}
    {#if draft.provider === "local"}
      <p class="lead">Wybierz folder z notatkami. Aplikacja będzie miała dostęp tylko do niego.</p>
      <button class="primary" onclick={pickLocalFolder}>{draft.localPath ? `Folder: ${draft.localPath.split(/[\\/]/).pop()}` : "Wybierz folder…"}</button>
      {#if draft.localPath}<button class="primary" onclick={() => (step = "folder")}>Dalej</button>{/if}
    {:else if !manualToken}
      <p class="lead">Zaloguj się na GitHubie i zatwierdź dostęp do repozytorium z zadaniami.</p>
      {#if device}
        <div class="device">
          <p>Wpisz ten kod na stronie GitHuba:</p>
          <button class="code" onclick={copyCode} aria-label="Kopiuj kod">{device.userCode}</button>
          <small>{copied ? "Skopiowano" : "Stuknij, aby skopiować"}</small>
          <a class="primary" href={device.verificationUri} target="_blank" rel="noopener noreferrer" onclick={copyCode}>Otwórz github.com/login/device ↗</a>
          <p class="wait"><span class="spinner" aria-hidden="true"></span> Czekam na zatwierdzenie…</p>
        </div>
      {:else}
        <button class="primary" onclick={startGithubLogin} disabled={busy}>Zaloguj przez GitHub</button>
      {/if}
      <button class="secondary" onclick={() => (manualToken = true)}>Wolę wkleić token</button>
    {:else}
      <p class="lead">Aplikacja potrzebuje tokenu – klucza, który pozwala jej czytać i zapisywać pliki z zadaniami.</p>
      <ol class="steps">{#each TOKEN_STEPS[draft.provider] as s, i (i)}<li>{s}</li>{/each}</ol>
      <a class="secondary link" href={tokenUrl()} target="_blank" rel="noopener noreferrer">Otwórz stronę tworzenia tokenu ↗</a>
      <div class="group">
        {#if draft.provider === "gitlab" || draft.provider === "gitea"}
          <label><span>Serwer</span><input bind:value={draft.server} placeholder={DEFAULT_SERVERS[draft.provider]} autocapitalize="off" autocomplete="off" spellcheck="false" inputmode="url" /></label>
        {/if}
        {#if draft.provider === "bitbucket"}
          <label><span>E-mail</span><input bind:value={draft.username} placeholder="tylko dla tokenu konta" autocapitalize="off" autocomplete="off" spellcheck="false" /></label>
        {/if}
        <label><span>Token</span><input type="password" bind:value={draft.token} placeholder="wklej token" autocomplete="off" /></label>
      </div>
      <button class="primary" onclick={loadRepos} disabled={busy || !draft.token.trim()}>{busy ? "Sprawdzam…" : "Dalej"}</button>
      {#if draft.provider === "github" && githubLoginAvailable()}<button class="secondary" onclick={() => (manualToken = false)}>Zaloguj przez GitHub zamiast tokenu</button>{/if}
    {/if}

  {:else if step === "repo"}
    {#if !manualRepo}
      <p class="lead">Wybierz repozytorium z zadaniami.</p>
      {#if repos.length > 6}<input class="search" type="search" bind:value={query} placeholder="Szukaj repozytorium" aria-label="Szukaj repozytorium" />{/if}
      <div class="choices list">
        {#each filtered as r (`${r.owner}/${r.repo}`)}
          <button class="choice" onclick={() => chooseRepo(r)} disabled={busy}>
            <strong>{r.repo}</strong><small>{r.owner}{r.private ? " · prywatne" : ""}</small><Icon name="back" size={16} />
          </button>
        {/each}
      </div>
      <button class="secondary" onclick={() => (manualRepo = true)}>Nie ma go na liście – wpiszę ręcznie</button>
    {:else}
      <p class="lead">Podaj repozytorium – najprościej wklej jego adres z przeglądarki.</p>
      <div class="group">
        <label><span>Właściciel</span><input bind:value={draft.owner} placeholder="np. jan-kowalski" autocapitalize="off" autocomplete="off" spellcheck="false" /></label>
        <label><span>Repozytorium</span><input bind:value={draft.repo} placeholder="np. notatki" autocapitalize="off" autocomplete="off" spellcheck="false" /></label>
      </div>
      <button class="primary" onclick={loadFolders} disabled={!draft.owner.trim() || !draft.repo.trim() || busy}>Dalej</button>
    {/if}

  {:else if step === "folder"}
    <p class="lead">W którym folderze trzymać listy zadań?</p>
    <div class="choices list">
      {#each folders as f (f)}
        <button class="choice" class:on={draft.folder === f} onclick={() => (draft.folder = f)}><strong>{f}</strong>{#if f === suggestFolder(folders) && folders.includes(f)}<small>podpowiedź</small>{/if}</button>
      {/each}
      <button class="choice" class:on={draft.folder === ""} onclick={() => (draft.folder = "")}><strong>Główny katalog</strong></button>
      <label class="choice new" class:on={draft.folder === newFolder && newFolder !== ""}>
        <strong>Nowy folder</strong>
        <input bind:value={newFolder} oninput={() => (draft.folder = newFolder)} placeholder="np. todo" autocapitalize="off" spellcheck="false" />
      </label>
    </div>
    <button class="primary" onclick={finish} disabled={busy}>{busy ? "Łączę…" : "Gotowe"}</button>

  {:else if step === "import"}
    <p class="lead">Na skonfigurowanym urządzeniu otwórz Ustawienia → „Połącz kolejne urządzenie”, zeskanuj kod QR i wpisz PIN.</p>
    {#if scanning}
      <QrScanner onfound={(s) => ((sealed = s), (scanning = false))} oncancel={() => (scanning = false)} />
    {:else if !sealed}
      <button class="primary" onclick={() => (scanning = true)}>Skanuj kod QR</button>
      <div class="group">
        <label><span>lub link</span><input placeholder="wklej link połączenia" autocapitalize="off" autocomplete="off" spellcheck="false" oninput={(e) => (sealed = (e.currentTarget as HTMLInputElement).value.match(/connect=([\w-]+)/)?.[1] ?? "")} /></label>
      </div>
    {:else}
      <p class="ok">Kod odczytany. Wpisz PIN z drugiego urządzenia.</p>
      <div class="group">
        <label><span>PIN</span><input bind:value={pin} inputmode="numeric" maxlength="6" placeholder="6 cyfr" autocomplete="off" /></label>
      </div>
      <button class="primary" onclick={importConnection} disabled={busy || pin.trim().length !== 6}>{busy ? "Łączę…" : "Połącz"}</button>
    {/if}
  {/if}
</div>

<style>
  .backdrop { position: fixed; inset: 0; z-index: 30; background: rgba(0, 0, 0, 0.32); animation: fade 0.2s; }
  .sheet {
    position: fixed; z-index: 31; left: 50%; top: 50%; transform: translate(-50%, -50%);
    width: min(480px, 100%); max-height: 100%; overflow-y: auto; overscroll-behavior: contain;
    background: var(--bg-sidebar); border-radius: 16px; padding: 12px 18px 22px; box-shadow: var(--shadow-card);
    display: flex; flex-direction: column; gap: 12px; animation: rise 0.3s var(--ease);
  }
  header { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; }
  header h2 { margin: 0; font-size: 1.05em; text-align: center; }
  .nav { display: inline-flex; align-items: center; color: var(--blue); min-height: 44px; }
  header .nav:last-child { justify-self: end; }
  .lead { margin: 4px 2px 0; font-size: 1.05em; line-height: 1.4; }
  .choices { display: flex; flex-direction: column; background: var(--bg-elevated); border-radius: 12px; overflow: hidden; }
  .choices.list { max-height: 46vh; overflow-y: auto; }
  .choice {
    display: grid; grid-template-columns: 1fr auto; align-items: center; text-align: left; gap: 2px 8px; padding: 10px 14px; min-height: 52px;
    border-bottom: 0.5px solid var(--separator); transition: background 0.15s;
  }
  .choice:last-child { border-bottom: 0; }
  .choice:active, .choice:hover { background: var(--fill); }
  .choice.on { background: color-mix(in srgb, var(--blue) 12%, var(--bg-elevated)); }
  .choice small { grid-column: 1; color: var(--label-2); font-size: 0.8em; }
  .choice :global(.icon) { grid-row: 1 / span 2; grid-column: 2; transform: rotate(180deg); color: var(--label-3); }
  .choice.new { grid-template-columns: auto 1fr; }
  .choice.new input { border: 0; outline: 0; background: none; text-align: right; color: var(--label); }
  .primary {
    display: flex; align-items: center; justify-content: center; min-height: 48px; border-radius: 12px;
    background: var(--blue); color: white; font-weight: 600; font-size: 1.02em; text-decoration: none;
  }
  .primary:disabled { opacity: 0.45; }
  .secondary { color: var(--blue); min-height: 44px; font-size: 0.95em; text-align: center; text-decoration: none; }
  .link { display: block; }
  .steps { margin: 0; padding-left: 22px; line-height: 1.5; font-size: 0.92em; color: var(--label); }
  .group { background: var(--bg-elevated); border-radius: 12px; overflow: hidden; }
  label { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 14px; border-bottom: 0.5px solid var(--separator); }
  label:last-child { border-bottom: 0; }
  label span { flex: none; }
  label input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; text-align: right; color: var(--label); }
  label input::placeholder { color: var(--label-3); }
  .search { border: 0; border-radius: 10px; padding: 10px 12px; background: var(--fill); outline: 0; }
  .device { display: grid; gap: 10px; justify-items: center; text-align: center; padding: 16px; background: var(--bg-elevated); border-radius: 12px; }
  .device p { margin: 0; }
  .code { font: 700 32px/1 ui-monospace, "SF Mono", Menlo, monospace; letter-spacing: 0.12em; padding: 10px 16px; border-radius: 10px; background: var(--fill); }
  .device small { color: var(--label-2); }
  .device .primary { width: 100%; }
  .wait { display: inline-flex; align-items: center; gap: 8px; color: var(--label-2); font-size: 0.9em; }
  .spinner { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--label-3); border-top-color: var(--blue); animation: spin 0.8s linear infinite; }
  .error { color: var(--red); margin: 0; }
  .ok { color: var(--green); margin: 0; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes fade { from { opacity: 0; } }
  @keyframes rise { from { opacity: 0; transform: translate(-50%, -47%); } }
  @keyframes up { from { transform: translate(-50%, 100%); } }
  @media (max-width: 700px) {
    .sheet { top: auto; bottom: 0; transform: translateX(-50%); border-radius: 16px 16px 0 0; max-height: 94%; padding-bottom: calc(22px + env(safe-area-inset-bottom)); animation-name: up; }
  }
</style>
