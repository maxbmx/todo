# Testy – Zadania

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| TASK-01 | `e2e/tasks.spec.ts`: TASK-01: aplikacja nie pokazuje dat ani list inteligentnych (MVP)<br>`tests/document.test.ts`: TASK-01 notatki pod zadaniem<br>`tests/document.test.ts`: TASK-01 GEN-08 round-trip pól, których MVP nie pokazuje<br>`tests/meta.test.ts`: TASK-01 tagi<br>`tests/task.test.ts`: TASK-01 GEN-08 parseTask |
| TASK-02 | `e2e/tasks.spec.ts`: TASK-02 TASK-03 UNDO-04: dodawanie zadania w miejscu, odhaczanie i cofanie<br>`e2e/tasks.spec.ts`: TASK-02 LIST-03 GEN-04: ⌘N dodaje zadanie na liście, ⌘⇧N tworzy nową listę<br>`e2e/tasks.spec.ts`: TASK-02 iPhone: nowe zadanie w miejscu: przycisk +, Enter dodaje kolejne, stuknięcie obok zapisuje<br>`e2e/tasks.spec.ts`: TASK-02 iPhone: szybkie dodawanie z ekranu list trafia do Inboxu<br>`e2e/tasks.spec.ts`: TASK-02 iPhone: Esc i pusty wiersz zamykają nowe zadanie bez zapisu<br>`e2e/tasks.spec.ts`: TASK-02 iPhone: dwa stuknięcia w puste miejsce otwierają nowe zadanie |
| TASK-03 | `e2e/tasks.spec.ts`: TASK-02 TASK-03 UNDO-04: dodawanie zadania w miejscu, odhaczanie i cofanie<br>`e2e/tasks.spec.ts`: TASK-04 TASK-03 GEN-01: stany zadania: zaznaczenie tłem bez zmiany układu, wykonane znika po 4 s<br>`e2e/tasks.spec.ts`: TASK-03 regresja: ponowne odhaczenie liczy 4 s od nowa, otwarte zadanie nie znika<br>`e2e/tasks.spec.ts`: TASK-03 regresja: ⌘Z kasuje odliczanie, a ponowne odhaczenie ma pełne 4 s<br>`e2e/tasks.spec.ts`: TASK-03 regresja: dwa zadania o tym samym tytule mają osobne odliczanie<br>`e2e/tasks.spec.ts`: TASK-03 iPhone: odhaczenie kółkiem: zostaje chwilę widoczne |
| TASK-04 | `e2e/tasks.spec.ts`: TASK-04 TASK-03 GEN-01: stany zadania: zaznaczenie tłem bez zmiany układu, wykonane znika po 4 s |
| TASK-05 | `e2e/tasks.spec.ts`: TASK-05 TASK-12: edycja w miejscu: tytuł i notatki, Enter i klik obok zapisują, Esc anuluje<br>`e2e/tasks.spec.ts`: TASK-05 iPhone: regresja: edycja w miejscu: stuknięcie w inne zadanie zapisuje pierwsze i edytuje drugie |
| TASK-06 | wycofane |
| TASK-07 | `e2e/tasks.spec.ts`: TASK-07 TASK-11: menu ⋯: Przenieś do… przenosi zadanie z opisem do innej listy i sekcji (<br>`tests/document.test.ts`: SEC-03 TASK-07 przestawianie, tytuł i usuwanie sekcji |
| TASK-08 | `e2e/tasks.spec.ts`: TASK-12 TASK-08: opis w Markdown: formatowanie, najwyżej 3 linie, link otwiera się osobno, HTML nie działa<br>`tests/markdown.test.ts`: TASK-08 podgląd Markdown w opisie |
| TASK-09 | `e2e/tasks.spec.ts`: TASK-09 iPhone: przesunięcie w prawo odsłania Wykonane, pełne przesunięcie odhacza od razu<br>`e2e/tasks.spec.ts`: TASK-09 UNDO-04 iPhone: pełne przesunięcie w prawo odhacza, Cofnij przywraca<br>`e2e/tasks.spec.ts`: TASK-09 UNDO-01 iPhone: przesunięcie w lewo i Usuń, bez okna, z cofnięciem<br>`e2e/tasks.spec.ts`: TASK-09 iPhone: stuknięcie w odsłonięty wiersz chowa Usuń, nie zaczyna edycji<br>`e2e/tasks.spec.ts`: TASK-09 iPhone: regresja: akcje przesunięcia ma najwyżej jeden wiersz; stuknięcie obok je chowa |
| TASK-10 | `e2e/dnd.spec.ts`: DND-06 TASK-10 iPhone: dźwięki: oderwanie i odłożenie przy sortowaniu, dźwięk wykonania<br>`tests/sound.test.ts`: DND-06 TASK-10 dźwięki |
| TASK-11 | `e2e/tasks.spec.ts`: TASK-07 TASK-11: menu ⋯: Przenieś do… przenosi zadanie z opisem do innej listy i sekcji (<br>`e2e/tasks.spec.ts`: TASK-11 UNDO-01: menu ⋯: Usuń zadanie, Cofnij (<br>`e2e/tasks.spec.ts`: TASK-11: Mac: prawy przycisk myszy i klawiatura; menu mieści się w oknie i nie przeciąga zadania<br>`e2e/tasks.spec.ts`: TASK-11 TASK-12 iPhone: ⋯ w edycji zapisuje zmiany i otwiera menu tego zadania |
| TASK-12 | `e2e/tasks.spec.ts`: TASK-05 TASK-12: edycja w miejscu: tytuł i notatki, Enter i klik obok zapisują, Esc anuluje<br>`e2e/tasks.spec.ts`: TASK-12 TASK-08: opis w Markdown: formatowanie, najwyżej 3 linie, link otwiera się osobno, HTML nie działa<br>`e2e/tasks.spec.ts`: TASK-11 TASK-12 iPhone: ⋯ w edycji zapisuje zmiany i otwiera menu tego zadania |
<!-- coverage:end -->

## Bez testu automatycznego

- TASK-04: S-11 (błąd zapisu) – brak sposobu na wywołanie błędu zapisu w trybie pokazowym; zob. GEN-05.
