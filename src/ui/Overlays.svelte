<script lang="ts">
  import { untrack } from "svelte";
  let { phone = false }: { phone?: boolean } = $props();
  import { store } from "../app/store.svelte";
  import { dnd } from "../app/dnd.svelte";
  import { QUICK_ENTRY_SHORTCUT } from "../platform/shortcut";
  import Badge from "./Badge.svelte";
  import Icon from "./Icon.svelte";
  import TaskMenu from "./TaskMenu.svelte";
  import { isDesktop } from "../platform/os";

  /** Potwierdzenie usuwania, „Cofnij”, skróty klawiszowe i karta w trakcie przeciągania. */
  import { motion } from "../app/motion";
  import { reo } from "../app/reo.svelte";
  type Leaving = { x: number; y: number; w: number; ox: number; oy: number; title: string; done: boolean };
  let leaving = $state<Leaving | null>(null);
  let last: Leaving | null = null;
  $effect(() => {
    const d = dnd.drag;
    if (d) {
      const t = store.task(d.id);
      last = { x: d.x, y: d.y, w: d.w, ox: d.ox, oy: d.oy, title: t?.title ?? "", done: !!t?.done };
    } else if (last && dnd.landing) {
      last = null; // zadanie samo wjeżdża na nowe miejsce (dnd.land)
    } else if (last) {
      leaving = last;
      last = null;
      setTimeout(() => (leaving = null), motion().ms);
    }
  });
  // Kursor zaciśniętej dłoni w trakcie każdego przeciągania (zadania, sekcje, listy).
  $effect(() => {
    document.documentElement.classList.toggle("grabbing", !!dnd.drag || !!reo.kind);
  });
  /** DND-10: pole „Usuń” na dole okna w trakcie przeciągania karty na tablicy. */
  const bin = $derived(!!dnd.drag && store.isList && store.board);
  const mark = $derived(dnd.mark ?? reo.mark);
  const confirmTask = $derived(store.confirm?.kind === "task" ? store.task(store.confirm.id) : undefined);
  const confirmList = $derived(store.confirm?.kind === "list" ? store.listOf(store.confirm.path) : undefined);
  const confirmTrash = $derived(store.confirm?.kind === "trash");
  const listCount = $derived(confirmList ? store.tasks.filter((t) => t.path === confirmList.path).reduce((n, t) => n + 1 + t.subs.filter((s) => !s.deleted).length, 0) : 0);
  const heading = $derived(confirmTrash ? "Opróżnić Ostatnio usunięte?" : confirmList ? `Usunąć listę „${confirmList.name}”?` : confirmTask?.deleted ? "Usunąć na zawsze?" : "Usunąć zadanie?");
  const detail = $derived(
    confirmTrash ? `Zadania do usunięcia na zawsze: ${store.trash.length}.`
    : confirmList ? `Zadania na tej liście: ${listCount}. Trafią do Ostatnio usuniętych, skąd możesz je przywrócić do Inboxu.`
    : (confirmTask?.title ?? ""),
  );
  const button = $derived(confirmTrash ? "Usuń wszystko" : confirmList ? "Usuń listę" : confirmTask?.deleted ? "Usuń na zawsze" : "Usuń zadanie");
  /** Okno potwierdzenia: Enter zatwierdza, Esc anuluje. */
  const focus = (el: HTMLElement) => untrack(() => el.focus());
  /** DND-13: ile zadań jedzie razem. */
  const count = $derived(dnd.drag?.ids.length ?? 0);
  const dragged = $derived(store.task(dnd.drag?.id ?? null));
  const draggedList = $derived(reo.kind === "lists" ? store.listOf(reo.key ?? "") : undefined);
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+";
  const shortcuts = [
    ["Nowe zadanie", isDesktop(store.platform) ? `${mod}N` : `${mod}N  N`], ["Nowa lista", `⇧${mod}N`], ["Szukaj", `${mod}K  /`], ["Lista albo zadanie wyżej / niżej", "↑ ↓"], ["Wejdź do zadań / edytuj", "Enter  →"], ["Wróć do list", "Esc  ←"],
    ["Zaznacz kilka", `⇧ / ${mod === "⌘" ? "⌘" : "Ctrl"} i klik  ⇧↑ ⇧↓`], ["Wykonane", "Spacja"], ["Usuń", "Delete  ⌫"], ["Przesuń wyżej / niżej", `${mod}↑ ${mod}↓`], ["Cofnij / ponów", `${mod}Z  ⇧${mod}Z`],
    ["Ustawienia", `${mod},`], ["Pasek boczny", `${mod}\\`],
    ...(isDesktop(store.platform) ? [["Szybkie dodawanie do Inboxu (globalnie)", QUICK_ENTRY_SHORTCUT.replace("CommandOrControl+", mod).replace("Shift+", "⇧").replace("Space", "Spacja")]] : []),
  ];
