# Testy – Listy

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| LIST-01 | `e2e/lists.spec.ts`: LIST-01: Inbox jest pierwszy, bez zmiany nazwy i bez usuwania |
| LIST-02 | — (zob. niżej) |
| LIST-03 | `e2e/integrity.spec.ts`: LIST-03 regresja: lista „Index” i nazwa różna tylko wielkością liter dostają własny plik<br>`e2e/lists.spec.ts`: LIST-03 LIST-06 SEC-01: nowa lista w miejscu, tablica, nowa sekcja i dodawanie w kolumnie<br>`e2e/lists.spec.ts`: LIST-03 DND-03 LIST-07: lista: zmiana nazwy w miejscu i kolejność przeciąganiem<br>`e2e/lists.spec.ts`: LIST-03: dwuklik (dwa stuknięcia) w puste miejsce paska tworzy listę, w elementy – nie<br>`e2e/lists.spec.ts`: LIST-03 LIST-04 iPhone: nowa lista w miejscu, zmiana nazwy i koloru, usunięcie<br>`e2e/lists.spec.ts`: LIST-03 iPhone: zmiana nazwy listy w nagłówku<br>`e2e/lists.spec.ts`: LIST-03 iPhone: przytrzymanie listy bez ruchu zmienia jej nazwę<br>`e2e/tasks.spec.ts`: TASK-02 LIST-03 GEN-04: ⌘N dodaje zadanie na liście, ⌘⇧N tworzy nową listę |
| LIST-04 | `e2e/lists.spec.ts`: LIST-04: wybór koloru i ikony: 8 kolorów i 8 ikon<br>`e2e/lists.spec.ts`: LIST-03 LIST-04 iPhone: nowa lista w miejscu, zmiana nazwy i koloru, usunięcie<br>`tests/meta.test.ts`: LIST-04 LIST-06 frontmatter listy |
| LIST-05 | `e2e/lists.spec.ts`: LIST-05: „Pokaż wykonane” zostaje po zmianie listy<br>`e2e/lists.spec.ts`: LIST-05 iPhone: pokaż wykonane w liście<br>`tests/meta.test.ts`: LIST-05 UNDO-05 frontmatter: show_completed i deleted |
| LIST-06 | `e2e/lists.spec.ts`: LIST-03 LIST-06 SEC-01: nowa lista w miejscu, tablica, nowa sekcja i dodawanie w kolumnie<br>`e2e/lists.spec.ts`: LIST-06 DND-01 SEC-05 iPhone: tablica: przełączenie, dodanie w kolumnie, przeciągnięcie karty<br>`tests/meta.test.ts`: LIST-04 LIST-06 frontmatter listy |
| LIST-07 | `e2e/lists.spec.ts`: LIST-03 DND-03 LIST-07: lista: zmiana nazwy w miejscu i kolejność przeciąganiem<br>`tests/index-file.test.ts`: LIST-07 index.md |
| LIST-08 | `e2e/lists.spec.ts`: LIST-08: zwykły plik bez zadań nie jest pokazywany ani zmieniany, nowa lista go nie nadpisuje<br>`e2e/lists.spec.ts`: LIST-08 regresja: lista bez oznaczenia nie znika po usunięciu ostatniego zadania<br>`tests/plain-file.test.ts`: LIST-08 zwykły plik bez zadań to nie lista |
| LIST-09 | `e2e/lists.spec.ts`: LIST-09: teksty pustej listy: nowa lista i lista z samymi wykonanymi |
| LIST-10 | `e2e/lists.spec.ts`: LIST-10 iPhone: ekran „Listy” ma tytuł, ustawienia u góry i grupy w kartach |
<!-- coverage:end -->

## Bez testu automatycznego

- LIST-02: tryb pokazowy zawsze ma przykładowy folder; domyślne listy sprawdzone ręcznie na pustym folderze. Do dodania: test jednostkowy tworzenia domyślnych list.
