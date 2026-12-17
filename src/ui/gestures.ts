import type { Action } from "svelte/action";

export interface SwipeOptions {
  onRight?: () => void; // przesunięcie w prawo (np. wykonane)
  onLeft?: () => void; // przesunięcie w lewo (np. usuń)
  disabled?: boolean;
}

/** Ile szerokości wiersza trzeba przesunąć, żeby akcja się wykonała. */
const TRIGGER_RATIO = 0.33;
const MIN_TRIGGER_PX = 72;
const AXIS_LOCK_PX = 8;
const FLING_VELOCITY = 0.6; // px/ms

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Gest przesunięcia wiersza (dotyk i rysik). Wiersz jedzie za palcem, pod spodem
 * odsłania się kolor akcji; po przekroczeniu progu ikona "przeskakuje" (jak w iOS),
 * a po puszczeniu akcja się wykonuje albo wiersz wraca sprężyście na miejsce.
 * Przewijanie w pionie ma pierwszeństwo, dopóki ruch nie jest wyraźnie poziomy.
 */
export const swipe: Action<HTMLElement, SwipeOptions> = (node, initial) => {
  let options = initial;
  let startX = 0;
  let startY = 0;
  let dx = 0;
  let lastX = 0;
  let lastT = 0;
  let velocity = 0;
  let pointerId: number | null = null;
  let axis: "x" | "y" | null = null;
  const content = node.querySelector<HTMLElement>("[data-swipe-content]") ?? node;

  const threshold = () => Math.max(MIN_TRIGGER_PX, node.offsetWidth * TRIGGER_RATIO);

  function setOffset(x: number, animate: boolean) {
    content.style.transition = animate && !prefersReducedMotion() ? "transform 0.32s cubic-bezier(0.2, 0.9, 0.25, 1)" : "none";
    content.style.transform = x ? `translate3d(${x}px, 0, 0)` : "";
    node.dataset.swipe = x > 0 ? "right" : x < 0 ? "left" : "";
    node.dataset.armed = Math.abs(x) >= threshold() ? "true" : "false";
  }

  function onDown(e: PointerEvent) {
    if (options.disabled || e.pointerType === "mouse" || pointerId !== null) return;
    pointerId = e.pointerId;
    startX = lastX = e.clientX;
    startY = e.clientY;
    lastT = e.timeStamp;
    dx = 0;
    velocity = 0;
    axis = null;
  }

  function onMove(e: PointerEvent) {
    if (e.pointerId !== pointerId) return;
    const mx = e.clientX - startX;
    const my = e.clientY - startY;
    if (!axis) {
      if (Math.abs(mx) < AXIS_LOCK_PX && Math.abs(my) < AXIS_LOCK_PX) return;
      axis = Math.abs(mx) > Math.abs(my) * 1.2 ? "x" : "y";
      if (axis === "x") {
        try {
          node.setPointerCapture(e.pointerId);
        } catch {
          // wskaźnik już nieaktywny (np. zdarzenie syntetyczne) – gest działa i bez przechwycenia
        }
      }
    }
    if (axis !== "x") return;
    e.preventDefault();
    const allowed = (mx > 0 && options.onRight) || (mx < 0 && options.onLeft);
    // Opór "gumki" poza progiem i w kierunku bez akcji.
    const limit = threshold();
    dx = !allowed ? mx * 0.15 : Math.abs(mx) > limit ? Math.sign(mx) * (limit + (Math.abs(mx) - limit) * 0.35) : mx;
    velocity = (e.clientX - lastX) / Math.max(1, e.timeStamp - lastT);
    lastX = e.clientX;
    lastT = e.timeStamp;
    setOffset(dx, false);
  }

  function finish(cancelled: boolean) {
    const fling = Math.abs(velocity) > FLING_VELOCITY && Math.sign(velocity) === Math.sign(dx) && Math.abs(dx) > MIN_TRIGGER_PX / 2;
    const triggered = !cancelled && axis === "x" && (Math.abs(dx) >= threshold() || fling);
    const direction = dx > 0 ? "right" : "left";
    pointerId = null;
    axis = null;
    setOffset(0, true);
    if (!triggered) return;
    if (direction === "right") options.onRight?.();
    else options.onLeft?.();
  }

  const onUp = (e: PointerEvent) => e.pointerId === pointerId && finish(false);
  const onCancel = (e: PointerEvent) => e.pointerId === pointerId && finish(true);
  // Kliknięcie po przesunięciu nie może otwierać edycji.
  const onClick = (e: MouseEvent) => {
    if (Math.abs(dx) > AXIS_LOCK_PX) {
      e.stopPropagation();
      e.preventDefault();
    }
    dx = 0;
  };

  node.addEventListener("pointerdown", onDown);
  node.addEventListener("pointermove", onMove);
  node.addEventListener("pointerup", onUp);
  node.addEventListener("pointercancel", onCancel);
  node.addEventListener("click", onClick, true);

  return {
    update(next) {
      options = next;
    },
    destroy() {
      node.removeEventListener("pointerdown", onDown);
      node.removeEventListener("pointermove", onMove);
      node.removeEventListener("pointerup", onUp);
      node.removeEventListener("pointercancel", onCancel);
      node.removeEventListener("click", onClick, true);
    },
  };
};

/** Podwójne stuknięcie/kliknięcie w puste miejsce (nie w zadanie ani przycisk). */
export const doubleTapEmpty: Action<HTMLElement, () => void> = (node, initial) => {
  let handler = initial;
  let lastTap = 0;
  let lastX = 0;
  let lastY = 0;
  const DOUBLE_TAP_MS = 320;
  const isEmptyTarget = (target: EventTarget | null) =>
    target instanceof Element && !target.closest("button, input, select, textarea, a, label, h1, h2, header, [data-task], [role=dialog], [role=alertdialog]");

  function onPointerUp(e: PointerEvent) {
    if (e.pointerType === "mouse" || !isEmptyTarget(e.target)) return;
    const near = Math.hypot(e.clientX - lastX, e.clientY - lastY) < 30;
    if (e.timeStamp - lastTap < DOUBLE_TAP_MS && near) {
      lastTap = 0;
      e.preventDefault();
      e.stopPropagation();
      handler();
      return;
    }
    lastTap = e.timeStamp;
    lastX = e.clientX;
    lastY = e.clientY;
  }

  function onDblClick(e: MouseEvent) {
    if (!isEmptyTarget(e.target)) return;
    e.stopPropagation();
    handler();
  }

  node.addEventListener("pointerup", onPointerUp);
  node.addEventListener("dblclick", onDblClick);
  return {
    update(next) {
      handler = next;
    },
    destroy() {
      node.removeEventListener("pointerup", onPointerUp);
      node.removeEventListener("dblclick", onDblClick);
    },
  };
};

/**
 * Blokuje przewijanie strony palcem, dopóki `active()` zwraca true (np. podczas przeciągania).
 * Nasłuch musi być nie-pasywny, inaczej preventDefault jest ignorowane.
 */
export function blockTouchScroll(active: () => boolean): () => void {
  const handler = (e: TouchEvent) => {
    if (active()) e.preventDefault();
  };
  document.addEventListener("touchmove", handler, { passive: false });
  return () => document.removeEventListener("touchmove", handler);
}
