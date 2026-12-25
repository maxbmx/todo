/**
 * Delikatne dźwięki przeciągania (ustalone z właścicielem produktu, kontrakt stanów → „Dźwięk”):
 * „oderwanie” przy podniesieniu, „odłożenie” przy upuszczeniu i krótki dźwięk wykonania zadania. Syntezowane (bez plików), cicho,
 * tylko po geście użytkownika; tryb cichy iPhone'a i wyciszenie systemu je wyciszają.
 */
let ctx: AudioContext | null = null;
/** SET-05: „Dźwięki” w Ustawieniach. Wyłączone: nic nie gra i nie powstaje AudioContext. */
let on = true;

export function setSounds(enabled: boolean): void {
  on = enabled;
}

/** Wywoływane przy wciśnięciu – przeglądarki (zwłaszcza iOS) pozwalają włączyć dźwięk tylko w geście. */
export function unlockSound(): void {
  if (!on) return;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
  }
}

/** Ostatnie zagrane dźwięki (do testów e2e). */
function mark(name: string): void {
  const w = globalThis as unknown as { __demo?: unknown; __sounds?: string[] };
  if (!w.__demo) return; // tylko tryb pokazowy
  (w.__sounds ??= []).push(name);
  if (w.__sounds.length > 20) w.__sounds.shift();
}

function blip(from: number, to: number, ms: number, volume: number): void {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + ms / 1000);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + ms / 1000 + 0.02);
}

/** Oderwanie elementu (krótki, wyższy ton w górę). */
export function liftSound(): void {
  if (!on) return;
  mark("lift");
  blip(520, 820, 70, 0.05);
}

/** Odłożenie elementu (krótki, niższy ton w dół). */
export function dropSound(): void {
  if (!on) return;
  mark("drop");
  blip(420, 260, 80, 0.06);
}

/** Wykonanie zadania (dwa krótkie, jasne tony w górę). */
export function doneSound(): void {
  if (!on) return;
  mark("done");
  blip(660, 660, 90, 0.05);
  setTimeout(() => blip(990, 990, 120, 0.045), 70);
}

// Każde stuknięcie / kliknięcie może odblokować dźwięk (wymóg przeglądarek).
// Na dotyku dopiero przy kliknięciu: samo dotknięcie nie odblokowuje dźwięku w iOS.
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", (e) => e.pointerType !== "touch" && unlockSound(), { capture: true, passive: true });
  window.addEventListener("click", unlockSound, { capture: true, passive: true });
}
