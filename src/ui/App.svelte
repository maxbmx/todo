<script lang="ts">
  import Skeleton from "./Skeleton.svelte";
  import { onMount } from "svelte";
  import { dnd } from "../app/dnd.svelte";
  import { groupsFor } from "../app/groups";
  import { store } from "../app/store.svelte";
  import { isDesktop } from "../platform/os";
  import Detail from "./Detail.svelte";
  import MainView from "./MainView.svelte";
  import Overlays from "./Overlays.svelte";
  import PhoneHome from "./PhoneHome.svelte";
  import SearchModal from "./SearchModal.svelte";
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
        await registerQuickEntryShortcut(() => { store.go("inbox"); store.openInline(""); }).catch(() => undefined);
      }
      (window as unknown as { __appStarted?: boolean }).__appStarted = true;
    });
    return () => mq.removeEventListener("change", on);
  });

  // Motyw z Ustawień: „Jak system” albo wymuszony jasny / ciemny.
  $effect(() => {
    const t = store.settings.theme ?? "system";
    if (t === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
    // Kolor paska systemu (iOS, Android, PWA) zgodny z wybranym motywem, nie tylko z systemowym.
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
      if (!m.dataset.media) m.dataset.media = m.media;
      m.media = t === "system" ? m.dataset.media : m.dataset.media.includes(t) ? "all" : "not all";
    });
  });

  const mod = (e: KeyboardEvent) => e.metaKey || e.ctrlKey;
  /** Nowe zadanie: na aktywnej liście (pierwsza sekcja na tablicy bez „Bez sekcji”), poza listą – w Inboxie. */
  function newTask() {
    if (!store.isList) store.go("inbox");
    const secs = store.currentPath ? store.sectionsOf(store.currentPath) : [];
    const board = store.currentList()?.view === "board";
    store.openInline(!board || secs.includes("") || !secs.length ? "" : (secs[0] ?? ""));
  }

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
    if (mod(e) && (e.key === "n" || e.key === "N") && !store.settingsOpen && !store.confirm) {
      e.preventDefault();
      if (e.shiftKey) {
        if (phone) store.phoneScreen = "home";
        store.newList = true;
        return;
      }
      store.searchOpen = false;
      return newTask();
    }
    if (mod(e) && e.key === ",") {
      e.preventDefault();
      return void (store.settingsOpen = true);
    }
    if (mod(e) && (e.key === "k" || e.key === "K" || e.key === "f" || e.key === "F") && !store.settingsOpen && !store.confirm) {
      e.preventDefault();
      if ((e.key === "k" || e.key === "K") && store.searchOpen) return store.closeSearch();
      return focusSearch();
    }
    if (mod(e) && e.key === "\\" && !phone) {
      e.preventDefault();
      return store.toggleSidebar();
    }
    if (store.searchOpen) return;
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
      store.inline = null;
      store.selected = null;
      store.shortcutsOpen = false;
      return;
    }
    if (k === "?") return void (store.shortcutsOpen = true);
    if (k === "/") {
      e.preventDefault();
      return focusSearch();
    }
    // W przeglądarce ⌘N / ⌘⇧N należą do przeglądarki, więc tam działa też sam klawisz N.
    if ((k === "n" || k === "N") && !mod(e) && !e.shiftKey && !isDesktop(store.platform)) {
      e.preventDefault();
      return newTask();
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
      return;
    }
    const id = store.selected;
    if (!id) return;
    if (k === " ") {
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
  }
  function focusSearch() {
    if (phone) {
      store.view = "search";
      store.phoneScreen = "list";
      return;
    }
    store.openSearch();
  }
</script>

<svelte:window onkeydown={onKey} onpointermove={(e) => dnd.move(e)} onpointerup={() => dnd.up()} onpointercancel={() => dnd.pointerCancel()} />

{#if !store.ready || store.loading}
  <Skeleton {phone} />
{:else if !store.vault || !store.welcomeDone}
  <Welcome />
{:else if phone}
  <div class="phone app">
    {#if store.phoneScreen === "home"}<PhoneHome />{:else}<MainView phone />{/if}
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
  <Overlays {phone} />
  {#if store.searchOpen && !phone}<SearchModal />{/if}
  {#if store.error}<div class="err" role="alert">{store.error}</div>{/if}
{/if}

<style>
  .desk { position: relative; display: flex; height: 100%; min-height: 0; }
  .phone { min-height: 100%; display: flex; flex-direction: column; background: var(--bg); }
  .err { position: fixed; top: 10px; left: 50%; transform: translateX(-50%); z-index: calc(var(--z-toast) + 1); padding: 8px 14px; border-radius: var(--radius-m); background: color-mix(in srgb, var(--danger) 12%, var(--bg)); color: var(--red); box-shadow: var(--shadow-pop); font-size: 13px; max-width: calc(100vw - 24px); }
</style>
