import { dropSound, liftSound, unlockSound } from "./sound";
import { haptic } from "../platform/haptics";
import { motion } from "./motion";
import { reo } from "./reo.svelte";

/**
 * Zmiana kolejności przeciąganiem: kopia jedzie za wskaźnikiem, elementy stoją w miejscu,
 * a linia pokazuje, gdzie trafi przeciągany (jak przy zadaniach). Używane dla list w pasku bocznym,
 * nagłówków sekcji i kolumn tablicy. Myszą start po przesunięciu o kilka pikseli,
 * palcem po przytrzymaniu (wcześniejszy ruch to zwykłe przewijanie).
 */

/** Zapamiętuje położenia, zmienia stan i animuje elementy, które się przesunęły. */
function flip(selector: string, keyAttr: string, mutate: () => void): void {
  const before = new Map<string, DOMRect>();
  document.querySelectorAll<HTMLElement>(selector).forEach((el) => before.set(el.getAttribute(keyAttr) ?? "", el.getBoundingClientRect()));
  mutate();
  requestAnimationFrame(() =>
    document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      const k = el.getAttribute(keyAttr) ?? "";
      const b = before.get(k);
      if (!b || !el.animate) return;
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
  kind: "lists" | "sections";
  key: string;
  axis: "x" | "y";
  /** Przeciągany element. */
  el: HTMLElement;
  /** Selektor wszystkich elementów tej grupy i atrybut z ich kluczem. */
  selector: string;
  attr: string;
  /** Przytrzymanie w ms przed podniesieniem (palec); 0 = od razu po ruchu (mysz). */
  hold: number;
  /** Aktualna kolejność kluczy; elementy spoza niej („Bez sekcji”, Inbox) zostają na swoich miejscach. */
  keys: () => string[];
  /** DND-12: upuszczenie na liście w pasku bocznym; `ownList` = lista, na której element już jest. */
  dropOnList?: (list: string) => void;
  ownList?: string;
  commit: (order: string[]) => void;
  /** Przytrzymanie bez ruchu i puszczenie (np. zmiana nazwy na iPhonie). */
  onHoldRelease?: () => void;
}

/** Szerokość kopii sekcji: sam nagłówek, żeby nie zasłaniał listy. */
const HEAD_W = 240;

/** Kolejność po wstawieniu `key` w odstęp nr `gap` (0 = przed pierwszym); null, gdy nic się nie zmienia. */
export function reordered(keys: string[], key: string, gap: number): string[] | null {
  const at = keys.indexOf(key);
  if (at < 0 || gap === at || gap === at + 1) return null;
  const out = keys.filter((k) => k !== key);
  out.splice(gap > at ? gap - 1 : gap, 0, key);
  return out;
}

let justDragged = false;
/** Kliknięcie zaraz po upuszczeniu nie otwiera elementu. */
export const wasDragged = () => justDragged;

export function reorderDown(e: PointerEvent, o: ReorderOptions): void {
  if (e.button) return;
  unlockSound();
  const X = o.axis === "x";
  const r = o.el.getBoundingClientRect();
  const head = o.kind === "sections";
  // Kopia listy odrywa się w miejscu chwytu; kopia sekcji to jej nagłówek pod wskaźnikiem.
  const grip = { x: head ? Math.min(e.clientX - r.left, HEAD_W / 2) : e.clientX - r.left, y: head ? Math.min(e.clientY - r.top, 20) : e.clientY - r.top };
  const d = { sx: e.clientX, sy: e.clientY, started: false, armed: !o.hold, list: null as string | null, order: null as string[] | null };
  const lift = (x: number, y: number, side = false) => {
    reo.kind = o.kind;
    reo.key = o.key;
    // Nad paskiem bocznym kopia jest obok wskaźnika, żeby nie zasłaniała list.
    reo.ghost = { x: side ? x + 12 : x - grip.x, y: side ? y + 12 : y - grip.y, w: head ? HEAD_W : r.width };
  };
  const box = scrollParent(o.el, o.axis);
  const timer = o.hold
    ? window.setTimeout(() => {
        d.armed = true;
        haptic();
        liftSound();
        lift(d.sx, d.sy);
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
      (document.activeElement as HTMLElement | null)?.blur?.();
      document.body.style.cursor = "grabbing";
    }
    ev.preventDefault();
    window.getSelection()?.removeAllRanges();
    const p = X ? ev.clientX : ev.clientY;
    const under = o.dropOnList ? document.elementFromPoint(ev.clientX, ev.clientY) : null;
    const side = !!under?.closest(".side");
    lift(ev.clientX, ev.clientY, side);
    d.order = d.list = reo.mark = reo.list = null;
    if (side) {
      d.list = under?.closest<HTMLElement>("[data-list]")?.dataset.list ?? null;
      reo.list = d.list === o.ownList ? null : d.list;
      return;
    }
    edgeScroll(box, o.axis, p);
    // Odstęp najbliżej wskaźnika: tyle elementów ma środek przed nim.
    const keys = o.keys();
    const items = [...document.querySelectorAll<HTMLElement>(o.selector)].filter((el) => keys.includes(el.getAttribute(o.attr) ?? ""));
    const rects = items.map((el) => el.getBoundingClientRect());
    const gap = rects.filter((c) => (X ? c.left + c.width / 2 : c.top + c.height / 2) <= p).length;
    d.order = reordered(items.map((el) => el.getAttribute(o.attr) ?? ""), o.key, gap);
    if (!d.order) return;
    const a = rects[gap - 1];
    const b = rects[gap];
    const near = (b ?? a)!;
    if (X) {
      const x = a && b ? (a.right + b.left) / 2 : b ? b.left - 8 : a!.right + 8;
      reo.mark = { kind: "vline", x, y: near.top, w: 0, h: Math.max(a?.height ?? 0, b?.height ?? 0) };
    } else {
      const y = a && b ? (a.bottom + b.top) / 2 : b ? b.top : a!.bottom;
      const c = (items[gap] ?? items[gap - 1])!.querySelector("h2")?.getBoundingClientRect() ?? near; // linia ma szerokość treści, nie ramki sekcji
      reo.mark = { kind: "line", x: c.left, y, w: c.width, h: 0 };
    }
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
        reo.clear();
        o.onHoldRelease?.();
      } else if (d.armed && o.hold) reo.clear();
      return;
    }
    justDragged = true;
    if (ev) setTimeout(() => (justDragged = false), 0);
    const order = d.order;
    reo.clear();
    if (ev?.type === "pointerup" && d.list && o.dropOnList) {
      dropSound();
      o.dropOnList(d.list);
    } else if (ev?.type === "pointerup" && order) {
      dropSound();
      flip(o.selector, o.attr, () => o.commit(order)); // elementy dojeżdżają na nowe miejsca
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
