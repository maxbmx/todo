import { tick } from "svelte";
import { haptic } from "../platform/haptics";
import { motion } from "./motion";
import { dropSound, liftSound, unlockSound } from "./sound";
import { store, type DropTarget } from "./store.svelte";

/**
 * Przeciąganie zadań: kopia jedzie za wskaźnikiem, a lista stoi w miejscu. Linia pokazuje miejsce
 * między zadaniami, ramka – zadanie, pod które trafi przeciągane, pustą sekcję albo listę w pasku bocznym.
 * Działa myszą i palcem (Pointer Events), bez HTML5 drag & drop.
 * Palcem (iPhone): kartę podnosi przytrzymanie (jak w iOS), zwykłe przesunięcie przewija tablicę.
 * Przy krawędzi tablicy lub ekranu widok sam się przewija.
 */
const HOLD_MS = 400; // token dur-hold
/** Górny i dolny pas zadania, w którym upuszczenie znaczy „przed / za”; środek znaczy „do środka”. */
const edgeOf = (h: number) => Math.min(12, h / 4);
/** Tekst zadania zaczyna się za kółkiem: na prawo od kółka podzadania upuszczenie pod ostatnim podzadaniem dodaje podzadanie. */
const CIRCLE = 24;
/** Co widać w miejscu upuszczenia (S-08): linia między zadaniami, listami i sekcjami (pionowa między kolumnami) albo ramka wokół zadania lub pustej sekcji. */
export type Mark = { kind: "line" | "vline" | "frame"; x: number; y: number; w: number; h: number };
class Dnd {
  drag = $state<{ id: string; /** Przeciągane zadania: chwycone albo cała zaznaczona grupa (DND-13). */ ids: string[]; x: number; y: number; w: number; h: number; ox: number; oy: number } | null>(null);
  target = $state<DropTarget>({ before: null, drop: null, list: null });
  mark = $state.raw<Mark | null>(null);
  private pending: { id: string; sx: number; sy: number; ox: number; oy: number; w: number; h: number; touch: boolean; armed: boolean; vertical?: boolean } | null = null;
  private hold = 0;
  private auto = 0;
  private last = { x: 0, y: 0 };
  justDropped = false;
  /** Upuszczenie w miejscu na liście/tablicy: zadanie samo „wjeżdża” na nowe miejsce (bez zanikającej kopii). */
  landing = false;

  constructor() {
    if (typeof document !== "undefined") {
      // Gdy karta jest podniesiona palcem, przeglądarka nie może przewijać strony.
      document.addEventListener("touchmove", (e) => {
        if (!(this.drag || this.pending?.armed)) return;
        if (e.cancelable) e.preventDefault();
        // iOS Safari potrafi przerwać zdarzenia wskaźnika (pointercancel) po przytrzymaniu – dotyk prowadzi przeciąganie dalej.
        const t = e.touches[0];
        if (t && this.pending?.touch) this.move({ clientX: t.clientX, clientY: t.clientY, preventDefault() {} } as PointerEvent);
      }, { passive: false });
      const end = () => { if (this.drag && this.pending?.touch) void this.up(); };
      document.addEventListener("touchend", end);
      document.addEventListener("touchcancel", end);
      // Przewinięcie kółkiem w trakcie przeciągania: pod nieruchomym wskaźnikiem jest już co innego.
      document.addEventListener("scroll", () => this.drag && this.retarget(), { capture: true, passive: true });
      // przytrzymanie nie otwiera menu systemowego
      document.addEventListener("contextmenu", (e) => { if (this.pending || this.drag) e.preventDefault(); });
    }
  }

  /** hold: start dopiero po przytrzymaniu także myszą (wiersz na telefonie, gdzie ruch w bok to przesunięcie). */
  down(id: string, e: PointerEvent, hold = false): void {
    if (e.button) return;
    unlockSound();
    const el = e.target as HTMLElement;
    if (el.closest("input, textarea, .check, [data-nodrag]")) return;
    const card = e.currentTarget as HTMLElement;
    const r = (card.closest("[data-block]") ?? card).getBoundingClientRect(); // zadanie razem z podzadaniami
    // Palec: start po przytrzymaniu. Mysz na wierszu telefonu (hold): ruch w pionie od razu przeciąga, w bok to przesunięcie.
    const touch = e.pointerType === "touch";
    this.pending = { id, sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, w: r.width, h: r.height, touch, armed: !touch, vertical: hold && !touch };
    clearTimeout(this.hold);
    if (touch) {
      this.hold = window.setTimeout(() => {
        const p = this.pending;
        if (!p || p.id !== id) return;
        p.armed = true;
        haptic();
        this.lift(p.sx, p.sy);
      }, HOLD_MS);
    }
  }

