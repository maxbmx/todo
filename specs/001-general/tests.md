# Testy – Zasady wspólne

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| GEN-01 | `e2e/tasks.spec.ts`: TASK-04 TASK-03 GEN-01: stany zadania: zaznaczenie tłem, czerwony przycisk usuwania, wykonane znika po 4 s<br>`tests/tokens.test.ts`: GEN-01 GEN-02 tokeny |
| GEN-02 | `e2e/settings.spec.ts`: SET-02 GEN-02: ciemny motyw: tło i karta z tokenów<br>`tests/tokens.test.ts`: GEN-01 GEN-02 tokeny |
| GEN-03 | `e2e/general.spec.ts`: GEN-03 iPhone: regresja: menu sekcji i kolor listy zamyka stuknięcie obok |
| GEN-04 | `e2e/general.spec.ts`: GEN-04: klawiatura: strzałki, spacja, ? i N<br>`e2e/tasks.spec.ts`: TASK-02 LIST-03 GEN-04: ⌘N dodaje zadanie na liście, ⌘⇧N tworzy nową listę |
| GEN-05 | — (zob. niżej) |
| GEN-06 | `e2e/general.spec.ts`: GEN-06 iPhone: każdy widoczny przycisk ma obszar stuknięcia co najmniej 44 × 44 px<br>`e2e/general.spec.ts`: GEN-06 iPhone: regresja: pola tekstowe na telefonie mają co najmniej 16 px (bez powiększania w iOS)<br>`e2e/screens.spec.ts`: GEN-06 iPhone: przegląd wszystkich ekranów na telefonie |
| GEN-07 | `tests/merge.test.ts`: GEN-07 mergeText<br>`tests/merge.test.ts`: GEN-07 mergeText po zadaniach |
| GEN-08 | `tests/document.test.ts`: GEN-08 format – przypadki brzegowe<br>`tests/document.test.ts`: SEC-04 GEN-08 reorderSections<br>`tests/document.test.ts`: TASK-01 GEN-08 round-trip pól, których MVP nie pokazuje<br>`tests/task.test.ts`: TASK-01 GEN-08 parseTask |
| GEN-09 | `tests/perf.test.ts`: GEN-09 wydajność |
| GEN-11 | `e2e/general.spec.ts`: GEN-11: wczytywanie pokazuje szkielet ekranu, potem aplikację |
| GEN-12 | `e2e/general.spec.ts`: GEN-12: treść listy najwyżej 720 px na szerokim oknie, tablica bez ograniczenia |
| GEN-10 | `e2e/general.spec.ts`: GEN-10 iPhone: 300 losowych gestów bez błędów i bez zawieszonych stanów (niefunkcjonalny) |
<!-- coverage:end -->

## Bez testu automatycznego

- GEN-05: błąd zapisu i niedostępny folder – wymaga podmiany dostępu do plików w e2e; do dodania. Zachowanie przy odczycie sprawdzają testy łączenia zmian.
