<script lang="ts">
  import { onMount } from "svelte";
  import { addDays } from "../core/dates";
  import { dnd } from "../app/dnd.svelte";
  import { groupsFor } from "../app/groups";
  import { SMART } from "../app/model";
  import { store } from "../app/store.svelte";
  import { isDesktop } from "../platform/os";
  import Composer from "./Composer.svelte";
  import Detail from "./Detail.svelte";
  import MainView from "./MainView.svelte";
  import Overlays from "./Overlays.svelte";
  import PhoneHome from "./PhoneHome.svelte";
  import Settings from "./Settings.svelte";
  import Sidebar from "./Sidebar.svelte";
  import Welcome from "./Welcome.svelte";

  let narrow = $state(typeof window !== "undefined" && window.matchMedia("(max-width: 700px)").matches);
  const phone = $derived(narrow || store.platform === "ios" || store.platform === "android");

  onMount(() => {
    const mq = window.matchMedia("(max-width: 700px)");
    const on = () => (narrow = mq.matches);
    mq.addEventListener("change", on);
    void store.init().then(async () => {
      if (isDesktop(store.platform)) {
        const { registerQuickEntryShortcut } = await import("../platform/shortcut");
        await registerQuickEntryShortcut(() => store.startCompose({ list: store.inboxPath, date: "" })).catch(() => undefined);
      }
      (window as unknown as { __appStarted?: boolean }).__appStarted = true;
    });
    return () => mq.removeEventListener("change", on);
  });

  const mod = (e: KeyboardEvent) => e.metaKey || e.ctrlKey;

  function onKey(e: KeyboardEvent) {
    if (!store.vault || !store.welcomeDone) return;
    const el = e.target as HTMLElement;
    const typing = el.closest("input, textarea, [contenteditable]");
    if (mod(e) && (e.key === "z" || e.key === "Z") && !typing) {
      e.preventDefault();
      return void (e.shiftKey ? store.redo() : store.undo());
    }
    if (mod(e) && (e.key === "y" || e.key === "Y") && !typing) {
      e.preventDefault();
      return void store.redo();
    }
    if (mod(e) && e.key === ",") {
      e.preventDefault();
      return void (store.settingsOpen = true);
    }
    if (mod(e) && (e.key === "f" || e.key === "F")) {
      e.preventDefault();
      return focusSearch();
    }
    if (mod(e) && /^[1-5]$/.test(e.key)) {
      e.preventDefault();
      return store.go(SMART[Number(e.key) - 1]!.id);
    }
    if (typing) {
      if (e.key === "Escape") (el as HTMLElement).blur();
      return;
    }
    if (store.settingsOpen || store.confirm) {
      if (e.key === "Escape") store.confirm = null, (store.settingsOpen = false);
      return;
    }
    const k = e.key;
    if (k === "Escape") {
      if (dnd.drag) return dnd.cancel();
      store.composer = null;
      store.selected = null;
      store.shortcutsOpen = false;
      return;
    }
    if (k === "?") return void (store.shortcutsOpen = true);
    if (k === "/") {
      e.preventDefault();
      return focusSearch();
    }
    if ((k === "n" || k === "N") && !mod(e) && store.view !== "done" && store.view !== "search" && store.view !== "trash") {
      e.preventDefault();
      return store.startCompose();
    }
    const board = store.isList && store.currentList()?.view === "board";
    const groups = groupsFor(store, board);
    const flat = groups.flatMap((g) => g.items.map((t) => t.id));
    // ⌘↑ / ⌘↓ przesuwa zaznaczone zadanie w obrębie jego sekcji
    if (mod(e) && (k === "ArrowDown" || k === "ArrowUp") && store.selected && store.isList) {
      e.preventDefault();
      const g = groups.find((x) => x.items.some((t) => t.id === store.selected));
      const ids = g?.items.map((t) => t.id) ?? [];
      const i = ids.indexOf(store.selected);
      if (!g || i < 0) return;
      const drop = `sec:${g.section ?? ""}`;
      if (k === "ArrowUp" && i > 0) return void store.move(store.selected, { drop, before: ids[i - 1] ?? null, list: null });
      if (k === "ArrowDown" && i < ids.length - 1) return void store.move(store.selected, { drop, before: ids[i + 2] ?? null, list: null });
      return;
    }
    if ((k === "ArrowDown" || k === "ArrowUp") && flat.length) {
      e.preventDefault();
      const i = flat.indexOf(store.selected ?? "");
      const n = i < 0 ? (k === "ArrowDown" ? 0 : flat.length - 1) : Math.max(0, Math.min(flat.length - 1, i + (k === "ArrowDown" ? 1 : -1)));
      store.selected = flat[n] ?? null;
      store.composer = null;
      return;
    }
    const id = store.selected;
    if (!id) return;
    if (k === " " || (mod(e) && (k === "k" || k === "K"))) {
      e.preventDefault();
      return void store.toggle(id);
    }
    if (k === "Delete" || k === "Backspace") {
      e.preventDefault();
      return void (store.confirm = { kind: "task", id });
    }
    if (k === "Enter") {
      e.preventDefault();
      return document.querySelector<HTMLTextAreaElement>(".aside .ttl, .sheet .ttl")?.focus();
    }
    if (k === "t") return void store.update(id, { date: store.day });
    if (k === "T") return void store.update(id, { date: addDays(store.day, 1) });
    if (k === "0") return void store.update(id, { date: "" });
  }
  function focusSearch() {
    if (phone) {
      store.view = "search";
      store.phoneScreen = "list";
      return;
    }
    document.querySelector<HTMLInputElement>(".side .search input")?.focus();
  }
</script>

<svelte:window onkeydown={onKey} onpointermove={(e) => dnd.move(e)} onpointerup={() => dnd.up()} onpointercancel={() => dnd.cancel()} />

{#if !store.ready}
  <div class="boot"></div>
{:else if !store.vault || !store.welcomeDone}
  <Welcome />
{:else if phone}
  <div class="phone app">
    {#if store.phoneScreen === "home"}<PhoneHome />{:else}<MainView phone />{/if}
    {#if store.composer}<Composer phone />{/if}
    {#if store.selected}<Detail phone />{/if}
  </div>
{:else}
  <div class="desk app">
    <Sidebar />
    <MainView />
    <Detail />
  </div>
{/if}

{#if store.vault && store.welcomeDone}
  {#if store.settingsOpen}<Settings {phone} />{/if}
  <Overlays />
  {#if store.error}<div class="err" role="alert">{store.error}</div>{/if}
{/if}

<style>
  .boot { height: 100%; background: var(--bg); }
  .desk { display: flex; height: 100%; min-height: 0; }
  .phone { min-height: 100%; display: flex; flex-direction: column; background: #fff; }
  .err { position: fixed; top: 10px; left: 50%; transform: translateX(-50%); z-index: 70; padding: 8px 14px; border-radius: 10px; background: #fff0f0; color: var(--red); box-shadow: var(--shadow-pop); font-size: 13px; max-width: calc(100vw - 24px); }
</style>
