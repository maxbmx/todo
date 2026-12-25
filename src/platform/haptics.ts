/**
 * SET-06: krótka wibracja przy podniesieniu elementu palcem. Jedyne miejsce, które wywołuje navigator.vibrate.
 * Safari na iPhonie nie ma tej funkcji, a Chrome na komputerze ma ją, choć nie ma czym wibrować – dlatego liczy się też dotyk.
 */
let on = true;

export const hapticsSupported = (): boolean => typeof navigator !== "undefined" && typeof navigator.vibrate === "function" && window.matchMedia("(pointer: coarse)").matches;

export function setHaptics(enabled: boolean): void {
  on = enabled;
}

export function haptic(): void {
  if (on && hapticsSupported()) navigator.vibrate(10);
}
