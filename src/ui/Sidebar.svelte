<script lang="ts">
  import { countToday, inboxView } from "../core/views";
  import Icon from "./Icon.svelte";
  import { viewColor, type IconName } from "./icons";
  import { app, type View } from "./store.svelte";

  let { onopen, onsettings, onshortcuts, home = false }: { onopen: (v: View) => void; onsettings: () => void; onshortcuts?: () => void; home?: boolean } = $props();

  const items: { kind: View["kind"]; label: string; shortcut: string }[] = [
    { kind: "inbox", label: "Inbox", shortcut: "1" },
    { kind: "today", label: "Dziś", shortcut: "2" },
    { kind: "upcoming", label: "Nadchodzące", shortcut: "3" },
    { kind: "anytime", label: "Kiedykolwiek", shortcut: "4" },
    { kind: "logbook", label: "Zrobione", shortcut: "5" },
  ];

  const counts = $derived<Record<string, number>>({
    inbox: inboxView(app.all).length,
    today: countToday(app.all, app.day),
  });
  const openCounts = $derived.by(() => {
    const map = new Map<string, number>();
    for (const r of app.all) if (!r.task.done) map.set(r.path, (map.get(r.path) ?? 0) + 1);
    return map;
  });
  const openCount = (path: string) => openCounts.get(path) ?? 0;
  const isActive = (v: View) => !home && app.view.kind === v.kind && app.view.path === v.path;

  let newArea = $state<string | null>(null);
  async function createArea() {
    const name = newArea?.trim();
    newArea = null;
    if (!name) return;
    const path = await app.ensureArea(name, name);
    onopen({ kind: "area", path });
  }

  const statusLabel = $derived.by(() => {
    const s = app.status;
    const pending = app.pending();
    if (s.state === "unconfigured") return "Połącz z GitHubem";
    if (s.state === "syncing") return "Synchronizacja…";
    if (s.state === "offline") return pending ? `Offline · ${pending} do wysłania` : "Offline";
    if (s.state === "error") return s.message ?? "Błąd synchronizacji";
    if (s.conflicts) return `Scalono ${s.conflicts} konflikt(y) – sprawdź`;
    return pending ? `${pending} do wysłania` : "Zsynchronizowano";
  });
</script>

