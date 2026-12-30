<script lang="ts" module>
  // Czy palec / przycisk myszy jest wciśnięty – zamknięcie edycji w miejscu czeka na jego puszczenie,
  // żeby wiersz pod palcem nie przesunął się przed kliknięciem (stuknięcie w inne zadanie edytuje właśnie je).
  let pointerIsDown = false;
  /** Na Macu Ctrl i kliknięcie to prawy przycisk, więc pojedyncze zadania dobiera tam ⌘. */
  const MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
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
  import { flushSync } from "svelte";
  import { dnd } from "../app/dnd.svelte";
  import type { UiTask } from "../app/model";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";
  import InlineAdd from "./InlineAdd.svelte";
  import Self from "./TaskRow.svelte";
  import MoreIcon from "./MoreIcon.svelte";
  import { renderMarkdown } from "../core/markdown";
  import { mergeText } from "../core/merge";
  import { openExternal } from "../platform/os";

  /**
   * Zadanie na liście (card = karta na tablicy). Mac: kliknięcie zaznacza, dwuklik albo Enter edytuje tytuł i notatki w miejscu,
   * ⋯ i prawy przycisk myszy otwierają menu. Telefon: stuknięcie edytuje w miejscu (⋯ po prawej), przesunięcie w prawo
   * „Wykonane” / „Przywróć”, w lewo „Usuń”; pełne przesunięcie od razu wykonuje akcję. Kółko: wykonane, przeciąganie: zmiana miejsca.
   */
  let { t, card = false, phone = false, showList = false }: { t: UiTask; card?: boolean; phone?: boolean; showList?: boolean } = $props();

  /** Edycja w miejscu (S-04): tytuł i notatki pod spodem. */
  let inline = $state(false);
  let draft = $state("");
  let notesDraft = $state("");
  /** Tekst z początku edycji: zapisujemy tylko to, co użytkownik naprawdę zmienił, a nie różnicę względem cudzej zmiany. */
  let was = { title: "", notes: "" };
  let titleEl = $state<HTMLTextAreaElement | null>(null);
  let notesEl = $state<HTMLTextAreaElement | null>(null);
  let taskEl = $state<HTMLElement | null>(null);
  let moreEl = $state<HTMLElement | null>(null);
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
  const selected = $derived(store.isSelected(t.id));
  const dragged = $derived(dnd.isDragged(t.id));
  const fading = $derived(store.recentDone[t.id] === "fade");
  /** S-11: zmiana tego zadania nie zapisała się do pliku. */
  const attention = $derived(store.failed.includes(t.path));
  const label = $derived(`${t.title}, ${t.deleted ? "usunięte" : t.done ? "wykonane" : "niewykonane"}${t.section ? `, sekcja ${t.section}` : ""}${t.parent ? `, podzadanie: ${store.task(t.parent)?.title ?? ""}` : ""}${selected && store.groupSize ? ", zaznaczone" : ""}`);
  // W wynikach wyszukiwania widać, z której listy jest zadanie.
  const meta = $derived(list?.name ?? "");

  /** TASK-14: podzadania pod zadaniem, wcięte do początku tytułu. */
  const sub = $derived(!!t.parent && store.isList);
  const subs = $derived(sub ? [] : store.subsOf(t));
  const adding = $derived(store.inline === `sub:${t.id}`);
  const subKey = $derived(`sub:${t.id}`);
  const menuOpen = $derived(store.menu?.id === t.id);
  let editStarted = 0;
  /** Drugie kliknięcie dwukliku trafia już w pole i przeglądarka zaznacza słowo – S-04: kursor zostaje na końcu. */
  function keepCaretAtEnd(e: Event) {
    e.stopPropagation();
    if (Date.now() - editStarted > 600) return;
    const n = titleEl?.value.length ?? 0;
    titleEl?.setSelectionRange(n, n);
  }
  function startInline(fromEffect = false) {
    if (inline || t.deleted) return;
    swipe = 0;
    revealed = null;
    pressed = null;
    draft = t.title;
    notesDraft = t.notes ?? "";
    was = { title: draft, notes: notesDraft };
    inline = true;
    store.typing = t.id;
    editStarted = Date.now();
    // iOS pokazuje klawiaturę tylko przy fokusie w tym samym stuknięciu: najpierw pole w DOM, potem fokus od razu.
    if (fromEffect) queueMicrotask(focusTitle);
    else {
      flushSync();
      focusTitle();
    }
  }
  function focusTitle() {
    titleEl?.focus();
    const n = titleEl?.value.length ?? 0;
    titleEl?.setSelectionRange(n, n);
    grow();
  }
  // Wiersz znika w trakcie pisania (np. ktoś przeniósł albo usunął zadanie): tekst zapisuje się w zadaniu.
  // Dopiero po odświeżeniu ekranu: przy usuwaniu wiersza Svelte podaje jeszcze poprzednie wartości.
  $effect(() => () => {
    if (!inline) return;
    inline = false;
    const args = [t.id, draft, notesDraft, was] as const;
    if (store.typing === t.id) store.typing = null;
    setTimeout(() => void saveDraft(...args), 0);
  });
  // Enter na zaznaczonym zadaniu (App) prosi o edycję tego wiersza.
  $effect(() => {
    if (store.editing !== t.id) return;
    store.editing = null;
    startInline(true);
  });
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
    setTimeout(() => !taskEl?.contains(document.activeElement) && void closeInline(), 0);
  }
  /** Zapisuje (albo porzuca) zmiany; zwraca id zadania po zapisie – zależy od tytułu. */
  async function closeInline(save = true): Promise<string> {
    if (!inline) return t.id;
    inline = false;
    if (store.typing === t.id) store.typing = null;
    return save ? saveDraft(t.id, draft, notesDraft, was) : t.id;
  }
  /** Porównuje z obecnym zadaniem, a nie z tym sprzed edycji: w tym czasie mogło się zmienić na innym urządzeniu. */
  async function saveDraft(id: string, title: string, text: string, from: typeof was): Promise<string> {
    const now = store.task(id);
    if (!now) return id;
    title = title.replace(/\s*\n\s*/g, " ").trim(); // tytuł to jedna linia w pliku
    text = text.trim();
    const patch: { title?: string; notes?: string } = {};
    if (title && title !== from.title && title !== now.title) patch.title = title;
    const notes = (now.notes ?? "").trim();
    // Opis zmieniony w tym czasie gdzie indziej: linie z obu wersji.
    if (text !== from.notes.trim() && text !== notes) patch.notes = notes === from.notes.trim() ? text : mergeText(from.notes.trim(), text, notes).content;
    if (patch.title === undefined && patch.notes === undefined) return id;
    return (await store.update(id, patch)) ?? id;
  }
  function editKey(e: KeyboardEvent, field: "title" | "notes") {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      void closeInline(false);
    } else if (e.key === "Enter" && field === "title" && phone) {
      e.preventDefault();
      notesEl?.focus();
    } else if (e.key === "Enter" && (field === "title" || e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void closeInline();
    }
  }
  /** Menu zadania przy ⋯ albo przy kursorze (prawy przycisk myszy). Edycja w miejscu najpierw się zapisuje. */
  async function openMenu(e: MouseEvent, atCursor = false) {
    e.preventDefault();
    e.stopPropagation();
    const r = moreEl?.getBoundingClientRect();
    const rect = atCursor || !r ? { left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY } : { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    dnd.cancel();
    const id = await closeInline();
    if (!phone && !t.deleted) store.selected = id;
    store.menu = { id, rect, cursor: atCursor };
  }
  function click(e: MouseEvent) {
    if (dnd.justDropped || swiping) return;
    const a = (e.target as HTMLElement).closest("a");
    if (a && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      return void openExternal(a.getAttribute("href") ?? "");
    }
    if (a) e.preventDefault();
    if (revealed) return void (revealed = null);
    if (inline) return;
    if (phone) {
      if (t.deleted) return void openMenu(e);
      if (store.view === "search") return store.openHit(t);
      return startInline();
    }
    // TASK-15: grupa z zadań głównych jednej listy; podzadania należą do swoich zadań.
    if (store.isList && !t.parent && (e.shiftKey || (MAC ? e.metaKey : e.ctrlKey))) {
      lastClick = 0;
      (document.activeElement as HTMLElement | null)?.blur?.(); // klawisze dotyczą zaznaczonych, nie wiersza z fokusem (np. właśnie odjętego)
      return e.shiftKey ? store.selectTo(t.id) : store.selectToggle(t.id);
    }
    const now = Date.now();
    if (now - lastClick < 450 && store.selected === t.id) {
      lastClick = 0;
      return startInline();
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
    if (dx < -w / 2) return void store.askRemove(t.id);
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
    // S-10: wiersz z fokusem klawiatury – Enter zaznacza, na zaznaczonym edytuje; Spacja odhacza.
    if (e.target !== e.currentTarget || inline || store.groupSize) return; // kilka zaznaczonych: klawisze obsługuje okno (TASK-15)
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      if (store.selected === t.id || phone) startInline();
      else store.selected = t.id;
    } else if (e.key === " " && !t.deleted) {
      e.preventDefault();
      e.stopPropagation();
      void store.toggle(t.id);
    }
  }
</script>

<div class={["block", { card, phone, sub, has: subs.length > 0 || adding, dragged }]} data-block>
<div class={["wrap", { card, phone, sub }]} bind:this={wrapEl}>
  {#if phone && !card && !t.deleted && (revealed !== null || swipe !== 0) && !dragged}
    <div class={["under", { shown: revealed !== null || swipe !== 0 }]} aria-hidden={revealed === null && swipe === 0}>
      <button class={["act", { restore: t.done }]} data-nodrag style:opacity={offset > 0 ? 1 : 0} onclick={() => { revealed = null; void store.toggle(t.id); }}>{t.done ? "Przywróć" : "Wykonane"}</button>
      <button class="act del" data-nodrag style:opacity={offset < 0 ? 1 : 0} onclick={() => { revealed = null; void store.askRemove(t.id); }}>Usuń</button>
    </div>
  {/if}
  <!-- W edycji wiersz nie jest przyciskiem: nie bierze fokusu i nie ma obszaru stuknięcia (GEN-06), który leżałby nad polami. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    class={["task", { row: !card, sel: selected && !inline, fading, deleted: t.deleted, inline }]}
    data-tid={t.id}
    data-sub={sub ? t.parent : undefined}
    data-dragged={dragged}
    role={inline ? "group" : "button"}
    tabindex={inline ? undefined : 0}
    aria-label={inline ? undefined : label}
    style:transform={phone && !card && offset ? `translateX(${offset}px)` : undefined}
    style:transition={swiping ? "none" : undefined}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={() => { swipe = 0; revealed = null; setTimeout(() => (swiping = false), 0); pressed = null; }}
    onclick={click}
    onmousedown={(e) => e.shiftKey && !inline && e.preventDefault()}
    oncontextmenu={(e) => !phone && !inline && openMenu(e, true)}
    ondblclick={(e) => e.stopPropagation()}
    ondragstart={(e) => e.preventDefault()}
    onkeydown={key}
    onfocusout={inlineOut}
    bind:this={taskEl}
  >
    {#if !t.deleted}
      <button class={["check", { done: t.done }]} tabindex="-1" aria-label={t.done ? "Przywróć zadanie" : "Oznacz jako wykonane"} onclick={(e) => { e.stopPropagation(); void store.toggle(t.id); }}>
        {#if t.done}<svg width={phone ? 19 : 16} height={phone ? 19 : 16} viewBox="0 0 16 16" fill="none" stroke="#fff" stroke-width={phone ? 1.26 : 1.5} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8.4l3.1 3.1 6.5-6.8" /></svg>{/if}
      </button>
    {/if}
    <div class="text">
      {#if inline}
        <textarea bind:this={titleEl} class="edit-input title-area" aria-label="Tytuł zadania" rows="1" autocomplete="off" enterkeyhint={phone ? "next" : "done"} bind:value={draft} oninput={grow} onclick={keepCaretAtEnd} onmouseup={keepCaretAtEnd} ondblclick={keepCaretAtEnd} onkeydown={(e) => editKey(e, "title")}></textarea>
        <textarea bind:this={notesEl} class="notes-input" aria-label="Notatki" placeholder="Notatki" rows="1" bind:value={notesDraft} oninput={grow} onclick={(e) => e.stopPropagation()} onkeydown={(e) => editKey(e, "notes")}></textarea>
      {:else}
        <span class={["title", { done: t.done || t.deleted, strike: t.done && !t.deleted }]}>{t.title}</span>
        {#if t.notes}<div class="notes">{@html renderMarkdown(t.notes)}</div>{/if}
      {/if}
      {#if meta}<span class="meta">{meta}</span>{/if}
    </div>
    {#if attention}
      <span class="warn" title="Nie zapisano w pliku" aria-label="Wymaga uwagi: nie zapisano w pliku"><Icon name="alert" size={16} /></span>
    {/if}
    {#if !phone || inline || t.deleted}
      <!-- Miejsce na ⋯ jest zarezerwowane, więc tekst nie skacze, gdy przycisk się pojawia. -->
      <button bind:this={moreEl} class={["more", { show: menuOpen || inline || (selected && !store.groupSize) || phone }]} data-nodrag aria-label="Więcej: {t.title}" aria-haspopup="menu" aria-expanded={menuOpen} title="Więcej" onpointerdown={(e) => e.preventDefault()} onclick={openMenu}><MoreIcon size={phone ? 20 : 16} /></button>
    {/if}
  </div>
</div>
{#if subs.length || adding}
  <div class="subs" data-drop={subKey}>
    {#each subs as s (s.id)}
      <Self t={s} {card} {phone} />
    {/each}
    {#if adding}
      <div data-flip="inline"><InlineAdd {card} {phone} sub /></div>
    {:else}
      <button class="addsub" data-flip="add:{t.id}" onclick={() => store.openSub(t.id)}><Icon name="plus" size={16} />Dodaj podzadanie</button>
    {/if}
  </div>
{/if}
</div>

<style>
  .wrap { position: relative; }
  /* TASK-14: podzadania zaczynają się tam, gdzie tytuł zadania (kółko + odstęp). */
  .subs { padding-left: calc(20px + 10px); }
  /* S-07: przeciągane zadanie zostaje przygaszone na swoim miejscu, razem z podzadaniami. */
  .block.dragged { opacity: 0.4; }
  .addsub { display: flex; align-items: center; gap: 8px; min-height: 28px; color: var(--blue); font-weight: 500; font-size: 13px; text-align: left; }
  .phone .subs { padding-left: calc(24px + 12px); }
  .phone .addsub { min-height: 40px; font-size: 15px; }
  /* Karta z podzadaniami: jedna karta wokół zadania i podzadań. */
  .block.card { border-radius: var(--radius-m); }
  .block.card.has { background: var(--card); box-shadow: var(--shadow-card); padding-bottom: 4px; }
  .block.card .subs { padding: 0 0 0 40px; }
  .block.card.phone .subs { padding: 0 0 0 48px; }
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
  /* TASK-12: opis sformatowany, najwyżej 3 linie; całość w edycji. */
  .notes { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; max-height: 48px; overflow: hidden; font-size: 12px; line-height: 16px; color: var(--text-muted); overflow-wrap: anywhere; }
  .notes :global(:is(p, ul, ol, pre, blockquote)) { margin: 0; padding: 0; }
  .notes :global(li) { margin-left: 16px; }
  /* Nad niewidocznym obszarem stuknięcia wiersza (GEN-06), inaczej na dotyku link byłby pod nim. */
  .notes :global(a) { position: relative; z-index: var(--z-raised); color: var(--accent); cursor: pointer; }
  .notes :global(code) { font: inherit; background: var(--fill); border-radius: var(--radius-s); }
  .meta { font-size: 12px; color: var(--text-muted); }
  .notes-input { width: 100%; min-height: 16px; margin: 0; padding: 0; border: 0; resize: none; overflow: hidden; font: inherit; font-size: 12px; line-height: 16px; color: var(--text-muted); background: none; }
  .notes-input:focus, .edit-input:focus { outline: none; }
  /* TASK-11: ⋯ widać po najechaniu, przy fokusie, zaznaczeniu i w edycji. */
  .more { flex: none; display: grid; place-items: center; width: 28px; height: 20px; border-radius: var(--radius-s); color: var(--muted); opacity: 0; transition: opacity var(--dur-anim), background var(--dur-anim); }
  .more.show, .more:focus-visible { opacity: 1; }
  @media (hover: hover) { .task:hover .more { opacity: 1; } .more:hover { background: var(--fill); } }
  .phone .more { height: 24px; }
  .edit-input { width: 100%; line-height: 20px; margin: 0; padding: 0; color: var(--text); }
  .warn { flex: none; display: grid; place-items: center; height: 20px; color: var(--warning); }
  /* Karta tablicy: te same stany co wiersz (tło nakładane na kartę). */
  .card .task { margin: 0; padding: 10px 12px; gap: 8px; border-radius: var(--radius-m); background: var(--card); box-shadow: var(--shadow-card); cursor: grab; touch-action: none; transition: background-image var(--dur-anim); }
  @media (hover: hover) { .card .task:hover { background-image: linear-gradient(var(--bg-hover), var(--bg-hover)); } }
  .card .task.sel, .card .task.sel:hover { background-image: linear-gradient(var(--bg-selected), var(--bg-selected)); }
  .card .task.deleted { cursor: default; }
  .block.card.has > .wrap .task { background-color: transparent; box-shadow: none; }
  .card.sub .task { padding: 4px 12px 4px 0; background-color: transparent; box-shadow: none; border-radius: var(--radius-s); }
  /* Telefon */
  .phone .task { -webkit-touch-callout: none; margin: 0; padding: 14px 0; gap: 12px; border-radius: 0; background: var(--bg); font-size: 17px; border-bottom: 0.5px solid var(--sep); transition: transform var(--dur-anim) var(--ease); }
  .phone .task:active { background-image: linear-gradient(var(--bg-hover), var(--bg-hover)); }
  .phone .task.sel { background-image: linear-gradient(var(--bg-selected), var(--bg-selected)); }
  .phone .title { line-height: 24px; }
  .phone .edit-input { min-height: 24px; line-height: 24px; font-size: 17px; }
  .title-area { display: block; width: 100%; min-height: 20px; resize: none; overflow: hidden; overflow-wrap: anywhere; }
  .phone .notes-input { font-size: 16px; line-height: 22px; }
  .phone .notes { font-size: 14px; line-height: 20px; max-height: 60px; }
  .phone .meta { font-size: 14px; }
  .phone .check { margin-top: 0; }
  .phone.card .task { padding: 12px; border-radius: var(--radius-m); border-bottom: 0; background: var(--card); touch-action: manipulation; -webkit-touch-callout: none; }
  .phone.card.sub .task { padding: 8px 12px 8px 0; background: none; }
  /* S-04: edytowane zadanie leży na białej (w ciemnym motywie czarnej) karcie z delikatnym cieniem. Tekst zostaje na swoim miejscu. */
  .block > .wrap.wrap .task.inline.inline { position: relative; z-index: var(--z-raised); background-image: linear-gradient(var(--bg-edit), var(--bg-edit)); box-shadow: var(--shadow-edit); }
  .task.inline :is(.edit-input, .notes-input) { color: var(--text-edit); }
  .task.inline .notes-input::placeholder { color: var(--muted); opacity: 1; }
  .task.inline .check:not(.done) { border-color: var(--faint); }
  .wrap:not(.phone):not(.card) .task.inline { background-color: transparent; } /* bez dokładania tła najechania */
  .wrap.phone:not(.card):has(> .task.inline) { overflow: visible; }
  .wrap.phone:not(.card) .task.inline { margin: 0 -10px; padding-left: 10px; padding-right: 10px; border-radius: var(--radius-m); border-bottom-color: transparent; }
  .wrap.card.sub .task.inline { margin-left: -8px; padding-left: 8px; }
  .under { visibility: hidden; position: absolute; inset: 0; display: flex; justify-content: space-between; align-items: stretch; }
  .under.shown { visibility: visible; }
  /* S-09: akcje przesunięcia jak w iOS */
  .act { width: 88px; background: var(--success); color: var(--on-accent); font-weight: 600; font-size: 15px; transition: opacity var(--dur-anim); }
  .act.restore { background: var(--accent); }
  .act.del { background: var(--danger); }
</style>
