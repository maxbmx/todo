# Testy – Kosz i cofanie

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| UNDO-01 | `e2e/review.spec.ts`: DND-10 UNDO-01 regresja: skróty nie działają w trakcie przeciągania<br>`e2e/subtasks.spec.ts`: TASK-14 UNDO-01 UNDO-02: usunięcie i przywrócenie podzadania i zadania z podzadaniami (<br>`e2e/tasks.spec.ts`: TASK-11 UNDO-01: menu ⋯: Usuń zadanie, Cofnij (<br>`e2e/tasks.spec.ts`: TASK-09 UNDO-01 iPhone: przesunięcie w lewo i Usuń, bez okna, z cofnięciem<br>`e2e/trash-undo.spec.ts`: UNDO-01: usuwanie od razu, bez okna, i przycisk Cofnij<br>`e2e/trash-undo.spec.ts`: UNDO-01 UNDO-02 UNDO-03: usunięte zadanie trafia do Ostatnio usuniętych; przywracanie i opróżnianie<br>`e2e/trash-undo.spec.ts`: UNDO-01 GEN-04: klawisz usuwa zaznaczone zadanie od razu, zaznacza następne, ⌘Z przywraca plik (<br>`e2e/trash-undo.spec.ts`: UNDO-01: przytrzymany Backspace usuwa jedno zadanie; w polu tekstowym nie usuwa żadnego<br>`e2e/trash-undo.spec.ts`: UNDO-01 regresja: Backspace nie usuwa zadania, którego już nie widać<br>`e2e/trash-undo.spec.ts`: UNDO-01 UNDO-03: usuwanie na zawsze pyta, Enter zatwierdza, Esc anuluje<br>`tests/task.test.ts`: UNDO-01 Ostatnio usunięte (anulowane zadania) |
| UNDO-02 | `e2e/subtasks.spec.ts`: TASK-14 UNDO-01 UNDO-02: usunięcie i przywrócenie podzadania i zadania z podzadaniami (<br>`e2e/trash-undo.spec.ts`: UNDO-01 UNDO-02 UNDO-03: usunięte zadanie trafia do Ostatnio usuniętych; przywracanie i opróżnianie<br>`e2e/trash-undo.spec.ts`: UNDO-05 UNDO-02: usunięcie listy i przywrócenie jej zadania przywraca listę |
| UNDO-03 | `e2e/trash-undo.spec.ts`: UNDO-01 UNDO-02 UNDO-03: usunięte zadanie trafia do Ostatnio usuniętych; przywracanie i opróżnianie<br>`e2e/trash-undo.spec.ts`: UNDO-01 UNDO-03: usuwanie na zawsze pyta, Enter zatwierdza, Esc anuluje |
| UNDO-04 | `e2e/review.spec.ts`: UNDO-04 regresja: komunikat o przywróceniu cofa przywrócenie, nie następną zmianę (wolny zapis)<br>`e2e/tasks.spec.ts`: TASK-02 TASK-03 UNDO-04: dodawanie zadania w miejscu, odhaczanie i cofanie<br>`e2e/tasks.spec.ts`: TASK-09 UNDO-04 iPhone: pełne przesunięcie w prawo odhacza, Cofnij przywraca<br>`e2e/trash-undo.spec.ts`: UNDO-04 regresja: komunikat mówi, co się stało i z którym zadaniem; długi tytuł skrócony<br>`e2e/trash-undo.spec.ts`: UNDO-04 iPhone: regresja: „Cofnij” po odhaczeniu nie cofa późniejszego przeciągnięcia (komunikat znika po nowej zmianie)<br>`e2e/trash-undo.spec.ts`: UNDO-04 iPhone: regresja: „Cofnij” w komunikacie przywraca zadanie jako niewykonane w tym samym miejscu<br>`e2e/trash-undo.spec.ts`: UNDO-04 iPhone: regresja: dwa komunikaty po sobie – „Cofnij” cofa tylko ostatnią zmianę<br>`tests/multi.test.ts`: UNDO-04 liczba zadań w komunikacie |
| UNDO-05 | `e2e/trash-undo.spec.ts`: UNDO-05: usunięcie listy przenosi jej zadania do Ostatnio usuniętych<br>`e2e/trash-undo.spec.ts`: UNDO-05 UNDO-02: usunięcie listy i przywrócenie jej zadania przywraca listę<br>`tests/meta.test.ts`: LIST-05 UNDO-05 frontmatter: show_completed i deleted |
| UNDO-07 | `e2e/trash-undo.spec.ts`: UNDO-07: w Ostatnio usuniętych wiersz bez nazwy listy |
| UNDO-06 | `tests/document.test.ts`: UNDO-06 kosz: czyszczenie po 30 dniach |
<!-- coverage:end -->

## Bez testu automatycznego
 Brak.
