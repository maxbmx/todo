<script lang="ts">
  import { DEFAULT_SERVERS, PROVIDER_LABELS, PROVIDERS, type ProviderKind } from "../sync/remote";
  import { app, type Settings } from "./store.svelte";

  let { onclose }: { onclose: () => void } = $props();
  let draft = $state<Settings>({ ...app.settings });
  let saving = $state(false);
  let localError = $state("");

  const needsServer = $derived(draft.provider === "gitlab" || draft.provider === "gitea");
  const isLocal = $derived(draft.provider === "local");
  const providers = $derived(PROVIDERS.filter((p) => p !== "local" || app.canUseLocalFolder));

  const TOKEN_HELP: Record<ProviderKind, string> = {
    github: "Token fine-grained: tylko to repozytorium, uprawnienie Contents: Read and write.",
    gitlab: "Personal/Project Access Token z zakresem api (lub read_repository + write_repository).",
    gitea: "Token aplikacji z uprawnieniem repository: Read and Write.",
    bitbucket: "Token API (z e-mailem w polu Użytkownik) lub token dostępu repozytorium (bez użytkownika), uprawnienie repository:write.",
    local: "",
  };

  /** Przyjmuje też wklejony adres repozytorium, np. "https://gitlab.com/grupa/projekt". */
  function fromPastedUrl(value: string) {
    const m = /^(?:https?:\/\/)?([^/\s]+)\/(.+?)(?:\.git)?\/?$/.exec(value.trim());
    if (!m || !m[1]?.includes(".")) return;
    const host = m[1].toLowerCase();
    const parts = (m[2] ?? "").split("/").filter(Boolean);
    if (parts.length < 2) return;
    if (host === "github.com") draft.provider = "github";
    else if (host === "bitbucket.org") draft.provider = "bitbucket";
    else if (host.includes("gitlab")) draft.provider = "gitlab";
    else if (host === "codeberg.org" || host.includes("gitea") || host.includes("forgejo")) draft.provider = "gitea";
    if (draft.provider === "gitlab" || draft.provider === "gitea") draft.server = `https://${host}`;
    draft.repo = parts.pop() ?? "";
    draft.owner = parts.join("/"); // GitLab: podgrupy
  }

  function chooseProvider(p: ProviderKind) {
    draft.provider = p;
    draft.server = DEFAULT_SERVERS[p] ?? "";
  }

  async function pickFolder() {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const picked = await open({ directory: true, multiple: false, title: "Wybierz folder z notatkami" });
    if (typeof picked === "string") draft.localPath = picked;
  }

  async function save() {
    localError = "";
    saving = true;
    try {
      await app.saveSettings({
        ...draft,
        owner: draft.owner.trim(),
        repo: draft.repo.trim(),
        branch: draft.branch.trim() || "main",
        folder: draft.folder.trim().replace(/^\/+|\/+$/g, ""),
        server: draft.server.trim(),
        username: draft.username.trim(),
        token: draft.token.replace(/\s+/g, ""), // wklejony token często ma spację lub nową linię
      });
      if (app.status.state === "idle" || app.status.state === "offline") onclose();
    } catch (err) {
      localError = (err as Error).message;
    } finally {
      saving = false;
    }
  }
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && onclose()} />

