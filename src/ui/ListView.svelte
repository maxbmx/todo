<script lang="ts">
  import { flip } from "svelte/animate";
  import { slide } from "svelte/transition";
  import { addDays } from "../core/dates";
  import type { TaskRef } from "../core/document";
  import type { Priority } from "../core/task";
  import { anytimeView, logbookView, searchView, todayView, upcomingView, type Group } from "../core/views";
  import BoardView from "./BoardView.svelte";
  import ConfirmSheet from "./ConfirmSheet.svelte";
  import Icon from "./Icon.svelte";
  import QuickEntry from "./QuickEntry.svelte";
  import TaskRow from "./TaskRow.svelte";
  import { dayHeader } from "./format";
  import { blockTouchScroll, doubleTapEmpty, prefersReducedMotion } from "./gestures";
  import { viewColor, type IconName } from "./icons";
  import { app } from "./store.svelte";

  /** null = zamknięte; string = sekcja, do której dodajemy ("" = bez sekcji). */
  let { adding = $bindable(null), touch = false, onback }: { adding?: string | null; touch?: boolean; onback?: () => void } = $props();

  const TITLES: Record<string, string> = { inbox: "Inbox", today: "Dziś", upcoming: "Nadchodzące", anytime: "Kiedykolwiek", logbook: "Zrobione", search: "Szukaj" };
  const EMPTY: Record<string, string> = {
    inbox: "Inbox jest pusty.",
    today: "Na dziś nic. Miłego dnia.",
    upcoming: "Brak zaplanowanych zadań na najbliższe dni.",
    anytime: "Brak zadań bez daty.",
    logbook: "Tu pojawią się zrobione zadania.",
    area: "Brak zadań na tej liście.",
    search: "Brak wyników.",
  };
  /** Animacje tylko dla list o rozsądnej długości – przy setkach zadań liczy się płynność, nie efekt. */
  const ANIMATION_LIMIT = 150;
  let itemCount = 0;
  const motion = () => (prefersReducedMotion() || itemCount > ANIMATION_LIMIT ? 0 : 220);

  let selectedKey = $state<string | null>(null);
  let editingKey = $state<string | null>(null);
  let confirmDelete = $state<TaskRef | null>(null);
  let newSection = $state<string | null>(null);

  const view = $derived(app.view);
  const isList = $derived(view.kind === "inbox" || view.kind === "area");
  const listPath = $derived(view.kind === "area" ? view.path : view.kind === "inbox" ? app.inboxPath : undefined);
  const prefs = $derived(app.prefsFor(listPath));
  const title = $derived(view.kind === "area" ? (app.titles.get(view.path ?? "") ?? "") : TITLES[view.kind]);
  const icon = $derived<IconName>(view.kind);

  /** Stabilny klucz: treść + numer wystąpienia (numer linii zmienia się po wstawieniu zadania wyżej). */
  const keys = $derived.by(() => {
    const seen = new Map<string, number>();
    const map = new Map<TaskRef, string>();
    for (const r of app.all) {
      const base = `${r.path}|${r.raw}`;
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      map.set(r, `${base}|${n}`);
    }
    return map;
  });
  const keyOf = (r: TaskRef) => keys.get(r) ?? `${r.path}|${r.line}`;

  function sectionGroups(path: string, showDone: boolean): Group[] {
    const items = app.all.filter((r) => r.path === path && (showDone || !r.task.done));
    const order = ["", ...app.sections(path)];
    return order
      .map((section) => ({
        key: `section:${section}`,
        title: section,
        // Kolejność z pliku; wykonane na końcu sekcji.
        items: items.filter((r) => r.section === section).sort((a, b) => Number(a.task.done) - Number(b.task.done) || a.line - b.line),
      }))
      .filter((g) => g.title !== "" || g.items.length > 0);
  }

  const groups = $derived.by<Group[]>(() => {
    const all = app.all;
    switch (view.kind) {
      case "today": return todayView(all, app.day);
      case "upcoming": return upcomingView(all, app.day);
      case "anytime": return anytimeView(all, app.day, app.titles);
      case "logbook": return [{ key: "logbook", title: "", items: logbookView(all) }];
      case "search": return searchView(all, app.query, app.titles);
      case "inbox":
      case "area": return sectionGroups(listPath ?? "", prefs.showDone);
    }
  });

  const flat = $derived(groups.flatMap((g) => g.items));
  $effect.pre(() => {
    itemCount = flat.length;
  });
  const isEmpty = $derived(flat.length === 0 && !groups.some((g) => g.title));
  const showArea = $derived(view.kind === "today" || view.kind === "upcoming" || view.kind === "logbook" || view.kind === "search");
  const doneCount = $derived(listPath ? app.all.filter((r) => r.path === listPath && r.task.done).length : 0);

  $effect(() => {
    view.kind; view.path; // zmiana listy zamyka edycję
    selectedKey = null;
    editingKey = null;
  });

  function select(r: TaskRef) {
    if (touch) return void (editingKey = keyOf(r));
    selectedKey = keyOf(r);
  }

  function startAdding(section = "") {
    editingKey = null;
    adding = section;
  }

  function selectAt(index: number) {
    const item = flat[Math.max(0, Math.min(flat.length - 1, index))];
    if (!item) return;
    selectedKey = keyOf(item);
    // Zaznaczone zadanie zawsze widoczne na ekranie.
    requestAnimationFrame(() => document.querySelector(`[data-row="${CSS.escape(selectedKey ?? "")}"]`)?.scrollIntoView({ block: "nearest" }));
  }

  function move(delta: number) {
    if (!flat.length) return;
    const index = flat.findIndex((r) => keyOf(r) === selectedKey);
    selectAt(index < 0 ? (delta > 0 ? 0 : flat.length - 1) : index + delta);
  }

  // Gdy zaznaczone zadanie zniknie (wykonane, usunięte), zaznacz to, które zajęło jego miejsce.
  let lastIndex = -1;
  $effect(() => {
    if (!selectedKey) return;
    const index = flat.findIndex((r) => keyOf(r) === selectedKey);
    if (index >= 0) lastIndex = index;
    else if (lastIndex >= 0 && flat.length) selectedKey = keyOf(flat[Math.min(lastIndex, flat.length - 1)]!);
    else selectedKey = null;
  });

  /** Przesuwa zadanie o jedno miejsce w górę/dół w obrębie sekcji (⌘↑ / ⌘↓). */
  async function shift(current: TaskRef, delta: number) {
    if (!isList || prefs.board) return;
    const siblings = flat.filter((r) => r.section === current.section && r.path === current.path && !r.task.done);
    const index = siblings.indexOf(current);
    if (delta < 0 && index > 0) await app.reorder(current, siblings[index - 1]!, current.section);
    if (delta > 0 && index >= 0 && index < siblings.length - 1) await app.reorder(current, siblings[index + 2] ?? null, current.section);
  }

  async function schedule(current: TaskRef, days: number | null) {
    await app.update(current, { ...current.task, scheduled: days === null ? undefined : addDays(app.day, days) });
  }

  async function setPriority(current: TaskRef, priority: Priority | undefined) {
    await app.update(current, { ...current.task, priority });
  }

  const PRIORITY_KEYS: Record<string, Priority | undefined> = { "1": "🔺", "2": "⏫", "3": "🔼", "4": "🔽", "0": undefined };

  /**
   * Skróty jak w większości aplikacji do zadań i poczty:
   * ↑↓ / J K – wybór, Enter – edycja, Spacja / X / ⌘K – wykonane, N / ⌘N – nowe, Delete – usuń,
   * ⌘↑ ⌘↓ – kolejność, T / ⇧T / S – dziś / jutro / bez daty, 1–4 / 0 – priorytet, Home / End, Esc.
   */
  function onKeydown(e: KeyboardEvent) {
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement || (e.target as HTMLElement)?.isContentEditable;
    if (typing || editingKey || confirmDelete || confirmSection || adding !== null || e.defaultPrevented) return;
    if (document.querySelector('[aria-modal="true"]')) return; // otwarte okno (ustawienia, skróty)
    const cmd = e.metaKey || e.ctrlKey;
    const key = e.key;
    const current = flat.find((r) => keyOf(r) === selectedKey);
    const handled = () => e.preventDefault();

    if ((cmd && key.toLowerCase() === "n") || (!cmd && !e.altKey && key.toLowerCase() === "n")) {
      handled();
      startAdding(isList ? (current?.section ?? "") : "");
    } else if (cmd && (key === "ArrowUp" || key === "ArrowDown") && current) {
      handled();
      void shift(current, key === "ArrowUp" ? -1 : 1);
    } else if (key === "ArrowDown" || (!cmd && key === "j")) { handled(); move(1); }
    else if (key === "ArrowUp" || (!cmd && key === "k")) { handled(); move(-1); }
    else if (key === "Home") { handled(); selectAt(0); }
    else if (key === "End") { handled(); selectAt(flat.length - 1); }
    else if (!current) {
      if (key === "Escape") selectedKey = null;
    } else if (key === "Enter" || (!cmd && key === "e")) { handled(); editingKey = keyOf(current); }
    else if (key === " " || (!cmd && key === "x") || (cmd && key.toLowerCase() === "k") || (cmd && key === "Enter")) { handled(); void app.toggle(current); }
    else if (key === "Backspace" || key === "Delete") { handled(); confirmDelete = current; }
    else if (!cmd && key.toLowerCase() === "t") { handled(); void schedule(current, e.shiftKey ? 1 : 0); }
    else if (!cmd && key === "s") { handled(); void schedule(current, null); }
    else if (!cmd && !e.altKey && key in PRIORITY_KEYS) { handled(); void setPriority(current, PRIORITY_KEYS[key]); }
    else if (key === "Escape") selectedKey = null;
  }

  async function createSection() {
    const name = newSection?.trim();
    newSection = null;
    if (name && listPath) await app.addSection(listPath, name);
  }

  // --- zmiana nazwy listy i sekcji ---
  let renamingTitle = $state<string | null>(null);
  let renamingSection = $state<{ from: string; value: string } | null>(null);
  let confirmSection = $state<string | null>(null);

  async function saveTitle() {
    const value = renamingTitle?.trim();
    renamingTitle = null;
    if (value && listPath && view.kind === "area") await app.renameList(listPath, value);
  }

  async function saveSection() {
    const r = renamingSection;
    renamingSection = null;
    if (!r || !listPath) return;
    if (!r.value.trim()) return void (confirmSection = r.from);
    await app.renameSection(listPath, r.from, r.value);
  }

  async function doRemoveSection() {
    const title = confirmSection;
    confirmSection = null;
    if (title && listPath) await app.removeSection(listPath, title);
  }

  // --- przestawianie zadań: mysz – przeciągnij; dotyk – przytrzymaj i przeciągnij ---
  const REORDER_PRESS_MS = 380;
  let dragging = $state<{ ref: TaskRef; x: number; y: number; w: number; offsetY: number; left: number; title: string } | null>(null);
  let dropKey = $state<string | null>(null); // klucz wiersza, przed którym upuścić, albo "end:<sekcja>"
  let pressTimer: ReturnType<typeof setTimeout> | undefined;
  let press: { x: number; y: number; ref: TaskRef; el: HTMLElement; pointer: number; touch: boolean } | null = null;
  let suppressClick = false;
  const canReorder = $derived(isList && !prefs.board);

  $effect(() => blockTouchScroll(() => dragging !== null));

  function onRowDown(e: PointerEvent, ref: TaskRef) {
    if (!canReorder || editingKey || e.button > 0) return;
    if ((e.target as Element).closest("button, a, input, select")) return;
    press = { x: e.clientX, y: e.clientY, ref, el: e.currentTarget as HTMLElement, pointer: e.pointerId, touch: e.pointerType !== "mouse" };
    if (press.touch) pressTimer = setTimeout(() => beginDrag(press?.x ?? 0, press?.y ?? 0), REORDER_PRESS_MS);
  }

  function beginDrag(x: number, y: number) {
    if (!press) return;
    const rect = press.el.getBoundingClientRect();
    dragging = { ref: press.ref, x, y, w: rect.width, left: rect.left, offsetY: y - rect.top, title: press.ref.task.text };
    navigator.vibrate?.(10);
  }

  function onDragMove(e: PointerEvent) {
    if (!press || e.pointerId !== press.pointer) return;
    if (press.touch) press = { ...press, x: e.clientX, y: e.clientY };
    const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
    if (!dragging) {
      if (press.touch) {
        if (Math.abs(e.clientY - press.y) > 10 || Math.abs(e.clientX - press.x) > 10) cancelDrag();
        return;
      }
      if (moved < 6) return;
      beginDrag(e.clientX, e.clientY);
    }
    if (!dragging) return;
    dragging = { ...dragging, y: e.clientY };
    dropKey = dropTarget(e.clientX, e.clientY);
  }

  function dropTarget(x: number, y: number): string | null {
    const el = document.elementFromPoint(x, y);
    const row = el?.closest<HTMLElement>("[data-row]");
    if (row) {
      const rect = row.getBoundingClientRect();
      if (y < rect.top + rect.height / 2) return row.dataset.row ?? null;
      const next = row.nextElementSibling as HTMLElement | null;
      return next?.dataset.row ?? `end:${row.dataset.section ?? ""}`;
    }
    const group = el?.closest<HTMLElement>("[data-group]");
    return group ? `end:${group.dataset.group ?? ""}` : null;
  }

  async function onDragEnd() {
    const drag = dragging;
    const target = dropKey;
    if (drag) suppressClick = true;
    cancelDrag();
    if (!drag || !target) return;
    if (target.startsWith("end:")) return app.reorder(drag.ref, null, target.slice(4));
    const before = flat.find((r) => keyOf(r) === target);
    if (before && before !== drag.ref) await app.reorder(drag.ref, before, before.section);
  }

  function cancelDrag() {
    clearTimeout(pressTimer);
    press = null;
    dragging = null;
    dropKey = null;
  }

  function onRowSelect(r: TaskRef) {
    if (suppressClick) return void (suppressClick = false);
    select(r);
  }

  async function doDelete() {
    const ref = confirmDelete;
    confirmDelete = null;
    if (ref) await app.remove(ref);
  }
