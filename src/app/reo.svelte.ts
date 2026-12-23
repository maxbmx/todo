/** Stan przeciągania przy zmianie kolejności (listy, sekcje, kolumny) – do rysowania w trakcie. */
class Reo {
  kind = $state<"lists" | "sections" | null>(null);
  key = $state<string | null>(null);
  order = $state<string[] | null>(null);
  offset = $state(0);
  lifted = $state(false);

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
  }
  /** Elementy w kolejności z przeciągania (gdy trwa) albo zwykłej. */
  arrange<T>(kind: "lists" | "sections", items: T[], keyOf: (t: T) => string): T[] {
    if (this.kind !== kind || !this.order) return items;
    const rank = (k: string) => {
      const i = this.order!.indexOf(k);
      return i < 0 ? Number.MAX_SAFE_INTEGER : i;
    };
    return [...items].sort((a, b) => rank(keyOf(a)) - rank(keyOf(b)));
  }
  isDragged(kind: "lists" | "sections", key: string): boolean {
    return this.kind === kind && this.key === key;
  }
}

export const reo = new Reo();
