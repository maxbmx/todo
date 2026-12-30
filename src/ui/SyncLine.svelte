<script lang="ts">
  import { account } from "../app/account.svelte";
  import { store } from "../app/store.svelte";
  import { changes, waiting } from "./account-texts";
  import Icon from "./Icon.svelte";

  /** SYNC-13: stan synchronizacji. Gdy wszystko jest wysłane, nic nie pokazuje. */
  let { phone = false }: { phone?: boolean } = $props();
  const i = $derived(account.info);
  const bad = $derived(i.state === "error" || i.state === "session" || i.state === "update");
  const text = $derived(
    i.state === "error" ? `Nie wysłano: ${changes(i.refused)}`
    : i.state === "session" ? "Sesja wygasła"
    : i.state === "update" ? "Odśwież stronę, żeby zaktualizować Todo"
    : i.state === "offline" ? (i.pending ? `Brak sieci. ${changes(i.pending)} na tym urządzeniu` : "Brak sieci")
    : i.state === "waiting" ? waiting(i.pending) : "",
  );
  const show = () => { store.settingsOpen = true; };
</script>

{#if store.vault?.kind === "account" && text}
  <div class={["sync", { phone, bad }]} role="status">
    {#if bad}<Icon name="alert" size={phone ? 18 : 16} />{/if}<span>{text}</span>
    {#if i.state === "error"}<button class="btn link" onclick={show}>Pokaż</button>{:else if i.state === "session"}<button class="btn link" onclick={() => account.login()}>Zaloguj się</button>{:else if i.state === "update"}<button class="btn link" onclick={() => location.reload()}>Odśwież</button>{/if}
  </div>
{/if}

<style>
  .sync { display: flex; align-items: center; gap: 6px; min-height: 28px; padding: 2px 8px; font-size: 12px; line-height: 16px; color: var(--muted); }
  .sync span { flex: 1; min-width: 0; }
  .bad { color: var(--red); }
  .btn { min-height: 24px; padding: 0 4px; background: none; font-size: 12px; }
  .phone { min-height: 44px; padding: 0 12px; font-size: 15px; line-height: 20px; }
  .phone .btn { min-height: 44px; font-size: 15px; }
</style>
