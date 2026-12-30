<script lang="ts">
  import { account } from "../app/account.svelte";
  import { store } from "../app/store.svelte";
  import { changes, country, limitText, reasonText, waiting, when } from "./account-texts";
  import CodeField from "./CodeField.svelte";
  import Icon from "./Icon.svelte";
  import RecoveryCodes from "./RecoveryCodes.svelte";
  import TotpSetup from "./TotpSetup.svelte";

  /** Konto w Ustawieniach: grupa na stronie głównej i podstrony zabezpieczeń. `page` należy do okna Ustawień, bo ono rysuje pasek z „Wstecz”. */
  export type Page = "main" | "security" | "devices" | "confirm" | "totp" | "codes" | "email" | "logout";
  let { page = $bindable("main") }: { page?: Page } = $props();

  let error = $state("");
  let busy = $state(false);
  let code = $state("");
  /** Błąd dotyczy wpisanego kodu, a nie klucza dostępu. */
  let typed = $state(false);
  let email = $state("");
  let sent = $state(false);
  let totp = $state<{ secret: string; uri: string; keep: string } | null>(null);
  let codes = $state<string[]>([]);
  /** Czynność, która czeka na potwierdzenie drugim składnikiem (ACC-13). */
  let pending: (() => Promise<unknown>) | null = null;
  let from: Page = "security";
  const me = $derived(account.me);
  const info = $derived(account.info);
  const others = $derived(me?.devices.filter((d) => d.dev !== me.dev) ?? []);
  const mine = $derived(me?.devices.find((d) => d.dev === me.dev));
  const status = $derived(info.state === "offline" ? "Brak sieci" : info.state === "session" ? "Sesja wygasła" : info.state === "error" ? `Nie wysłano: ${changes(info.refused)}` : info.pending && info.state === "waiting" ? waiting(info.pending) : `Zsynchronizowano ${when(info.synced)}`);

  // Dane konta tylko wtedy, gdy ktoś otwiera Ustawienia.
  $effect(() => void account.load().catch(() => undefined));
  $effect(() => { void page; error = ""; code = ""; });

  async function run(what: () => Promise<unknown>) {
    if (busy) return;
    busy = true;
    error = "";
    try {
      await what();
    } catch (e) {
      if ((e as { reason?: string }).reason === "confirm") {
        pending = what;
        from = page;
        page = "confirm";
      } else error = reasonText(e);
    } finally {
      busy = false;
    }
  }
  const confirm = (how: () => Promise<unknown>) => run(async () => {
    await how();
    const what = pending;
    pending = null;
    page = from;
    busy = false;
    if (what) await run(what);
  });
  const submit = (what: () => void) => (e: SubmitEvent) => { e.preventDefault(); what(); };
  const newTotp = () => run(async () => { totp = await account.totpStart(); page = "totp"; });
  const newCodes = () => run(async () => { codes = await account.newCodes(); page = "codes"; });
  async function out(send: boolean) {
    await run(async () => {
      if (await account.logout(send)) await store.closeAccount();
      else error = "Nie udało się wysłać wszystkich zmian. Sprawdź internet i spróbuj ponownie.";
    });
  }
</script>

