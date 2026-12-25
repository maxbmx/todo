<script lang="ts">
  import Skeleton from "./Skeleton.svelte";
  import { onMount } from "svelte";
  import { dnd } from "../app/dnd.svelte";
  import { clampSide } from "../app/model";
  import { reo } from "../app/reo.svelte";
  import { groupsFor } from "../app/groups";
  import { store } from "../app/store.svelte";
  import { isDesktop } from "../platform/os";
  import MainView from "./MainView.svelte";
  import Overlays from "./Overlays.svelte";
  import PhoneHome from "./PhoneHome.svelte";
  import SearchModal from "./SearchModal.svelte";
  import Settings from "./Settings.svelte";
  import Sidebar from "./Sidebar.svelte";
  import SideGrip from "./SideGrip.svelte";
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

  // Układ telefonu dla warstw poza .app (menu, okna).
  $effect(() => void document.documentElement.toggleAttribute("data-phone", phone));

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

  let winW = $state(typeof window === "undefined" ? 1280 : window.innerWidth);
  // SET-04: szerokość paska z ustawień; przy wąskim oknie przycięta, ale zapisana wartość zostaje.
  $effect(() => document.documentElement.style.setProperty("--side-w", `${clampSide(store.settings.sidebarWidth, winW)}px`));

  // Skróty działają tylko na zadaniu, które widać: gdy znika z widoku (np. wykonane po 4 s), znika też zaznaczenie.
  $effect(() => {
    store.pruneSelection();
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
    if (store.menu) return;
    if (k === "Escape") {
      if (dnd.drag) return dnd.cancel();
      store.inline = null;
      store.selected = null;
      store.shortcutsOpen = false;
      return;
    }
    if (dnd.drag || reo.kind) return; // w trakcie przeciągania działa tylko Esc
    // Przycisk z fokusem klawiatury sam obsługuje Enter i Spację; wyjątek to lista w pasku bocznym, z której Enter wchodzi do zadań.
    if ((k === "Enter" || k === " ") && el.closest("button, a[href], [role=menuitem]") && !(k === "Enter" && !store.selected && el.closest(".side [data-list]"))) return;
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
    const flat = store.order();
    // ⌘↑ / ⌘↓ przesuwa zaznaczone zadanie w obrębie jego sekcji
    if (mod(e) && (k === "ArrowDown" || k === "ArrowUp") && store.selected && store.isList) {
      e.preventDefault();
      if (store.groupSize) return; // przesuwa się pojedyncze zadanie; grupę przenosi przeciąganie
      const up = store.task(store.task(store.selected)?.parent ?? null); // podzadanie przesuwa się w obrębie swojego zadania
      const g = up ? undefined : groups.find((x) => x.items.some((t) => t.id === store.selected));
      const ids = (up ? store.subsOf(up) : (g?.items ?? [])).map((t) => t.id);
      const i = ids.indexOf(store.selected);
      if (i < 0) return;
      const drop = up ? `sub:${up.id}` : `sec:${g?.section ?? ""}`;
      if (k === "ArrowUp" && i > 0) return void store.move(store.selected, { drop, before: ids[i - 1] ?? null, list: null });
      if (k === "ArrowDown" && i < ids.length - 1) return void store.move(store.selected, { drop, before: ids[i + 2] ?? null, list: null });
      return;
    }
    // GEN-13: bez zaznaczonego zadania strzałki chodzą po listach; Enter / → wchodzi do zadań, Esc / ← wraca do list.
    const step = k === "ArrowDown" ? 1 : k === "ArrowUp" ? -1 : 0;
    if (!store.selected && !phone) {
      if (step) {
        e.preventDefault();
        const nav = store.navOrder();
        const i = nav.indexOf(store.view === store.inboxPath ? "inbox" : store.view);
        const to = nav[Math.max(0, Math.min(nav.length - 1, i + step))];
        (document.activeElement as HTMLElement | null)?.blur?.();
        if (to && to !== store.view) store.go(to);
        requestAnimationFrame(() => document.querySelector(".side .active")?.scrollIntoView({ block: "nearest" }));
        return;
      }
      if ((k === "Enter" || k === "ArrowRight") && flat.length) {
        e.preventDefault();
        return select(flat[0]);
      }
      return;
    }
    if (step && e.shiftKey && !phone && store.isList && !store.task(store.selected)?.parent) {
      e.preventDefault();
      const to = store.extend(step);
      if (to) requestAnimationFrame(() => store.reveal(to));
      return;
    }
    if (step && flat.length) {
      e.preventDefault();
      const i = flat.indexOf(store.selected ?? "");
      return select(flat[Math.max(0, Math.min(flat.length - 1, i + step))]);
    }
    const id = store.selected;
    if (!id) return;
    if (k === "ArrowLeft") {
      e.preventDefault();
      store.selected = null;
      return;
    }
    if (k === " ") {
      e.preventDefault();
      if (!e.repeat && !store.task(id)?.deleted) void store.toggle(id);
      return;
    }
    if (store.groupSize) return; // Backspace i Enter dotyczą jednego zadania, nie grupy
    if (k === "Delete" || k === "Backspace") {
      e.preventDefault();
      if (!e.repeat) void store.askRemove(id); // przytrzymany klawisz usuwa najwyżej jedno zadanie
      return;
    }
    if (k === "Enter") {
      e.preventDefault();
      store.editing = id;
    }
  }
  function select(id: string | undefined) {
    (document.activeElement as HTMLElement | null)?.blur?.();
    store.selected = id ?? null;
    if (id) requestAnimationFrame(() => store.reveal(id));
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

<svelte:window bind:innerWidth={winW} onkeydown={onKey} onpointermove={(e) => dnd.move(e)} onpointerup={() => dnd.up()} onpointercancel={() => dnd.pointerCancel()} />

{#if !store.ready || store.loading}
  <Skeleton {phone} />
{:else if !store.vault || !store.welcomeDone}
  <Welcome />
{:else if phone}
  <div class="phone app" role="presentation" onpointerdowncapture={() => (store.selected = null)}>
    {#if store.phoneScreen === "home"}<PhoneHome />{:else}<MainView phone />{/if}
  </div>
{:else}
  <div class="desk app">
    <Sidebar />
    <SideGrip />
    <MainView />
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
