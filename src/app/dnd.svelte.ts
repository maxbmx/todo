import { flip } from "./reorder";
import { store, type DropTarget } from "./store.svelte";

/**
 * Przeciąganie zadań: karta odrywa się w miejscu chwytu, w miejscu docelowym
 * robi się przerwa wielkości karty, kolumna i lista w pasku bocznym podświetlają się.
 * Działa myszą i palcem (Pointer Events), bez HTML5 drag & drop.
 * Palcem (iPhone): kartę podnosi przytrzymanie (jak w iOS), zwykłe przesunięcie przewija tablicę.
 * Przy krawędzi tablicy lub ekranu widok sam się przewija.
 */
const HOLD_MS = 400; // token dur-hold
class Dnd {
  drag = $state<{ id: string; x: number; y: number; w: number; h: number; ox: number; oy: number } | null>(null);
  target = $state<DropTarget>({ before: null, drop: null, list: null });
  private pending: { id: string; sx: number; sy: number; ox: number; oy: number; w: number; h: number; touch: boolean; armed: boolean } | null = null;
  private hold = 0;
  private auto = 0;
  private last = { x: 0, y: 0 };
  justDropped = false;

  constructor() {
    if (typeof document !== "undefined") {
      // Gdy karta jest podniesiona palcem, przeglądarka nie może przewijać strony.
      document.addEventListener("touchmove", (e) => { if (this.drag || this.pending?.armed) e.preventDefault(); }, { passive: false });
    }
  }

  down(id: string, e: PointerEvent): void {
    if (e.button) return;
    const el = e.target as HTMLElement;
    if (el.closest("input, textarea, .check, [data-nodrag]")) return;
    const card = e.currentTarget as HTMLElement;
    const r = card.getBoundingClientRect();
    const touch = e.pointerType === "touch";
    this.pending = { id, sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, w: r.width, h: r.height, touch, armed: !touch };
    clearTimeout(this.hold);
    if (touch) {
      this.hold = window.setTimeout(() => {
        const p = this.pending;
        if (!p || p.id !== id) return;
        p.armed = true;
        navigator.vibrate?.(10);
        this.lift(p.sx, p.sy);
      }, HOLD_MS);
    }
  }

  private lift(x: number, y: number): void {
    const p = this.pending;
    if (!p) return;
    if (!this.drag) document.body.style.cursor = "grabbing";
    const first = !this.drag;
    this.drag = { id: p.id, x: x - p.ox, y: y - p.oy, w: p.w, h: p.h, ox: p.ox, oy: p.oy };
    this.last = { x, y };
    this.retarget(this.hit(x, y), first);
    this.scroll();
  }

  /** Przewija tablicę/stronę, gdy przeciągana karta jest przy krawędzi. */
  private scroll(): void {
    if (this.auto) return;
    const step = () => {
      this.auto = 0;
      if (!this.drag) return;
      const { x, y } = this.last;
      let moved = false;
      const board = document.querySelector<HTMLElement>(".board");
      if (board) {
        const r = board.getBoundingClientRect();
        const edge = Math.min(56, r.width / 6);
        if (y > r.top && y < r.bottom && board.scrollWidth > board.clientWidth) {
          if (x < r.left + edge && board.scrollLeft > 0) { board.scrollLeft -= 10; moved = true; }
          else if (x > r.right - edge && board.scrollLeft < board.scrollWidth - board.clientWidth) { board.scrollLeft += 10; moved = true; }
        }
      }
      const main = document.querySelector<HTMLElement>("main");
      const sc = main && main.scrollHeight > main.clientHeight + 1 && getComputedStyle(main).overflowY !== "visible" ? main : (document.scrollingElement as HTMLElement);
      const vh = window.innerHeight;
      if (y < 70 && sc.scrollTop > 0) { sc.scrollTop -= 8; moved = true; }
      else if (y > vh - 70 && sc.scrollTop < sc.scrollHeight - sc.clientHeight) { sc.scrollTop += 8; moved = true; }
      if (moved) this.retarget(this.hit(x, y), false);
      this.auto = requestAnimationFrame(step);
    };
    this.auto = requestAnimationFrame(step);
  }