  private lift(x: number, y: number): void {
    const p = this.pending;
    if (!p) return;
    if (!this.drag) {
      document.body.style.cursor = "grabbing";
      liftSound();
    }
    const first = !this.drag;
    if (first) {
      this.binReady = false;
      if (store.groupSize && !store.isSelected(p.id)) store.selected = p.id; // chwycone spoza grupy jedzie samo
    }
    this.drag = { id: p.id, ids: this.drag?.ids ?? store.groupOf(p.id), x: x - p.ox, y: y - p.oy, w: p.w, h: p.h, ox: p.ox, oy: p.oy };
    this.last = { x, y };
    this.retarget();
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
      if (this.target.trash) return void (this.auto = requestAnimationFrame(step)); // nad koszem nic się nie przewija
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
      if (moved) this.retarget();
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
    if (!this.drag && p.vertical && Math.abs(e.clientX - p.sx) > Math.abs(e.clientY - p.sy)) return this.cancel();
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
    const slot = this.mark; // miejsce upuszczenia; zapamiętane przed zmianą
    const from = { x: d.x, y: d.y };
    const title = store.task(d.id)?.ref.task.text ?? "";
    const before = slot ? rowRects(d.ids) : null;
    this.landing = !!slot;
    this.drag = null;
    this.mark = null;
    this.target = { before: null, drop: null, list: null };
    // Plik zmienia się od razu, zapis na dysk trwa w tle – lądowanie startuje bez czekania na zapis.
    if (target.drop || target.list || target.trash) dropSound();
    const saving = d.ids.length > 1 ? store.moveGroup(d.ids, target) : target.trash ? store.askRemove(d.id) : store.move(d.id, target);
    if (slot) await land(slot.y, from, target.drop, title);
    if (before) shift(before);
    this.landing = false;
    await saving;
  }

  /** pointercancel: przy przeciąganiu palcem ignorowane – kończy je touchend (iOS wysyła pointercancel po przytrzymaniu). */
  pointerCancel(): void {
    if (this.drag && this.pending?.touch) return;
    this.cancel();
  }

  cancel(): void {
    clearTimeout(this.hold);
    cancelAnimationFrame(this.auto);
    this.auto = 0;
    this.pending = null;
    this.drag = null;
    this.mark = null;
    document.body.style.cursor = "";
  }

  /** Liczy miejsce upuszczenia pod wskaźnikiem. Lista stoi w miejscu: zmienia się tylko linia albo ramka. */
  private retarget(): void {
    this.mark = null;
    const next = this.hit(this.last.x, this.last.y);
    const was = this.target;
    if (next.before !== was.before || next.drop !== was.drop || next.list !== was.list || !next.trash !== !was.trash) this.target = next;
  }

  /**
   * Gdzie upuścić: lista w pasku bocznym, a poza nią grupa pod wskaźnikiem.
   * Na tablicy kolumnę wybiera położenie poziome – także pod kartami i w odstępach między kolumnami.
   * Miejsce w grupie: `place`.
   */
  private hit(x: number, y: number): DropTarget {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    if (this.overBin(x, y)) return { before: null, drop: null, list: null, trash: true };
    const list = el?.closest<HTMLElement>("[data-list]");
    if (list) return { before: null, drop: null, list: list.dataset.list ?? null };
    let group = el?.closest<HTMLElement>("[data-drop]:not([data-drop^='sub:'])") ?? null;
    if (!group && document.querySelector(".board")) {
      let best: HTMLElement | null = null;
      let bd = Infinity;
      document.querySelectorAll<HTMLElement>(".board [data-drop]:not([data-drop^='sub:'])").forEach((c) => {
        const r = c.getBoundingClientRect();
        if (y < r.top - 40) return;
        const d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
        if (d < bd) { bd = d; best = c; }
      });
      if (best && bd <= 24) group = best;
    }
    if (!group && el?.closest("main") && !document.querySelector(".board")) {
      // Widok listy: pod ostatnim zadaniem, między sekcjami albo nad pierwszą – najbliższa grupa w pionie.
      let best: HTMLElement | null = null;
      let bd = Infinity;
      document.querySelectorAll<HTMLElement>("main [data-drop]:not([data-drop^='sub:'])").forEach((g) => {
        const r = g.getBoundingClientRect();
        const d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
        if (d < bd) { bd = d; best = g; }
      });
      group = best;
    }
    if (!group) return { before: null, drop: null, list: null };
    return this.place(group, x, y);
  }

