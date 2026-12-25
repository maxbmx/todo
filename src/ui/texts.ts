/** Teksty używane w kilku miejscach interfejsu – jedno źródło, żeby Mac i iPhone mówiły to samo. */

/** SRCH-02: wyszukiwarka przeszukuje tytuły, opisy i nazwy list. */
export const SEARCH_HINT = "Wpisz fragment tytułu, opisu lub nazwy listy.";

/** UNDO-04: komunikat zawsze mówi, co się stało i z czym: „Wykonano zadanie „Kupić mleko””. Długi tytuł jest skracany. */
export function taskName(t: { title: string; parent: string | null }): string {
  const chars = [...t.title];
  return `${t.parent ? "podzadanie" : "zadanie"} „${chars.length > 40 ? `${chars.slice(0, 39).join("").trimEnd()}…` : t.title}”`;
}

/** „1 zadanie”, „3 zadania”, „12 zadań”. */
export function taskCount(n: number): string {
  const few = n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14);
  return `${n} ${n === 1 ? "zadanie" : few ? "zadania" : "zadań"}`;
}

/** Pusta lista: naprawdę pusta albo z samymi ukrytymi wykonanymi zadaniami. */
export function emptyList(allDone: boolean, touch: boolean): string {
  return `${allDone ? "Wszystkie zadania wykonane." : "Nie masz jeszcze zadań."} ${touch ? "Stuknij" : "Kliknij"} dwa razy w puste miejsce, aby dodać nowe zadanie.`;
}
