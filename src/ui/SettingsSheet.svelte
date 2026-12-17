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

  const EXAMPLES: Record<ProviderKind, { url: string; owner: string; ownerValue: string; repo: string; repoValue: string }> = {
    github: { url: "github.com/jan-kowalski/notatki", owner: "jan-kowalski", ownerValue: "jan-kowalski", repo: "notatki", repoValue: "notatki" },
    gitlab: { url: "gitlab.com/firma/notatki", owner: "firma", ownerValue: "firma", repo: "notatki", repoValue: "notatki" },
    gitea: { url: "codeberg.org/jan/notatki", owner: "jan", ownerValue: "jan", repo: "notatki", repoValue: "notatki" },
    bitbucket: { url: "bitbucket.org/firma/notatki", owner: "firma", ownerValue: "firma", repo: "notatki", repoValue: "notatki" },
    local: { url: "", owner: "", ownerValue: "", repo: "", repoValue: "" },
  };

  const TOKEN_STEPS: Record<ProviderKind, string[]> = {
    github: [
      "Otwórz stronę tworzenia tokenu (link niżej) i zaloguj się do GitHuba.",
      "Token name: np. „Todo”. Expiration: np. 1 rok.",
      "Repository access: Only select repositories → wybierz repozytorium z zadaniami.",
      "Permissions → Repository permissions → Contents: Read and write.",
      "Kliknij Generate token, skopiuj go (zaczyna się od github_pat_) i wklej w pole Token.",
    ],
    gitlab: [
      "Otwórz w GitLabie: Avatar → Edit profile → Access tokens (link niżej).",
      "Add new token: nazwa „Todo”, data wygaśnięcia, zakres (scope): api.",
      "Kliknij Create, skopiuj token (zaczyna się od glpat-) i wklej w pole Token.",
    ],
    gitea: [
      "Otwórz: Ustawienia → Aplikacje → Wygeneruj nowy token (link niżej).",
      "Nazwa „Todo”, uprawnienia: repository – Read and Write.",
      "Wygeneruj, skopiuj token i wklej w pole Token.",
    ],
    bitbucket: [
      "Najprościej: w repozytorium Repository settings → Access tokens → Create.",
      "Nazwa „Todo”, uprawnienie Repositories: Write.",
      "Skopiuj token i wklej w pole Token; pole E-mail zostaw puste.",
    ],
    local: [],
  };

  function tokenUrl(): string {
    const server = (draft.server || DEFAULT_SERVERS[draft.provider] || "").replace(/\/+$/, "");
    switch (draft.provider) {
      case "github": return "https://github.com/settings/personal-access-tokens/new";
      case "gitlab": return `${server}/-/user_settings/personal_access_tokens`;
      case "gitea": return `${server}/user/settings/applications`;
      case "bitbucket": return draft.owner && draft.repo ? `https://bitbucket.org/${draft.owner}/${draft.repo}/admin/access-tokens` : "https://bitbucket.org";
      default: return "#";
    }
  }

  /** Przyjmuje też wklejony adres repozytorium, np. "https://gitlab.com/grupa/projekt". */
  function fromPastedUrl(value: string) {
    const m = /^(?:https?:\/\/)?(?:([^/\s]+\.[^/\s]+)\/)?([^\s]+?)(?:\.git)?\/?$/.exec(value.trim());
    if (!m) return;
    const host = m[1]?.toLowerCase();
    const parts = (m[2] ?? "").split("/").filter(Boolean);
    if (parts.length < 2) return;
    if (host === "github.com") draft.provider = "github";
    else if (host === "bitbucket.org") draft.provider = "bitbucket";
    else if (host?.includes("gitlab")) draft.provider = "gitlab";
    else if (host && (host === "codeberg.org" || host.includes("gitea") || host.includes("forgejo"))) draft.provider = "gitea";
    if (host && (draft.provider === "gitlab" || draft.provider === "gitea")) draft.server = `https://${host}`;
    // Adres z przeglądarki może mieć dalszą część (np. /tree/main/todo) – bierzemy właściciela i nazwę.
    const cut = parts.findIndex((p) => p === "-" || p === "tree" || p === "blob" || p === "src");
    const clean = cut > 0 ? parts.slice(0, cut) : parts;
    draft.repo = clean.pop() ?? "";
    draft.owner = clean.join("/"); // GitLab: podgrupy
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
  <p class="intro">Aplikacja czyta i zapisuje zadania w plikach Markdown w Twoim repozytorium (lub folderze). Najprościej: wklej adres repozytorium, a pola uzupełnią się same.</p>
  <div class="group">
    <label>
      <span class="name">Usługa<small>Gdzie leżą pliki z zadaniami</small></span>
      <select value={draft.provider} onchange={(e) => chooseProvider((e.currentTarget as HTMLSelectElement).value as ProviderKind)}>
        {#each providers as p (p)}<option value={p}>{PROVIDER_LABELS[p]}</option>{/each}
      </select>
    </label>
    {#if isLocal}
      <div class="row">
        <span class="name">Folder<small>Np. vault Obsidiana w iCloud lub Dropbox</small></span>
        <button class="pick" onclick={pickFolder}>{draft.localPath ? draft.localPath.split(/[\\/]/).pop() : "Wybierz…"}</button>
      </div>
    {:else}
      <label>
        <span class="name">Adres repozytorium<small>Skopiuj z przeglądarki, np. {EXAMPLES[draft.provider].url}</small></span>
        <input placeholder="wklej adres" autocapitalize="off" autocomplete="off" spellcheck="false" inputmode="url" oninput={(e) => fromPastedUrl((e.currentTarget as HTMLInputElement).value)} />
      </label>
      {#if needsServer}
        <label><span class="name">Serwer<small>Adres strony, na której masz konto</small></span><input bind:value={draft.server} placeholder={DEFAULT_SERVERS[draft.provider]} autocapitalize="off" autocomplete="off" spellcheck="false" inputmode="url" /></label>
      {/if}
      <label>
        <span class="name">{draft.provider === "bitbucket" ? "Workspace" : draft.provider === "gitlab" ? "Grupa / użytkownik" : "Właściciel"}<small>Pierwsza część adresu, np. {EXAMPLES[draft.provider].owner}</small></span>
        <input bind:value={draft.owner} placeholder={EXAMPLES[draft.provider].ownerValue} autocapitalize="off" autocomplete="off" spellcheck="false" />
      </label>
      <label>
        <span class="name">Repozytorium<small>Druga część adresu, np. {EXAMPLES[draft.provider].repo}</small></span>
        <input bind:value={draft.repo} placeholder={EXAMPLES[draft.provider].repoValue} autocapitalize="off" autocomplete="off" spellcheck="false" />
      </label>
      <label>
        <span class="name">Gałąź<small>Zwykle main – zostaw, jeśli nie wiesz</small></span>
        <input bind:value={draft.branch} placeholder="main" autocapitalize="off" spellcheck="false" />
      </label>
    {/if}
    <label>
      <span class="name">Folder z zadaniami<small>Folder z plikami list, np. todo (inbox.md, praca.md…). Pusty = główny katalog</small></span>
      <input bind:value={draft.folder} placeholder="todo" autocapitalize="off" spellcheck="false" />
    </label>
    {#if draft.provider === "bitbucket"}
      <label><span class="name">E-mail<small>Tylko dla tokenu API konta Atlassian</small></span><input bind:value={draft.username} placeholder="opcjonalnie" autocapitalize="off" autocomplete="off" spellcheck="false" /></label>
    {/if}
    {#if !isLocal}
      <label>
        <span class="name">Token<small>Klucz dostępu – instrukcja poniżej</small></span>
        <input type="password" bind:value={draft.token} placeholder="wklej token" autocomplete="off" />
      </label>
    {/if}
  </div>

  {#if !isLocal}
    <details class="howto" open={!app.settings.token}>
      <summary>Jak zdobyć token ({PROVIDER_LABELS[draft.provider]})</summary>
      <ol>
        {#each TOKEN_STEPS[draft.provider] as step, i (i)}<li>{step}</li>{/each}
      </ol>
      <a href={tokenUrl()} target="_blank" rel="noopener noreferrer">Otwórz stronę tworzenia tokenu ↗</a>
      <p>Token zostaje tylko na tym urządzeniu i jest wysyłany wyłącznie do wybranej usługi. Daj mu dostęp tylko do jednego repozytorium.</p>
    </details>
  {:else}
    <p class="note">Aplikacja ma dostęp tylko do wybranego folderu.</p>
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
  .name { display: flex; flex-direction: column; gap: 1px; padding: 8px 0; white-space: normal !important; flex: 1 1 auto !important; max-width: 62%; }
  .name small { font-size: 0.74em; color: var(--label-2); line-height: 1.3; }
  .intro { margin: 0 14px 8px; font-size: 0.82em; color: var(--label-2); line-height: 1.45; }
  .howto { margin: 10px 4px 0; padding: 10px 14px; border-radius: 10px; background: var(--bg-elevated); font-size: 0.85em; }
  .howto summary { cursor: pointer; font-weight: 600; color: var(--blue); min-height: 28px; display: flex; align-items: center; }
  .howto ol { margin: 8px 0; padding-left: 20px; line-height: 1.5; }
  .howto li { margin-bottom: 4px; }
  .howto a { color: var(--blue); font-weight: 600; text-decoration: none; }
  .howto p { margin: 8px 0 0; color: var(--label-2); font-size: 0.92em; }
  label input, label select { flex: 1; min-width: 0; border: 0; outline: 0; background: none; text-align: right; color: var(--label); }
  /* Przykład w pustym polu wyraźnie jaśniejszy niż wpisana wartość. */
  label input::placeholder { color: var(--label-3); opacity: 1; }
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
