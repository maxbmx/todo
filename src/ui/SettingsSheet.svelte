<script lang="ts">
  import { PROVIDER_LABELS } from "../sync/remote";
  import { app } from "./store.svelte";

  let { onclose, onchangesource, onconnectdevice }: { onclose: () => void; onchangesource: () => void; onconnectdevice: () => void } = $props();

  let folder = $state(app.settings.folder);
  let branch = $state(app.settings.branch);
  let digestTime = $state(app.settings.digestTime);
  let saving = $state(false);

  const s = $derived(app.settings);
  const where = $derived(s.provider === "local" ? (s.localPath.split(/[\\/]/).pop() ?? s.localPath) : `${s.owner}/${s.repo}`);
  const statusText = $derived.by(() => {
    const st = app.status;
    if (st.state === "error") return st.message ?? "Błąd połączenia";
    if (st.state === "offline") return "Brak połączenia – zmiany poczekają";
    if (st.state === "syncing") return "Synchronizacja…";
    return st.lastSync ? `Zsynchronizowano ${new Date(st.lastSync).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })}` : "Połączono";
  });

  async function save() {
    saving = true;
    await app.saveSettings({ ...app.settings, folder: folder.trim().replace(/^\/+|\/+$/g, ""), branch: branch.trim() || "main", digestTime });
    saving = false;
    onclose();
  }
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && onclose()} />

<div class="backdrop" role="presentation" onclick={onclose}></div>
<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="settings-title">
  <header>
    <button onclick={onclose}>Anuluj</button>
    <h2 id="settings-title">Ustawienia</h2>
    <button class="primary" onclick={save} disabled={saving}>Zapisz</button>
  </header>

  <p class="section">Połączenie</p>
  <div class="group">
    <div class="summary">
      <strong>{PROVIDER_LABELS[s.provider]}</strong>
      <span>{where}{s.folder ? ` · folder ${s.folder}` : ""}</span>
      <small class:bad={app.status.state === "error"}>{statusText}</small>
    </div>
    <button class="action" onclick={onchangesource}>Zmień źródło…</button>
    {#if s.provider !== "local"}<button class="action" onclick={onconnectdevice}>Połącz kolejne urządzenie (kod QR)…</button>{/if}
  </div>

  <p class="section">Powiadomienia</p>
  <div class="group">
    <label><span>Skrót dnia</span><input type="time" bind:value={digestTime} /></label>
  </div>
  <p class="note">Codzienne podsumowanie zadań na dziś. Puste pole wyłącza skrót. Przypomnienia o godzinie ustawiasz w zadaniu.</p>

  <details class="advanced">
    <summary>Zaawansowane</summary>
    <div class="group">
      <label><span>Folder z zadaniami</span><input bind:value={folder} placeholder="główny katalog" autocapitalize="off" spellcheck="false" /></label>
      {#if s.provider !== "local"}<label><span>Gałąź</span><input bind:value={branch} placeholder="main" autocapitalize="off" spellcheck="false" /></label>{/if}
    </div>
    <p class="note">Zmiana folderu lub gałęzi przełącza aplikację na inne pliki.</p>
  </details>
</div>

<style>
  .backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.3); z-index: 20; animation: fade 0.2s; }
  .sheet {
    position: fixed; z-index: 21; left: 50%; top: 50%; transform: translate(-50%, -50%);
    width: min(500px, 100%); max-height: 100%; overflow-y: auto; overscroll-behavior: contain;
    background: var(--bg-sidebar); border-radius: 14px; padding: 12px 16px 20px; box-shadow: var(--shadow-card); animation: rise 0.3s var(--ease);
  }
  @keyframes fade { from { opacity: 0; } }
  @keyframes rise { from { opacity: 0; transform: translate(-50%, -47%); } }
  @keyframes up { from { transform: translate(-50%, 100%); } }
  header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px; }
  header h2 { font-size: 1.05em; margin: 0; }
  header button { color: var(--blue); min-height: 44px; padding: 0 4px; }
  header .primary { font-weight: 600; }
  .section { margin: 18px 12px 6px; font-size: 0.8em; text-transform: uppercase; color: var(--label-2); letter-spacing: 0.02em; }
  .group { background: var(--bg-elevated); border-radius: 10px; overflow: hidden; }
  .summary { display: grid; gap: 2px; padding: 12px 14px; border-bottom: 0.5px solid var(--separator); }
  .summary span { color: var(--label-2); font-size: 0.92em; overflow-wrap: anywhere; }
  .summary small { color: var(--green); font-size: 0.8em; }
  .summary small.bad { color: var(--red); }
  .action { display: block; width: 100%; text-align: left; padding: 0 14px; min-height: 44px; color: var(--blue); border-bottom: 0.5px solid var(--separator); }
  .action:last-child { border-bottom: 0; }
  .action:hover { background: var(--fill); }
  label { display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 14px; border-bottom: 0.5px solid var(--separator); }
  label:last-child { border-bottom: 0; }
  label span { flex: none; }
  label input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; text-align: right; color: var(--label); }
  label input::placeholder { color: var(--label-3); }
  .note { margin: 6px 14px 0; font-size: 0.78em; color: var(--label-2); line-height: 1.45; }
  .advanced { margin-top: 18px; }
  .advanced summary { margin: 0 12px 6px; font-size: 0.8em; text-transform: uppercase; color: var(--label-2); cursor: pointer; letter-spacing: 0.02em; }
  @media (max-width: 700px) {
    .sheet { top: auto; bottom: 0; transform: translateX(-50%); border-radius: 14px 14px 0 0; padding-bottom: calc(20px + env(safe-area-inset-bottom)); max-height: 92%; animation-name: up; }
  }
</style>
