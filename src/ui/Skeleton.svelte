<script lang="ts">
  /*
   * GEN-11: stan wczytywania. Szkielet ekranu, który zaraz się pojawi (Mac: pasek boczny i lista; iPhone: ekran „Listy”).
   * Bez ruchu: pojawia się po --dur-anim (krótkie wczytanie nie miga) i wjeżdża w --dur-anim. Opis: specs/001-general/design/ui/app.md.
   */
  let { phone = false }: { phone?: boolean } = $props();
  const side = [72, 56, 64, 48, 60];
  const rows = [64, 46, 72, 52, 38];
</script>

<div class={["sk", { phone, desk: !phone }]} role="status" aria-live="polite" aria-busy="true">
  <span class="sr">Wczytywanie…</span>
  {#if phone}
    <div class="ph">
      <span class="bar title" style:width="120px"></span>
      <div class="card">
        {#each rows as w, i (i)}
          <div class="prow"><span class="icon"></span><span class="bar" style:width="{w}%"></span></div>
        {/each}
      </div>
    </div>
  {:else}
    <aside class="side">
      {#each side as w, i (i)}<span class="bar" style:width="{w}%"></span>{/each}
    </aside>
    <div class="list">
      <span class="bar title" style:width="200px"></span>
      {#each rows as w, i (i)}
        <div class="row"><span class="circle"></span><span class="bar" style:width="{w}%"></span></div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .sk { height: 100%; display: flex; background: var(--bg); animation: fade var(--dur-anim) var(--ease) var(--dur-anim) both; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .bar { display: block; height: 12px; border-radius: var(--radius-full); background: var(--fill); }
  .bar.title { height: 24px; border-radius: var(--radius-s); margin-bottom: 16px; }
  .circle { flex: none; width: 20px; height: 20px; border-radius: 50%; border: var(--stroke) solid var(--circle); }
  .side { flex: none; width: var(--side-w); padding: 48px 16px; display: flex; flex-direction: column; gap: 16px; background: var(--side); box-shadow: inset -0.5px 0 0 var(--side-line); }
  .list { flex: 1; min-width: 0; padding: 40px 16px; }
  .row { display: flex; align-items: center; gap: 10px; height: 32px; padding: 0 10px; }
  .row .bar { flex: none; }
  .ph { flex: 1; padding: calc(24px + env(safe-area-inset-top)) 16px 0; background: var(--side); }
  .ph .title { height: 32px; }
  .prow { display: flex; align-items: center; gap: 12px; height: 52px; padding: 0 12px; }
  .icon { flex: none; width: 32px; height: 32px; border-radius: var(--radius-m); background: var(--fill); }
  .prow .bar { flex: none; height: 14px; }
</style>