<nav class="sidebar" class:home aria-label="Listy">
  {#if home}<h1>Listy</h1>{/if}
  <label class="search">
    <Icon name="search" size={15} />
    <input
      id="search-field"
      type="search"
      placeholder="Szukaj"
      aria-label="Szukaj zadań"
      autocomplete="off"
      value={app.query}
      onfocus={() => home && onopen({ kind: "search" })}
      oninput={(e) => {
        app.query = (e.currentTarget as HTMLInputElement).value;
        if (app.query.trim()) { if (app.view.kind !== "search") onopen({ kind: "search" }); }
        else if (app.view.kind === "search") onopen({ kind: "today" });
      }}
      onkeydown={(e) => e.key === "Escape" && ((app.query = ""), onopen({ kind: "today" }), (e.currentTarget as HTMLInputElement).blur())}
    />
  </label>
  <ul>
    {#each items as item (item.kind)}
      <li>
        <button class:active={isActive({ kind: item.kind })} onclick={() => onopen({ kind: item.kind })} title={`⌘${item.shortcut}`}>
          <Icon name={item.kind as IconName} size={home ? 24 : 18} color={viewColor[item.kind]} />
          <span class="label">{item.label}</span>
          {#if counts[item.kind]}<span class="count" class:today={item.kind === "today"}>{counts[item.kind]}</span>{/if}
        </button>
      </li>
    {/each}
  </ul>

  <ul class="areas">
    {#each app.areas as area (area.path)}
      <li>
        <button class:active={isActive({ kind: "area", path: area.path })} onclick={() => onopen({ kind: "area", path: area.path })}>
          <Icon name="area" size={home ? 22 : 16} color="var(--label-3)" />
          <span class="label">{area.title}</span>
          {#if openCount(area.path)}<span class="count">{openCount(area.path)}</span>{/if}
        </button>
      </li>
    {/each}
    {#if newArea !== null}
      <li class="new">
        <!-- svelte-ignore a11y_autofocus -->
        <textarea rows="1" autofocus bind:value={newArea} placeholder="Nazwa listy" onblur={createArea} onkeydown={(e) => e.key === "Enter" && createArea()} autocomplete="off"></textarea>
      </li>
    {/if}
  </ul>

  <footer>
    <button class="tool" onclick={() => (newArea = "")}><Icon name="plus" size={18} /> Nowa lista</button>
    <button class="status" class:warn={app.status.state === "error" || app.status.conflicts > 0} onclick={() => app.syncNow()} title="Synchronizuj teraz">
      <span class:spin={app.status.state === "syncing"}><Icon name="sync" size={14} /></span>{statusLabel}
    </button>
    {#if onshortcuts && !home}<button class="tool" onclick={onshortcuts} aria-label="Skróty klawiszowe" title="Skróty klawiszowe (?)"><Icon name="keyboard" size={18} /></button>{/if}
    <button class="tool" onclick={onsettings} aria-label="Ustawienia"><Icon name="gear" size={18} /></button>
  </footer>
</nav>

<style>
  .sidebar {
    display: flex; flex-direction: column; height: 100%;
    background: var(--bg-sidebar); padding: calc(38px + env(safe-area-inset-top)) 10px 8px;
    border-right: 0.5px solid var(--separator);
  }
  h1 { font: 700 34px/1.2 var(--font-display); margin: 0 6px 12px; }
  ul { list-style: none; margin: 0; padding: 0; }
  .search { display: flex; align-items: center; gap: 6px; margin: 0 2px 12px; padding: 0 8px; height: 30px; border-radius: 8px; background: var(--fill); color: var(--label-2); }
  .search input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font-size: 0.92em; color: var(--label); }
  .search input::-webkit-search-cancel-button { opacity: 0.5; }
  .home .search { height: 38px; margin: 0 0 14px; border-radius: 10px; font-size: 1.05em; }
  .areas { margin-top: 18px; flex: 1; overflow-y: auto; }
  li button {
    display: flex; align-items: center; gap: 8px; width: 100%;
    min-height: 30px; padding: 4px 8px; border-radius: 7px; text-align: left;
  }
  li button.active { background: var(--fill); font-weight: 500; }
  .label { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .count { font-size: 0.8em; color: var(--label-2); font-variant-numeric: tabular-nums; }
  .count.today { color: var(--label); font-weight: 600; }
  .new textarea { width: 100%; border: 0; border-radius: 7px; padding: 6px 8px; background: var(--bg); outline: 2px solid var(--blue); }
  footer { display: flex; align-items: center; gap: 4px; padding-top: 6px; border-top: 0.5px solid var(--separator); }
  .tool { display: inline-flex; align-items: center; gap: 4px; padding: 6px; border-radius: 6px; color: var(--label-2); font-size: 0.85em; }
  .status { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 4px; font-size: 0.72em; color: var(--label-3); overflow: hidden; white-space: nowrap; }
  .status.warn { color: var(--orange); }
  .spin { display: inline-flex; animation: spin 1s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* iPhone: ekran startowy z listami. */
  .home { background: var(--bg); border: 0; padding: calc(12px + env(safe-area-inset-top)) 16px calc(8px + env(safe-area-inset-bottom)); }
  .home li button { min-height: 48px; font-size: 1.05em; gap: 12px; }
  .home .areas li button { border-top: 0.5px solid var(--separator); border-radius: 0; }
  .home footer { min-height: 50px; padding-right: 84px; } /* miejsce na pływający przycisk + */
  .home .tool { min-height: 44px; min-width: 44px; justify-content: center; }
</style>
