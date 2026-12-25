<script lang="ts" module>
  // Czy palec / przycisk myszy jest wciśnięty – zamknięcie edycji w miejscu czeka na jego puszczenie,
  // żeby wiersz pod palcem nie przesunął się przed kliknięciem (stuknięcie w inne zadanie edytuje właśnie je).
  let pointerIsDown = false;
  /** Jak w iOS: odsłonięte akcje ma najwyżej jeden wiersz; stuknięcie gdziekolwiek indziej je chowa. */
  let closeRevealed: (() => void) | null = null;
  let revealedEl: HTMLElement | null = null;
  if (typeof window !== "undefined") {
    window.addEventListener("pointerdown", (e) => {
      pointerIsDown = true;
      if (closeRevealed && revealedEl && !revealedEl.contains(e.target as Node)) {
        closeRevealed();
        closeRevealed = null;
        revealedEl = null;
      }
    }, true);
    const up = () => (pointerIsDown = false);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
  }
</script>

<script lang="ts">
  import { dnd } from "../app/dnd.svelte";
  import type { UiTask } from "../app/model";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";
  import { plainText } from "../core/markdown";

  /**
   * Zadanie na liście (card = karta na tablicy). Kliknięcie: szczegóły, dwuklik: edycja tytułu w miejscu,
   * kółko: wykonane, przeciąganie: zmiana miejsca. Na telefonie akcje przesunięcia jak w iOS:
   * w prawo „Wykonane” / „Przywróć”, w lewo „Usuń”; pełne przesunięcie od razu wykonuje akcję.
   */
  let { t, card = false, phone = false, showList = false }: { t: UiTask; card?: boolean; phone?: boolean; showList?: boolean } = $props();

  let editing = $state(false);
  /** Telefon: edycja w miejscu jak w Przypomnieniach – tytuł, notatki pod spodem i ⓘ do szczegółów. */
  let inline = $state(false);
  let notesDraft = $state("");
  let notesEl = $state<HTMLTextAreaElement | null>(null);
  let taskEl = $state<HTMLElement | null>(null);
  let draft = $state("");
  let input = $state<HTMLInputElement | null>(null);
  /** Telefon: tytuł w edycji w miejscu zawija się jak w Przypomnieniach (pole wieloliniowe, Enter = notatki). */
  let titleEl = $state<HTMLTextAreaElement | null>(null);
  let swipe = $state(0);
  let revealed = $state<"left" | "right" | null>(null);
  let wrapEl = $state<HTMLElement | null>(null);
  const ACTION_W = 88;
  let lastClick = 0;
  let sx = 0;
  let sy = 0;
  let swiping = $state(false);
  let pressed: number | null = null; // id wskaźnika wciśniętego na tym wierszu

  const list = $derived(showList ? store.listOf(t.path) : undefined);
  const selected = $derived(store.selected === t.id);
  const fading = $derived(store.recentDone[t.id] === "fade");
  /** S-11: zmiana tego zadania nie zapisała się do pliku. */
  const attention = $derived(store.failed.includes(t.path));
  const label = $derived(`${t.title}, ${t.deleted ? "usunięte" : t.done ? "wykonane" : "niewykonane"}${t.section ? `, sekcja ${t.section}` : ""}`);
  // MVP: bez dat i tagów; w wynikach wyszukiwania widać, z której listy jest zadanie.
  const meta = $derived(list?.name ?? "");

  let editStarted = 0;
  /** Drugie kliknięcie dwukliku trafia już w pole i przeglądarka zaznacza słowo – S-04: kursor zostaje na końcu. */
  function keepCaretAtEnd(e: Event) {
    e.stopPropagation();
    if (Date.now() - editStarted > 600) return;
    const n = input?.value.length ?? 0;
    input?.setSelectionRange(n, n);
  }
  function startEdit() {
    draft = t.title;
    editing = true;
    editStarted = Date.now();
    // S-04: kursor na końcu tytułu
    queueMicrotask(() => {
      input?.focus();
      const n = input?.value.length ?? 0;
      input?.setSelectionRange(n, n);
    });
  }
  async function finish(save: boolean) {
    if (!editing) return;
    editing = false;
    const v = draft.trim();
    if (save && v && v !== t.title) await store.update(t.id, { title: v });
  }
  function startInline() {
    swipe = 0;
    revealed = null;
    pressed = null;
    draft = t.title;
    notesDraft = t.notes ?? "";
    inline = true;
    editing = true;
    queueMicrotask(() => {
      titleEl?.focus();
      const n = titleEl?.value.length ?? 0;
      titleEl?.setSelectionRange(n, n);
      grow();
    });
  }
  function grow() {
    for (const el of [titleEl, notesEl]) {
      if (!el) continue;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }
  }
  /** Koniec edycji w miejscu, gdy fokus wychodzi poza wiersz (stuknięcie obok, Gotowe na klawiaturze). */
  async function inlineOut(e: FocusEvent) {
    if (!inline) return;
    const next = e.relatedTarget as Node | null;
    if (next && taskEl?.contains(next)) return;
    if (pointerIsDown) {
      window.addEventListener("pointerup", () => setTimeout(() => void closeInline(), 0), { once: true });
      return;
    }
    // Na dotyku fokus przechodzi przy puszczeniu palca, a kliknięcie przychodzi zaraz po nim – zamykamy po kliknięciu.
    setTimeout(() => void closeInline(), 0);
  }
  async function closeInline() {
    if (!inline) return;
    inline = false;
    editing = false;
    const title = draft.replace(/\s*\n\s*/g, " ").trim(); // tytuł to jedna linia w pliku
    const patch: { title?: string; notes?: string } = {};
    if (title && title !== t.title) patch.title = title;
    if (notesDraft.trim() !== (t.notes ?? "").trim()) patch.notes = notesDraft.trim();
    if (patch.title !== undefined || patch.notes !== undefined) await store.update(t.id, patch);
  }
  function openInfo(e: Event) {
    e.stopPropagation();
    const el = document.activeElement as HTMLElement | null;
    el?.blur();
    store.selected = t.id;
  }
  function click() {
    if (dnd.justDropped || swiping) return;
    if (revealed) return void (revealed = null);
    if (phone && !t.deleted) {
      if (!inline) startInline();
      return;
    }
    const now = Date.now();
    if (now - lastClick < 450 && store.selected === t.id) {
      lastClick = 0;
      return startEdit();
    }
    lastClick = now;
    store.selected = t.id;
  }
  function down(e: PointerEvent) {
    sx = e.clientX;
    sy = e.clientY;
    swiping = false;
    pressed = e.pointerId;
    // Przeciąganie wszędzie: Mac – ruch o 6 px; telefon – przytrzymanie dur-hold (ruch w bok przed nim to przesunięcie).
    if (!t.deleted && !inline) dnd.down(t.id, e, phone && !card);
  }
  function move(e: PointerEvent) {
    if (!phone || card || inline || dnd.drag || pressed !== e.pointerId) return;
    if (e.pointerType !== "touch" && e.buttons === 0) return; // przycisk myszy już puszczony
    const dx = e.clientX - sx;
    if (!swiping && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - sy)) {
      swiping = true;
      swipeDone = false;
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      // Puszczenie poza wierszem (albo utrata przechwycenia) też kończy przesunięcie – wiersz nigdy nie zostaje w pół drogi.
      const end = () => void up();
      window.addEventListener("pointerup", end, { once: true });
      window.addEventListener("pointercancel", end, { once: true });
    }
    const w = wrapEl?.offsetWidth ?? 360;
    const base = revealed === "left" ? -ACTION_W : revealed === "right" ? ACTION_W : 0;
    if (swiping) swipe = Math.max(-w * 0.9, Math.min(w * 0.9, dx + base)) || 0.001;
  }
  let swipeDone = false;
  async function up() {
    pressed = null;
    if (!swiping || swipeDone) return;
    swipeDone = true;
    const dx = swipe;
    const w = wrapEl?.offsetWidth ?? 360;
    swipe = 0;
    setTimeout(() => (swiping = false), 0);
    revealed = null;
    // Pełne przesunięcie (ponad połowę szerokości) wykonuje akcję od razu, krótsze odsłania przycisk.
    if (dx > w / 2) return void (await store.toggle(t.id));
    if (dx < -w / 2) return void (store.confirm = { kind: "task", id: t.id });
    if (dx > 50) revealed = "right";
    else if (dx < -50) revealed = "left";
    if (revealed) {
      if (closeRevealed && revealedEl !== wrapEl) closeRevealed();
      closeRevealed = () => (revealed = null);
      revealedEl = wrapEl;
    }
  }
  const offset = $derived(swipe || (revealed === "left" ? -ACTION_W : revealed === "right" ? ACTION_W : 0));
  function key(e: KeyboardEvent) {
    // S-10: wiersz z fokusem klawiatury – Enter zaznacza (szczegóły), Spacja odhacza.
    if (e.target !== e.currentTarget || editing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      store.selected = t.id;
    } else if (e.key === " " && !t.deleted) {
      e.preventDefault();
      e.stopPropagation();
      void store.toggle(t.id);
    }
  }
