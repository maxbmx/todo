import { dropSound, liftSound, unlockSound } from "./sound";
import { haptic } from "../platform/haptics";
import { motion } from "./motion";
/**
 * Zmiana kolejności przeciąganiem: przeciągany element jedzie za wskaźnikiem,
 * a pozostałe płynnie się rozsuwają (animacja FLIP). Używane dla list w pasku bocznym,
 * nagłówków sekcji i kolumn tablicy. Myszą start po przesunięciu o kilka pikseli,
 * palcem po przytrzymaniu (wcześniejszy ruch to zwykłe przewijanie).
 */

/** Zapamiętuje położenia, zmienia stan i animuje elementy, które się przesunęły. */
export function flip(selector: string, keyAttr: string, skip: string | null, mutate: () => void): void {
  const before = new Map<string, DOMRect>();
  document.querySelectorAll<HTMLElement>(selector).forEach((el) => before.set(el.getAttribute(keyAttr) ?? "", el.getBoundingClientRect()));
  mutate();
  requestAnimationFrame(() =>
    document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      const k = el.getAttribute(keyAttr) ?? "";
      const b = before.get(k);
      if (k === skip || !b || !el.animate) return;
      const a = el.getBoundingClientRect();
      const dx = b.left - a.left;
      const dy = b.top - a.top;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: motion().ms, easing: motion().ease });
      }
    }),
  );
}

export function scrollParent(el: HTMLElement | null, axis: "x" | "y"): HTMLElement | null {
  for (let p = el?.parentElement ?? null; p; p = p.parentElement) {
    const cs = getComputedStyle(p);
    const ov = axis === "x" ? cs.overflowX : cs.overflowY;
    const more = axis === "x" ? p.scrollWidth > p.clientWidth : p.scrollHeight > p.clientHeight;
    if ((ov === "auto" || ov === "scroll") && more) return p;
  }
  return axis === "y" ? (document.scrollingElement as HTMLElement | null) : null;
}

/** Przy krawędzi przewija pojemnik w stronę przeciągania (im bliżej krawędzi, tym szybciej). */
export function edgeScroll(box: HTMLElement | null, axis: "x" | "y", p: number): void {
  if (!box) return;
  const r = box === document.scrollingElement ? { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight } : box.getBoundingClientRect();
  const lo = axis === "x" ? r.left : r.top;
  const hi = axis === "x" ? r.right : r.bottom;
  const k = axis === "x" ? "scrollLeft" : "scrollTop";
  if (p > hi - 48) box[k] += Math.ceil((p - (hi - 48)) / 3);
  else if (p < lo + 48) box[k] -= Math.ceil((lo + 48 - p) / 3);
}

export interface ReorderOptions {
  key: string;
  axis: "x" | "y";
  /** Przeciągany element. */
  el: HTMLElement;
  /** Selektor wszystkich elementów tej grupy i atrybut z ich kluczem. */
  selector: string;
  attr: string;
  /** Przytrzymanie w ms przed podniesieniem (palec); 0 = od razu po ruchu (mysz). */
  hold: number;
  /** Element wychodzi na warstwę position: fixed, a w układzie zastępuje go puste miejsce z tym samym atrybutem; `offset` to wtedy położenie na ekranie. */
  fixed?: boolean;
  /** Aktualna kolejność kluczy. */
  keys: () => string[];
  /** Pokazuje kolejność w trakcie i przesunięcie elementu (px) względem jego miejsca. */
  apply: (order: string[] | null, offset: number) => void;
  /** Wskaźnik nad paskiem bocznym (DND-12): lista pod nim (null = puste miejsce paska); `at` = null, gdy wraca nad widok. */
  overSide?: (at: { x: number; y: number } | null, list: string | null) => void;
  /** Upuszczenie na liście w pasku bocznym. */
  dropOnList?: (list: string) => void;
  commit: (order: string[]) => void;
  /** Przytrzymanie bez ruchu i puszczenie (np. zmiana nazwy na iPhonie). */
  onHoldRelease?: () => void;
  onLift?: () => void;
}

let justDragged = false;
/** Kliknięcie zaraz po upuszczeniu nie otwiera elementu. */
export const wasDragged = () => justDragged;

