<script lang="ts">
  import type { TaskRef } from "../core/document";
  import { tagsOf, type Task } from "../core/task";
  import Checkbox from "./Checkbox.svelte";
  import Icon from "./Icon.svelte";
  import TaskEditor from "./TaskEditor.svelte";
  import { shortDate } from "./format";
  import { swipe } from "./gestures";
  import { app } from "./store.svelte";

  let {
    ref,
    showArea = false,
    showWhen = true,
    selected = false,
    editing = false,
    onselect,
    onopen,
    onclose,
    ondelete,
    swipeDisabled = false,
  }: {
    ref: TaskRef;
    showArea?: boolean;
    showWhen?: boolean;
    selected?: boolean;
    editing?: boolean;
    onselect: () => void;
    onopen: () => void;
    onclose: () => void;
    ondelete: () => void;
    swipeDisabled?: boolean;
  } = $props();

  // Odhaczone zadanie zostaje chwilę widoczne (przekreślenie), dopiero potem znika z listy.
  let completing = $state(false);
  const COMPLETE_DELAY_MS = 550;

  function toggle() {
    if (ref.task.done || completing) return void app.toggle(ref);
    completing = true;
    setTimeout(() => void app.toggle(ref).finally(() => (completing = false)), COMPLETE_DELAY_MS);
  }

  const task = $derived<Task>(ref.task);
  const done = $derived(task.done || completing);
  const tags = $derived(tagsOf(task));
  const title = $derived((tags.reduce((t, tag) => t.replace(tag, ""), task.text).replace(/\s+/g, " ").trim() || task.text) || "Bez nazwy");
  const overdue = $derived(!!task.due && task.due < app.day);
  const dueSoon = $derived(!!task.due && task.due <= app.day);
  const depth = $derived(Math.min(3, Math.floor(task.indent.replace(/\t/g, "  ").length / 2)));

  /** Dzieli treść na tekst i bezpieczne linki http(s). */
  function parts(text: string): { text: string; href?: string }[] {
    const out: { text: string; href?: string }[] = [];
    let last = 0;
    for (const m of text.matchAll(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s)]+/g)) {
      if (m.index > last) out.push({ text: text.slice(last, m.index) });
      out.push(m[1] ? { text: m[1], href: m[2] } : { text: m[0].replace(/^https?:\/\/(www\.)?/, ""), href: m[0] });
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push({ text: text.slice(last) });
    return out;
  }
</script>

{#if editing}
  <TaskEditor {ref} {onclose} />
{:else}
  <div class="swipe" data-task style:--depth={depth} use:swipe={{ onRight: toggle, onLeft: ondelete, disabled: swipeDisabled }}>
    <div class="action right" aria-hidden="true"><Icon name="check" size={20} /><span>{done ? "Przywróć" : "Wykonane"}</span></div>
    <div class="action left" aria-hidden="true"><span>Usuń</span><Icon name="trash" size={20} /></div>
    <div
      class="row"
      class:selected
      class:done
      data-swipe-content
      role="button"
      tabindex="-1"
      onclick={onselect}
      ondblclick={onopen}
      onkeydown={(e) => e.key === "Enter" && onopen()}
    >
      <Checkbox checked={done} label={`Oznacz: ${title}`} onchange={toggle} />
      <span class="title">
        {#if task.priority === "🔺" || task.priority === "⏫"}<span class="prio" aria-label="Wysoki priorytet">!</span>{/if}
        <span class="text">{#each parts(title) as p, i (i)}{#if p.href}<a href={p.href} target="_blank" rel="noopener noreferrer" onclick={(e) => e.stopPropagation()}>{p.text}</a>{:else}{p.text}{/if}{/each}</span>
      </span>
      <span class="meta">
        {#each tags as tag (tag)}<span class="tag">{tag.slice(1)}</span>{/each}
        {#if task.recurrence}<Icon name="repeat" size={14} color="var(--label-3)" />{/if}
        {#if task.reminder && !done}<span class="chip"><Icon name="bell" size={13} />{task.reminder}</span>{/if}
        {#if showWhen && task.scheduled && !done}<span class="chip">{shortDate(task.scheduled, app.day)}</span>{/if}
        {#if task.due && !done}
          <span class="chip due" class:soon={dueSoon} class:overdue><Icon name="flag" size={13} />{shortDate(task.due, app.day)}</span>
        {/if}
        {#if task.done && task.doneDate}<span class="chip">{shortDate(task.doneDate, app.day)}</span>{/if}
        {#if showArea}<span class="area">{app.titles.get(ref.path)}</span>{/if}
      </span>
    </div>
  </div>
{/if}

<style>
  .swipe { position: relative; overflow: hidden; margin: 0 -10px; border-radius: 8px; touch-action: pan-y; }
  .action {
    position: absolute; inset: 0; display: flex; align-items: center; gap: 8px; padding: 0 20px;
    color: white; font-weight: 600; font-size: 0.9em; opacity: 0; transition: opacity 0.15s;
  }
  .action :global(.icon) { transition: transform 0.2s cubic-bezier(0.3, 1.6, 0.5, 1); }
  .action.right { background: var(--green); justify-content: flex-start; }
  .action.left { background: var(--red); justify-content: flex-end; }
  :global(.swipe[data-swipe="right"]) .action.right,
  :global(.swipe[data-swipe="left"]) .action.left { opacity: 1; }
  :global(.swipe[data-armed="true"]) .action :global(.icon) { transform: scale(1.25); }

  .row {
    position: relative; display: flex; align-items: center; gap: 10px; min-height: var(--row-h);
    padding: 4px 10px 4px calc(10px + var(--depth, 0) * 22px);
    background: var(--bg); border-radius: 8px; user-select: none; -webkit-user-select: none;
  }
  .row.selected { background: color-mix(in srgb, var(--blue) 12%, var(--bg)); }
  .title { flex: 1; min-width: 0; display: flex; align-items: center; }
  /* Do dwóch linii treści; przekreślenie pojawia się płynnie (działa też dla wielu linii). */
  .text {
    overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2;
    overflow-wrap: anywhere; text-decoration: line-through; text-decoration-color: transparent; text-decoration-thickness: 1.2px;
    transition: color 0.35s var(--ease), text-decoration-color 0.35s var(--ease);
  }
  .done .text { color: var(--label-3); text-decoration-color: currentColor; }
  .text a { color: var(--blue); text-decoration: none; }
  .prio { color: var(--red); font-weight: 700; margin-right: 4px; flex: none; }
  .meta { display: flex; align-items: center; gap: 6px; flex: none; color: var(--label-2); font-size: 0.8em; }
  .chip { display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; }
  .due.soon { color: var(--orange); }
  .due.overdue { color: var(--red); }
  .tag { padding: 1px 7px; border-radius: 99px; background: var(--fill); color: var(--label-2); }
  .area { color: var(--label-3); max-width: 9em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  @media (pointer: coarse) {
    .swipe { margin: 0; border-radius: 0; }
    .row { padding-top: 7px; padding-bottom: 7px; border-radius: 0; box-shadow: inset 0 -0.5px 0 var(--separator); }
    .tag, .area { display: none; }
  }
</style>
