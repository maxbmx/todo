# Testy – Zasady wspólne

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| GEN-01 | `e2e/sections.spec.ts`: SEC-02 GEN-01: nazwa sekcji 18 px bez kreski w liście i na tablicy, długa nazwa nie wypycha licznika<br>`e2e/tasks.spec.ts`: TASK-04 TASK-03 GEN-01: stany zadania: zaznaczenie tłem bez zmiany układu, wykonane znika po 4 s<br>`tests/tokens.test.ts`: GEN-01 GEN-02 tokeny |
| GEN-02 | `e2e/settings.spec.ts`: SET-02 GEN-02: ciemny motyw: tło i karta z tokenów<br>`tests/tokens.test.ts`: GEN-01 GEN-02 tokeny |
| GEN-03 | `e2e/general.spec.ts`: GEN-03 iPhone: regresja: menu sekcji i kolor listy zamyka stuknięcie obok<br>`e2e/sections.spec.ts`: GEN-03 regresja: menu sekcji i zadania wygląda jak menu listy |
| GEN-04 | `e2e/general.spec.ts`: GEN-04: klawiatura: strzałki, spacja, ? i N<br>`e2e/general.spec.ts`: GEN-04: skróty zamienne: / i ⌘F otwierają wyszukiwanie, ⌘Y ponawia<br>`e2e/multi.spec.ts`: TASK-15 GEN-04 GEN-13: Shift i strzałki, zwykła strzałka, Esc i zmiana listy<br>`e2e/review.spec.ts`: TASK-11 GEN-04 regresja: Enter i Spacja na przycisku z fokusem i w menu nie ruszają zaznaczonego zadania<br>`e2e/tasks.spec.ts`: TASK-02 LIST-03 GEN-04: ⌘N dodaje zadanie na liście, ⌘⇧N tworzy nową listę<br>`e2e/trash-undo.spec.ts`: UNDO-01 GEN-04: klawisz usuwa zaznaczone zadanie od razu, zaznacza następne, ⌘Z przywraca plik ( |
| GEN-05 | `e2e/general.spec.ts`: GEN-05: błąd zapisu: pasek i ⚠, po ponowieniu zmiana jest w pliku<br>`e2e/general.spec.ts`: GEN-05: dostęp testów do plików istnieje tylko w trybie ?demo<br>`e2e/review.spec.ts`: GEN-05 TASK-07 regresja: po nieudanym zapisie celu następna zmiana nie usuwa zadania ze źródła na dysku<br>`e2e/sections.spec.ts`: SEC-07 GEN-05: błąd zapisu w trakcie przenoszenia nie gubi sekcji w plikach |
| GEN-06 | `e2e/general.spec.ts`: GEN-06 iPhone: każdy widoczny przycisk ma obszar stuknięcia co najmniej 44 × 44 px<br>`e2e/general.spec.ts`: GEN-06 iPhone: regresja: pola tekstowe na telefonie mają co najmniej 16 px (bez powiększania w iOS)<br>`e2e/screens.spec.ts`: GEN-06 iPhone: przegląd wszystkich ekranów na telefonie |
| GEN-07 | `e2e/general.spec.ts`: GEN-07: zmiana pliku z zewnątrz pojawia się w aplikacji<br>`e2e/review.spec.ts`: TASK-11 GEN-07 regresja: zadanie znika z pliku przy otwartym menu – klawiatura dalej działa<br>`tests/merge.test.ts`: GEN-07 mergeText<br>`tests/merge.test.ts`: GEN-07 mergeText po zadaniach<br>`tests/merge.test.ts`: SEC-06 GEN-07 regresja: zmiana nazwy sekcji przy równoczesnej zmianie z zewnątrz<br>`tests/review.test.ts`: GEN-07 regresja: łączenie zmian z podzadaniami<br>`tests/review.test.ts`: GEN-07 łączenie losowych zmian (3000 przypadków)<br>`tests/subtasks.test.ts`: GEN-07 zmiana podzadań o tym samym tytule po obu stronach nie miesza zadań |
| GEN-08 | `tests/document.test.ts`: GEN-08 format – przypadki brzegowe<br>`tests/document.test.ts`: SEC-04 GEN-08 reorderSections<br>`tests/document.test.ts`: TASK-01 GEN-08 round-trip pól, których MVP nie pokazuje<br>`tests/task.test.ts`: TASK-01 GEN-08 parseTask |
| GEN-09 | `tests/perf.test.ts`: GEN-09 wydajność<br>`tests/security.test.ts`: GEN-09 zmiana jednej listy nie czyta od nowa pozostałych<br>`tests/subtasks.test.ts`: GEN-09 1000 zadań po 5 podzadań: odczyt poniżej 50 ms |
| GEN-10 | `e2e/general.spec.ts`: GEN-10 regresja: zablokowany obcy skrypt nie jest awarią, a brak własnego pliku jest<br>`e2e/general.spec.ts`: GEN-10 iPhone: 300 losowych gestów bez błędów i bez zawieszonych stanów (niefunkcjonalny) |
| GEN-11 | `e2e/general.spec.ts`: GEN-11: wczytywanie pokazuje szkielet ekranu, potem aplikację |
| GEN-12 | `e2e/general.spec.ts`: GEN-12: treść listy najwyżej 720 px od lewej, nagłówek i tablica na całą szerokość; puste miejsce obok listy działa |
| GEN-13 | `e2e/general.spec.ts`: GEN-13: strzałki po listach, Enter i → do zadań, Esc i ← z powrotem<br>`e2e/multi.spec.ts`: TASK-15 GEN-04 GEN-13: Shift i strzałki, zwykła strzałka, Esc i zmiana listy<br>`e2e/subtasks.spec.ts`: TASK-14 SRCH-02 GEN-13: wyszukanie podzadania i strzałki po zadaniu i podzadaniach |
| GEN-14 | `e2e/motion.spec.ts`: GEN-14: dodane zadanie pojawia się, usunięte gaśnie, sąsiednie dojeżdżają; po ruchu wszystko na miejscu<br>`e2e/motion.spec.ts`: GEN-14: bez ruchu przy zmianie listy i zmianie pliku z zewnątrz<br>`e2e/motion.spec.ts`: GEN-14: „Ogranicz ruch”: dodanie i usunięcie natychmiast<br>`e2e/motion.spec.ts`: GEN-14 TASK-02: szybkie dodanie pięciu zadań nie gubi znaków ani fokusu<br>`tests/motion.test.ts`: DND-07 GEN-14 regresja: czas ruchu z CSS niezależnie od zapisu |
| GEN-15 | `tests/security.test.ts`: GEN-15 obca treść w plikach |
| GEN-16 | `e2e/integrity.spec.ts`: GEN-16 regresja: odhaczenie w trakcie wolnego odczytu zmian z zewnątrz zostaje<br>`e2e/integrity.spec.ts`: GEN-16 regresja: cofnięcie nowej listy nie kasuje pliku, do którego dopisała coś inna aplikacja<br>`e2e/integrity.spec.ts`: GEN-16 regresja: nowa lista nie nadpisuje pliku, którego aplikacja jeszcze nie wczytała<br>`e2e/integrity.spec.ts`: GEN-16: folder, który nagle jest pusty, to błąd odczytu, a listy zostają na ekranie<br>`e2e-account/account.spec.ts`: SYNC-06 GEN-16: zmiana z innego urządzenia nie przerywa pisania i niczego nie nadpisuje<br>`e2e-account/account.spec.ts`: SYNC-06 GEN-16: opis pisany równocześnie na dwóch urządzeniach łączy się, a usunięte zadanie zachowuje wpisany tekst |
| GEN-17 | `e2e/general.spec.ts`: GEN-17: ikony strony i manifestu istnieją i mają podane rozmiary<br>`tests/icons.test.ts`: GEN-17 logo |
<!-- coverage:end -->

## Bez testu automatycznego

Brak.
