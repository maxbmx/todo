# Testy – Notatki

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| NOTE-01 | `e2e/notes.spec.ts`: NOTE-01 NOTE-02: notatka: plik bez pól wyboru otwiera się jako notatka, edycja w miejscu zapisuje od razu<br>`tests/notes.test.ts`: NOTE-01 NOTE-03 notatki – plik bez pól wyboru to notatka, nie lista |
| NOTE-02 | `e2e/notes.spec.ts`: NOTE-01 NOTE-02: notatka: plik bez pól wyboru otwiera się jako notatka, edycja w miejscu zapisuje od razu |
| NOTE-03 | `tests/notes.test.ts`: NOTE-01 NOTE-03 notatki – plik bez pól wyboru to notatka, nie lista |
<!-- coverage:end -->

## Bez testu automatycznego
 Brak.
