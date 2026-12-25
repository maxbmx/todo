/** Stan przeciągania przy zmianie kolejności (listy, sekcje, kolumny) – do rysowania w trakcie. */
class Reo {
  kind = $state<"lists" | "sections" | null>(null);
  key = $state<string | null>(null);
  order = $state<string[] | null>(null);
  offset = $state(0);
  lifted = $state(false);
  /** Uniesiona sekcja leży w warstwie nad aplikacją (position: fixed) – tu jej miejsce i rozmiar; `offset` = położenie na osi ruchu. */
  box = $state<{ left: number; top: number; width: number; height: number } | null>(null);

  set(kind: "lists" | "sections", key: string, order: string[] | null, offset: number): void {
    if (!order) return this.clear();
    this.kind = kind;
    this.key = key;
    this.order = order;
    this.offset = offset;
  }
  clear(): void {
    this.kind = this.key = this.order = null;
    this.offset = 0;
    this.lifted = false;
    this.box = null;
    this.side = this.list = null;
  }
  /** DND-12: sekcja nad paskiem bocznym – miejsce wskaźnika i lista, na którą trafi (nie ta, z której jest). */
  side = $state<{ x: number; y: number } | null>(null);
  list = $state<string | null>(null);
  overSide(at: { x: number; y: number } | null, list: string | null): void {
    this.side = at;
    this.list = list;
  }
  /** Podnosi sekcję: zapamiętuje jej miejsce, zanim zmieni się układ. */
  lift(key: string, order: string[], el: HTMLElement, axis: "x" | "y"): void {
    const r = el.getBoundingClientRect();
    this.box = { left: r.left, top: r.top, width: r.width, height: r.height };
    this.set("sections", key, order, axis === "x" ? r.left : r.top);
  }
  /** Styl uniesionej sekcji: poza przewijanymi pojemnikami, więc nic jej nie przycina (DND-09). */
  style(axis: "x" | "y"): string | undefined {
    const b = this.box;
    // Nad paskiem bocznym sam nagłówek przy kursorze, żeby sekcja nie zasłaniała list.
    if (b && this.side) return `left:${this.side.x + 12}px;top:${this.side.y + 12}px;width:240px;height:${axis === "x" ? 44 : 32}px;overflow:hidden`;
    return b ? `left:${axis === "x" ? this.offset : b.left}px;top:${axis === "y" ? this.offset : b.top}px;width:${b.width}px;height:${b.height}px` : undefined;
  }
  /** Elementy w kolejności z przeciągania (gdy trwa) albo zwykłej. */
  /**
   * Nowa kolejność tylko dla elementów, które się przestawia; pozostałe (np. „Bez sekcji”, Inbox) zostają
   * dokładnie na swoich miejscach – przestawiane wypełniają w nowej kolejności tylko swoje miejsca.
   */
  arrange<T>(kind: "lists" | "sections", items: T[], keyOf: (t: T) => string): T[] {
    if (this.kind !== kind || !this.order) return items;
    return arrangeBy(this.order, items, keyOf);
  }
  isDragged(kind: "lists" | "sections", key: string): boolean {
    return this.kind === kind && this.key === key;
  }
}

/**
 * Nowa kolejność tylko dla elementów, które się przestawia; pozostałe (np. „Bez sekcji”, Inbox) zostają
 * dokładnie na swoich miejscach – przestawiane wypełniają w nowej kolejności tylko swoje miejsca.
 */
export function arrangeBy<T>(order: string[], items: T[], keyOf: (t: T) => string): T[] {
  const movable = items.filter((t) => order.includes(keyOf(t))).sort((a, b) => order.indexOf(keyOf(a)) - order.indexOf(keyOf(b)));
  let i = 0;
  return items.map((t) => (order.includes(keyOf(t)) ? (movable[i++] as T) : t));
}

export const reo = new Reo();