  /**
   * DND-11: miejsce zależy tylko od tego, co jest pod wskaźnikiem. Środek zadania = do środka (podzadanie),
   * krawędź = między zadaniami, podzadania = między podzadaniami. Pod ostatnim podzadaniem decyduje strona:
   * na lewo od jego tekstu – zwykłe zadanie za całym blokiem, dalej w prawo – ostatnie podzadanie.
   */
  private place(group: HTMLElement, x: number, y: number): DropTarget {
    const d = this.drag;
    const own = store.task(d?.id ?? null);
    const nowhere: DropTarget = { before: null, drop: null, list: null };
    if (!d || !own) return nowhere;
    const drop = group.dataset.drop ?? null;
    const id = (e: HTMLElement | undefined) => e?.querySelector<HTMLElement>("[data-tid]")?.dataset.tid ?? "";
    const rect = (e: Element) => e.getBoundingClientRect();
    const blocks = [...group.querySelectorAll<HTMLElement>("[data-block]")].filter((b) => !b.parentElement?.closest("[data-block]"));
    if (!blocks.length) {
      const g = rect(group);
      this.mark = { kind: "frame", x: g.left, y: g.top, w: g.width, h: g.height };
      return { before: null, drop, list: null };
    }
    /** Przed i-tym zadaniem grupy (i = liczba zadań: na końcu); pierwsze nieprzenoszone od tego miejsca. */
    const between = (i: number): DropTarget => {
      const a = blocks[i - 1] && rect(blocks[i - 1]!);
      const b = blocks[i] && rect(blocks[i]!);
      const at = a && b ? (a.bottom + b.top) / 2 : b ? b.top : (a?.bottom ?? 0);
      const box = (b ?? a)!;
      this.mark = { kind: "line", x: box.left, y: at, w: box.width, h: 0 };
      return { before: blocks.slice(i).map(id).find((t) => !d.ids.includes(t)) ?? null, drop, list: null };
    };
    const i = blocks.filter((b) => rect(b).top <= y).length - 1;
    if (i < 0) return between(0);
    const block = blocks[i]!;
    const parent = store.task(id(block));
    const row = rect(block.querySelector("[data-tid]")!);
    const all = rect(block);
    const edge = edgeOf(row.height);
    if (d.ids.includes(id(block))) return y > all.bottom ? between(i + 1) : nowhere; // nad sobą nic się nie zmienia
    if (y < row.top + edge) return between(i);
    // Otwarte zadanie nie wchodzi pod wykonane, bo zniknęłoby razem z nim. W wyszukiwaniu nie ma podzadań pod zadaniem.
    const open = !!parent && !parent.deleted && store.isList && (!parent.done || own.done || own.parent === parent.id);
    const key = `sub:${parent?.id ?? ""}`;
    if (y <= row.bottom - edge) {
      if (!open) return between(y < row.top + row.height / 2 ? i : i + 1);
      const out = block.classList.contains("card") ? 0 : 8;
      this.mark = { kind: "frame", x: all.left - out, y: all.top, w: all.width + 2 * out, h: all.height };
      return { before: null, drop: key, list: null };
    }
    const subs = [...block.querySelectorAll<HTMLElement>("[data-block]")];
    const lastSub = subs[subs.length - 1];
    if (!open || !lastSub) return between(i + 1);
    const n = subs.filter((s) => rect(s).top + rect(s).height / 2 <= y).length;
    const end = rect(lastSub);
    if (n === subs.length && (y > end.bottom + (all.bottom - end.bottom) / 2 || x < end.left + CIRCLE)) return between(i + 1);
    const over = subs.find((s) => rect(s).top <= y && y < rect(s).bottom);
    if (over && d.ids.includes(id(over))) return nowhere;
    const near = rect(subs[Math.min(n, subs.length - 1)]!);
    this.mark = { kind: "line", x: near.left, y: n < subs.length ? near.top : near.bottom, w: near.width, h: 0 };
    return { before: subs.slice(n).map(id).find((t) => !d.ids.includes(t)) ?? null, drop: key, list: null };
  }

