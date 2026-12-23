<script lang="ts">
  import { dnd } from "../app/dnd.svelte";
  import { dateInfo, shortTime, type UiTask } from "../app/model";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";

  /**
   * Zadanie na liście (card = karta na tablicy). Kliknięcie: szczegóły, dwuklik: edycja tytułu w miejscu,
   * kółko: wykonane, przeciąganie: zmiana miejsca. Na telefonie przesunięcie w prawo = wykonane, w lewo = usuń.
   */
  let { t, card = false, phone = false, showList = false }: { t: UiTask; card?: boolean; phone?: boolean; showList?: boolean } = $props();

  let editing = $state(false);
  let draft = $state("");
  let input = $state<HTMLInputElement | null>(null);
  let swipe = $state(0);
  let revealed = $state(false);
  let lastClick = 0;
  let sx = 0;
  let sy = 0;
  let swiping = $state(false);
  let pressed: number | null = null; // id wskaźnika wciśniętego na tym wierszu

  const info = $derived(t.date ? dateInfo(t.date, store.day) : null);
  const list = $derived(showList ? store.listOf(t.path) : undefined);
  const selected = $derived(store.selected === t.id);
  const fading = $derived(store.recentDone[t.id] === "fade");
  const fresh = $derived(store.justAdded === t.id);
  const meta = $derived([info?.label, shortTime(t.time), t.tags.join(" "), list?.name].filter(Boolean).join(" · "));

  function startEdit() {
    draft = t.title;
    editing = true;
    queueMicrotask(() => {
      input?.focus();
      input?.select();
    });
  }
  async function finish(save: boolean) {
    if (!editing) return;
    editing = false;
    const v = draft.trim();
    if (save && v && v !== t.title) await store.update(t.id, { title: v });
  }
  function click() {
    if (dnd.justDropped || swiping) return;
    if (revealed) return void (revealed = false);
    const now = Date.now();
    if (now - lastClick < 450 && store.selected === t.id) {
      lastClick = 0;
      return startEdit();
    }
    lastClick = now;
    store.selected = t.id;
    store.composer = null;
  }
  function down(e: PointerEvent) {
    sx = e.clientX;
    sy = e.clientY;
    swiping = false;
    pressed = e.pointerId;
    if (!phone || card) dnd.down(t.id, e);
  }
  function move(e: PointerEvent) {
    if (!phone || card || pressed !== e.pointerId) return;
    const dx = e.clientX - sx;
    if (!swiping && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - sy)) {
      swiping = true;
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    }
    if (swiping) swipe = Math.max(-110, Math.min(110, dx + (revealed ? -88 : 0)));
  }
  async function up() {
    pressed = null;
    if (!swiping) return;
    const dx = swipe;
    swipe = 0;
    setTimeout(() => (swiping = false), 0);
    if (dx > 60) await store.toggle(t.id);
    else revealed = dx < -50;
  }
</script>

