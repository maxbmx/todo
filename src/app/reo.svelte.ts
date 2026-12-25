import type { Mark } from "./dnd.svelte";

type Kind = "lists" | "sections";
/** Stan przeciągania przy zmianie kolejności (listy, sekcje, kolumny) – do rysowania w trakcie. */
class Reo {
  kind = $state<Kind | null>(null);
  key = $state<string | null>(null);
  /** Kopia przy wskaźniku: wiersz listy albo nagłówek sekcji. */
  ghost = $state.raw<{ x: number; y: number; w: number } | null>(null);
  /** Linia w miejscu, do którego trafi element; null, gdy upuszczenie nic nie zmieni. */
  mark = $state.raw<Mark | null>(null);
  /** DND-12: lista w pasku bocznym, na którą trafi sekcja (nie ta, z której jest). */
  list = $state<string | null>(null);

  clear(): void {
    this.kind = this.key = this.ghost = this.mark = this.list = null;
  }
  isDragged(kind: Kind, key: string): boolean {
    return this.kind === kind && this.key === key;
  }
}

export const reo = new Reo();
