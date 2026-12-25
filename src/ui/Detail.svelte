<script lang="ts">
  import { store } from "../app/store.svelte";
  import { renderMarkdown } from "../core/markdown";
  import { openExternal } from "../platform/os";
  import Icon from "./Icon.svelte";

  /** Szczegóły zadania: tytuł, notatki, gdzie leży i akcje. Na Macu panel z prawej, na telefonie arkusz od dołu. */
  let { phone = false }: { phone?: boolean } = $props();
  const t = $derived(store.task(store.selected));

  let title = $state("");
  // iPhone: arkusz zamyka też pociągnięcie w dół za górny pasek (jak arkusze w iOS).
  let pull = $state(0);
  let pulling = $state(false);
  let pullY = 0;
  function pullDown(e: PointerEvent) {
    if ((e.target as HTMLElement).closest("button")) return;
    pulling = true;
    pullY = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  }
  function pullMove(e: PointerEvent) {
    if (pulling) pull = Math.max(0, e.clientY - pullY);
  }
  function pullUp() {
    if (!pulling) return;
    pulling = false;
    if (pull > 90) store.selected = null;
    pull = 0;
  }
  /** Tytuł zawsze cały – pole rośnie z tekstem (jedna linia w pliku, zawija się tylko na ekranie). */
  function autogrow(el: HTMLTextAreaElement, _v: string) {
    const fit = () => { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; };
    queueMicrotask(fit);
    return { update: () => queueMicrotask(fit) };
  }
  let notes = $state("");
  let shownFor = "";
  $effect(() => {
    const key = t ? `${t.path}:${t.ref.line}` : "";
    if (t && key !== shownFor) {
      shownFor = key;
      title = t.title;
      notes = t.notes;
    }
  });

  async function save(patch: { title?: string; notes?: string }) {
    if (!t) return;
    await store.update(t.id, patch, true);
  }
  const close = () => (store.selected = null);
  const where = $derived(t ? `${t.deleted ? "Ostatnio usunięte · z listy " : ""}${store.listOf(t.path)?.name ?? "Inbox"}${t.section ? ` › ${t.section}` : ""}` : "");

  // Opis: sformatowany podgląd Markdown; klik (poza linkiem) przełącza na edycję tekstu.
  let editingNotes = $state(false);
  let notesEl = $state<HTMLTextAreaElement | null>(null);
  const html = $derived(renderMarkdown(notes));
  $effect(() => {
    void store.selected;
    editingNotes = false;
  });
  function previewClick(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest("a");
    if (a) {
      e.preventDefault();
      void openExternal(a.getAttribute("href") ?? "");
      return;
    }
    if (t?.deleted) return;
    editingNotes = true;
    queueMicrotask(() => notesEl?.focus());
  }

  // „Przenieś do…”: lista i sekcja w jednym wyborze (wartość: ścieżka + "\u0000" + sekcja).
  const targets = $derived([
    { path: store.inboxPath, name: "Inbox" },
    ...store.userLists.map((l) => ({ path: l.path, name: l.name })),
  ].flatMap((l) => [{ value: `${l.path}\u0000`, label: l.name, list: l.name }, ...store.sectionsOf(l.path).filter(Boolean).map((sec) => ({ value: `${l.path}\u0000${sec}`, label: `${l.name} › ${sec}`, list: l.name }))]));
  function moveTo(e: Event) {
    const el = e.target as HTMLSelectElement;
    const [path, sec] = el.value.split("\u0000");
    el.value = "";
    if (t && path) void store.moveTo(t.id, path, sec ?? "");
  }
</script>

