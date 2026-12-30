<script lang="ts">
  import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
  import { onMount } from "svelte";
  import { human, page, type Step } from "../login/api";
  import { reasonText } from "./account-texts";
  import CodeField from "./CodeField.svelte";
  import Icon from "./Icon.svelte";
  import RecoveryCodes from "./RecoveryCodes.svelte";
  import Switch from "./Switch.svelte";
  import TotpSetup from "./TotpSetup.svelte";

  /** Strona logowania (011-account). Trzyma tylko jednorazowy numer logowania z adresu; sesję dostaje aplikacja. */
  type View = "start" | "code" | "second" | "factor" | "reset" | "setup" | "totp" | "codes" | "undo" | "done" | "dead";
  let view = $state<View>("start");
  let email = $state("");
  let code = $state("");
  let shared = $state(false);
  let error = $state("");
  let busy = $state(false);
  let factors = $state({ passkey: false, totp: false, recovery: 0 });
  let recovering = $state(0);
  let kind = $state<"totp" | "recovery">("totp");
  let totp = $state<{ secret: string; uri: string } | null>(null);
  let codes = $state<string[]>([]);
  let saved = $state(false);
  let again = $state(0);
  let undo = "";
  let widget = $state<HTMLElement>();

  onMount(() => {
    const hash = location.hash.slice(1);
    undo = /^cofnij=([\w-]+)$/.exec(hash)?.[1] ?? "";
    if (undo) view = "undo";
    else if (/^[\w-]{40,}$/.test(hash)) page.flow = hash;
    else view = "dead";
    history.replaceState(null, "", location.pathname); // numer logowania nie zostaje w historii
    if (page.flow && widget) human.show(widget);
    const t = setInterval(() => { if (again) again--; }, 1000);
    return () => clearInterval(t);
  });

  const go = (v: View) => { view = v; code = ""; error = ""; };
  async function run(what: () => Promise<unknown>) {
    if (busy) return;
    busy = true;
    error = "";
    try {
      await what();
    } catch (e) {
      error = reasonText(e);
      if ((e as { reason?: string }).reason === "flow" && view !== "undo") view = "dead";
    } finally {
      busy = false;
    }
  }
  function next(s: Step) {
    if (s.next === "app") location.replace(s.to);
    else if (s.next === "second") { factors = s.factors; recovering = s.recovery ?? 0; go("second"); }
    else if (s.next === "codes") { codes = s.codes; go("codes"); }
    else go("setup");
  }
  const send = () => run(async () => {
    await page.call("/code", { email, human: await human.answer() });
    go("code");
    again = 60;
  });
  const passkey = () => run(async () => {
    const optionsJSON = await page.call<Parameters<typeof startAuthentication>[0]["optionsJSON"]>("/passkey/options");
    next(await page.call<Step>("/passkey", { passkey: await startAuthentication({ optionsJSON }) }));
  });
  const newPasskey = () => run(async () => {
    const optionsJSON = await page.call<Parameters<typeof startRegistration>[0]["optionsJSON"]>("/setup/passkey/options");
    next(await page.call<Step>("/setup/passkey", { passkey: await startRegistration({ optionsJSON }) }));
  });
  const setShared = (on: boolean) => run(async () => { await page.call("/shared", { shared: on }); shared = on; });
  const submit = (what: () => void) => (e: SubmitEvent) => { e.preventDefault(); what(); };
  const days = $derived(new Date(recovering).toLocaleString("pl", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }));
</script>

