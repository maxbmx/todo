<script lang="ts">
  import { flip } from "svelte/animate";
  import { fade } from "svelte/transition";
  import type { TaskRef } from "../core/document";
  import Checkbox from "./Checkbox.svelte";
  import Icon from "./Icon.svelte";
  import TaskEditor from "./TaskEditor.svelte";
  import { shortDate } from "./format";
  import { blockTouchScroll, doubleTapEmpty, prefersReducedMotion } from "./gestures";
  import { app } from "./store.svelte";

  let { path, showDone, keyOf, onadd }: { path: string; showDone: boolean; keyOf: (r: TaskRef) => string; onadd: (section: string) => void } = $props();

  const LONG_PRESS_MS = 280;
  const DRAG_START_PX = 5;
  const motion = () => (prefersReducedMotion() ? 0 : 200);

  const tasks = $derived(app.all.filter((r) => r.path === path && (showDone || !r.task.done)));
  const sections = $derived(app.sections(path));
  const columns = $derived.by(() => {
    const unsectioned = tasks.filter((r) => r.section === "");
    const keys = unsectioned.length || sections.length === 0 ? ["", ...sections] : sections;
    return keys.map((title) => ({
      title,
      items: tasks.filter((r) => r.section === title).sort((a, b) => Number(a.task.done) - Number(b.task.done) || a.line - b.line),
    }));
  });

  let editingKey = $state<string | null>(null);
  let newSection = $state<string | null>(null);

  // --- przeciąganie kart między kolumnami (mysz od razu, dotyk po przytrzymaniu) ---
  let drag = $state<{ ref: TaskRef; x: number; y: number; w: number; title: string; offsetX: number; offsetY: number } | null>(null);
  let overColumn = $state<string | null>(null);
  let pressTimer: ReturnType<typeof setTimeout> | undefined;
  let start: { x: number; y: number; ref: TaskRef; el: HTMLElement; pointer: number; touch: boolean } | null = null;
  let suppressClick = false;

  function onCardDown(e: PointerEvent, ref: TaskRef) {
    if ((e.target as Element).closest("button, a, input")) return;
    const el = e.currentTarget as HTMLElement;
    start = { x: e.clientX, y: e.clientY, ref, el, pointer: e.pointerId, touch: e.pointerType !== "mouse" };
    if (start.touch) pressTimer = setTimeout(() => begin(e.clientX, e.clientY), LONG_PRESS_MS);
  }

  function begin(x: number, y: number) {
    if (!start) return;
    const rect = start.el.getBoundingClientRect();
    drag = { ref: start.ref, x, y, w: rect.width, title: start.el.dataset.title ?? "", offsetX: x - rect.left, offsetY: y - rect.top };
    navigator.vibrate?.(10);
  }

  function onPointerMove(e: PointerEvent) {
    if (!start || e.pointerId !== start.pointer) return;
    const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (!drag) {
      if (start.touch) {
        if (moved > 10) cancel(); // to przewijanie, nie przeciąganie
        return;
      }
      if (moved < DRAG_START_PX) return;
      begin(e.clientX, e.clientY);
    }
    if (!drag) return;
    drag = { ...drag, x: e.clientX, y: e.clientY };
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-column]");
    overColumn = under?.dataset.column ?? null;
    autoScroll(e.clientX);
  }

  function onPointerUp() {
    if (drag && overColumn !== null && overColumn !== drag.ref.section) void app.move(drag.ref, overColumn);
    if (drag) suppressClick = true;
    cancel();
  }

  function cancel() {
    clearTimeout(pressTimer);
    start = null;
    drag = null;
    overColumn = null;
  }

  // Podczas przeciągania palcem blokujemy przewijanie strony.
  $effect(() => blockTouchScroll(() => drag !== null));

  let scroller: HTMLElement | undefined = $state();
  function autoScroll(x: number) {
    if (!scroller) return;
    const rect = scroller.getBoundingClientRect();
    const edge = 48;
    if (x < rect.left + edge) scroller.scrollLeft -= 12;
    else if (x > rect.right - edge) scroller.scrollLeft += 12;
  }

  function openCard(r: TaskRef) {
    if (suppressClick) return void (suppressClick = false);
    editingKey = keyOf(r);
  }

  async function createSection() {
    const title = newSection?.trim();
    newSection = null;
    if (title) await app.addSection(path, title);
  }
</script>

<svelte:window onpointermove={onPointerMove} onpointerup={onPointerUp} onpointercancel={cancel} />

