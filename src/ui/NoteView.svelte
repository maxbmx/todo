<script lang="ts">
  import { renderMarkdown } from "../core/markdown";
  import { openExternal } from "../platform/os";
  import { store } from "../app/store.svelte";

  /**
   * Notatka (plik .md bez pól wyboru): podgląd Markdown, kliknięcie / stuknięcie – edycja w miejscu,
   * zapis od razu. Ten sam komponent na Macu i iPhonie.
   */
  let { path, phone = false }: { path: string; phone?: boolean } = $props();

  let editing = $state(false);
  let text = $state("");
  let el = $state<HTMLTextAreaElement | null>(null);
  $effect(() => {
    if (!editing) text = store.noteBody(path);
  });
  function grow() {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }
  function edit(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest("a");
    if (a) {
      e.preventDefault();
      return void openExternal(a.href);
    }
    editing = true;
    queueMicrotask(() => {
      el?.focus();
      grow();
    });
  }
</script>

{#if editing}
  <textarea bind:this={el} class="body" aria-label="Treść notatki" bind:value={text} oninput={() => { grow(); void store.saveNote(path, text); }} onblur={() => (editing = false)}></textarea>
{:else}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div class="md body" class:phone role="button" tabindex="0" aria-label="Treść notatki (kliknij, aby edytować)" onclick={edit} onkeydown={(e) => e.key === "Enter" && (editing = true)}>
    {#if text.trim()}{@html renderMarkdown(text)}{:else}<p class="muted">Pusta notatka</p>{/if}
  </div>
{/if}

<style>
  .body { display: block; width: 100%; min-height: 200px; line-height: 1.5; font-size: 14px; color: var(--text); cursor: text; }
  textarea.body { resize: none; overflow: hidden; }
  .phone, :global(.phone) .body { font-size: 17px; }
  .md :global(p) { margin: 0 0 8px; }
  .md :global(ul), .md :global(ol) { margin: 0 0 8px; padding-left: 20px; }
  .md :global(a) { color: var(--accent); cursor: pointer; }
  .md :global(code) { font: 12px ui-monospace, SFMono-Regular, Menlo, monospace; background: var(--fill); padding: 1px 4px; border-radius: var(--radius-s); }
  .md :global(pre) { background: var(--fill); padding: 8px; border-radius: var(--radius-s); overflow-x: auto; }
  .md :global(blockquote) { margin: 0 0 8px; padding-left: 8px; border-left: 2px solid var(--sep); color: var(--muted); }
  .muted { color: var(--text-muted); }
</style>
