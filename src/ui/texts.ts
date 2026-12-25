/** Teksty używane w kilku miejscach interfejsu – jedno źródło, żeby Mac i iPhone mówiły to samo. */

/** SRCH-02: wyszukiwarka przeszukuje tytuły, opisy i nazwy list. */
export const SEARCH_HINT = "Wpisz fragment tytułu, opisu lub nazwy listy.";

/** Pusta lista: naprawdę pusta albo z samymi ukrytymi wykonanymi zadaniami. */
export function emptyList(allDone: boolean, touch: boolean): string {
  return `${allDone ? "Wszystkie zadania wykonane." : "Nie masz jeszcze zadań."} ${touch ? "Stuknij" : "Kliknij"} dwa razy w puste miejsce, aby dodać nowe zadanie.`;
}