<div class="board" bind:this={scroller} class:dragging={!!drag}>
  {#each columns as column (column.title)}
    <section class="column" class:over={overColumn === column.title && drag?.ref.section !== column.title} data-column={column.title} use:doubleTapEmpty={() => onadd(column.title)} aria-label={column.title || "Bez sekcji"}>
      <header>
        <h2>{column.title || "Bez sekcji"}</h2>
        <span class="count">{column.items.filter((r) => !r.task.done).length}</span>
      </header>
      <div class="cards">
        {#each column.items as ref (keyOf(ref))}
          <div class="slot" animate:flip={{ duration: motion() }} in:fade={{ duration: motion() }}>
            {#if editingKey === keyOf(ref)}
              <TaskEditor {ref} onclose={() => (editingKey = null)} />
            {:else}
              <div
                class="card"
                class:done={ref.task.done}
                class:lifted={drag?.ref === ref}
                data-task
                data-title={ref.task.text}
                role="button"
                tabindex="0"
                onpointerdown={(e) => onCardDown(e, ref)}
                onclick={() => openCard(ref)}
                onkeydown={(e) => e.key === "Enter" && openCard(ref)}
                oncontextmenu={(e) => drag && e.preventDefault()}
              >
                <Checkbox checked={ref.task.done} label={`Oznacz: ${ref.task.text}`} onchange={() => app.toggle(ref)} />
                <div class="body">
                  <span class="text">{ref.task.text || "Bez nazwy"}</span>
                  {#if ref.task.due || ref.task.scheduled || ref.task.reminder}
                    <span class="meta">
                      {#if ref.task.scheduled}<span>{shortDate(ref.task.scheduled, app.day)}</span>{/if}
                      {#if ref.task.reminder}<span><Icon name="bell" size={12} />{ref.task.reminder}</span>{/if}
                      {#if ref.task.due}<span class:late={ref.task.due < app.day}><Icon name="flag" size={12} />{shortDate(ref.task.due, app.day)}</span>{/if}
                    </span>
                  {/if}
                </div>
              </div>
            {/if}
          </div>
        {/each}
      </div>
      <button class="add" onclick={() => onadd(column.title)}><Icon name="plus" size={16} /> Dodaj zadanie</button>
    </section>
  {/each}

  <section class="column new">
    {#if newSection !== null}
      <!-- svelte-ignore a11y_autofocus -->
      <textarea rows="1" autofocus bind:value={newSection} placeholder="Nazwa sekcji" aria-label="Nazwa sekcji" onblur={createSection} onkeydown={(e) => (e.key === "Enter" ? createSection() : e.key === "Escape" && (newSection = null))} autocomplete="off"></textarea>
    {:else}
      <button class="add" onclick={() => (newSection = "")}><Icon name="plus" size={16} /> Nowa sekcja</button>
    {/if}
  </section>
</div>

{#if drag}
  <div class="ghost" style:left="{drag.x - drag.offsetX}px" style:top="{drag.y - drag.offsetY}px" style:width="{drag.w}px" aria-hidden="true">
    {drag.title}
  </div>
{/if}

<style>
  .board {
    /* Tablica wychodzi poza marginesy listy, żeby kolumny przewijały się do krawędzi okna. */
    display: flex; gap: 14px; align-items: flex-start; overflow-x: auto;
    margin: 0 -48px; padding: 4px 48px 24px; scroll-padding: 0 48px;
    scroll-snap-type: x proximity; -webkit-overflow-scrolling: touch; min-height: 50vh;
  }
  .board.dragging { scroll-snap-type: none; user-select: none; -webkit-user-select: none; }
  .column {
    flex: 0 0 272px; scroll-snap-align: start; display: flex; flex-direction: column; gap: 8px;
    background: var(--bg-sidebar); border-radius: 14px; padding: 10px; transition: background 0.18s var(--ease), box-shadow 0.18s var(--ease);
  }
  .column.over { background: color-mix(in srgb, var(--blue) 10%, var(--bg-sidebar)); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--blue) 45%, transparent); }
  header { display: flex; align-items: baseline; justify-content: space-between; padding: 2px 4px; }
  h2 { margin: 0; font-size: 0.95em; font-weight: 600; }
  .count { font-size: 0.8em; color: var(--label-2); font-variant-numeric: tabular-nums; }
  .cards { display: flex; flex-direction: column; gap: 8px; min-height: 8px; }
  .card {
    display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border-radius: 10px; background: var(--bg-elevated);
    box-shadow: 0 0.5px 0 var(--separator), 0 1px 3px rgba(0, 0, 0, 0.06); cursor: grab; touch-action: pan-y;
    transition: opacity 0.2s var(--ease), transform 0.2s var(--ease);
  }
  .card :global(.box) { margin-top: 2px; }
  .card.lifted { opacity: 0.35; transform: scale(0.98); }
  .card.done .text { color: var(--label-3); text-decoration: line-through; }
  .body { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .text { overflow-wrap: anywhere; }
  .meta { display: flex; flex-wrap: wrap; gap: 8px; font-size: 0.78em; color: var(--label-2); }
  .meta span { display: inline-flex; align-items: center; gap: 3px; }
  .meta .late { color: var(--red); }
  .add { display: inline-flex; align-items: center; gap: 6px; color: var(--label-2); font-size: 0.88em; padding: 6px 4px; min-height: 36px; border-radius: 8px; }
  .add:hover { color: var(--blue); }
  .new { background: transparent; border: 1px dashed var(--separator); }
  .new textarea { border: 0; border-radius: 8px; padding: 8px 10px; background: var(--bg-elevated); outline: 2px solid var(--blue); }
  .ghost {
    position: fixed; z-index: 50; pointer-events: none; padding: 10px 12px 10px 38px; border-radius: 10px;
    background: var(--bg-elevated); box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22); transform: rotate(1.5deg) scale(1.03);
    transition: transform 0.15s var(--ease);
  }
  @media (pointer: coarse), (max-width: 700px) {
    .board { margin: 0 -16px; padding: 4px 16px 24px; scroll-padding: 0 16px; }
    .column { flex-basis: min(82vw, 320px); }
    .add { min-height: 44px; }
  }
</style>
