# Testy – Sekcje

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| SEC-01 | `e2e/lists.spec.ts`: LIST-03 LIST-06 SEC-01: nowa lista w miejscu, tablica, nowa sekcja i dodawanie w kolumnie<br>`e2e/sections.spec.ts`: SEC-01 SEC-02 SEC-03 iPhone: sekcje: nowa, zmiana nazwy, usunięcie<br>`tests/document.test.ts`: SEC-01 SEC-02 sekcje |
| SEC-02 | `e2e/sections.spec.ts`: SEC-06 SEC-02 regresja: lista: zmiana nazwy i usunięcie ostatniego zadania nie przestawiają sekcji<br>`e2e/sections.spec.ts`: SEC-02 regresja: zaznaczanie tekstu myszą w nazwie nie podnosi sekcji<br>`e2e/sections.spec.ts`: SEC-02 GEN-01: nazwa sekcji 18 px bez kreski w liście i na tablicy, długa nazwa nie wypycha licznika<br>`e2e/sections.spec.ts`: SEC-01 SEC-02 SEC-03 iPhone: sekcje: nowa, zmiana nazwy, usunięcie<br>`tests/document.test.ts`: SEC-01 SEC-02 sekcje<br>`tests/security.test.ts`: SEC-02 nagłówek w bloku kodu to nie sekcja |
| SEC-03 | `e2e/sections.spec.ts`: SEC-01 SEC-02 SEC-03 iPhone: sekcje: nowa, zmiana nazwy, usunięcie<br>`tests/document.test.ts`: SEC-03 TASK-07 przestawianie, tytuł i usuwanie sekcji |
| SEC-04 | `e2e/dnd.spec.ts`: DND-02 SEC-04: tablica: kolumnę przenosi się za nagłówek<br>`tests/document.test.ts`: SEC-04 GEN-08 reorderSections |
| SEC-05 | `e2e/dnd.spec.ts`: DND-02 SEC-05 regresja: przeciąganie sekcji nie rusza zadań bez sekcji (w trakcie i po upuszczeniu)<br>`e2e/lists.spec.ts`: LIST-06 DND-01 SEC-05 iPhone: tablica: przełączenie, dodanie w kolumnie, przeciągnięcie karty<br>`e2e/sections.spec.ts`: SEC-05 iPhone: regresja: kolumny tablicy przyciągają się do marginesu ekranu |
| SEC-06 | `e2e/sections.spec.ts`: SEC-06 DND-02 regresja: Inbox, tablica: dodanie zadania nie przestawia sekcji, pustą da się przenieść<br>`e2e/sections.spec.ts`: SEC-06 SEC-02 regresja: lista: zmiana nazwy i usunięcie ostatniego zadania nie przestawiają sekcji<br>`tests/merge.test.ts`: SEC-06 GEN-07 regresja: zmiana nazwy sekcji przy równoczesnej zmianie z zewnątrz |
| SEC-07 | `e2e/dnd.spec.ts`: DND-12 SEC-07: Mac: sekcja upuszczona na listę w pasku bocznym przenosi się cała (<br>`e2e/sections.spec.ts`: SEC-07 SEC-08: ⋯ sekcji: przeniesienie całej sekcji do innej listy, ⌘Z przywraca oba pliki (<br>`e2e/sections.spec.ts`: SEC-07: zajęta nazwa dostaje numer; usunięte zadanie wraca z kosza do nowej listy<br>`e2e/sections.spec.ts`: SEC-07 GEN-05: błąd zapisu w trakcie przenoszenia nie gubi sekcji w plikach<br>`tests/review.test.ts`: SEC-07 regresja: dwa nagłówki o tej samej nazwie<br>`tests/subtasks.test.ts`: SEC-07 przeniesienie sekcji do innego pliku |
| SEC-08 | `e2e/sections.spec.ts`: SEC-07 SEC-08: ⋯ sekcji: przeniesienie całej sekcji do innej listy, ⌘Z przywraca oba pliki ( |
<!-- coverage:end -->

## Bez testu automatycznego
 Brak.