{#snippet problem()}{#if error}<p class="bad" role="alert">{error}</p>{/if}{/snippet}
{#snippet more(v = "")}<span class="more">{v}<Icon name="chevron" size={16} stroke="var(--circle)" /></span>{/snippet}

{#if page === "main"}
  <p class="caps sect">Konto</p>
  <div class="card group">
    <div class="item"><span class="col"><span class="ellipsis">{account.email}</span><small class={{ bad: info.state === "error" || info.state === "session" }}>{status}</small></span>
      {#if info.state === "session"}<button class="btn link" onclick={() => account.login()}>Zaloguj się</button>{:else if info.state === "offline"}<button class="btn link" onclick={() => account.retry()}>Spróbuj ponownie</button>{/if}
    </div>
    {#if info.state === "error"}
      <div class="item"><span class="col"><small>{limitText(info.reason)} Zmiana jest tylko na tym urządzeniu.</small></span></div>
      <button class="item blue" disabled={busy} onclick={() => run(() => account.retry())}>Spróbuj ponownie</button>
      <button class="item red" disabled={busy} onclick={() => run(() => account.giveUp())}>Odrzuć i przywróć wersję z konta</button>
    {/if}
    <button class="item" onclick={() => (page = "security")}>Zabezpieczenia{@render more()}</button>
    <button class="item" onclick={() => (page = "devices")}>Urządzenia{@render more(me ? String(me.devices.length) : "")}</button>
    <button class="item red" onclick={() => (info.pending || info.refused ? (page = "logout") : out(false))}>Wyloguj się</button>
  </div>
  {#if me?.reset}
    <div class="warn"><Icon name="alert" size={20} stroke="var(--warning)" /><span>Ktoś odzyskuje to konto. Jeśli to nie Ty, zatrzymaj to. <button class="btn link" disabled={busy} onclick={() => run(() => account.stopReset())}>Zatrzymaj</button></span></div>
  {/if}
  {@render problem()}
{:else if page === "security"}
  {#if me}
    <p class="caps sect">Klucze dostępu</p>
    <div class="card group">
      {#each me.passkeys as p (p.id)}
        <div class="item"><span class="col"><span>{p.name}</span><small>Dodany {when(p.created)}, użyty {when(p.used)}</small></span><button class="btn link red" disabled={busy} aria-label="Usuń klucz {p.name}" onclick={() => run(() => account.removePasskey(p.id))}>Usuń</button></div>
      {/each}
      <button class="item blue" disabled={busy} onclick={() => run(() => account.addPasskey())}>Dodaj klucz dostępu</button>
    </div>
    <p class="caps sect">Drugi składnik</p>
    <div class="card group">
      <button class="item" disabled={busy} onclick={newTotp}>Aplikacja z kodami{@render more(me.factors.totp ? "Połączona" : "Połącz")}</button>
      {#if me.factors.totp}<button class="item red" disabled={busy} onclick={() => run(() => account.totpRemove())}>Odłącz aplikację z kodami</button>{/if}
      <button class="item" disabled={busy} onclick={newCodes}>Nowe kody odzyskiwania{@render more(`${me.factors.recovery} z 10`)}</button>
    </div>
    <p class="caps sect">Adres e-mail</p>
    <div class="card group"><button class="item" onclick={() => { sent = false; email = ""; page = "email"; }}><span class="ellipsis">{me.email}</span><span class="blue">Zmień</span></button></div>
    {@render problem()}
    <p class="note">O każdej zmianie na tym ekranie dostaniesz e-mail.</p>
  {:else}<p class="note">Do zabezpieczeń potrzebne jest połączenie z internetem.</p>{/if}
{:else if page === "devices"}
  {#if me}
    <p class="caps sect">To urządzenie</p>
    <div class="card group"><div class="item"><span class="col"><span>{mine?.name}</span><small>{[country(mine?.country ?? ""), "teraz"].filter(Boolean).join(", ")}</small></span></div></div>
    {#if others.length}
      <p class="caps sect">Pozostałe</p>
      <div class="card group">
        {#each others as d (d.dev)}
          <div class="item"><span class="col"><span>{d.name}</span><small>{[country(d.country), when(d.used)].filter(Boolean).join(", ")}</small></span><button class="btn link red" disabled={busy} aria-label="Wyloguj {d.name}" onclick={() => run(() => account.logoutDevice(d.dev))}>Wyloguj</button></div>
        {/each}
        <button class="item red" disabled={busy} onclick={() => run(() => account.logoutDevice("others"))}>Wyloguj wszystkie pozostałe</button>
      </div>
    {/if}
    {@render problem()}
    <p class="note">Wylogowanie usuwa z urządzenia zadania, także zmiany jeszcze niewysłane: od razu, a gdy jest bez internetu, po połączeniu. Urządzenie nieużywane przez 90 dni wyloguje się samo.</p>
  {:else}<p class="note">Lista urządzeń wymaga połączenia z internetem.</p>{/if}
{:else if page === "confirm"}
  <p class="lead">Przy zmianach zabezpieczeń pytamy jeszcze raz, czy to Ty.</p>
  {#if me?.factors.passkey}<button class="btn primary big" disabled={busy} onclick={() => { typed = false; void confirm(() => account.confirmPasskey()); }}>Użyj klucza dostępu</button>{/if}
  <form onsubmit={submit(() => { typed = true; void confirm(() => account.confirmCode(code)); })}>
    <CodeField label={me?.factors.totp ? "Kod z aplikacji albo kod odzyskiwania" : "Kod odzyskiwania"} bind:value={code} bad={typed && !!error} digits={false} focus={!me?.factors.passkey} />
    {@render problem()}
    <button class="btn big" disabled={busy || !code.trim()}>Potwierdź kodem</button>
  </form>
{:else if page === "totp" && totp}
  <form onsubmit={submit(() => run(async () => { await account.totpSave(totp!.keep, code); page = "security"; }))}>
    <TotpSetup uri={totp.uri} secret={totp.secret} bind:code bad={!!error} />
    {@render problem()}
    <button class="btn primary big" disabled={busy || code.replace(/\s/g, "").length !== 6}>Połącz</button>
  </form>
{:else if page === "codes"}
  <p class="lead">Każdy działa raz. Poprzednie kody już nie działają, a tych nie pokażemy ponownie.</p>
  <RecoveryCodes {codes} />
{:else if page === "email"}
  {#if !sent}
    <form onsubmit={submit(() => run(async () => { await account.emailStart(email); sent = true; }))}>
      <label class="field">Nowy adres e-mail<input type="email" bind:value={email} required autocapitalize="off" spellcheck="false" /></label>
      {@render problem()}
      <button class="btn primary big" disabled={busy}>Wyślij kod</button>
    </form>
  {:else}
    <p class="lead">Wpisz kod wysłany na <strong>{email}</strong>. Stary adres dostanie wiadomość, z której przez 7 dni da się to cofnąć.</p>
    <form onsubmit={submit(() => run(async () => { await account.emailSave(code); page = "security"; }))}>
      <CodeField label="Kod z e-maila" bind:value={code} bad={!!error} />
      {@render problem()}
      <button class="btn primary big" disabled={busy || code.replace(/\s/g, "").length !== 6}>Zmień adres</button>
    </form>
  {/if}
{:else if page === "logout"}
  <p class="lead"><strong>{changes(info.pending + info.refused)} tylko na tym urządzeniu.</strong> Po wylogowaniu znikną i nie da się ich odzyskać.</p>
  {@render problem()}
  <button class="btn primary big" disabled={busy} onclick={() => out(true)}>Wyślij i wyloguj</button>
  <button class="btn big red" disabled={busy} onclick={() => out(false)}>Wyloguj bez wysyłania</button>
{/if}

<style>
  .sect { margin: 10px 12px 0; text-align: left; }
  .group { overflow: hidden; border-radius: var(--radius-m); }
  .item { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; padding: 6px 14px; border-bottom: 0.5px solid var(--sep); text-align: left; }
  .item:last-child { border-bottom: 0; }
  @media (hover: hover) { button.item:hover { background: var(--bg-hover); } }
  .col { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  small { font-size: 12px; line-height: 16px; color: var(--muted); }
  .more { display: flex; align-items: center; gap: 6px; color: var(--muted); white-space: nowrap; }
  .blue { color: var(--blue); }
  .item .btn { flex: none; background: none; }
  .red, .bad, small.bad { color: var(--red); }
  .bad { margin: 0 14px; }
  .note { margin: 4px 14px 0; font-size: 12px; line-height: 1.4; color: var(--muted); }
  .lead { margin: 4px; line-height: 20px; }
  form { display: flex; flex-direction: column; gap: 14px; }
  .field { display: flex; flex-direction: column; gap: 6px; font-size: 14px; color: var(--muted); }
  .field input { height: 48px; padding: 0 14px; border-radius: var(--radius-m); background: var(--card); color: var(--text); font-size: 17px; }
  .big { min-height: 44px; font-size: 15px; }
  .warn { display: flex; gap: 10px; padding: 12px 14px; border-radius: var(--radius-m); background: color-mix(in srgb, var(--warning) 14%, var(--bg)); font-size: 13px; line-height: 20px; }
  .warn .btn { min-height: 20px; padding: 0; background: none; }
  :global([data-phone]) .sect { margin: 22px 18px 8px; font-size: 17px; font-weight: 600; text-transform: none; letter-spacing: 0; color: var(--faint); }
  :global([data-phone]) .group { border-radius: var(--radius-l); }
  :global([data-phone]) .item { min-height: 52px; padding: 8px 18px; font-size: 17px; }
  :global([data-phone]) .item .btn { min-height: 44px; font-size: 17px; }
  :global([data-phone]) small { font-size: 14px; line-height: 18px; }
  :global([data-phone]) .note { margin: 8px 18px 0; font-size: 15px; }
  :global([data-phone]) .lead { font-size: 17px; line-height: 24px; margin: 8px 4px 12px; }
  :global([data-phone]) .big { min-height: 48px; font-size: 17px; margin-top: 8px; }
</style>