export function reorderDown(e: PointerEvent, o: ReorderOptions): void {
  if (e.button) return;
  unlockSound();
  const X = o.axis === "x";
  const r = o.el.getBoundingClientRect();
  const d = { sx: e.clientX, sy: e.clientY, off: X ? e.clientX - r.left : e.clientY - r.top, started: false, armed: !o.hold, last: 0, ended: false, side: false, list: null as string | null, order: null as string[] | null };
  const box = scrollParent(o.el, o.axis);
  const timer = o.hold
    ? window.setTimeout(() => {
        d.armed = true;
        haptic();
        liftSound();
        o.onLift?.();
      }, o.hold)
    : 0;
  let cancelled = false;
  const noScroll = (ev: TouchEvent) => {
    if (d.armed && ev.cancelable) ev.preventDefault();
    // iOS Safari: po przytrzymaniu przychodzi pointercancel – dalej prowadzi dotyk.
    const t = ev.touches[0];
    if (cancelled && t) move({ clientX: t.clientX, clientY: t.clientY, preventDefault() {} } as PointerEvent);
  };
  const touchEnd = () => { if (cancelled) end(new Event("pointerup")); };
  const items = () => [...document.querySelectorAll<HTMLElement>(o.selector)].map((el) => ({ el, k: el.getAttribute(o.attr) ?? "" }));

  const move = (ev: PointerEvent) => {
    if (!d.armed) {
      if (Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) > 8) end(null);
      return;
    }
    if (!d.started) {
      if (!o.hold && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < 6) return;
      d.started = true;
      if (!o.hold) liftSound();
      if (!o.hold && o.fixed) o.onLift?.();
      (document.activeElement as HTMLElement | null)?.blur?.();
      document.body.style.cursor = "grabbing";
    }
    ev.preventDefault();
    window.getSelection()?.removeAllRanges();
    const p = X ? ev.clientX : ev.clientY;
    if (o.overSide) {
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      const side = !!el?.closest(".side");
      if (side) {
        // Nad paskiem bocznym kolejność sekcji wraca do zwykłej, a widok się nie przewija.
        d.side = true;
        d.list = el?.closest<HTMLElement>("[data-list]")?.dataset.list ?? null;
        if (d.order) {
          d.order = null;
          flip(o.selector, o.attr, o.key, () => o.apply(o.keys(), d.last));
        }
        return o.overSide({ x: ev.clientX, y: ev.clientY }, d.list);
      }
      if (d.side) {
        d.side = false;
        d.list = null;
        o.overSide(null, null);
      }
    }
    edgeScroll(box, o.axis, p);
    const cur = d.order ?? o.keys();
    const all = items().filter((c) => cur.includes(c.k));
    const self = all.find((c) => c.k === o.key);
    const sr = self?.el.getBoundingClientRect();
    const mid = p - d.off + (sr ? (X ? sr.width : sr.height) / 2 : 0);
    const others = all.filter((c) => c.k !== o.key);
    let idx = others.findIndex((c) => {
      const rr = c.el.getBoundingClientRect();
      return mid < (X ? rr.left + rr.width / 2 : rr.top + rr.height / 2);
    });
    if (idx < 0) idx = others.length;
    const order = others.map((c) => c.k);
    order.splice(idx, 0, o.key);
    if (o.fixed) {
      d.last = p - d.off;
      if (order.some((v, i) => v !== cur[i])) {
        d.order = order;
        flip(o.selector, o.attr, o.key, () => o.apply(order, d.last));
      } else o.apply(cur, d.last);
      return;
    }
    const natural = sr ? (X ? sr.left : sr.top) - d.last : 0;
    if (order.length === cur.length && order.every((v, i) => v === cur[i])) {
      d.last = p - d.off - natural;
      return o.apply(cur, d.last);
    }
    d.order = order;
    flip(o.selector, o.attr, o.key, () => o.apply(order, d.last));
    // Po przestawieniu element stoi w nowym miejscu: przesunięcie liczymy od niego, zanim ekran się odświeży.
    requestAnimationFrame(() => {
      if (d.ended) return; // puszczone albo Esc, zanim ekran się odświeżył
      const el = items().find((c) => c.k === o.key)?.el;
      if (!el) return;
      const nr = el.getBoundingClientRect();
      d.last = p - d.off - ((X ? nr.left : nr.top) - d.last);
      o.apply(order, d.last);
    });
  };

  /** Esc: wszystko wraca na miejsce, nic się nie zapisuje; puszczenie przycisku po Esc nie jest kliknięciem. */
  function esc(ev: KeyboardEvent) {
    if (ev.key !== "Escape" || !(d.started || (o.hold && d.armed))) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    d.order = null;
    d.list = null;
    d.started = true;
    end(null);
    justDragged = true;
    const free = () => setTimeout(() => (justDragged = false), 0);
    window.addEventListener("pointerup", free, { once: true });
  }

  function end(ev: PointerEvent | Event | null) {
    if (ev?.type === "pointercancel" && o.hold && d.armed && !cancelled) {
      cancelled = true;
      return;
    }
    d.ended = true;
    clearTimeout(timer);
    window.removeEventListener("touchend", touchEnd);
    window.removeEventListener("touchcancel", touchEnd);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    window.removeEventListener("blur", end);
    window.removeEventListener("keydown", esc, true);
    window.removeEventListener("touchmove", noScroll);
    document.body.style.cursor = "";
    if (!d.started) {
      if (d.armed && o.hold && ev?.type === "pointerup") {
        justDragged = true;
        setTimeout(() => (justDragged = false), 0);
        o.apply(null, 0);
        o.onHoldRelease?.();
      } else if (d.armed && o.hold) o.apply(null, 0);
      return;
    }
    justDragged = true;
    if (ev) setTimeout(() => (justDragged = false), 0);
    const order = d.order;
    o.apply(null, 0);
    if (ev?.type === "pointerup" && d.list && o.dropOnList) {
      dropSound();
      o.dropOnList(d.list);
    } else if (ev?.type !== "pointercancel" && order) {
      dropSound();
      o.commit(order);
    }
  }

  window.addEventListener("touchmove", noScroll, { passive: false });
  window.addEventListener("touchend", touchEnd);
  window.addEventListener("touchcancel", touchEnd);
  window.addEventListener("pointermove", move, { passive: false });
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
  window.addEventListener("blur", end);
  window.addEventListener("keydown", esc, true);
}