  move(e: PointerEvent): void {
    const p = this.pending;
    if (!p) return;
    if (p.touch && !p.armed) {
      // palec ruszył się przed przytrzymaniem – to przewijanie, nie przeciąganie
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) this.cancel();
      return;
    }
    if (!this.drag && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 6) return;
    this.lift(e.clientX, e.clientY);
    e.preventDefault();
  }

  async up(): Promise<void> {
    const d = this.drag;
    clearTimeout(this.hold);
    cancelAnimationFrame(this.auto);
    this.auto = 0;
    this.pending = null;
    document.body.style.cursor = "";
    if (!d) return;
    this.justDropped = true;
    setTimeout(() => (this.justDropped = false), 0);
    const target = this.target;
    this.drag = null;
    this.target = { before: null, drop: null, list: null };
    await store.move(d.id, target);
  }

  cancel(): void {
    clearTimeout(this.hold);
    cancelAnimationFrame(this.auto);
    this.auto = 0;
    this.pending = null;
    this.drag = null;
    document.body.style.cursor = "";
  }

  /** Nowe miejsce upuszczenia: karty płynnie robią miejsce (FLIP). */
  private retarget(next: DropTarget, first: boolean): void {
    const was = this.target;
    if (!first && next.before === was.before && next.drop === was.drop && next.list === was.list) return;
    if (first) this.target = next;
    else flip("[data-tid]:not([data-slot])", "data-tid", this.drag?.id ?? null, () => (this.target = next));
  }

  /**
   * Gdzie upuścić (jak w Trello): lista w pasku bocznym, a poza nią grupa pod wskaźnikiem.
   * Na tablicy kolumnę wybiera położenie poziome – także pod kartami i w odstępach między kolumnami.
   * Miejsce: przed pierwszą kartą, której środek jest poniżej wskaźnika.
   */
  private hit(x: number, y: number): DropTarget {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const list = el?.closest<HTMLElement>("[data-list]");
    if (list) return { before: null, drop: null, list: list.dataset.list ?? null };
    let group = el?.closest<HTMLElement>("[data-drop]") ?? null;
    if (!group && document.querySelector(".board")) {
      let best: HTMLElement | null = null;
      let bd = Infinity;
      document.querySelectorAll<HTMLElement>(".board [data-drop]").forEach((c) => {
        const r = c.getBoundingClientRect();
        if (y < r.top - 40) return;
        const d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
        if (d < bd) { bd = d; best = c; }
      });
      if (best && bd <= 24) group = best;
    }
    if (!group) return { before: null, drop: null, list: null };
    const cards = [...group.querySelectorAll<HTMLElement>("[data-tid]:not([data-slot])")].filter((c) => c.dataset.tid !== this.drag?.id && c.dataset.dragged !== "true");
    const next = cards.find((c) => {
      const r = c.getBoundingClientRect();
      return y < r.top + r.height / 2;
    });
    return { before: next?.dataset.tid ?? null, drop: group.dataset.drop ?? null, list: null };
  }

  /** Grupa jest celem (podświetlenie), gdy kursor jest nad nią i to nie jest pasek boczny. */
  isOver(key: string): boolean {
    return !!this.drag && !this.target.list && this.target.drop === key && !key.startsWith("non") && key !== "late" && key !== "plain";
  }

  slotBefore(id: string): boolean {
    return !!this.drag && !this.target.list && this.target.before === id && this.drag.id !== id;
  }

  slotEnd(key: string, ids: string[]): boolean {
    return this.isOver(key) && (!this.target.before || !ids.includes(this.target.before));
  }
}

export const dnd = new Dnd();
