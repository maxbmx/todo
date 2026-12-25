<script lang="ts">
  import { store } from "../app/store.svelte";
  import Menu from "./Menu.svelte";
  import MenuItem from "./MenuItem.svelte";

  /** TASK-11: menu zadania (⋯ albo prawy przycisk myszy) – jedno dla listy, tablicy i kosza, na Macu i iPhonie. */
  const m = $derived(store.menu);
  const t = $derived(store.task(m?.id ?? null));
  let page = $state<"main" | "move">("main");
  $effect(() => {
    void m;
    page = "main";
  });
  // Zadanie zniknęło z pliku (synchronizacja) – menu też, inaczej blokowałoby skróty.
  $effect(() => {
    if (m && !t) store.menu = null;
  });
  const close = () => (store.menu = null);
  /** Zamyka menu i wykonuje akcję; id zapamiętane wcześniej, bo po zamknięciu menu nie ma już zadania. */
  const run = (f: (id: string) => void) => () => {
    const id = m?.id;
    close();
    if (id) f(id);
  };
  /** Cele „Przenieś do…”: Inbox, listy i ich sekcje, bez obecnego miejsca. */
  const targets = $derived(
    [{ path: store.inboxPath, name: "Inbox" }, ...store.userLists]
      .flatMap((l) => ["", ...store.sectionsOf(l.path).filter(Boolean)].map((sec) => ({ path: l.path, sec, label: sec ? `${l.name} › ${sec}` : l.name })))
      .filter((o) => !!t?.parent || !(o.path === t?.path && o.sec === t?.section)),
  );
</script>

{#if m && t}
  <Menu rect={m.rect} cursor={m.cursor} label="Menu zadania {t.title}" onclose={close}>
    {#if t.deleted}
      <MenuItem onclick={run((id) => store.restore(id))}>Przywróć</MenuItem>
      <hr />
      <MenuItem danger onclick={run((id) => store.askRemove(id))}>Usuń na zawsze…</MenuItem>
    {:else if page === "main"}
      {#if !t.parent && store.isList}<MenuItem onclick={run((id) => store.openSub(id))}>Dodaj podzadanie</MenuItem>{/if}
      <MenuItem onclick={() => (page = "move")}>Przenieś do…</MenuItem>
      <hr />
      <MenuItem danger onclick={run((id) => store.askRemove(id))}>{t.parent ? "Usuń podzadanie" : "Usuń zadanie"}</MenuItem>
    {:else}
      {#each targets as o (`${o.path}\u0000${o.sec}`)}
        <MenuItem onclick={run((id) => store.moveTo(id, o.path, o.sec))}>{o.label}</MenuItem>
      {/each}
    {/if}
  </Menu>
{/if}