</script>

<svelte:window onkeydown={onKeydown} onpointermove={onDragMove} onpointerup={onDragEnd} onpointercancel={cancelDrag} />

<section class="list" class:wide={isList && prefs.board} aria-labelledby="list-title" use:doubleTapEmpty={() => startAdding("")}>
  {#if onback}
    <button class="back" onclick={onback}><Icon name="back" size={22} /> Listy</button>
  {/if}
  <header>
    <Icon name={icon} size={30} color={viewColor[view.kind]} />
    {#if renamingTitle !== null}
      <!-- svelte-ignore a11y_autofocus -->
      <textarea rows="1" class="title-input" autofocus bind:value={renamingTitle} aria-label="Nazwa listy" onblur={saveTitle} onkeydown={(e) => (e.key === "Enter" ? saveTitle() : e.key === "Escape" && (renamingTitle = null))} autocomplete="off"></textarea>
    {:else}
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <h1 id="list-title" class:editable={view.kind === "area"} title={view.kind === "area" ? "Kliknij dwa razy, aby zmienić nazwę" : undefined} ondblclick={() => view.kind === "area" && (renamingTitle = title ?? "")}>{title}</h1>
    {/if}
    {#if isList && listPath}
      <div class="tools">
        {#if doneCount > 0}
          <button class="tool" class:on={prefs.showDone} aria-pressed={prefs.showDone} onclick={() => app.setPrefs(listPath, { showDone: !prefs.showDone })}>
            <Icon name="eye" size={18} /><span>{prefs.showDone ? "Ukryj wykonane" : `Wykonane (${doneCount})`}</span>
          </button>
        {/if}
        <div class="segmented" role="radiogroup" aria-label="Układ listy">
          <button role="radio" aria-checked={!prefs.board} aria-label="Lista" class:on={!prefs.board} onclick={() => app.setPrefs(listPath, { board: false })}><Icon name="list" size={17} /></button>
          <button role="radio" aria-checked={prefs.board} aria-label="Tablica" class:on={prefs.board} onclick={() => app.setPrefs(listPath, { board: true })}><Icon name="board" size={17} /></button>
        </div>
      </div>
    {/if}
  </header>

  {#if view.kind === "search" && touch}
    <label class="search-field">
      <Icon name="search" size={17} />
      <!-- svelte-ignore a11y_autofocus -->
      <input type="search" autofocus placeholder="Szukaj zadań" aria-label="Szukaj zadań" bind:value={app.query} enterkeyhint="search" />
    </label>
  {/if}

  {#if isList && listPath && prefs.board}
    {#if adding !== null && !touch}
      <QuickEntry section={adding} onclose={() => (adding = null)} />
    {/if}
    <BoardView path={listPath} showDone={prefs.showDone} {keyOf} onadd={(s) => startAdding(s)} />
  {:else}
    {#if adding === "" && !touch}
      <QuickEntry onclose={() => (adding = null)} onleave={(dir) => { adding = null; move(dir); }} />
    {/if}

    {#if isEmpty && adding === null && !(view.kind === "search" && !app.query.trim())}
      <p class="empty">{EMPTY[view.kind]}<br /><span>{touch ? "Stuknij dwa razy, aby dodać zadanie." : "Kliknij dwa razy albo naciśnij N, aby dodać zadanie."}</span></p>
    {/if}

    {#each groups as group (group.key)}
      <div class="group" class:drop-end={dropKey === `end:${group.title}`} data-group={group.title} use:doubleTapEmpty={() => startAdding(isList ? group.title : "")}>
        {#if view.kind === "upcoming"}
          {@const h = dayHeader(group.key, app.day)}
          <h2 class="day"><span class="num">{h.number}</span><span>{h.label}</span></h2>
        {:else if group.title}
          <h2 class:overdue={group.key === "overdue"}>
            {#if isList && renamingSection?.from === group.title}
              <!-- svelte-ignore a11y_autofocus -->
              <textarea rows="1" class="section-input" autofocus bind:value={renamingSection.value} aria-label="Nazwa sekcji" onblur={saveSection} onkeydown={(e) => (e.key === "Enter" ? saveSection() : e.key === "Escape" && (renamingSection = null))} autocomplete="off"></textarea>
            {:else}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <span ondblclick={() => isList && (renamingSection = { from: group.title, value: group.title })}>{group.title}</span>
            {/if}
            {#if isList}<button class="add-in" aria-label={`Dodaj do sekcji ${group.title}`} onclick={() => startAdding(group.title)}><Icon name="plus" size={16} /></button>{/if}
          </h2>
        {/if}
        {#if isList && group.title && adding === group.title && !touch}
          <QuickEntry section={group.title} onclose={() => (adding = null)} />
        {/if}
        <div role="list">
          {#each group.items as ref (keyOf(ref))}
            <div
              role="listitem"
              data-row={keyOf(ref)}
              data-section={ref.section}
              class:drop-before={dropKey === keyOf(ref)}
              class:lifted={dragging?.ref === ref}
              onpointerdown={(e) => onRowDown(e, ref)}
              animate:flip={{ duration: dragging ? 0 : motion() }}
              transition:slide={{ duration: motion() }}
            >
              <TaskRow
                {ref}
                {showArea}
                showWhen={view.kind !== "today" && view.kind !== "upcoming"}
                selected={selectedKey === keyOf(ref)}
                editing={editingKey === keyOf(ref)}
                onselect={() => onRowSelect(ref)}
                swipeDisabled={dragging !== null}
                onopen={() => (editingKey = keyOf(ref))}
                onclose={() => (editingKey = null)}
                ondelete={() => (confirmDelete = ref)}
              />
            </div>
          {/each}
        </div>
      </div>
    {/each}

    {#if isList && listPath}
      <div class="new-section">
        {#if newSection !== null}
          <!-- svelte-ignore a11y_autofocus -->
          <textarea rows="1" autofocus bind:value={newSection} placeholder="Nazwa sekcji" aria-label="Nazwa sekcji" onblur={createSection} onkeydown={(e) => (e.key === "Enter" ? createSection() : e.key === "Escape" && (newSection = null))} autocomplete="off"></textarea>
        {:else}
          <button onclick={() => (newSection = "")}><Icon name="plus" size={16} /> Nowa sekcja</button>
        {/if}
      </div>
    {/if}
  {/if}
</section>

{#if dragging}
  <div class="drag-ghost" style:left="{dragging.left}px" style:top="{dragging.y - dragging.offsetY}px" style:width="{dragging.w}px" aria-hidden="true">{dragging.title}</div>
{/if}

{#if confirmSection}
  <ConfirmSheet title={`Usunąć sekcję „${confirmSection}”?`} message="Zadania z tej sekcji zostaną na liście." confirmLabel="Usuń sekcję" onconfirm={doRemoveSection} oncancel={() => (confirmSection = null)} />
{/if}

{#if confirmDelete}
  <ConfirmSheet title="Usunąć zadanie?" message={confirmDelete.task.text} confirmLabel="Usuń zadanie" onconfirm={doDelete} oncancel={() => (confirmDelete = null)} />
{/if}

<style>
  .list { max-width: 720px; margin: 0 auto; padding: 44px 48px 160px; min-height: 100%; }
  .list.wide { max-width: none; }
  header { display: flex; align-items: center; gap: 10px; margin-bottom: 18px; flex-wrap: wrap; }
  h1 { font: 700 28px/1.2 var(--font-display); letter-spacing: 0.005em; margin: 0; flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .tools { display: flex; align-items: center; gap: 8px; }
  .tool { display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 8px; font-size: 0.8em; color: var(--label-2); min-height: 32px; }
  .tool:hover, .tool.on { background: var(--fill); color: var(--label); }
  .segmented { display: inline-flex; padding: 2px; background: var(--fill); border-radius: 8px; }
  .segmented button { display: grid; place-items: center; width: 34px; height: 28px; border-radius: 6px; color: var(--label-2); transition: background 0.2s var(--ease); }
  .segmented button.on { background: var(--bg-elevated); color: var(--label); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15); }
  .group { padding-bottom: 6px; border-radius: 8px; transition: background 0.15s; }
  .group.drop-end { background: color-mix(in srgb, var(--blue) 6%, transparent); box-shadow: inset 0 -2px 0 var(--blue); }
  [role="listitem"] { position: relative; }
  [role="listitem"].drop-before::before {
    content: ""; position: absolute; left: 0; right: 0; top: -1px; height: 2px; border-radius: 2px; background: var(--blue); z-index: 2;
  }
  [role="listitem"].lifted { opacity: 0.35; }
  .drag-ghost {
    position: fixed; z-index: 50; pointer-events: none; padding: 8px 12px 8px 38px; border-radius: 10px;
    background: var(--bg-elevated); box-shadow: 0 12px 32px rgba(0, 0, 0, 0.2); transform: scale(1.02);
  }
  h1.editable { cursor: text; }
  .search-field { display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; margin-bottom: 12px; border-radius: 10px; background: var(--fill); color: var(--label-2); }
  .search-field input { flex: 1; border: 0; outline: 0; background: none; font-size: 1.05em; color: var(--label); }
  .title-input { flex: 1; min-width: 0; font: 700 28px/1.2 var(--font-display); border: 0; outline: 0; background: none; padding: 0; color: var(--label); }
  .section-input { flex: 1; border: 0; outline: 0; background: none; font: inherit; color: var(--label); padding: 0; }
  h2 {
    display: flex; align-items: center; justify-content: space-between;
    font-size: 0.85em; font-weight: 600; color: var(--label-2);
    margin: 22px 0 4px; padding-bottom: 4px; border-bottom: 0.5px solid var(--separator);
  }
  h2.overdue { color: var(--red); }
  h2.day { justify-content: flex-start; gap: 8px; font-size: 1em; color: var(--label); }
  h2.day .num { font: 700 24px/1 var(--font-display); }
  .add-in { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 6px; color: var(--label-3); opacity: 0; transition: opacity 0.15s; }
  h2:hover .add-in, .add-in:focus-visible { opacity: 1; }
  .add-in:hover { color: var(--blue); background: var(--fill); }
  .empty { color: var(--label-3); text-align: center; margin-top: 18vh; line-height: 1.6; }
  .empty span { font-size: 0.85em; }
  .back { display: inline-flex; align-items: center; gap: 2px; color: var(--blue); font-size: 1.05em; min-height: 44px; margin-left: -8px; }
  .new-section { margin-top: 28px; }
  .new-section button { display: inline-flex; align-items: center; gap: 6px; color: var(--label-3); font-size: 0.88em; padding: 6px 0; min-height: 36px; }
  .new-section button:hover { color: var(--blue); }
  .new-section textarea { width: 100%; border: 0; border-radius: 8px; padding: 8px 10px; background: var(--fill); outline: 2px solid var(--blue); }
  @media (pointer: coarse), (max-width: 700px) {
    .list { padding: calc(8px + env(safe-area-inset-top)) 16px calc(140px + env(safe-area-inset-bottom)); }
    header { margin: 8px 0 12px; }
    h1 { font-size: 34px; flex-basis: 100%; order: 1; } /* duży tytuł iOS */
    .tools { margin-left: auto; }
    .add-in { opacity: 1; width: 36px; height: 36px; }
    .new-section button { min-height: 44px; }
  }
</style>
