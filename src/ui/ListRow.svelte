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
      kind: "lists",
      key: l.path,
      axis: "y",
      el,
      selector: "[data-lrow]",
      attr: "data-lrow",
      hold: e.pointerType === "touch" || phone ? 400 : 0, // dur-hold
      keys: () => store.userLists.map((x) => x.path),
      onHoldRelease: () => startRename(),
      commit: (order) => void store.reorderLists(order),
    });
  }
  function open() {
    if (wasDragged() || renaming) return;
    store.go(l.path);
  }
</script>

<div class={["lrow", { phone, dragged }]} data-lrow={l.path}>
  {#if renaming}
    <div class={["nav editing", { phone }]}>
      <Badge color={l.color} icon={l.icon} size={phone ? 32 : 20} />
      <input bind:this={input} class="rename" aria-label="Nowa nazwa listy" autocomplete="off" enterkeyhint="done" value={l.name}
        onblur={() => { if (skipBlur) skipBlur = false; else void finish(true); }}
        onkeydown={(e) => { if (e.key === "Enter") { e.preventDefault(); skipBlur = true; void finish(true); } if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); skipBlur = true; void finish(false); } }} />
      <span class="count">{store.count(l.path) || ""}</span>
      {#if phone}<span class="chev"></span>{/if}
    </div>
  {:else}
    <button class={["nav", { phone, active: !phone && store.view === l.path, drop: (dnd.drag && dnd.target.list === l.path) || reo.list === l.path }]} data-list={l.path}
      onpointerdown={down} onclick={open} oncontextmenu={(e) => phone && e.preventDefault()}>
      <span class="ico" role="presentation" title="Kliknij dwa razy, aby zmienić kolor i ikonę" ondblclick={(e) => { e.stopPropagation(); look = true; }}><Badge color={l.color} icon={l.icon} size={phone ? 32 : 20} /></span>
      <span class="grow ellipsis" role="presentation" title={phone ? undefined : "Kliknij dwa razy, aby zmienić nazwę"} ondblclick={(e) => { if (phone) return; e.stopPropagation(); startRename(); }}>{l.name}</span>
      <span class="count">{store.count(l.path) || ""}</span>
    </button>
  {/if}
  {#if look}<LookPicker {l} onclose={() => (look = false)} />{/if}
</div>

<style>
  .lrow { position: relative; display: flex; flex-direction: column; min-width: 0; }
  /* S-07: przeciągana lista zostaje przygaszona na swoim miejscu. */
  .lrow.dragged { opacity: 0.4; }
  .nav { display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; min-height: 28px; padding: 4px 8px; border-radius: var(--radius-m); text-align: left; transition: background var(--dur-anim); user-select: none; -webkit-user-select: none; }
  @media (hover: hover) { .nav:not(.editing):hover { background: var(--bg-hover); } }
  .nav.active { background: var(--bg-active); font-weight: 600; }
  .nav.drop { box-shadow: inset 0 0 0 var(--stroke-target) var(--accent); }
  .ico { display: inline-grid; }
  .grow { flex: 1; min-width: 0; }
  .count { font-size: 12px; color: var(--muted); font-weight: 400; }
  .rename { flex: 1; width: 0; min-width: 0; height: 20px; font: inherit; color: inherit; outline: none; }
  /* LIST-10: wiersze stykają się w karcie, więc zaokrąglone są tylko jej rogi; między wierszami cienka linia. */
  .lrow.phone:first-child .nav { border-top-left-radius: var(--radius-m); border-top-right-radius: var(--radius-m); }
  .lrow.phone:last-child .nav { border-bottom-left-radius: var(--radius-m); border-bottom-right-radius: var(--radius-m); }
  .lrow.phone:not(:last-child)::after { content: ""; position: absolute; left: 56px; right: 0; bottom: 0; height: 0.5px; background: var(--sep); }
  .nav.phone { gap: 12px; min-height: 52px; padding: 0 12px; border-radius: 0; font-size: 17px; -webkit-touch-callout: none; }
  .nav.phone:active { background: var(--bg-hover); }
  .nav.phone .count { font-size: 17px; }
  .nav.phone .rename { height: 24px; }
  .chev { flex: none; width: 16px; }
</style>
