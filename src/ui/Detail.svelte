<script lang="ts">
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";

  /** Szczegóły zadania: tytuł, notatki, gdzie leży i akcje. Na Macu panel z prawej, na telefonie arkusz od dołu. */
  let { phone = false }: { phone?: boolean } = $props();
  const t = $derived(store.task(store.selected));

  let title = $state("");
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
    </div>
    <div class="where"><Icon name="list" size={16} /><span class="ellipsis">{where}</span></div>
    {#if store.failed.includes(t.path)}
      <!-- S-11: opis problemu i jedna akcja -->
      <div class="attn" role="alert"><Icon name="alert" size={16} /><span class="grow">Ta zmiana nie zapisała się w pliku. Jest bezpieczna w aplikacji.</span><button class="btn link" onclick={() => store.retrySave()}>Spróbuj ponownie</button></div>
    {/if}
    {#if !t.deleted}
      <div class="actions">
        <button class="btn" onclick={() => store.toggle(t.id)}>{t.done ? "Przywróć jako niewykonane" : "Oznacz jako wykonane"}</button>
        <button class="btn destroy" onclick={() => (store.confirm = { kind: "task", id: t.id })}>Usuń zadanie</button>
      </div>
    {:else}
      <div class="actions">
        <button class="btn" onclick={() => store.restore(t.id)}>Przywróć do Inboxu</button>
        <button class="btn destroy" onclick={() => (store.confirm = { kind: "task", id: t.id })}>Usuń na zawsze</button>
      </div>
    {/if}
  </aside>
{/if}

<style>
  .aside { position: relative; z-index: 1; flex: 0 0 330px; min-width: 0; border-left: 0.5px solid var(--sep); padding: 40px 20px 20px; display: flex; flex-direction: column; gap: 14px; background: var(--bg); overflow-y: auto; }
  .sheet { top: 60px; display: flex; flex-direction: column; gap: 14px; }
  .top { display: flex; justify-content: space-between; align-items: center; }
  .box { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border-radius: 10px; background: var(--card); border: 0.5px solid var(--sep); }
  .ttl { font-size: 17px; font-weight: 600; }
  .nts { font-size: 13px; color: var(--text-2); }
  .where { display: flex; align-items: center; gap: 8px; padding: 0 4px; font-size: 12px; color: var(--muted); min-width: 0; }
  .actions { display: flex; flex-direction: column; gap: 8px; }
  .btn { min-height: 34px; }
  /* Usuwanie: cały przycisk czerwony, żeby było jasne, że to operacja usuwająca. */
  .btn.destroy, .sheet .actions .btn.destroy { background: var(--danger); color: #fff; font-weight: 600; }
  @media (hover: hover) { .btn.destroy:hover { filter: brightness(1.08); } }
  .attn { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 10px; background: color-mix(in srgb, var(--warning) 14%, var(--bg)); color: var(--text); font-size: 12px; }
  .attn :global(svg) { color: var(--warning); }
  .grow { flex: 1; min-width: 0; }
  .bg { position: fixed; inset: 0; z-index: 40; background: rgba(0, 0, 0, 0.25); }
  .sheet .box { background: var(--card); border-radius: 24px; padding: 14px 18px; border: 0; }
  .sheet .ttl { font-size: 20px; }
  .sheet .nts { font-size: 17px; }
  .sheet .where { padding: 0 16px; font-size: 13px; }
  .sheet .actions { gap: 0; background: var(--card); border-radius: 24px; overflow: hidden; }
  .sheet .actions .btn { min-height: 52px; border-radius: 0; background: var(--card); font-size: 17px; color: var(--blue); box-shadow: inset 0 -0.5px 0 var(--sep); }
  .sheet .actions .btn.destroy { box-shadow: none; }
  .sheet .sheetbar .btn { min-height: 44px; background: var(--fill); }
</style>