  /** Kosz działa dopiero, gdy wskaźnik choć raz był poza nim: karta podniesiona tuż nad dolną krawędzią nie trafia do niego od razu. */
  private binReady = false;
  private overBin(x: number, y: number): boolean {
    const b = document.querySelector<HTMLElement>("[data-trash]");
    if (!b) return false;
    // offset* zamiast getBoundingClientRect: w trakcie wjazdu kosza liczy się miejsce docelowe.
    const inside = x >= b.offsetLeft && x <= b.offsetLeft + b.offsetWidth && y >= b.offsetTop && y <= b.offsetTop + b.offsetHeight;
    if (!inside) this.binReady = true;
    return inside && this.binReady;
  }

  /** Zadanie trafi do tej grupy (licznik kolumny), gdy kursor jest nad nią i to nie jest pasek boczny. */
  isOver(key: string): boolean {
    return !!this.drag && !this.target.list && this.target.drop === key && !key.startsWith("non") && key !== "late" && key !== "plain";
  }

  isDragged(id: string): boolean {
    return !!this.drag && (this.drag.id === id || (this.drag.ids.length > 1 && this.drag.ids.includes(id)));
  }
}

export const dnd = new Dnd();

/**
 * Lądowanie po upuszczeniu: zadanie na nowym miejscu startuje tam, gdzie była przeciągana kopia
 * (z jej obrotem i cieniem) i płynnie wjeżdża na swoje miejsce – widać, które zadanie gdzie trafiło.
 */
async function land(top: number, from: { x: number; y: number }, drop: string | null, text: string): Promise<void> {
  await tick();
  // Przeniesione zadanie: w docelowej grupie, z tą samą treścią, najbliżej miejsca upuszczenia.
  const group = drop ? [...document.querySelectorAll<HTMLElement>("[data-drop]")].find((e) => e.dataset.drop === drop) : document;
  const candidates = [...(group ?? document).querySelectorAll<HTMLElement>("[data-tid]")].filter((e) => store.task(e.dataset.tid ?? null)?.ref.task.text === text);
  const el = candidates.sort((a, b) => Math.abs(a.getBoundingClientRect().top - top) - Math.abs(b.getBoundingClientRect().top - top))[0];
  if (!el?.animate) return;
  el.dataset.landed = "";
  const css = getComputedStyle(document.documentElement);
  const ms = motion().ms;
  if (!ms) return;
  const r = el.getBoundingClientRect();
  const dx = from.x - r.left;
  const dy = from.y - r.top;
  const lift = css.getPropertyValue("--shadow-lift").trim();
  el.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) rotate(2.5deg)`, boxShadow: lift, opacity: css.getPropertyValue("--drag-opacity").trim(), background: css.getPropertyValue("--card").trim(), zIndex: "5", position: "relative" },
      { transform: "none", boxShadow: "none", zIndex: "5", position: "relative" },
    ],
    { duration: ms, easing: motion().ease },
  ).finished.finally(() => delete el.dataset.landed);
}

/** Pozostałe zadania (klucz: treść + kolejne wystąpienie, bo identyfikatory zależą od numerów linii). */
function rowRects(skip: string[]): Map<string, DOMRect> {
  const seen = new Map<string, number>();
  const out = new Map<string, DOMRect>();
  document.querySelectorAll<HTMLElement>("[data-tid]").forEach((el) => {
    if (skip.includes(el.dataset.tid ?? "") || el.dataset.landed !== undefined) return;
    const text = store.task(el.dataset.tid ?? null)?.ref.task.text ?? "";
    const n = seen.get(text) ?? 0;
    seen.set(text, n + 1);
    out.set(`${text}\u0000${n}`, el.getBoundingClientRect());
  });
  return out;
}

/** Zadania, które zmieniły miejsce przez upuszczenie (np. przesunęły się w górę), płynnie dojeżdżają. */
function shift(before: Map<string, DOMRect>): void {
  const ms = motion().ms;
  if (!ms) return;
  const seen = new Map<string, number>();
  document.querySelectorAll<HTMLElement>("[data-tid]").forEach((el) => {
    if (el.dataset.landed !== undefined || !el.animate) return;
    const text = store.task(el.dataset.tid ?? null)?.ref.task.text ?? "";
    const n = seen.get(text) ?? 0;
    seen.set(text, n + 1);
    const b = before.get(`${text}\u0000${n}`);
    if (!b) return;
    const a = el.getBoundingClientRect();
    const dx = b.left - a.left;
    const dy = b.top - a.top;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: ms, easing: motion().ease });
    }
  });
}