{#if t}
  {#if phone}<div class="bg" role="presentation" onclick={close}></div>{/if}
  <aside class={phone ? "sheet" : "aside"} aria-label="Szczegóły zadania" style:transform={pull ? `translateY(${pull}px)` : undefined} style:transition={pulling ? "none" : undefined}>
    {#if phone}
      <div class="grab" aria-hidden="true"></div>
      <div class="sheetbar" role="presentation" onpointerdown={pullDown} onpointermove={pullMove} onpointerup={pullUp} onpointercancel={pullUp}><span></span><strong>Szczegóły</strong><button class="btn link" onclick={close}>Gotowe</button></div>
    {:else}
      <div class="top"><span class="caps">Szczegóły</span><button class="btn link" onclick={close}>Zamknij</button></div>
    {/if}
    <div class="box">
      <textarea class="ttl" rows="1" aria-label="Tytuł" bind:value={title} use:autogrow={title} oninput={() => save({ title: title.replace(/\s*\n\s*/g, " ") })} onkeydown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.currentTarget as HTMLElement).blur(); } }}></textarea>
      {#if editingNotes || !notes.trim()}
        <textarea bind:this={notesEl} class="nts" rows="3" aria-label="Notatki" placeholder="Notatki" disabled={t.deleted} bind:value={notes} onfocus={() => (editingNotes = true)} oninput={() => save({ notes })} onblur={() => (editingNotes = false)}></textarea>
      {:else}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <div class="nts md" role="button" tabindex="0" aria-label="Notatki (kliknij, aby edytować)" onclick={previewClick} onkeydown={(e) => { if (e.key === "Enter" && !t.deleted) { e.preventDefault(); editingNotes = true; queueMicrotask(() => notesEl?.focus()); } }}>{@html html}</div>
      {/if}
    </div>
    <div class="where"><Icon name="list" size={16} /><span class="ellipsis">{where}</span></div>
    {#if store.failed.includes(t.path)}
      <!-- S-11: opis problemu i jedna akcja -->
      <div class="attn" role="alert"><Icon name="alert" size={16} /><span class="grow">Ta zmiana nie zapisała się w pliku. Jest bezpieczna w aplikacji.</span><button class="btn link" onclick={() => store.retrySave()}>Spróbuj ponownie</button></div>
    {/if}
    {#if !t.deleted}
      <label class="move">
        <Icon name="move" size={16} />
        <select aria-label="Przenieś do…" value="" onchange={moveTo}>
          <option value="" disabled>Przenieś do…</option>
          {#each targets as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
        </select>
      </label>
      <div class="actions">
        <button class="btn accent" onclick={() => store.toggle(t.id)}>{t.done ? "Przywróć jako niewykonane" : "Oznacz jako wykonane"}</button>
        <button class="btn destroy" onclick={() => (store.confirm = { kind: "task", id: t.id })}>Usuń zadanie</button>
      </div>
    {:else}
      <div class="actions">
        <button class="btn accent" onclick={() => store.restore(t.id)}>Przywróć</button>
        <button class="btn destroy" onclick={() => (store.confirm = { kind: "task", id: t.id })}>Usuń na zawsze</button>
      </div>
    {/if}
  </aside>
{/if}

<style>
  .aside { position: relative; z-index: var(--z-raised); flex: 0 0 330px; min-width: 0; border-left: 0.5px solid var(--sep); padding: 40px 20px 20px; display: flex; flex-direction: column; gap: 14px; background: var(--bg); overflow-y: auto; }
  /* Wąskie okno: szczegóły nachodzą na listę zamiast ją ściskać (lista zachowuje swoją szerokość). */
  @media (max-width: 1000px) {
    .aside { position: absolute; top: 0; right: 0; bottom: 0; width: 330px; z-index: var(--z-bar); box-shadow: var(--shadow-pop); }
  }
  .sheet { top: 60px; display: flex; flex-direction: column; gap: 14px; }
  .top { display: flex; justify-content: space-between; align-items: center; }
  .box { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border-radius: var(--radius-m); background: var(--card); border: 0.5px solid var(--sep); }
  .ttl { font-size: 17px; font-weight: 600; resize: none; overflow: hidden; overflow-wrap: anywhere; }
  .box textarea:focus-visible { outline: none; }
  .nts { font-size: 13px; color: var(--text-2); }
  .where { display: flex; align-items: center; gap: 8px; padding: 0 4px; font-size: 12px; color: var(--muted); min-width: 0; }
  .actions { display: flex; flex-direction: column; gap: 8px; }
  .md { cursor: text; min-height: 48px; overflow-wrap: anywhere; line-height: 1.45; }
  .md :global(p), .md :global(ul), .md :global(ol), .md :global(pre), .md :global(blockquote) { margin: 0 0 6px; }
  .md :global(ul), .md :global(ol) { padding-left: 18px; }
  .md :global(a) { color: var(--accent); cursor: pointer; }
  .md :global(code) { font: 12px ui-monospace, SFMono-Regular, Menlo, monospace; background: var(--fill); padding: 1px 4px; border-radius: var(--radius-s); }
  .md :global(pre) { background: var(--fill); padding: 8px; border-radius: var(--radius-s); overflow-x: auto; }
  .md :global(pre code) { background: none; padding: 0; }
  .md :global(blockquote) { padding-left: 8px; border-left: 2px solid var(--sep); color: var(--muted); }
  .move { position: relative; display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 0 10px; border-radius: var(--radius-m); background: var(--fill); color: var(--text); font-weight: 500; }
  .move select { flex: 1; min-width: 0; appearance: none; background: none; border: 0; font: inherit; color: inherit; cursor: default; }
  .btn { min-height: 34px; }
  /* Akcja główna: tekst w kolorze akcentu – tak samo na Macu i iPhonie. */
  .btn.accent { color: var(--accent); }
  /* Usuwanie: cały przycisk czerwony, żeby było jasne, że to operacja usuwająca. */
  .btn.destroy, .sheet .actions .btn.destroy { background: var(--danger); color: var(--on-accent); font-weight: 600; }
  @media (hover: hover) { .btn.destroy:hover { filter: brightness(1.08); } }
  .attn { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: var(--radius-m); background: color-mix(in srgb, var(--warning) 14%, var(--bg)); color: var(--text); font-size: 12px; }
  .attn :global(svg) { color: var(--warning); }
  .grow { flex: 1; min-width: 0; }
  .bg { position: fixed; inset: 0; z-index: calc(var(--z-dialog) - 2); background: var(--scrim); }
  .sheet { transition: transform var(--dur-anim) var(--ease); }
  .sheetbar { touch-action: none; }
  .grab { width: 36px; height: 5px; margin: -6px auto 2px; border-radius: var(--radius-full); background: var(--circle); }
  .sheet .box { background: var(--card); border-radius: var(--radius-l); padding: 14px 18px; border: 0; }
  .sheet .ttl { font-size: 20px; }
  .sheet .nts { font-size: 17px; }
  .sheet .move { min-height: 52px; border-radius: var(--radius-l); padding: 0 18px; font-size: 17px; background: var(--card); }
  .sheet .where { padding: 0 16px; font-size: 13px; }
  .sheet .actions { gap: 0; background: var(--card); border-radius: var(--radius-l); overflow: hidden; }
  .sheet .actions .btn { min-height: 52px; border-radius: 0; background: var(--card); font-size: 17px; color: var(--blue); box-shadow: inset 0 -0.5px 0 var(--sep); }
  .sheet .actions .btn.destroy { box-shadow: none; }
  .sheet .sheetbar .btn { min-height: 44px; background: var(--fill); }
</style>
