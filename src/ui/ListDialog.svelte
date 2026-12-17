<script lang="ts">
  import { LIST_COLORS, LIST_EMOJI, TEMPLATES } from "../app/model";
  import { store } from "../app/store.svelte";
  import Badge from "./Badge.svelte";

  /** Nowa lista / informacje o liście: nazwa, kolor, ikona, typ (lista albo tablica), szablony. */
  let { phone = false }: { phone?: boolean } = $props();
  const editing = $derived(store.listDialog?.editPath ? store.listOf(store.listDialog.editPath) : undefined);

  let tab = $state<"new" | "tpl">("new");
  let name = $state("");
  let color = $state("#007aff");
  let icon = $state("list");
  let view = $state<"list" | "board">("list");
  let sections = $state<string[]>([]);
  let emojiOpen = $state(false);
  let inited = false;
  $effect(() => {
    if (inited) return;
    inited = true;
    if (editing) {
      name = editing.name;
      color = editing.color;
      icon = editing.icon;
      view = editing.view;
    }
  });
  const canSave = $derived(!!name.trim());
  const close = () => (store.listDialog = null);

  async function save() {
    if (!canSave) return;
    if (editing) await store.editList(editing.path, { name, color, icon, view });
    else await store.createList({ name, color, icon, view, sections });
    close();
  }
  const focus = (el: HTMLInputElement) => el.focus();
</script>

<div class="overlay" role="presentation" onclick={(e) => e.target === e.currentTarget && close()}>
  <div class="dialog dlg" class:phone role="dialog" aria-label={editing ? "Informacje o liście" : "Nowa lista"}>
    {#if !editing}
      <div class="seg tabs">
        <button class:on={tab === "new"} onclick={() => (tab = "new")}>Nowa lista</button>
        <button class:on={tab === "tpl"} onclick={() => (tab = "tpl")}>Szablony</button>
      </div>
    {:else}
      <strong class="heading">Informacje o liście</strong>
    {/if}
    {#if tab === "new" || editing}
      <div class="preview"><Badge {color} {icon} size={phone ? 72 : 44} /></div>
      <label class="row">
        <span class="lbl">Nazwa:</span>
        <input use:focus class="name" aria-label="Nazwa listy" autocomplete="off" placeholder="np. Projekt X" bind:value={name} disabled={editing?.inbox}
          onkeydown={(e) => { if (e.key === "Enter") void save(); if (e.key === "Escape") close(); }} />
      </label>
      <div class="row top">
        <span class="lbl">Kolor:</span>
        <div class="colors">
          {#each LIST_COLORS as c (c)}
            <button class="swatch" class:sel={c === color} style:background={c} style:--c={c} aria-label="Kolor {c}" aria-pressed={c === color} onclick={() => (color = c)}></button>
          {/each}
        </div>
      </div>
      <div class="row top">
        <span class="lbl">Ikona:</span>
        <div class="icons">
          <button class="ic" class:sel={icon === "list"} aria-label="Ikona listy" onclick={() => { icon = "list"; emojiOpen = false; }}><Badge {color} icon="list" size={36} /></button>
          {#each LIST_EMOJI as e (e)}
            <button class="ic" class:sel={icon === e} aria-label="Ikona {e}" onclick={() => (icon = e)}><Badge color={icon === e ? color : "rgba(120,120,128,0.12)"} icon={e} size={36} /></button>
          {/each}
        </div>
      </div>
      <div class="row">
        <span class="lbl">Typ listy:</span>
        <div class="seg">
          <button class:on={view === "list"} onclick={() => (view = "list")}>Standardowa</button>
          <button class:on={view === "board"} onclick={() => (view = "board")}>Tablica (kanban)</button>
        </div>
      </div>
      {#if sections.length && !editing}<p class="muted small">Sekcje z szablonu: {sections.join(" · ")}</p>{/if}
    {:else}
      <div class="tpls">
        {#each TEMPLATES as t (t.name)}
          <button class="tpl" onclick={() => { name = t.name; color = t.color; icon = t.icon; view = t.view; sections = [...t.sections]; tab = "new"; }}>
            <Badge color={t.color} icon={t.icon} size={36} />
            <span><strong>{t.name}</strong><small class="muted">{t.view === "board" ? "Tablica: " : "Sekcje: "}{t.sections.join(", ")}</small></span>
          </button>
        {/each}
      </div>
    {/if}
    <div class="foot">
      <button class="btn" onclick={close}>Anuluj</button>
      <button class="btn primary" disabled={!canSave} onclick={save}>OK</button>
    </div>
  </div>
</div>

<style>
  .dlg > * { flex-shrink: 0; }
  .dlg { width: 540px; max-width: calc(100vw - 24px); padding: 18px 22px; display: flex; flex-direction: column; gap: 14px; }
  .tabs { align-self: center; width: 300px; }
  .heading { align-self: center; font-size: 15px; }
  .preview { display: grid; place-items: center; }
  .row { display: flex; align-items: center; gap: 12px; }
  .row.top { align-items: flex-start; }
  .lbl { width: 72px; text-align: right; flex: none; }
  .top .lbl { padding-top: 6px; }
  .name { flex: 1; height: 32px; padding: 0 10px; border-radius: 7px; border: 1px solid #d1d1d6; }
  .colors { display: grid; grid-template-columns: repeat(6, 28px); gap: 12px; }
  .swatch { width: 28px; height: 28px; border-radius: 50%; }
  .swatch.sel { box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--c); }
  .icons { display: grid; grid-template-columns: repeat(7, 36px); gap: 8px; }
  .ic { border-radius: 50%; }
  .ic.sel { box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--blue); }
  .tpls { display: flex; flex-direction: column; }
  .tpl { display: flex; align-items: center; gap: 12px; padding: 10px 8px; border-radius: 8px; text-align: left; }
  @media (hover: hover) { .tpl:hover { background: #f5f5f7; } }
  .tpl span { display: flex; flex-direction: column; }
  .small { font-size: 12px; margin: 0 0 0 84px; }
  .foot { display: flex; justify-content: flex-end; gap: 10px; border-top: 0.5px solid var(--sep); padding-top: 12px; }
  .foot .btn { min-width: 72px; min-height: 30px; }
  .phone .lbl { display: none; }
  .phone .row { flex-direction: column; align-items: stretch; }
  .phone .colors { grid-template-columns: repeat(6, 1fr); justify-items: center; }
  .phone .icons { grid-template-columns: repeat(6, 1fr); justify-items: center; }
  .phone .name { height: 48px; font-size: 20px; text-align: center; font-weight: 600; border: 0; border-radius: 14px; background: var(--fill); }
  .phone .small { margin: 0; }
  .phone .foot .btn { min-height: 44px; border-radius: 99px; padding: 0 20px; font-size: 17px; }
  .phone .tpl { min-height: 60px; font-size: 17px; }
</style>
