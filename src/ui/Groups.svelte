<script lang="ts">
  import { dnd } from "../app/dnd.svelte";
  import type { Group } from "../app/groups";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";
  import TaskRow from "./TaskRow.svelte";

  /** Widok listy: grupy (sekcje, dni, Zaległe) z zadaniami. */
  let { groups, phone = false }: { groups: Group[]; phone?: boolean } = $props();
  const showList = $derived(!store.isList);
  const path = $derived(store.currentPath);

  async function rename(g: Group, value: string) {
    if (path && g.section && value.trim() && value.trim() !== g.section) await store.renameSection(path, g.section, value);
  }
  function addIn(g: Group) {
    if (g.kind === "day") store.startCompose({ date: g.date ?? "" });
    else store.startCompose({ section: g.section ?? "" });
  }
  /** Nowa sekcja: zaznacza nazwę, żeby od razu wpisać własną. */
  function fresh(el: HTMLInputElement, name: string) {
    const n = store.newSection;
    if (n && n.name === name && n.path === path) {
      store.newSection = null;
      queueMicrotask(() => {
        el.focus();
        el.select();
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    }
  }
</script>

{#each groups as g (g.key)}
  <section class="group" class:over={dnd.isOver(g.key)} data-drop={g.key}>
    {#if g.kind === "day"}
      <h2 class="day"><span class="num">{g.num}</span><span class="grow">{g.title}</span>
        <button class="ibtn" aria-label="Dodaj zadanie na ten dzień" title="Dodaj zadanie na ten dzień" onclick={() => addIn(g)}><Icon name="plus" size={14} width={2.2} /></button>
      </h2>
    {:else if g.kind === "header"}
      <h2 class="hdr" class:danger={g.danger}>{g.title}</h2>
    {:else if g.kind === "section"}
      <h2 class="hdr sec">
        <input use:fresh={g.section ?? ""} class="edit grow" aria-label="Nazwa sekcji" autocomplete="off" value={g.title} title="Kliknij, aby zmienić nazwę"
          onblur={(e) => rename(g, (e.target as HTMLInputElement).value)}
          onkeydown={(e) => { const el = e.target as HTMLInputElement; if (e.key === "Enter") el.blur(); if (e.key === "Escape") { el.value = g.title; el.blur(); } }} />
        <button class="ibtn" aria-label="Dodaj do sekcji" title="Dodaj zadanie do sekcji" onclick={() => addIn(g)}><Icon name="plus" size={14} width={2.2} /></button>
        <button class="ibtn" aria-label="Usuń sekcję" title="Usuń sekcję (zadania zostają)" onclick={() => path && store.removeSection(path, g.section ?? "")}><Icon name="trash" size={14} /></button>
      </h2>
    {/if}
    {#each g.items as t (t.id)}
      <TaskRow {t} {phone} {showList} />
    {/each}
    {#if dnd.slotEnd(g.key, g.items.map((t) => t.id))}<div class="slot" style:height="{dnd.drag?.h ?? 32}px"></div>{/if}
  </section>
{/each}

<style>
  .group { margin: 0 -8px 10px; padding: 0 8px 2px; border-radius: 10px; transition: background 0.15s; }
  .group.over { background: rgba(0, 122, 255, 0.07); box-shadow: inset 0 0 0 2px rgba(0, 122, 255, 0.35); }
  h2 { display: flex; align-items: center; gap: 4px; margin: 18px 0 4px; padding-bottom: 4px; border-bottom: 0.5px solid var(--sep); font-size: 12px; font-weight: 600; color: var(--muted); }
  .hdr.danger { color: var(--red); }
  .day { align-items: baseline; gap: 8px; margin-top: 22px; font-size: 14px; color: var(--text); }
  .num { font-size: 24px; font-weight: 700; }
  .grow { flex: 1; min-width: 0; }
  .sec input { font-weight: 600; }
  :global(.phone) h2 { font-size: 15px; border-bottom: 0; }
  :global(.phone) .day { font-size: 17px; }
  :global(.phone) .num { font-size: 26px; }
  :global(.phone) .group { margin: 0; padding: 0; }
</style>
