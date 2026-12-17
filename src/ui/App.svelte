<script lang="ts">
  import { onMount } from "svelte";
  import { isDesktop } from "../platform/os";
  import { registerQuickEntryShortcut } from "../platform/shortcut";
  import Icon from "./Icon.svelte";
  import ListView from "./ListView.svelte";
  import QuickEntry from "./QuickEntry.svelte";
  import SettingsSheet from "./SettingsSheet.svelte";
  import ConnectDeviceSheet from "./setup/ConnectDeviceSheet.svelte";
  import SetupWizard from "./setup/SetupWizard.svelte";
  import { extractSealed } from "../platform/transfer";
  import Sidebar from "./Sidebar.svelte";
  import ShortcutsSheet from "./ShortcutsSheet.svelte";
  import Toast from "./Toast.svelte";
  import { app, type View } from "./store.svelte";

  let adding = $state<string | null>(null); // sekcja docelowa albo null
  let settingsOpen = $state(false);
  let wizardOpen = $state(false);
  let connectOpen = $state(false);
  // Link połączenia z innego urządzenia (#connect=…) otwiera kreator w trybie importu.
  const sealedFromLink = typeof location !== "undefined" ? (extractSealed(location.hash) ?? "") : "";
  let shortcutsOpen = $state(false);
  let narrow = $state(false);
  let touch = $state(false);
  let showHome = $state(true); // tylko na wąskim ekranie: ekran list vs. lista

  const VIEW_KEYS: Record<string, View["kind"]> = { "1": "inbox", "2": "today", "3": "upcoming", "4": "anytime", "5": "logbook" };

  function open(v: View) {
    app.view = v;
    showHome = false;
    adding = null;
  }

  function onKeydown(e: KeyboardEvent) {
    const cmd = e.metaKey || e.ctrlKey;
    if (cmd && VIEW_KEYS[e.key]) { e.preventDefault(); open({ kind: VIEW_KEYS[e.key]! }); }
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    if (cmd && !e.shiftKey && e.key.toLowerCase() === "z" && !typing && app.undo) { e.preventDefault(); void app.runUndo(); }
    if (!cmd && !typing && e.key === "?" && !shortcutsOpen) { e.preventDefault(); shortcutsOpen = true; return; }
    if (!cmd && !typing && e.key === "/") { e.preventDefault(); if (narrow) open({ kind: "search" }); else document.getElementById("search-field")?.focus(); return; }
    if (cmd && e.key === ",") { e.preventDefault(); settingsOpen = true; }
    if (cmd && e.key.toLowerCase() === "f") {
      e.preventDefault();
      if (narrow) open({ kind: "search" });
      else document.getElementById("search-field")?.focus();
    }
  }

  onMount(() => {
    const mqNarrow = matchMedia("(max-width: 700px)");
    const mqTouch = matchMedia("(pointer: coarse)");
    const update = () => { narrow = mqNarrow.matches; touch = mqTouch.matches; };
    update();
    mqNarrow.addEventListener("change", update);
    mqTouch.addEventListener("change", update);
    app.init().then(async () => {
      (window as unknown as { __appStarted?: boolean }).__appStarted = true;
      if (app.status.state === "unconfigured" || sealedFromLink) wizardOpen = true;
      if (isDesktop(app.platform)) await registerQuickEntryShortcut(() => { showHome = false; adding = ""; });
    }).catch((err: unknown) => {
      (window as unknown as { __showError?: (m: string) => void }).__showError?.(String((err as Error)?.stack ?? err));
    });
  });
</script>

<svelte:window onkeydown={onKeydown} />

{#if app.ready}
  {#if !narrow}<div class="drag" data-tauri-drag-region></div>{/if}
  <div class="layout" class:narrow>
    {#if !narrow || showHome}
      <aside><Sidebar onopen={open} onsettings={() => (app.status.state === "unconfigured" ? (wizardOpen = true) : (settingsOpen = true))} onshortcuts={() => (shortcutsOpen = true)} home={narrow} /></aside>
    {/if}
    {#if !narrow || !showHome}
      <main>
        <ListView bind:adding touch={touch || narrow} onback={narrow ? () => (showHome = true) : undefined} />
      </main>
    {/if}
  </div>

  {#if touch || narrow}
    <!-- Pływający przycisk dodawania – w zasięgu kciuka. -->
    <button class="fab" aria-label="Nowe zadanie" onclick={() => (adding = "")}><Icon name="plus" size={28} /></button>
    {#if adding !== null}
      <div class="backdrop" role="presentation" onclick={() => (adding = null)}></div>
      <div class="bottom"><QuickEntry sheet section={adding} onclose={() => (adding = null)} /></div>
    {/if}
  {/if}

  <Toast />

  {#if shortcutsOpen}<ShortcutsSheet onclose={() => (shortcutsOpen = false)} />{/if}

  {#if settingsOpen}
    <SettingsSheet
      onclose={() => (settingsOpen = false)}
      onchangesource={() => ((settingsOpen = false), (wizardOpen = true))}
      onconnectdevice={() => ((settingsOpen = false), (connectOpen = true))}
    />
  {/if}
  {#if wizardOpen}<SetupWizard initialSealed={sealedFromLink} onclose={() => (wizardOpen = false)} />{/if}
  {#if connectOpen}<ConnectDeviceSheet onclose={() => (connectOpen = false)} />{/if}
{/if}

<style>
  /* Pasek tytułu na macOS (okno bez tytułu, przyciski w treści) – miejsce do przeciągania okna. */
  .drag { position: fixed; top: 0; left: 0; right: 0; height: 32px; z-index: 5; }
  .layout { display: grid; grid-template-columns: 250px 1fr; height: 100%; }
  .layout.narrow { grid-template-columns: 1fr; }
  aside { min-height: 0; }
  main { min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; }
  .fab {
    position: fixed; right: 20px; bottom: calc(24px + env(safe-area-inset-bottom)); z-index: 10;
    width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center;
    background: var(--blue); color: white; box-shadow: 0 4px 14px rgba(0, 122, 255, 0.4);
    transition: transform 0.15s var(--ease);
  }
  .fab:active { transform: scale(0.92); }
  .backdrop { position: fixed; inset: 0; z-index: 11; background: rgba(0, 0, 0, 0.25); }
  .bottom { position: fixed; left: 0; right: 0; bottom: 0; z-index: 12; animation: up 0.28s var(--ease); }
  @keyframes up { from { transform: translateY(100%); } }
</style>
