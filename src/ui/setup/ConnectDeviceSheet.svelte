<script lang="ts">
  import { onMount } from "svelte";
  import { renderSVG } from "uqr";
  import { connectLink, randomPin, sealConnection } from "../../platform/transfer";
  import { app } from "../store.svelte";

  /** Kod QR + PIN do połączenia kolejnego urządzenia bez ponownego wpisywania danych. */
  let { onclose }: { onclose: () => void } = $props();

  const pin = randomPin();
  let link = $state("");
  let svg = $state("");
  let copied = $state(false);
  let minutesLeft = $state(15);

  onMount(() => {
    const { provider, server, owner, repo, branch, folder, token, username } = app.settings;
    void sealConnection({ provider, server, owner, repo, branch, folder, token, username }, pin).then((sealed) => {
      link = connectLink(sealed);
      (window as unknown as { __lastConnectLink?: string }).__lastConnectLink = link; // ułatwia testy automatyczne
      svg = renderSVG(link, { ecc: "L", border: 2, pixelSize: 6, whiteColor: "#ffffff", blackColor: "#000000" });
    });
    const started = Date.now();
    const timer = setInterval(() => {
      minutesLeft = Math.max(0, 15 - Math.floor((Date.now() - started) / 60_000));
      if (minutesLeft === 0) onclose();
    }, 10_000);
    return () => clearInterval(timer);
  });

  async function copy() {
    await navigator.clipboard?.writeText(link).catch(() => undefined);
    copied = true;
    setTimeout(() => (copied = false), 1500);
  }
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && onclose()} />

<div class="backdrop" role="presentation" onclick={onclose}></div>
<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="connect-title">
  <header>
    <span></span>
    <h2 id="connect-title">Połącz kolejne urządzenie</h2>
    <button onclick={onclose}>Gotowe</button>
  </header>
  <ol>
    <li>Na drugim urządzeniu otwórz Todo i wybierz „Mam kod z innego urządzenia”.</li>
    <li>Zeskanuj kod (albo otwórz skopiowany link).</li>
    <li>Wpisz PIN.</li>
  </ol>
  <div class="qr" aria-label="Kod QR połączenia">{#if svg}{@html svg}{:else}<span class="spinner"></span>{/if}</div>
  <p class="pin" aria-label="PIN">{pin.slice(0, 3)} {pin.slice(3)}</p>
  <button class="copy" onclick={copy} disabled={!link}>{copied ? "Skopiowano link" : "Kopiuj link"}</button>
  <p class="note">Kod działa {minutesLeft} min. Zawiera dostęp do Twoich zadań, zaszyfrowany PIN-em – nie pokazuj obu innym osobom.</p>
</div>

<style>
  .backdrop { position: fixed; inset: 0; z-index: 40; background: rgba(0, 0, 0, 0.32); animation: fade 0.2s; }
  .sheet {
    position: fixed; z-index: 41; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(420px, calc(100% - 20px));
    max-height: calc(100% - 20px); overflow-y: auto; background: var(--bg-elevated); border-radius: 16px; padding: 12px 20px 20px;
    box-shadow: var(--shadow-card); display: grid; gap: 10px; justify-items: center; text-align: center; animation: rise 0.3s var(--ease);
  }
  header { width: 100%; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; }
  header h2 { margin: 0; font-size: 1.05em; }
  header button { justify-self: end; color: var(--blue); font-weight: 600; min-height: 44px; }
  ol { text-align: left; margin: 0; padding-left: 20px; font-size: 0.9em; line-height: 1.5; color: var(--label-2); }
  .qr { width: 220px; height: 220px; display: grid; place-items: center; background: white; border-radius: 12px; padding: 6px; }
  .qr :global(svg) { width: 100%; height: 100%; }
  .pin { margin: 0; font: 700 34px/1 ui-monospace, "SF Mono", Menlo, monospace; letter-spacing: 0.12em; }
  .copy { color: var(--blue); min-height: 40px; }
  .note { margin: 0; font-size: 0.78em; color: var(--label-2); line-height: 1.45; }
  .spinner { width: 20px; height: 20px; border-radius: 50%; border: 2px solid #ccc; border-top-color: var(--blue); animation: spin 0.8s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes fade { from { opacity: 0; } }
  @keyframes rise { from { opacity: 0; transform: translate(-50%, -47%); } }
</style>
