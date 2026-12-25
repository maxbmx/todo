# Testy – Zasady wspólne

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| GEN-01 | `e2e/sections.spec.ts`: SEC-02 GEN-01: nazwa sekcji 18 px bez kreski w liście i na tablicy, długa nazwa nie wypycha licznika<br>`e2e/tasks.spec.ts`: TASK-04 TASK-03 GEN-01: stany zadania: zaznaczenie tłem bez zmiany układu, wykonane znika po 4 s<br>`tests/tokens.test.ts`: GEN-01 GEN-02 tokeny |
| GEN-02 | `e2e/settings.spec.ts`: SET-02 GEN-02: ciemny motyw: tło i karta z tokenów<br>`tests/tokens.test.ts`: GEN-01 GEN-02 tokeny |
| GEN-03 | `e2e/general.spec.ts`: GEN-03 iPhone: regresja: menu sekcji i kolor listy zamyka stuknięcie obok<br>`e2e/sections.spec.ts`: GEN-03 regresja: menu sekcji i zadania wygląda jak menu listy |
| GEN-04 | `e2e/general.spec.ts`: GEN-04: klawiatura: strzałki, spacja, ? i N<br>`e2e/tasks.spec.ts`: TASK-02 LIST-03 GEN-04: ⌘N dodaje zadanie na liście, ⌘⇧N tworzy nową listę<br>`e2e/trash-undo.spec.ts`: UNDO-01 GEN-04: klawisz usuwa zaznaczone zadanie od razu, zaznacza następne, ⌘Z przywraca plik ( |
| GEN-05 | `e2e/general.spec.ts`: GEN-05: błąd zapisu: pasek i ⚠, po ponowieniu zmiana jest w pliku<br>`e2e/general.spec.ts`: GEN-05: dostęp testów do plików istnieje tylko w trybie ?demo |
| GEN-06 | `e2e/general.spec.ts`: GEN-06 iPhone: każdy widoczny przycisk ma obszar stuknięcia co najmniej 44 × 44 px<br>`e2e/general.spec.ts`: GEN-06 iPhone: regresja: pola tekstowe na telefonie mają co najmniej 16 px (bez powiększania w iOS)<br>`e2e/screens.spec.ts`: GEN-06 iPhone: przegląd wszystkich ekranów na telefonie |
| GEN-07 | `e2e/general.spec.ts`: GEN-07: zmiana pliku z zewnątrz pojawia się w aplikacji<br>`tests/merge.test.ts`: GEN-07 mergeText<br>`tests/merge.test.ts`: GEN-07 mergeText po zadaniach<br>`tests/merge.test.ts`: SEC-06 GEN-07 regresja: zmiana nazwy sekcji przy równoczesnej zmianie z zewnątrz |
| GEN-08 | `tests/document.test.ts`: GEN-08 format – przypadki brzegowe<br>`tests/document.test.ts`: SEC-04 GEN-08 reorderSections<br>`tests/document.test.ts`: TASK-01 GEN-08 round-trip pól, których MVP nie pokazuje<br>`tests/task.test.ts`: TASK-01 GEN-08 parseTask |
| GEN-09 | `tests/perf.test.ts`: GEN-09 wydajność |
| GEN-11 | `e2e/general.spec.ts`: GEN-11: wczytywanie pokazuje szkielet ekranu, potem aplikację |
| GEN-12 | `e2e/general.spec.ts`: GEN-12: nagłówek i treść na całą szerokość, tak samo w liście i na tablicy |
| GEN-13 | `e2e/general.spec.ts`: GEN-13: strzałki po listach, Enter i → do zadań, Esc i ← z powrotem |
| GEN-10 | `e2e/general.spec.ts`: GEN-10 iPhone: 300 losowych gestów bez błędów i bez zawieszonych stanów (niefunkcjonalny) |
<!-- coverage:end -->

## Bez testu automatycznego

Brak.
