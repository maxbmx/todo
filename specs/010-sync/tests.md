# Testy – Synchronizacja

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| SYNC-01 | planowane |
| SYNC-02 | `tests/filename.test.ts`: SYNC-02 plik z innymi albo mieszanymi końcami linii i znakiem BOM wraca co do bajtu, także po zmianie i cofnięciu |
| SYNC-03 | planowane |
| SYNC-04 | planowane |
| SYNC-05 | `tests/actions.test.ts`: SYNC-05 SYNC-07 każda akcja aplikacji zamieniona na czynności daje te same pliki co do bajtu<br>`tests/actions.test.ts`: SYNC-05 akcja nie zmienia numerów zadań, których treść się nie zmieniła<br>`tests/concurrent.test.ts`: SYNC-05 spośród 50 zadań o tym samym tytule odhacza się dokładnie wskazane |
| SYNC-06 | `tests/concurrent.test.ts`: SYNC-06 równoczesne zmiany<br>`tests/concurrent.test.ts`: SYNC-06 telefon po trzech tygodniach offline nie cofa nowszego tytułu, także przy złym zegarze<br>`tests/concurrent.test.ts`: SYNC-06 zegar z przyszłości nie wygrywa na zawsze<br>`tests/concurrent.test.ts`: SYNC-06 SYNC-16 cofnięte opróżnienie kosza nie wygrywa z tytułem, który czeka na wysłanie<br>`tests/concurrent.test.ts`: SYNC-06 SYNC-16 cofnięcie nie wygrywa ze zmianą innej osoby, która dotarła później |
| SYNC-07 | `tests/actions.test.ts`: SYNC-05 SYNC-07 każda akcja aplikacji zamieniona na czynności daje te same pliki co do bajtu |
| SYNC-08 | planowane |
| SYNC-09 | planowane |
| SYNC-10 | planowane |
| SYNC-11 | planowane |
| SYNC-12 | planowane |
| SYNC-13 | planowane |
| SYNC-14 | planowane |
| SYNC-15 | planowane |
| SYNC-16 | `tests/actions.test.ts`: SYNC-16 cofnięcie każdej akcji przywraca pliki co do bajtu<br>`tests/concurrent.test.ts`: SYNC-16 ⌘Z cofa tylko to, czego nikt później nie zmienił<br>`tests/concurrent.test.ts`: SYNC-06 SYNC-16 cofnięte opróżnienie kosza nie wygrywa z tytułem, który czeka na wysłanie<br>`tests/concurrent.test.ts`: SYNC-06 SYNC-16 cofnięcie nie wygrywa ze zmianą innej osoby, która dotarła później |
| SYNC-17 | planowane |
| SYNC-27 | planowane |
| SYNC-28 | planowane |
| SYNC-29 | `tests/concurrent.test.ts`: SYNC-29 SYNC-30 po odtworzeniu z kopii starszej niż 7 dni urządzenie dalej synchronizuje |
| SYNC-30 | `tests/concurrent.test.ts`: SYNC-29 SYNC-30 po odtworzeniu z kopii starszej niż 7 dni urządzenie dalej synchronizuje |
| SYNC-31 | `tests/concurrent.test.ts`: SYNC-31 nowa nazwa listy i pliku nie zrywa zmian z innego urządzenia |
| SYNC-32 | `tests/filename.test.ts`: SYNC-32 nazwy plików<br>`tests/filename.test.ts`: SYNC-32 nazwa niebezpieczna na którymkolwiek komputerze jest odrzucana, a zamiennik jest bezpieczny<br>`tests/filename.test.ts`: SYNC-32 nazwy różniące się tylko wielkością liter albo zapisem Unicode to ten sam plik<br>`tests/filename.test.ts`: SYNC-32 konto nie przyjmuje ścieżki spoza folderu ani dwóch plików o tej samej nazwie |
| SYNC-33 | planowane |
| SYNC-34 | planowane |
| SYNC-18 | planowane |
| SYNC-19 | planowane |
| SYNC-20 | planowane |
| SYNC-21 | planowane |
| SYNC-22 | planowane |
| SYNC-23 | planowane |
| SYNC-24 | planowane |
| SYNC-25 | planowane |
| SYNC-26 | planowane |
| SYNC-35 | planowane |
| SYNC-36 | planowane |
| SYNC-37 | planowane |
| SYNC-38 | planowane |
| SYNC-39 | planowane |
<!-- coverage:end -->

## Bez testu automatycznego

Brak.