{#if dnd.slotBefore(t.id)}
  <div class="slot" class:onboard={card} data-tid={t.id} data-slot style:height="{dnd.drag?.h ?? 40}px"><span class="slot-check"></span><span class="ellipsis">{store.task(dnd.drag?.id ?? null)?.title}</span></div>
{/if}
<div class="wrap" class:card class:phone>
  {#if phone && !card}
    <div class="under" class:shown={revealed || swipe !== 0} aria-hidden={!revealed && swipe === 0}>
      <span class="done-bg" style:opacity={swipe > 0 ? 1 : 0}><Icon name="check" size={20} /></span>
      <button class="del" data-nodrag onclick={() => { revealed = false; store.confirm = { kind: "task", id: t.id }; }}>Usuń</button>
    </div>
  {/if}
  <div
    class="task"
    class:row={!card}
    class:sel={selected}
    class:fading
    class:fresh
    data-tid={t.id}
    data-dragged={dnd.drag?.id === t.id}
    role="button"
    tabindex="-1"
    style:transform={phone && !card ? `translateX(${swipe || (revealed ? -88 : 0)}px)` : undefined}
    style:transition={swiping ? "none" : undefined}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={() => { swipe = 0; swiping = false; pressed = null; }}
    onclick={click}
    onkeydown={() => {}}
  >
    <button class="check" class:done={t.done && !t.deleted} class:gone={t.deleted} disabled={t.deleted} aria-label={t.deleted ? "Zadanie usunięte" : t.done ? "Przywróć zadanie" : "Oznacz jako wykonane"} onclick={(e) => { e.stopPropagation(); void store.toggle(t.id); }}>
      {#if t.done && !t.deleted}<svg width={phone ? 19 : 16} height={phone ? 19 : 16} viewBox="0 0 16 16" fill="none" stroke="#fff" stroke-width={(16 * 1.5) / (phone ? 19 : 16)} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8.4l3.1 3.1 6.5-6.8" /></svg>{/if}
    </button>
    <div class="text">
      {#if editing}
        <input bind:this={input} class="edit-input" aria-label="Tytuł zadania" autocomplete="off" bind:value={draft} onblur={() => finish(true)} onclick={(e) => e.stopPropagation()} onkeydown={(e) => { if (e.key === "Enter") { e.preventDefault(); input?.blur(); } if (e.key === "Escape") { e.preventDefault(); void finish(false); } }} />
      {:else}
        <span class="title" class:done={t.done} ondblclick={(e) => { e.stopPropagation(); startEdit(); }} role="presentation">{t.title}</span>
      {/if}
      {#if card || phone}
        {#if t.notes && !card}<span class="notes ellipsis">{t.notes}</span>{/if}
        {#if meta}<span class="meta" class:late={info?.overdue && !t.done} class:today={info?.isToday && !t.done}>{meta}</span>{/if}
      {:else if t.notes}
        <span class="notes ellipsis">{t.notes}</span>
      {/if}
    </div>
    {#if !card && !phone}
      <span class="right">
        {#if t.tags.length}<span class="tag">{t.tags.join(" ")}</span>{/if}
        {#if list}<span class="faint">{list.name}</span>{/if}
        {#if info}<span class="date" class:late={info.overdue && !t.done} class:today={info.isToday && !t.done}><Icon name="cal" size={13} />{info.label}</span>{/if}
        {#if t.time}<span class="date"><Icon name="clock" size={13} />{shortTime(t.time)}</span>{/if}
        {#if t.recurring}<Icon name="repeat" size={13} />{/if}
      </span>
    {/if}
  </div>
</div>

<style>
  .wrap { position: relative; }
  /* Wykonane zostaje 10 s, potem gaśnie przez 4 s. */
  .task { transition: opacity 4s linear, background 0.12s; }
  .task.fading { opacity: 0; }
  /* Nowe zadanie: krótko żółte tło. */
  .task.fresh { background: #fff4c2 !important; }
  .check.gone { border-style: dashed; cursor: default; }
  .wrap.phone:not(.card) { overflow: hidden; }
  .task { display: flex; align-items: flex-start; gap: 10px; padding: 6px 10px; margin: 0 -10px; border-radius: 8px; user-select: none; -webkit-user-select: none; cursor: default; touch-action: pan-y; }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .title { line-height: 20px; overflow-wrap: anywhere; }
  .title.done { color: #aeaeb2; text-decoration: line-through; }
  .notes { font-size: 12px; color: var(--faint); }
  .meta { font-size: 12px; color: var(--faint); }
  .right { flex: 0 1 auto; min-width: 0; display: flex; gap: 8px; align-items: center; height: 20px; font-size: 12px; color: var(--muted); white-space: nowrap; overflow: hidden; }
  .tag { padding: 1px 8px; border-radius: 99px; background: var(--fill); color: var(--text-2); }
  .faint { color: var(--faint); }
  .date { display: inline-flex; align-items: center; gap: 3px; }
  .late { color: var(--red); }
  .today { color: var(--orange); }
  .edit-input { width: 100%; height: 20px; line-height: 20px; margin: 0 -6px; padding: 0 6px; border-radius: 6px; background: #fff; box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.35); }
  .check { margin-top: 0; }
  /* Karta tablicy */
  .card .task { margin: 0; padding: 10px 12px; gap: 8px; border-radius: 10px; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08); cursor: grab; touch-action: none; }
  .card .task.sel { outline: 2px solid var(--blue); background: #fff; }
  /* Telefon */
  .phone .task { margin: 0; padding: 14px 0; gap: 12px; border-radius: 0; background: #fff; font-size: 17px; border-bottom: 0.5px solid var(--sep); transition: transform 0.25s ease; }
  .phone .title { line-height: 24px; }
  .phone .notes, .phone .meta { font-size: 14px; }
  .phone.card .task { padding: 12px; border-radius: 12px; border-bottom: 0; touch-action: manipulation; -webkit-touch-callout: none; }
  .phone .task.sel { background: #fff; }
  .phone .check { margin-top: 0; }
  .under { visibility: hidden; position: absolute; inset: 0; display: flex; justify-content: space-between; align-items: stretch; }
  .under.shown { visibility: visible; }
  .done-bg { display: grid; place-items: center; width: 88px; background: var(--green); color: #fff; transition: opacity 0.15s; }
  .del { width: 88px; background: #ff3b30; color: #fff; font-weight: 600; font-size: 15px; }
</style>
