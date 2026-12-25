<script lang="ts">
  import { store } from "../app/store.svelte";
  import Menu from "./Menu.svelte";
  import MenuItem from "./MenuItem.svelte";
  import MoreIcon from "./MoreIcon.svelte";

  /** SEC-08: ⋯ sekcji – to samo menu w nagłówku sekcji na liście i kolumny na tablicy. */
  let { path, section }: { path: string; section: string } = $props();
  let open = $state(false);
  let page = $state<"main" | "move">("main");
  let more = $state<HTMLElement | null>(null);
  const close = () => {
    open = false;
    page = "main";
  };
  const run = (f: () => void) => () => {
    close();
    f();
  };
  const lists = $derived([{ path: store.inboxPath, name: "Inbox" }, ...store.userLists].filter((l) => l.path !== path));
</script>

<button bind:this={more} class="ibtn plain" aria-label="Więcej: {section}" title="Więcej" aria-haspopup="menu" aria-expanded={open} onclick={() => (open ? close() : (open = true))}><MoreIcon /></button>
{#if open}
  <Menu anchor={more} label="Menu sekcji {section}" onclose={close}>
    {#if page === "main"}
      <MenuItem onclick={run(() => store.openInline(section))}>Dodaj zadanie</MenuItem>
      {#if lists.length}<MenuItem onclick={() => (page = "move")}>Przenieś do listy…</MenuItem>{/if}
      <hr />
      <MenuItem danger onclick={run(() => void store.removeSection(path, section))}>Usuń sekcję</MenuItem>
    {:else}
      {#each lists as l (l.path)}
        <MenuItem onclick={run(() => void store.moveSection(path, section, l.path))}>{l.name}</MenuItem>
      {/each}
    {/if}
  </Menu>
{/if}
