<script lang="ts">
  import { onMount } from "svelte";

  let { onclose }: { onclose: () => void } = $props();
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const cmd = mac ? "⌘" : "Ctrl";

  const groups: { title: string; items: [string, string][] }[] = [
    {
      title: "Ogólne",
      items: [
        [`${cmd} ⇧ Space`, "Szybkie dodawanie z dowolnego miejsca (aplikacja)"],
        ["N  ·  " + `${cmd} N`, "Nowe zadanie"],
        [`/  ·  ${cmd} F`, "Szukaj"],
        [`${cmd} Z`, "Cofnij usunięcie"],
        [`${cmd} 1 … 5`, "Inbox, Dziś, Nadchodzące, Kiedykolwiek, Zrobione"],
        [`${cmd} ,`, "Ustawienia"],
        ["?", "Ta lista skrótów"],
      ],
    },
    {
      title: "Lista",
      items: [
        ["↑ ↓  ·  K J", "Poprzednie / następne zadanie"],
        ["Home  ·  End", "Pierwsze / ostatnie"],
        ["Enter  ·  E", "Edytuj"],
        [`Spacja  ·  X  ·  ${cmd} K`, "Wykonane / przywróć"],
        ["Delete  ·  ⌫", "Usuń (z potwierdzeniem)"],
        [`${cmd} ↑  ·  ${cmd} ↓`, "Przesuń wyżej / niżej"],
        ["T  ·  ⇧ T  ·  S", "Na dziś / na jutro / bez daty"],
        ["1 2 3 4  ·  0", "Priorytet: pilny … niski / brak"],
        ["Esc", "Odznacz, zamknij"],
      ],
    },
    {
      title: "Edycja i dodawanie",
      items: [
        ["Enter", "Zapisz"],
        ["Esc", "Zamknij"],
        ["↓ (puste pole)", "Przejdź do listy"],
      ],
    },
  ];

  let dialog: HTMLElement | undefined = $state();
  onMount(() => dialog?.focus());
</script>

<svelte:window onkeydown={(e) => (e.key === "Escape" || e.key === "?") && (e.preventDefault(), onclose())} />

<div class="backdrop" role="presentation" onclick={onclose}></div>
<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title" tabindex="-1" bind:this={dialog}>
  <header>
    <h2 id="shortcuts-title">Skróty klawiszowe</h2>
    <button onclick={onclose}>Gotowe</button>
  </header>
  <div class="cols">
    {#each groups as group (group.title)}
      <section>
        <h3>{group.title}</h3>
        <dl>
          {#each group.items as [keys, label] (label)}
            <div><dt>{label}</dt><dd>{#each keys.split("  ·  ") as k, i (i)}{#if i > 0}<span class="or">lub</span>{/if}<kbd>{k}</kbd>{/each}</dd></div>
          {/each}
        </dl>
      </section>
    {/each}
  </div>
</div>

<style>
  .backdrop { position: fixed; inset: 0; z-index: 40; background: rgba(0, 0, 0, 0.3); animation: fade 0.2s var(--ease); }
  .sheet {
    position: fixed; z-index: 41; left: 50%; top: 50%; transform: translate(-50%, -50%); outline: 0;
    width: min(760px, calc(100% - 24px)); max-height: calc(100% - 24px); overflow-y: auto;
    background: var(--bg-elevated); border-radius: 14px; padding: 16px 20px 20px; box-shadow: var(--shadow-card);
    animation: rise 0.28s var(--ease);
  }
  header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
  h2 { margin: 0; font: 700 20px/1.2 var(--font-display); }
  header button { color: var(--blue); font-weight: 600; min-height: 36px; padding: 0 6px; }
  .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 4px 28px; }
  h3 { font-size: 0.78em; text-transform: uppercase; letter-spacing: 0.03em; color: var(--label-2); margin: 14px 0 6px; }
  dl { margin: 0; }
  dl div { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 5px 0; border-bottom: 0.5px solid var(--separator); font-size: 0.88em; }
  dt { color: var(--label); }
  dd { margin: 0; display: flex; align-items: center; gap: 4px; flex: none; }
  kbd { font: 500 0.85em/1 var(--font); padding: 4px 6px; border-radius: 5px; background: var(--fill); color: var(--label); white-space: nowrap; }
  .or { font-size: 0.75em; color: var(--label-3); }
  @keyframes fade { from { opacity: 0; } }
  @keyframes rise { from { opacity: 0; transform: translate(-50%, -47%); } }
</style>
