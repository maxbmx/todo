<script lang="ts">
  import { dnd } from "../app/dnd.svelte";
  import type { UiList } from "../app/model";
  import { reo } from "../app/reo.svelte";
  import { reorderDown, wasDragged } from "../app/reorder";
  import { store } from "../app/store.svelte";
  import Badge from "./Badge.svelte";
  import Icon from "./Icon.svelte";
  import LookPicker from "./LookPicker.svelte";

  /**
   * Lista w pasku bocznym (Mac) i na ekranie list (iPhone).
   * Kliknięcie: otwiera. Przeciąganie: zmiana kolejności (na iPhonie po przytrzymaniu).
   * Dwuklik w nazwę (Mac) albo przytrzymanie bez ruchu (iPhone): zmiana nazwy w miejscu.
   * Dwuklik w ikonę: kolor i ikona.
   */
  let { l, phone = false }: { l: UiList; phone?: boolean } = $props();

  let look = $state(false);
  let input = $state<HTMLInputElement | null>(null);
  let skipBlur = false;
  const renaming = $derived(store.renaming === l.path);
  const dragged = $derived(reo.isDragged("lists", l.path));

  function startRename() {
    look = false;
    skipBlur = false;
    store.renaming = l.path;
    queueMicrotask(() => {
      input?.focus();
      input?.select();
    });
  }
  async function finish(save: boolean) {
    if (store.renaming !== l.path) return;
    const v = input?.value ?? "";
    store.renaming = null;
    if (save && v.trim() && v.trim() !== l.name) await store.renameList(l.path, v);
  }
  function down(e: PointerEvent) {
    if (renaming || (e.target as HTMLElement).closest("input, [role=dialog]")) return;
    const el = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-lrow]");
    if (!el) return;
    reorderDown(e, {
      key: l.path,
      axis: "y",
      el,
      selector: "[data-lrow]",
      attr: "data-lrow",
      hold: e.pointerType === "touch" || phone ? 450 : 0,
      keys: () => store.userLists.map((x) => x.path),
      onLift: () => {
        reo.set("lists", l.path, store.userLists.map((x) => x.path), 0);
        reo.lifted = true;
      },
      onHoldRelease: () => startRename(),
      apply: (order, offset) => reo.set("lists", l.path, order, offset),
      commit: (order) => void store.reorderLists(order),
    });
  }
  function open() {
    if (wasDragged() || renaming) return;
    store.go(l.path);
  }
</script>

<div class="lrow" class:phone class:dragged data-lrow={l.path} style:transform={dragged ? `translateY(${reo.offset}px) scale(${phone ? 1.02 : 1})` : undefined}>
  {#if renaming}
    <div class="nav editing" class:phone>
      <Badge color={l.color} icon={l.icon} size={phone ? 32 : 20} />
      <input bind:this={input} class="rename" aria-label="Nowa nazwa listy" autocomplete="off" enterkeyhint="done" value={l.name}
        onblur={() => { if (skipBlur) skipBlur = false; else void finish(true); }}
        onkeydown={(e) => { if (e.key === "Enter") { e.preventDefault(); skipBlur = true; void finish(true); } if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); skipBlur = true; void finish(false); } }} />
      <span class="count">{store.count(l.path) || ""}</span>
      {#if phone}<span class="chev"></span>{/if}
    </div>
  {:else}
    <button class="nav" class:phone class:active={!phone && store.view === l.path} class:drop={dnd.drag && dnd.target.list === l.path} data-list={l.path}
      onpointerdown={down} onclick={open} oncontextmenu={(e) => phone && e.preventDefault()}>
      <span class="ico" role="presentation" title="Kliknij dwa razy, aby zmienić kolor i ikonę" ondblclick={(e) => { e.stopPropagation(); look = true; }}><Badge color={l.color} icon={l.icon} size={phone ? 32 : 20} /></span>
      <span class="grow ellipsis" role="presentation" title={phone ? undefined : "Kliknij dwa razy, aby zmienić nazwę"} ondblclick={(e) => { if (phone) return; e.stopPropagation(); startRename(); }}>{l.name}</span>
      <span class="count">{store.count(l.path) || ""}</span>
      {#if phone}<Icon name="chevron" size={16} stroke="#c7c7cc" />{/if}
    </button>
  {/if}
  {#if look}<LookPicker {l} onclose={() => (look = false)} />{/if}
</div>

<style>
  .lrow { position: relative; display: flex; flex-direction: column; min-width: 0; }
  .lrow.dragged { z-index: 5; }
  .lrow.dragged .nav { background: #fff; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.18); cursor: grabbing; }
  .nav { display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; min-height: 28px; padding: 4px 8px; border-radius: 8px; text-align: left; transition: background 0.12s; user-select: none; -webkit-user-select: none; }
  @media (hover: hover) { .nav:not(.editing):hover { background: rgba(120, 120, 128, 0.1); } }
  .nav.active { background: rgba(120, 120, 128, 0.18); font-weight: 600; }
  .nav.drop { background: rgba(0, 122, 255, 0.08); box-shadow: inset 0 0 0 2px rgba(0, 122, 255, 0.55); }
  .ico { display: inline-grid; }
  .grow { flex: 1; min-width: 0; }
  .count { font-size: 12px; color: var(--muted); font-weight: 400; }
  .rename { flex: 1; width: 0; min-width: 0; height: 20px; font: inherit; color: inherit; outline: none; }
  .nav.phone { gap: 8px; min-height: 56px; margin: 0 -8px; width: calc(100% + 16px); padding: 0 8px; border-radius: 10px; font-size: 17px; -webkit-touch-callout: none; }
  .nav.phone:active { background: #f2f2f7; }
  .nav.phone .count { font-size: 17px; color: var(--faint); }
  .nav.phone .rename { height: 24px; }
  .chev { flex: none; width: 16px; }
</style>
