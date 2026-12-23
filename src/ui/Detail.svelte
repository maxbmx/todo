<script lang="ts">
  import { dateInfo, shortTime } from "../app/model";
  import { store } from "../app/store.svelte";
  import DatePicker from "./DatePicker.svelte";
  import Icon from "./Icon.svelte";

  /** Szczegóły zadania – wszystko edytowalne od razu. Na Macu panel z prawej, na telefonie arkusz od dołu. */
  let { phone = false }: { phone?: boolean } = $props();
  const t = $derived(store.task(store.selected));
  const date = $derived(t?.date ? `${dateInfo(t.date, store.day).label}${t.time ? `, ${shortTime(t.time)}` : ""}` : "Bez daty");

  let title = $state("");
  let notes = $state("");
  let tags = $state("");
  let shownFor = "";
  $effect(() => {
    const key = t ? `${t.path}:${t.ref.line}` : "";
    if (t && key !== shownFor) {
      shownFor = key;
      title = t.title;
      notes = t.notes;
      tags = t.tags.join(" ");
    }
  });

  async function save(patch: { title?: string; notes?: string; tags?: string }) {
    if (!t) return;
    await store.update(t.id, patch, true);
  }
  const close = () => (store.selected = null);
  const where = $derived(t ? (t.deleted ? "Ostatnio usunięte" : `${store.listOf(t.path)?.name ?? "Inbox"}${t.section ? ` › ${t.section}` : ""}`) : "");
</script>

{#if t}
  {#if phone}<div class="bg" role="presentation" onclick={close}></div>{/if}
  <aside class={phone ? "sheet" : "aside"} aria-label="Szczegóły zadania">
    {#if phone}
      <div class="sheetbar"><span></span><strong>Szczegóły</strong><button class="btn link" onclick={close}>Gotowe</button></div>
    {:else}
      <div class="top"><span class="caps">Szczegóły</span><button class="btn link" onclick={close}>Zamknij</button></div>
    {/if}
    <div class="box">
      <textarea class="ttl" rows="2" aria-label="Tytuł" bind:value={title} oninput={() => save({ title })}></textarea>
      <textarea class="nts" rows="3" aria-label="Notatki" placeholder="Notatki" bind:value={notes} oninput={() => save({ notes })}></textarea>
      <input class="tgs" aria-label="Tagi" autocomplete="off" placeholder="Dodaj tagi" bind:value={tags} onchange={() => save({ tags })} onblur={() => save({ tags })} />
    </div>
    <div class="where"><Icon name="list" size={16} /><span class="ellipsis">{where}</span></div>
    {#if !t.deleted}
      <div class="field">
        <span class="lbl">Termin · {date}</span>
        <DatePicker date={t.date ?? ""} time={t.time ?? ""} onDate={(d) => store.update(t.id, { date: d })} onTime={(x) => store.update(t.id, { time: x })} />
      </div>
      <div class="field">
        <span class="lbl">Lista</span>
        <div class="opts">
          {#each store.lists as l (l.path)}
            <button class="opt" class:on={l.path === t.path} onclick={() => store.move(t.id, { list: l.path, before: null, drop: null })}>{l.name}</button>
          {/each}
        </div>
      </div>
      {#if store.sectionsOf(t.path).some((s) => s)}
        <div class="field">
          <span class="lbl">Sekcja</span>
          <div class="opts">
            {#each ["", ...store.sectionsOf(t.path).filter((s) => s)] as s (s)}
              <button class="opt" class:on={t.section === s} onclick={() => store.move(t.id, { drop: `sec:${s}`, before: null, list: null })}>{s || "Bez sekcji"}</button>
            {/each}
          </div>
        </div>
      {/if}
      <div class="actions">
        <button class="btn" onclick={() => store.toggle(t.id)}>{t.done ? "Przywróć jako niewykonane" : "Oznacz jako wykonane"}</button>
        <button class="btn danger" onclick={() => (store.confirm = { kind: "task", id: t.id })}>Usuń zadanie</button>
      </div>
    {:else}
      <div class="actions">
        <button class="btn" onclick={() => store.restore(t.id)}>Przywróć do Inboxu</button>
        <button class="btn danger" onclick={() => (store.confirm = { kind: "task", id: t.id })}>Usuń na zawsze</button>
      </div>
    {/if}
  </aside>
{/if}

<style>
  .aside { position: relative; z-index: 1; flex: 0 0 330px; min-width: 0; border-left: 0.5px solid var(--sep); padding: 40px 20px 20px; display: flex; flex-direction: column; gap: 14px; background: #fbfbfd; overflow-y: auto; }
  .sheet { top: 60px; display: flex; flex-direction: column; gap: 14px; }
  .top { display: flex; justify-content: space-between; align-items: center; }
  .box { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border-radius: 10px; background: #fff; border: 0.5px solid var(--sep); }
  .ttl { font-size: 17px; font-weight: 600; }
  .nts { font-size: 13px; color: var(--text-2); }
  .tgs { font-size: 13px; color: var(--blue); }
  .field { display: flex; flex-direction: column; gap: 6px; }
  .lbl { font-size: 12px; color: var(--muted); }
  .opts { display: flex; flex-wrap: wrap; gap: 6px; }
  .where { display: flex; align-items: center; gap: 8px; padding: 0 4px; font-size: 12px; color: var(--muted); min-width: 0; }
  .actions { display: flex; flex-direction: column; gap: 8px; }
  .btn { min-height: 34px; }
  .bg { position: fixed; inset: 0; z-index: 40; background: rgba(0, 0, 0, 0.25); }
  .sheet .box, .sheet .field { background: #fff; border-radius: 24px; padding: 14px 18px; border: 0; }
  .sheet .lbl { font-size: 15px; }
  .sheet .ttl { font-size: 20px; }
  .sheet .nts, .sheet .tgs { font-size: 17px; }
  .sheet .where { padding: 0 16px; font-size: 13px; }
  .sheet .actions { gap: 0; background: #fff; border-radius: 24px; overflow: hidden; }
  .sheet .actions .btn { min-height: 52px; border-radius: 0; background: #fff; font-size: 17px; color: var(--blue); box-shadow: inset 0 -0.5px 0 var(--sep); }
  .sheet .actions .btn.danger { color: #ff3b30; box-shadow: none; }
  .sheet .sheetbar .btn { min-height: 44px; background: var(--fill); }
</style>
