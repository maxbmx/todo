<script lang="ts">
  import { addDays, fromIso, toIso, type IsoDate } from "../core/dates";
  import { MONTHS, quickDates, TIMES, toTimeInput, fromTimeInput, shortTime } from "../app/model";
  import { store } from "../app/store.svelte";
  import Icon from "./Icon.svelte";

  /** Wybór daty: szybkie opcje, kalendarz miesiąca i godzina – w jednym miejscu. */
  let {
    date,
    time,
    onDate,
    onTime,
    quick = true,
  }: { date: IsoDate | ""; time: string; onDate: (d: IsoDate | "") => void; onTime: (t: string) => void; quick?: boolean } = $props();

  const start = () => {
    const d = fromIso(date || store.day);
    return { y: d.getFullYear(), m: d.getMonth() };
  };
  let month = $state(start());

  const weeks = $derived.by(() => {
    const first = new Date(month.y, month.m, 1);
    const lead = (first.getDay() + 6) % 7;
    const days = new Date(month.y, month.m + 1, 0).getDate();
    const cells: (IsoDate | null)[] = Array.from({ length: lead }, () => null);
    for (let d = 1; d <= days; d++) cells.push(toIso(new Date(month.y, month.m, d)));
    while (cells.length % 7) cells.push(null);
    const out: (IsoDate | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
    return out;
  });
  const shift = (n: number) => {
    const d = new Date(month.y, month.m + n, 1);
    month = { y: d.getFullYear(), m: d.getMonth() };
  };
  const pickTime = (t: string) => {
    onTime(t);
    if (t && !date) onDate(store.day);
  };
  const dayLabel = (d: string) => fromIso(d).toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
</script>

<div class="dp">
  {#if quick}
    <div class="quick">
      {#each quickDates(store.day) as q (q.label)}
        <button type="button" class="opt" class:on={date === q.value && !!q.value} onclick={() => { onDate(q.value); if (!q.value) onTime(""); }}>{q.label}</button>
      {/each}
    </div>
  {/if}
  <div class="cal">
    <div class="head">
      <button type="button" class="ibtn" aria-label="Poprzedni miesiąc" onclick={() => shift(-1)}><Icon name="back" size={14} width={2.4} /></button>
      <strong>{MONTHS[month.m]} {month.y}</strong>
      <button type="button" class="ibtn" aria-label="Następny miesiąc" onclick={() => shift(1)}><Icon name="chevron" size={14} width={2.4} /></button>
    </div>
    <div class="grid dow">{#each ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"] as d (d)}<span>{d}</span>{/each}</div>
    {#each weeks as w, i (i)}
      <div class="grid">
        {#each w as d, j (j)}
          {#if d}
            <button type="button" class="day" class:sel={d === date} class:today={d === store.day} class:past={d < store.day} aria-label={dayLabel(d)} aria-pressed={d === date} onclick={() => onDate(d)}>{fromIso(d).getDate()}</button>
          {:else}
            <span></span>
          {/if}
        {/each}
      </div>
    {/each}
  </div>
  <div class="time">
    <span class="lbl"><Icon name="clock" size={13} width={2} />Godzina</span>
    <div class="opts">
      <button type="button" class="opt" class:on={!time} onclick={() => onTime("")}>Bez godziny</button>
      {#each TIMES as t (t)}
        <button type="button" class="opt" class:on={shortTime(time) === t} onclick={() => pickTime(t)}>{t}</button>
      {/each}
      <input type="time" aria-label="Dowolna godzina" value={toTimeInput(time)} oninput={(e) => pickTime(fromTimeInput((e.target as HTMLInputElement).value))} />
    </div>
  </div>
</div>

<style>
  .dp { display: flex; flex-direction: column; gap: 8px; }
  .quick, .opts { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .cal { display: flex; flex-direction: column; gap: 2px; padding: 4px 0; }
  .head { display: flex; align-items: center; justify-content: space-between; padding: 0 2px 6px; }
  .head strong { font-size: 14px; }
  .grid { display: grid; grid-template-columns: repeat(7, 32px); gap: 2px; justify-content: center; }
  .dow { font-size: 11px; color: var(--faint); text-align: center; }
  .day { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; font-size: 13px; font-variant-numeric: tabular-nums; }
  @media (hover: hover) { .day:hover { background: var(--fill); } }
  .day.past { color: #aeaeb2; }
  .day.today { color: var(--red); font-weight: 600; }
  .day.sel { background: var(--blue); color: #fff; font-weight: 600; }
  .time { display: flex; flex-direction: column; gap: 6px; }
  .lbl { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); }
  input[type="time"] { -webkit-appearance: none; appearance: none; height: 28px; line-height: 28px; padding: 0 8px; border-radius: 99px; background: var(--fill); font-size: 13px; }
  :global(.phone) .day { width: 40px; height: 40px; font-size: 15px; }
  :global(.phone) .grid { grid-template-columns: repeat(7, 40px); }
</style>