</script>

{#if store.confirm && (confirmTask || confirmList || confirmTrash)}
  <div class="overlay" role="presentation" onclick={(e) => e.target === e.currentTarget && (store.confirm = null)}>
    <div class="dialog confirm" role="alertdialog" aria-label={heading}>
      <strong>{heading}</strong>
      <span class="muted">{detail}</span>
      <div class="actions">
        <button class="btn" onclick={() => (store.confirm = null)}>Anuluj</button>
        <button {@attach focus} class="btn primary red" onclick={() => (confirmTrash ? store.emptyTrash() : confirmList ? store.deleteList(confirmList.path) : confirmTask && store.remove(confirmTask.id))}>{button}</button>
      </div>
    </div>
  </div>
{/if}

<TaskMenu />

{#if bin}
  <div class={["bin", { over: dnd.target.trash }]} data-trash><Icon name="trash" size={20} />Usuń</div>
{/if}

{#if store.toast && !bin}
  <div class={["toast", { phone, home: phone && store.phoneScreen === "home", nofab: phone && store.phoneScreen !== "home" && (store.view === "trash" || store.view === "search") }]} role="status"><span>{store.toast.text}</span>{#if store.toast.rev !== undefined}<button onclick={() => store.undoToast()}>Cofnij</button>{/if}</div>
{/if}

{#if store.shortcutsOpen}
  <div class="overlay" role="presentation" onclick={(e) => e.target === e.currentTarget && (store.shortcutsOpen = false)}>
    <div class="dialog sc" role="dialog" aria-label="Skróty klawiszowe">
      <div class="top"><strong>Skróty klawiszowe</strong><button class="btn link" onclick={() => (store.shortcutsOpen = false)}>Gotowe</button></div>
      <div class="grid">
        {#each shortcuts as [label, keys] (label)}
          <div class="k"><span>{label}</span><kbd>{keys}</kbd></div>
        {/each}
      </div>
    </div>
  </div>
{/if}

{#if dnd.drag}
  {#if dragged}
    <div class={["ghost", { many: count > 1 }]} style:left="{dnd.drag.x}px" style:top="{dnd.drag.y}px" style:width="{dnd.drag.w}px" style:transform-origin="{dnd.drag.ox}px {dnd.drag.oy}px">
      {#each { length: count > 1 ? Math.min(count, 3) : 0 } as _, i}<span class="sheet" style:--n={Math.min(count, 3) - 1 - i}></span>{/each}
      <span class={["check", { done: dragged.done }]}></span><span>{dragged.title}</span>
      {#if count > 1}<span class="count">{count}</span>{/if}
    </div>
  {/if}
{:else if reo.ghost}
  <div class={["ghost", { head: !draggedList }]} style:left="{reo.ghost.x}px" style:top="{reo.ghost.y}px" style:width="{reo.ghost.w}px">
    {#if draggedList}<Badge color={draggedList.color} icon={draggedList.icon} size={20} />{/if}<span class="ellipsis">{draggedList?.name ?? reo.key}</span>
  </div>
{:else if leaving}
  <!-- S-07: po upuszczeniu obrót cofa się płynnie w dur-anim -->
  <div class="ghost out" style:left="{leaving.x}px" style:top="{leaving.y}px" style:width="{leaving.w}px" style:transform-origin="{leaving.ox}px {leaving.oy}px">
    <span class={["check", { done: leaving.done }]}></span><span>{leaving.title}</span>
  </div>
{/if}
<!-- S-08: linia albo ramka nad przeciąganą kopią, żeby kopia jej nie zasłaniała. -->
{#if mark}<div class="mark {mark.kind}" style:left="{mark.x}px" style:top="{mark.y}px" style:width={mark.kind === "vline" ? undefined : `${mark.w}px`} style:height={mark.kind === "line" ? undefined : `${mark.h}px`}></div>{/if}

<style>
  .confirm { width: 300px; padding: 20px 16px 16px; text-align: center; display: flex; flex-direction: column; gap: 6px; }
  .confirm .muted { font-size: 12px; overflow-wrap: anywhere; }
  .actions { display: flex; gap: 8px; margin-top: 12px; }
  .actions .btn { flex: 1; min-height: 32px; }
  /* Dotyk: wymiary alertu iOS – większe pola do stuknięcia i tekst. */
  @media (pointer: coarse) {
    .confirm { width: 280px; padding: 20px 16px 16px; gap: 4px; }
    .confirm strong { font-size: 17px; }
    .confirm .muted { font-size: 13px; }
    .actions .btn { min-height: 44px; font-size: 17px; border-radius: var(--radius-m); }
  }
  /* Telefon: komunikat z lewej, obok pływającego +, nigdy pod nim; na ekranie list nad stopką. */
  .toast.phone { left: 16px; right: 92px; width: auto; max-width: none; transform: none; justify-content: space-between; white-space: normal; }
  .toast.phone.home { bottom: calc(72px + env(safe-area-inset-bottom)); }
  .toast.phone.nofab { right: 16px; }
  /* DND-10: wjeżdża od dołu w dur-anim; nad nim cel ma ramkę jak S-08, w kolorze danger. */
  .bin { position: fixed; left: 0; right: 0; bottom: calc(24px + env(safe-area-inset-bottom)); z-index: var(--z-toast); display: flex; align-items: center; justify-content: center; gap: 8px; width: 240px; max-width: calc(100vw - 32px); height: 56px; margin: 0 auto; border-radius: var(--radius-l); background: var(--pop); color: var(--red); font-weight: 600; box-shadow: var(--shadow-pop); pointer-events: none; animation: up var(--dur-anim) var(--ease); }
  .bin.over { box-shadow: inset 0 0 0 var(--stroke-target) var(--danger), var(--shadow-pop); }
  .red { background: var(--danger); }
  @media (hover: hover) { .red:hover { filter: brightness(1.08); } }
  .sc { width: 640px; max-width: calc(100vw - 24px); padding: 16px 20px 20px; }
  .top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 20px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 0 28px; font-size: 13px; }
  .k { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; border-bottom: 0.5px solid var(--sep); }
  kbd { font: 500 12px/1 -apple-system, system-ui, sans-serif; padding: 4px 6px; border-radius: var(--radius-s); background: var(--fill); white-space: nowrap; }
  .ghost { position: fixed; z-index: var(--z-drag); display: flex; gap: 10px; padding: 10px 12px; border-radius: var(--radius-m); background: var(--card); color: var(--text); box-shadow: var(--shadow-lift); opacity: var(--drag-opacity); pointer-events: none; transform: rotate(2.5deg); animation: tilt var(--dur-anim) var(--ease); }
  .mark { position: fixed; z-index: var(--z-drag); pointer-events: none; }
  .mark.line { height: var(--stroke-target); margin-top: calc(var(--stroke-target) / -2); background: var(--accent); }
  .mark.vline { width: var(--stroke-target); margin-left: calc(var(--stroke-target) / -2); background: var(--accent); }
  .mark.frame { border: var(--stroke-target) solid var(--accent); border-radius: var(--radius-m); }
  .ghost.head { font-size: 18px; line-height: 24px; font-weight: 600; }
  /* DND-13: kilka zadań to plik kart (najwyżej trzy) z liczbą w rogu. Kartą jest wtedy .sheet, nie sama kopia. */
  .ghost.many { background: none; box-shadow: none; }
  .ghost.many > span:not(.sheet, .count) { position: relative; } /* treść nad kartami */
  .sheet { position: absolute; inset: 0; transform: translate(calc(var(--n) * 4px), calc(var(--n) * 4px)); border: 0.5px solid var(--circle); border-radius: var(--radius-m); background: var(--card); box-shadow: var(--shadow-card); }
  .sheet:nth-of-type(1) { box-shadow: var(--shadow-lift); }
  .count { position: absolute; top: -10px; left: -10px; min-width: 22px; padding: 0 6px; border-radius: var(--radius-full); background: var(--accent); color: var(--on-accent); font-size: 13px; line-height: 22px; font-weight: 600; text-align: center; }
  .ghost.out { transform: rotate(0deg); opacity: 0; animation: untilt var(--dur-anim) var(--ease); }
</style>
