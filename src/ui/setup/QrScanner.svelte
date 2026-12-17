<script lang="ts">
  import { onMount } from "svelte";
  import { extractSealed } from "../../platform/transfer";

  /** Skaner kodu QR z aparatu (działa też w aplikacji z ekranu początkowego iPhone'a). */
  let { onfound, oncancel }: { onfound: (sealed: string) => void; oncancel: () => void } = $props();

  let video: HTMLVideoElement | undefined = $state();
  let error = $state("");

  onMount(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    (async () => {
      try {
        const { default: jsQR } = await import("jsqr");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stopped || !video) return stream.getTracks().forEach((t) => t.stop());
        video.srcObject = stream;
        await video.play();
        timer = setInterval(() => {
          if (!video || !ctx || video.readyState < 2) return;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
          const sealed = code ? extractSealed(code.data) : null;
          if (sealed) onfound(sealed);
        }, 250);
      } catch {
        error = "Brak dostępu do aparatu. Wklej link zamiast skanowania.";
      }
    })();

    return () => {
      stopped = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  });
</script>

<div class="scanner">
  {#if error}
    <p class="error">{error}</p>
  {:else}
    <!-- svelte-ignore a11y_media_has_caption -->
    <video bind:this={video} playsinline muted></video>
    <div class="frame" aria-hidden="true"></div>
  {/if}
  <button onclick={oncancel}>Anuluj skanowanie</button>
</div>

<style>
  .scanner { position: relative; display: grid; gap: 10px; }
  video { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 14px; background: black; }
  .frame { position: absolute; inset: 18% 18% calc(18% + 54px); border: 3px solid rgba(255, 255, 255, 0.85); border-radius: 18px; pointer-events: none; }
  button { color: var(--blue); min-height: 44px; }
  .error { color: var(--red); }
</style>