<div class="backdrop" role="presentation" onclick={onclose}></div>
<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="settings-title">
  <header>
    <button onclick={onclose}>Anuluj</button>
    <h2 id="settings-title">Ustawienia</h2>
    <button class="primary" onclick={save} disabled={saving}>{saving ? "Łączę…" : "Zapisz"}</button>
  </header>

  {#if !saving && (localError || app.status.state === "error")}
    <p class="error" role="alert">{localError || app.status.message}</p>
  {/if}
  {#if app.pending() > 0}
    <p class="warn">Niewysłane zmiany: {app.pending()}. Zmiana źródła porzuci je – najpierw je zsynchronizuj.</p>
  {/if}

  <p class="section">Źródło plików</p>
  <div class="group">
    <label>
      <span>Usługa</span>
      <select value={draft.provider} onchange={(e) => chooseProvider((e.currentTarget as HTMLSelectElement).value as ProviderKind)}>
        {#each providers as p (p)}<option value={p}>{PROVIDER_LABELS[p]}</option>{/each}
      </select>
    </label>
    {#if isLocal}
      <div class="row">
        <span>Folder</span>
        <button class="pick" onclick={pickFolder}>{draft.localPath ? draft.localPath.split(/[\\/]/).pop() : "Wybierz…"}</button>
      </div>
    {:else}
      {#if needsServer}
        <label><span>Serwer</span><input bind:value={draft.server} placeholder={DEFAULT_SERVERS[draft.provider]} autocapitalize="off" autocomplete="off" spellcheck="false" inputmode="url" /></label>
      {/if}
      <label><span>{draft.provider === "bitbucket" ? "Workspace" : draft.provider === "gitlab" ? "Grupa" : "Właściciel"}</span><input bind:value={draft.owner} placeholder="np. jan-kowalski" autocapitalize="off" autocomplete="off" spellcheck="false" /></label>
      <label><span>Repozytorium</span><input bind:value={draft.repo} placeholder="nazwa lub adres" autocapitalize="off" autocomplete="off" spellcheck="false" onchange={(e) => fromPastedUrl((e.currentTarget as HTMLInputElement).value)} /></label>
      <label><span>Gałąź</span><input bind:value={draft.branch} autocapitalize="off" spellcheck="false" /></label>
    {/if}
    <label><span>Folder z zadaniami</span><input bind:value={draft.folder} placeholder="np. todo" autocapitalize="off" spellcheck="false" /></label>
    {#if draft.provider === "bitbucket"}
      <label><span>Użytkownik</span><input bind:value={draft.username} placeholder="e-mail (opcjonalnie)" autocapitalize="off" autocomplete="off" spellcheck="false" /></label>
    {/if}
    {#if !isLocal}
      <label><span>Token</span><input type="password" bind:value={draft.token} placeholder="wklej token" autocomplete="off" /></label>
    {/if}
  </div>
  {#if isLocal}
    <p class="note">Np. vault Obsidiana w iCloud lub Dropbox. Aplikacja ma dostęp tylko do wybranego folderu.</p>
  {:else}
    <p class="note">{TOKEN_HELP[draft.provider]} W polu Repozytorium możesz wkleić pełny adres. Token zostaje tylko na tym urządzeniu.</p>
  {/if}

  <p class="section">Powiadomienia</p>
  <div class="group">
    <label><span>Skrót dnia</span><input type="time" bind:value={draft.digestTime} /></label>
  </div>
  <p class="note">Codzienne podsumowanie zadań na dziś. Puste pole wyłącza skrót. Przypomnienia o godzinie ustawiasz w zadaniu.</p>
</div>

<style>
  .backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.3); z-index: 20; animation: fade 0.2s; }
  .sheet {
    position: fixed; z-index: 21; left: 50%; top: 50%; transform: translate(-50%, -50%);
    width: min(540px, 100%); max-height: 100%; overflow-y: auto; overscroll-behavior: contain;
    background: var(--bg-sidebar); border-radius: 14px; padding: 12px 16px 20px; box-shadow: var(--shadow-card);
    animation: rise 0.3s var(--ease);
  }
  @keyframes fade { from { opacity: 0; } }
  @keyframes rise { from { opacity: 0; transform: translate(-50%, -47%); } }
  @keyframes up { from { transform: translate(-50%, 100%); } }
  header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
  header h2 { font-size: 1.05em; margin: 0; }
  header button { color: var(--blue); min-height: 44px; padding: 0 4px; }
  header .primary { font-weight: 600; }
  header button:disabled { opacity: 0.5; }
  .section { margin: 18px 12px 6px; font-size: 0.8em; text-transform: uppercase; color: var(--label-2); letter-spacing: 0.02em; }
  .group { background: var(--bg-elevated); border-radius: 10px; overflow: hidden; }
  label, .row { display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 14px; border-bottom: 0.5px solid var(--separator); }
  label:last-child, .row:last-child { border-bottom: 0; }
  label span, .row span { flex: none; white-space: nowrap; }
  label input, label select { flex: 1; min-width: 0; border: 0; outline: 0; background: none; text-align: right; color: var(--label-2); }
  label select { text-align-last: right; }
  label input[type="time"] { min-height: 30px; }
  .pick { margin-left: auto; color: var(--blue); max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .note { margin: 6px 14px 0; font-size: 0.78em; color: var(--label-2); line-height: 1.45; }
  .error { color: var(--red); margin: 6px 14px 10px; font-size: 0.9em; }
  .warn { color: var(--orange); margin: 6px 14px 10px; font-size: 0.85em; }
  @media (max-width: 700px) {
    .sheet { top: auto; bottom: 0; transform: translateX(-50%); border-radius: 14px 14px 0 0; padding-bottom: calc(20px + env(safe-area-inset-bottom)); max-height: 92%; animation-name: up; }
  }
</style>
