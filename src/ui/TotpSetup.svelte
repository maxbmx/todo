<script lang="ts">
  import { encode } from "uqr";
  import CodeField from "./CodeField.svelte";

  /** Połączenie aplikacji z kodami: kod QR, a na telefonie przycisk, który otwiera ją od razu. */
  let { uri, secret, bad = false, code = $bindable("") }: { uri: string; secret: string; bad?: boolean; code?: string } = $props();
  const qr = $derived(encode(uri, { border: 2 }));
  const path = $derived(qr.data.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x} ${y}h1v1h-1z`] : []))).join(""));
</script>

<svg class="qr" viewBox="0 0 {qr.size} {qr.size}" role="img" aria-label="Kod QR dla aplikacji uwierzytelniającej" shape-rendering="crispEdges"><path d={path} /></svg>
<a class="btn big" href={uri}>Otwórz aplikację z kodami</a>
<p class="muted small">Albo wpisz ten klucz ręcznie: <span class="key">{secret.replace(/(.{4})/g, "$1 ").trim()}</span></p>
<CodeField label="Kod z aplikacji" bind:value={code} {bad} focus={false} />

<style>
  /* Kod QR musi być ciemny na jasnym, także w ciemnym motywie: inaczej część aparatów go nie czyta. */
  .qr { align-self: center; width: 180px; height: 180px; border-radius: var(--radius-m); background: var(--on-accent); fill: black; }
  .big { min-height: 44px; font-size: 15px; color: var(--blue); text-decoration: none; }
  .small { margin: 0; font-size: 13px; line-height: 18px; text-align: center; }
  .key { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--text); overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
</style>