{#snippet back(to: View)}<button class="btn link back" onclick={() => go(to)}><Icon name="back" size={22} />Wstecz</button>{/snippet}
{#snippet row(title: string, sub: string, act: () => void)}
  <button class="row" disabled={busy} onclick={act}><span><span>{title}</span><small>{sub}</small></span><Icon name="chevron" size={18} stroke="var(--faint)" /></button>
{/snippet}
{#snippet problem()}{#if error}<p class="bad" role="alert">{error}</p>{/if}{/snippet}

<main class={["login", { center: view === "start" || view === "dead" || view === "done" || view === "undo" }]}>
  <div class="box">
    {#if view === "start"}
      <img src="./icon.svg" alt="" width="72" height="72" />
      <h1>Todo</h1>
      <p>Zaloguj się, żeby mieć swoje listy na każdym urządzeniu.</p>
      <form onsubmit={submit(send)}>
        <label class="field">E-mail<input type="email" bind:value={email} placeholder="ty@example.com" autocomplete="username webauthn" autocapitalize="off" spellcheck="false" required /></label>
        {@render problem()}
        <button class="btn primary big" disabled={busy}>Wyślij kod</button>
      </form>
      <button class="btn big blue" disabled={busy} onclick={passkey}>Użyj klucza dostępu</button>
      <p class="small">Klucz dostępu to Face ID, Touch ID albo PIN urządzenia. Zastępuje kod i drugi składnik.</p>
      <div class="row card"><span><span>To nie moje urządzenie</span><small>Wyloguje po zamknięciu karty, bez zapisu zadań</small></span><Switch label="To nie moje urządzenie" checked={shared} onchange={setShared} /></div>
    {:else if view === "code"}
      {@render back("start")}
      <h1>Wpisz kod</h1>
      <p>Jeśli adres <strong>{email.trim().toLowerCase()}</strong> ma dostęp do Todo, za chwilę dotrze na niego 6 cyfr. Kod jest ważny 10 minut.</p>
      <form onsubmit={submit(() => run(async () => next(await page.call<Step>("/code/check", { code }))))}>
        <CodeField label="Kod z e-maila" bind:value={code} bad={!!error} />
        {@render problem()}
        <button class="btn primary big" disabled={busy || code.replace(/\s/g, "").length !== 6}>Dalej</button>
      </form>
      {#if again}<p class="mid">Nowy kod możesz wysłać za {Math.floor(again / 60)}:{String(again % 60).padStart(2, "0")}</p>{:else}<button class="btn link big" disabled={busy} onclick={send}>Wyślij nowy kod</button>{/if}
    {:else if view === "second"}
      <h1>Potwierdź, że to Ty</h1>
      <p>To urządzenie loguje się pierwszy raz. Sam kod z e-maila nie wystarcza, żeby zobaczyć zadania.</p>
      {@render problem()}
      <div class="card">
        {#if factors.passkey}{@render row("Klucz dostępu", "Face ID, Touch ID albo PIN", passkey)}{/if}
        {#if factors.totp}{@render row("Kod z aplikacji", "6 cyfr z aplikacji uwierzytelniającej", () => { kind = "totp"; go("factor"); })}{/if}
        {#if factors.recovery}{@render row("Kod odzyskiwania", "Jeden z 10 zapisanych kodów", () => { kind = "recovery"; go("factor"); })}{/if}
      </div>
      {#if recovering}<p class="mid">Trwa odzyskiwanie konta. Dostęp bez drugiego składnika: {days}. Zaloguj się wtedy ponownie.</p>
      {:else}<button class="btn link big" onclick={() => go("reset")}>Nie mam żadnego z nich</button>{/if}
    {:else if view === "factor"}
      {@render back("second")}
      <h1>{kind === "totp" ? "Kod z aplikacji" : "Kod odzyskiwania"}</h1>
      <p>{kind === "totp" ? "Otwórz aplikację uwierzytelniającą i przepisz 6 cyfr." : "Wpisz jeden z zapisanych kodów. Każdy działa raz."}</p>
      <form onsubmit={submit(() => run(async () => next(await page.call<Step>("/factor", { code }))))}>
        <CodeField label="Kod" bind:value={code} bad={!!error} digits={kind === "totp"} />
        {@render problem()}
        <button class="btn primary big" disabled={busy || !code.trim()}>Dalej</button>
      </form>
    {:else if view === "reset"}
      {@render back("second")}
      <h1>Odzyskaj konto</h1>
      <p>Dostęp wróci za 72 godziny. Ten czas chroni Cię, gdyby ktoś przejął Twoją skrzynkę.</p>
      <div class="card">
        <div class="row"><span><span>Od razu</span><small>Powiadomimy Cię e-mailem i na zalogowanych urządzeniach</small></span></div>
        <div class="row"><span><span>Przez 3 dni</span><small>Przypomnimy co dobę. Możesz to zatrzymać na każdym zalogowanym urządzeniu, po potwierdzeniu</small></span></div>
        <div class="row"><span><span>Po 72 godzinach</span><small>Zalogujesz się kodem i dodasz nowy klucz dostępu</small></span></div>
      </div>
      {@render problem()}
      <button class="btn primary big" disabled={busy} onclick={() => run(async () => { recovering = (await page.call<{ ready: number }>("/reset")).ready; go("second"); })}>Zacznij odzyskiwanie</button>
    {:else if view === "setup"}
      <h1>Zabezpiecz konto</h1>
      <p>Nie ma haseł. Do zadań wchodzisz kluczem dostępu albo kodem z e-maila i drugim składnikiem.</p>
      {@render problem()}
      <div class="card">
        {@render row("Dodaj klucz dostępu", "Zalecane: Face ID, Touch ID albo PIN", newPasskey)}
        {@render row("Połącz aplikację z kodami", "Np. aplikacja Hasła w iPhonie", () => run(async () => { totp = await page.call("/setup/totp/start"); go("totp"); }))}
      </div>
      <div class="warn"><Icon name="alert" size={20} stroke="var(--warning)" /><span>Bez e-maila, klucza, kodów odzyskiwania i zalogowanego urządzenia nikt nie odzyska konta, my też nie.</span></div>
      <p class="mid">Bez drugiego składnika konto nie pokaże zadań.</p>
    {:else if view === "totp" && totp}
      {@render back("setup")}
      <h1>Aplikacja z kodami</h1>
      <form onsubmit={submit(() => run(async () => next(await page.call<Step>("/setup/totp", { code }))))}>
        <TotpSetup {...totp} bind:code bad={!!error} />
        {@render problem()}
        <button class="btn primary big" disabled={busy || code.replace(/\s/g, "").length !== 6}>Połącz</button>
      </form>
    {:else if view === "codes"}
      <h1>Kody odzyskiwania</h1>
      <p>Każdy działa raz i zastępuje klucz dostępu, gdy zgubisz telefon. Pokazujemy je tylko teraz.</p>
      <RecoveryCodes {codes} />
      <label class="have"><input type="checkbox" bind:checked={saved} />Mam je w bezpiecznym miejscu</label>
      {@render problem()}
      <button class="btn primary big" disabled={busy || !saved} onclick={() => run(async () => next(await page.call<Step>("/setup/saved")))}>Przejdź do zadań</button>
    {:else if view === "undo"}
      <h1>Cofnąć zmianę adresu?</h1>
      <p>Wróci poprzedni adres e-mail, a wszystkie urządzenia zostaną wylogowane.</p>
      {@render problem()}
      <button class="btn primary big" disabled={busy} onclick={() => run(async () => { await page.call("/email/undo", { token: undo }); go("done"); })}>Cofnij zmianę</button>
    {:else if view === "done"}
      <h1>Gotowe</h1>
      <p>Poprzedni adres wrócił, a wszystkie urządzenia są wylogowane. Zaloguj się w Todo tym adresem, sprawdź klucze dostępu w Zabezpieczeniach i utwórz nowe kody odzyskiwania.</p>
    {:else}
      <img src="./icon.svg" alt="" width="72" height="72" />
      <h1>Zacznij w Todo</h1>
      <p>{error || "To logowanie wygasło albo adres jest niepełny. Wróć do Todo i zaloguj się jeszcze raz."}</p>
      <a class="btn primary big" href={page.app}>Otwórz Todo</a>
    {/if}
    <div bind:this={widget} class="human" hidden={view !== "start" && view !== "code"}></div>
  </div>
</main>

<style>
  .login { min-height: 100%; box-sizing: border-box; display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; align-items: start; padding: calc(16px + env(safe-area-inset-top)) 20px calc(24px + env(safe-area-inset-bottom)); background: var(--bg-2); }
  h1:first-child { margin-top: 40px; }
  .center { align-items: center; }
  .box { width: 100%; max-width: 420px; min-width: 0; display: flex; flex-direction: column; gap: 14px; }
  .center .box { text-align: center; }
  img { align-self: center; border-radius: var(--radius-l); }
  h1 { margin: 0; font-size: 28px; line-height: 36px; }
  p { margin: 0; font-size: 15px; line-height: 20px; color: var(--muted); overflow-wrap: anywhere; }
  p strong { color: var(--text); font-weight: 600; }
  form { display: flex; flex-direction: column; gap: 14px; }
  .field { display: flex; flex-direction: column; gap: 6px; font-size: 14px; color: var(--muted); text-align: left; }
  .field input { width: 100%; height: 48px; padding: 0 14px; border: var(--stroke-target) solid transparent; border-radius: var(--radius-m); background: var(--card); color: var(--text); font-size: 17px; }
  .field input:focus { border-color: var(--accent); }
  .big { min-height: 48px; font-size: 17px; text-decoration: none; }
  .big.link { background: none; }
  .blue { color: var(--blue); }
  .back { align-self: flex-start; min-height: 44px; padding: 0; background: none; font-size: 17px; font-weight: 400; }
  .small { font-size: 12px; line-height: 16px; }
  .mid { text-align: center; }
  .bad { color: var(--red); }
  .card { overflow: hidden; border-radius: var(--radius-l); }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 60px; padding: 8px 18px; font-size: 17px; line-height: 22px; text-align: left; }
  .row:not(:last-child) { border-bottom: 0.5px solid var(--sep); }
  .row > span { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .row small { font-size: 14px; line-height: 18px; color: var(--muted); }
  @media (hover: hover) { button.row:hover { background: var(--bg-hover); } }
  .warn { display: flex; gap: 10px; padding: 12px 14px; border-radius: var(--radius-m); background: color-mix(in srgb, var(--warning) 14%, var(--bg)); font-size: 14px; line-height: 20px; }
  .have { display: flex; align-items: center; gap: 12px; min-height: 44px; font-size: 17px; }
  .have input { width: 22px; height: 22px; margin: 0; accent-color: var(--accent); appearance: auto; }
  .human { align-self: center; }
</style>
