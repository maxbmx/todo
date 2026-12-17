import { store, type DropTarget } from "./store.svelte";

/**
 * Przeciąganie zadań: karta odrywa się w miejscu chwytu, w miejscu docelowym
 * robi się przerwa wielkości karty, kolumna i lista w pasku bocznym podświetlają się.
 * Działa myszą i palcem (Pointer Events), bez HTML5 drag & drop.
 */
class Dnd {
  drag = $state<{ id: string; x: number; y: number; w: number; h: number; ox: number; oy: number } | null>(null);
  target = $state<DropTarget>({ before: null, drop: null, list: null });
  private pending: { id: string; sx: number; sy: number; ox: number; oy: number; w: number; h: number } | null = null;
  justDropped = false;

  down(id: string, e: PointerEvent): void {
    if (e.button) return;
    const el = e.target as HTMLElement;
    if (el.closest("input, textarea, .check, [data-nodrag]")) return;
    const card = e.currentTarget as HTMLElement;
    const r = card.getBoundingClientRect();
    this.pending = { id, sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, w: r.width, h: r.height };
  }

  move(e: PointerEvent): void {
    const p = this.pending;
    if (!p) return;
    if (!this.drag && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 6) return;
    if (!this.drag) document.body.style.cursor = "grabbing";
    this.drag = { id: p.id, x: e.clientX - p.ox, y: e.clientY - p.oy, w: p.w, h: p.h, ox: p.ox, oy: p.oy };
    this.target = this.hit(e.clientX, e.clientY);
    e.preventDefault();
  }

  async up(): Promise<void> {
    const d = this.drag;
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
    this.pending = null;
    this.drag = null;
    document.body.style.cursor = "";
  }

  /** Gdzie upuścić: przed którą kartą (po połowie jej wysokości), w której grupie albo na której liście. */
  private hit(x: number, y: number): DropTarget {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    if (!el) return { before: null, drop: null, list: null };
    const card = el.closest<HTMLElement>("[data-tid]");
    const group = el.closest<HTMLElement>("[data-drop]");
    const list = el.closest<HTMLElement>("[data-list]");
    let before = card?.dataset.tid ?? null;
    if (card && group && card.dataset.slot === undefined) {
      const r = card.getBoundingClientRect();
      if (y > r.top + r.height / 2) {
        const cards = [...group.querySelectorAll<HTMLElement>("[data-tid]:not([data-slot])")];
        before = cards[cards.indexOf(card) + 1]?.dataset.tid ?? null;
      }
    }
    return { before, drop: group?.dataset.drop ?? null, list: list?.dataset.list ?? null };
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