</script>

{#if dnd.slotBefore(t.id)}
  <div class="slot" class:onboard={card} data-tid={t.id} data-slot style:height="{dnd.drag?.h ?? 40}px"><span class="slot-check"></span><span class="ellipsis">{store.task(dnd.drag?.id ?? null)?.title}</span></div>
{/if}
<div class="wrap" class:card class:phone bind:this={wrapEl}>
  {#if phone && !card && !t.deleted && (revealed !== null || swipe !== 0) && dnd.drag?.id !== t.id}
    <div class="under" class:shown={revealed !== null || swipe !== 0} aria-hidden={revealed === null && swipe === 0}>
      <button class="act" class:restore={t.done} data-nodrag style:opacity={offset > 0 ? 1 : 0} onclick={() => { revealed = null; void store.toggle(t.id); }}>{t.done ? "Przywróć" : "Wykonane"}</button>
      <button class="act del" data-nodrag style:opacity={offset < 0 ? 1 : 0} onclick={() => { revealed = null; store.confirm = { kind: "task", id: t.id }; }}>Usuń</button>
    </div>
  {/if}
  <div
    class="task"
    class:row={!card}
    class:sel={selected}
    class:fading
    class:deleted={t.deleted}
    data-tid={t.id}
    data-dragged={dnd.drag?.id === t.id}
    role="button"
    tabindex="0"
    aria-label={inline ? undefined : label}
    style:transform={phone && !card && offset ? `translateX(${offset}px)` : undefined}
    style:transition={swiping ? "none" : undefined}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={() => { swipe = 0; revealed = null; setTimeout(() => (swiping = false), 0); pressed = null; }}
    onclick={click}
    onkeydown={key}
    onfocusout={inlineOut}
    bind:this={taskEl}
    class:inline
  >
    {#if !t.deleted}
      <button class="check" class:done={t.done} tabindex="-1" aria-label={t.done ? "Przywróć zadanie" : "Oznacz jako wykonane"} onclick={(e) => { e.stopPropagation(); void store.toggle(t.id); }}>
        {#if t.done}<svg width={phone ? 19 : 16} height={phone ? 19 : 16} viewBox="0 0 16 16" fill="none" stroke="#fff" stroke-width={phone ? 1.26 : 1.5} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8.4l3.1 3.1 6.5-6.8" /></svg>{/if}
      </button>
    {/if}
    <div class="text">
      {#if inline}
        <textarea bind:this={titleEl} class="edit-input title-area" aria-label="Tytuł zadania" rows="1" autocomplete="off" enterkeyhint="next" bind:value={draft} oninput={grow} onclick={(e) => e.stopPropagation()} onkeydown={(e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); notesEl?.focus(); } }}></textarea>
        <textarea bind:this={notesEl} class="notes-input" aria-label="Notatki" placeholder="Notatki" rows="1" bind:value={notesDraft} oninput={grow} onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()}></textarea>
      {:else if editing}
        <input bind:this={input} class="edit-input" aria-label="Tytuł zadania" autocomplete="off" bind:value={draft} onblur={() => finish(true)} onclick={keepCaretAtEnd} onmouseup={keepCaretAtEnd} ondblclick={keepCaretAtEnd} onkeydown={(e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); input?.blur(); } if (e.key === "Escape") { e.preventDefault(); void finish(false); } }} />
      {:else}
        <span class="title" class:done={t.done || t.deleted} class:strike={t.done && !t.deleted} ondblclick={(e) => { e.stopPropagation(); if (!t.deleted) startEdit(); }} role="presentation">{t.title}</span>
      {/if}
      {#if t.notes && !card && !inline}<span class="notes ellipsis">{plainText(t.notes)}</span>{/if}
      {#if meta}<span class="meta">{meta}</span>{/if}
    </div>
    {#if inline}
      <button class="info" aria-label="Szczegóły" data-nodrag onpointerdown={(e) => e.preventDefault()} onclick={openInfo}><Icon name="info" size={22} /></button>
    {/if}
    {#if attention}
      <span class="warn" title="Nie zapisano w pliku" aria-label="Wymaga uwagi: nie zapisano w pliku"><Icon name="alert" size={16} /></span>
    {/if}
  </div>
</div>

<style>
  .wrap { position: relative; }
  /* S-05: wykonane zostaje dur-done (4 s), potem znika w dur-anim. */
  .task { transition: opacity var(--dur-anim) var(--ease), background var(--dur-anim); }
  .task.fading { opacity: 0; }
  .wrap.phone:not(.card) { overflow: hidden; }
  .task { display: flex; align-items: flex-start; gap: 10px; padding: 6px 10px; margin: 0 -10px; border-radius: var(--radius-m); user-select: none; -webkit-user-select: none; cursor: default; touch-action: pan-y; }
  .task:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .title { line-height: 20px; overflow-wrap: anywhere; color: var(--text); }
  .title.done { color: var(--text-muted); }
  .title.strike { text-decoration: line-through; }
  .notes { font-size: 12px; color: var(--text-muted); }
  .meta { font-size: 12px; color: var(--text-muted); }
  .notes-input { width: 100%; min-height: 20px; margin: 2px 0 0; padding: 0; border: 0; resize: none; overflow: hidden; font: inherit; font-size: 14px; line-height: 20px; color: var(--text-muted); background: none; }
  .notes-input:focus, .edit-input:focus { outline: none; }
  .info { flex: none; display: grid; place-items: center; width: 32px; height: 24px; margin-right: -4px; color: var(--accent); }
  .phone .task.inline { cursor: text; }
  .edit-input { width: 100%; height: 20px; line-height: 20px; margin: 0; padding: 0; color: var(--text); }
  .warn { flex: none; display: grid; place-items: center; height: 20px; color: var(--warning); }
  /* Karta tablicy: te same stany co wiersz (tło nakładane na kartę). */
  .card .task { margin: 0; padding: 10px 12px; gap: 8px; border-radius: var(--radius-m); background: var(--card); box-shadow: var(--shadow-card); cursor: grab; touch-action: none; transition: background-image var(--dur-anim); }
  @media (hover: hover) { .card .task:hover { background-image: linear-gradient(var(--bg-hover), var(--bg-hover)); } }
  .card .task.sel, .card .task.sel:hover { background-image: linear-gradient(var(--bg-selected), var(--bg-selected)); }
  .card .task.deleted { cursor: default; }
  /* Telefon */
  .phone .task { -webkit-touch-callout: none; margin: 0; padding: 14px 0; gap: 12px; border-radius: 0; background: var(--bg); font-size: 17px; border-bottom: 0.5px solid var(--sep); transition: transform var(--dur-anim) var(--ease); }
  .phone .task:active { background-image: linear-gradient(var(--bg-hover), var(--bg-hover)); }
  .phone .task.sel { background-image: linear-gradient(var(--bg-selected), var(--bg-selected)); }
  .phone .title { line-height: 24px; }
  .phone .edit-input { height: 24px; line-height: 24px; font-size: 17px; }
  .title-area { display: block; width: 100%; min-height: 24px; resize: none; overflow: hidden; overflow-wrap: anywhere; }
  .phone .notes-input { font-size: 16px; line-height: 22px; }
  .phone .notes, .phone .meta { font-size: 14px; }
  .phone .check { margin-top: 0; }
  .phone.card .task { padding: 12px; border-radius: var(--radius-m); border-bottom: 0; background: var(--card); touch-action: manipulation; -webkit-touch-callout: none; }
  .under { visibility: hidden; position: absolute; inset: 0; display: flex; justify-content: space-between; align-items: stretch; }
  .under.shown { visibility: visible; }
  /* S-09: akcje przesunięcia jak w iOS */
  .act { width: 88px; background: var(--success); color: var(--on-accent); font-weight: 600; font-size: 15px; transition: opacity var(--dur-anim); }
  .act.restore { background: var(--accent); }
  .act.del { background: var(--danger); }
</style>
