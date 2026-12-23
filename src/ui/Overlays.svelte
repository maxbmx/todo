<script lang="ts">
  import { store } from "../app/store.svelte";
  import { dnd } from "../app/dnd.svelte";
  import { QUICK_ENTRY_SHORTCUT } from "../platform/shortcut";
  import { isDesktop } from "../platform/os";

  /** Potwierdzenie usuwania, „Cofnij”, skróty klawiszowe i karta w trakcie przeciągania. */
  const confirmTask = $derived(store.confirm?.kind === "task" ? store.task(store.confirm.id) : undefined);
  const confirmList = $derived(store.confirm?.kind === "list" ? store.listOf(store.confirm.path) : undefined);
  const confirmTrash = $derived(store.confirm?.kind === "trash");
  const listCount = $derived(confirmList ? store.tasks.filter((t) => t.path === confirmList.path).length : 0);
  const heading = $derived(confirmTrash ? "Opróżnić Ostatnio usunięte?" : confirmList ? `Usunąć listę „${confirmList.name}”?` : confirmTask?.deleted ? "Usunąć na zawsze?" : "Usunąć zadanie?");
  const detail = $derived(
    confirmTrash ? `Zadania do usunięcia na zawsze: ${store.trash.length}.`
    : confirmList ? `Zadania na tej liście: ${listCount}. Trafią do Ostatnio usuniętych, skąd możesz je przywrócić do Inboxu.`
    : (confirmTask?.title ?? ""),
  );
  const button = $derived(confirmTrash ? "Usuń wszystko" : confirmList ? "Usuń listę" : confirmTask?.deleted ? "Usuń na zawsze" : "Usuń zadanie");
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+";
  const shortcuts = [
    ["Nowe zadanie", "N"], ["Szukaj", `${mod}K  /`], ["Poprzednie / następne", "↑ ↓"], ["Edytuj", "Enter"],
    ["Wykonane", "Spacja"], ["Usuń", "Delete"], ["Przesuń wyżej / niżej", `${mod}↑ ${mod}↓`], ["Cofnij / ponów", `${mod}Z  ⇧${mod}Z`],
    ["Ustawienia", `${mod},`], ["Pasek boczny", `${mod}\\`],
    ...(isDesktop(store.platform) ? [["Szybkie dodawanie do Inboxu (globalnie)", QUICK_ENTRY_SHORTCUT.replace("CommandOrControl+", mod).replace("Shift+", "⇧").replace("Space", "Spacja")]] : []),
  ];
</script>

{#if store.confirm && (confirmTask || confirmList || confirmTrash)}
  <div class="overlay" role="presentation" onclick={(e) => e.target === e.currentTarget && (store.confirm = null)}>
    <div class="dialog confirm" role="alertdialog" aria-label={heading}>
      <strong>{heading}</strong>
      <span class="muted">{detail}</span>
      <div class="actions">
        <button class="btn" onclick={() => (store.confirm = null)}>Anuluj</button>
        <button class="btn primary red" onclick={() => (confirmTrash ? store.emptyTrash() : confirmList ? store.deleteList(confirmList.path) : confirmTask && store.remove(confirmTask.id))}>{button}</button>
      </div>
    </div>
  </div>
{/if}

{#if store.toast}
  <div class="toast" role="status"><span>{store.toast.text}</span><button onclick={() => store.undo()}>Cofnij</button></div>
{/if}

{#if store.shortcutsOpen}
  <div class="overlay" role="presentation" onclick={(e) => e.target === e.currentTarget && (store.shortcutsOpen = false)}>
    <div class="dialog sc" role="dialog" aria-label="Skróty klawiszowe">
      <div class="top"><strong>Skróty klawiszowe</strong><button class="btn link" onclick={() => (store.shortcutsOpen = false)}>Gotowe</button></div>
      <div class="grid">
        {#each shortcuts as [label, keys] (label)}
          <div class="k"><span>{label}</span><kbd>{keys}</kbd></div>
        {/each}
      </div>
    </div>
  </div>
{/if}

{#if dnd.drag}
  {@const t = store.task(dnd.drag.id)}
  {#if t}
    <div class="ghost" style:left="{dnd.drag.x}px" style:top="{dnd.drag.y}px" style:width="{dnd.drag.w}px" style:transform-origin="{dnd.drag.ox}px {dnd.drag.oy}px">
      <span class="check"></span><span>{t.title}</span>
    </div>
  {/if}
{/if}

<style>
  .confirm { width: 300px; padding: 20px 16px 16px; text-align: center; display: flex; flex-direction: column; gap: 6px; }
  .confirm .muted { font-size: 12px; overflow-wrap: anywhere; }
  .actions { display: flex; gap: 8px; margin-top: 12px; }
  .actions .btn { flex: 1; min-height: 32px; }
  .red { background: #ff3b30; }
  @media (hover: hover) { .red:hover { background: #e5352b; } }
  .sc { width: 640px; max-width: calc(100vw - 24px); padding: 16px 20px 20px; }
  .top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 20px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 0 28px; font-size: 13px; }
  .k { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; border-bottom: 0.5px solid var(--sep); }
  kbd { font: 500 12px/1 -apple-system, system-ui, sans-serif; padding: 4px 6px; border-radius: 5px; background: var(--fill); white-space: nowrap; }
  .ghost { position: fixed; z-index: 100; display: flex; gap: 10px; padding: 10px 12px; border-radius: 10px; background: #fff; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.28), 0 2px 6px rgba(0, 0, 0, 0.12); pointer-events: none; transform: rotate(2.5deg); cursor: grabbing; }
</style>
