# Testy – Synchronizacja

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| SYNC-01 | `e2e-account/account.spec.ts`: SYNC-01: bez zalogowania aplikacja nie łączy się z serwerem |
| SYNC-02 | `e2e-account/account.spec.ts`: ACC-01 ACC-03 SYNC-02: pierwsze logowanie, zadanie, a po odświeżeniu wszystko jest<br>`tests/filename.test.ts`: SYNC-02 plik z innymi albo mieszanymi końcami linii i znakiem BOM wraca co do bajtu, także po zmianie i cofnięciu<br>`server/test/account.test.ts`: SYNC-02 nowe konto ma pusty Inbox, a pliki wracają co do bajtu |
| SYNC-03 | `e2e-account/account.spec.ts`: SYNC-03 SYNC-06 SYNC-08 SYNC-13: praca bez sieci na obu urządzeniach, potem jedno zadanie z obiema zmianami<br>`tests/engine.test.ts`: SYNC-03 SYNC-08 zmiany offline są od razu na ekranie i w pamięci, a po powrocie sieci na drugim urządzeniu |
| SYNC-04 | `tests/engine.test.ts`: SYNC-04 zgubiona odpowiedź: zmiana wykonuje się raz<br>`server/test/account.test.ts`: SYNC-04 SYNC-30 zgubiona odpowiedź: ponowiona zmiana wykonuje się raz |
| SYNC-05 | `tests/actions.test.ts`: SYNC-05 SYNC-07 każda akcja aplikacji zamieniona na czynności daje te same pliki co do bajtu<br>`tests/actions.test.ts`: SYNC-05 akcja nie zmienia numerów zadań, których treść się nie zmieniła<br>`tests/concurrent.test.ts`: SYNC-05 spośród 50 zadań o tym samym tytule odhacza się dokładnie wskazane |
| SYNC-06 | `e2e-account/account.spec.ts`: SYNC-03 SYNC-06 SYNC-08 SYNC-13: praca bez sieci na obu urządzeniach, potem jedno zadanie z obiema zmianami<br>`e2e-account/account.spec.ts`: SYNC-06 GEN-16: zmiana z innego urządzenia nie przerywa pisania i niczego nie nadpisuje<br>`e2e-account/account.spec.ts`: SYNC-06 GEN-16: opis pisany równocześnie na dwóch urządzeniach łączy się, a usunięte zadanie zachowuje wpisany tekst<br>`tests/concurrent.test.ts`: SYNC-06 równoczesne zmiany<br>`tests/concurrent.test.ts`: SYNC-06 telefon po trzech tygodniach offline nie cofa nowszego tytułu, także przy złym zegarze<br>`tests/concurrent.test.ts`: SYNC-06 zegar z przyszłości nie wygrywa na zawsze<br>`tests/concurrent.test.ts`: SYNC-06 SYNC-16 cofnięte opróżnienie kosza nie wygrywa z tytułem, który czeka na wysłanie<br>`tests/concurrent.test.ts`: SYNC-06 SYNC-16 cofnięcie nie wygrywa ze zmianą innej osoby, która dotarła później<br>`server/test/account.test.ts`: SYNC-06 SYNC-08 zmiany z dwóch urządzeń łączą się także po uśpieniu serwera<br>`server/test/account.test.ts`: SYNC-06 zły zegar urządzenia jest poprawiany przy wysyłce |
| SYNC-07 | `tests/actions.test.ts`: SYNC-05 SYNC-07 każda akcja aplikacji zamieniona na czynności daje te same pliki co do bajtu<br>`server/test/account.test.ts`: SYNC-07 błąd w trakcie zapisu nie zostawia połowy zmiany |
| SYNC-08 | `e2e-account/account.spec.ts`: SYNC-03 SYNC-06 SYNC-08 SYNC-13: praca bez sieci na obu urządzeniach, potem jedno zadanie z obiema zmianami<br>`tests/engine.test.ts`: SYNC-03 SYNC-08 zmiany offline są od razu na ekranie i w pamięci, a po powrocie sieci na drugim urządzeniu<br>`tests/engine.test.ts`: SYNC-08 SYNC-13 nieprzyjęta zmiana zostaje na ekranie jako błąd, następne przechodzą, a „Spróbuj ponownie” ją wysyła<br>`server/test/account.test.ts`: SYNC-06 SYNC-08 zmiany z dwóch urządzeń łączą się także po uśpieniu serwera<br>`server/test/account.test.ts`: SYNC-12 SYNC-08 za duży plik: zmiana odrzucona i wskazana, następne przechodzą, także gdy odpowiedź zginie |
| SYNC-09 | `e2e-account/account.spec.ts`: ACC-02 SYNC-09: drugie urządzenie loguje się kluczem i widzi zmiany od razu, w obie strony<br>`server/test/account.test.ts`: SYNC-09 drugie urządzenie dostaje wiadomość o zmianie od razu, także po uśpieniu serwera<br>`server/test/limits.test.ts`: SAFE-15 SYNC-09 konto z 5000 zadań w 100 listach: 95% zapisów poniżej 50 ms |
| SYNC-10 | planowane |
| SYNC-11 | `server/test/account.test.ts`: SYNC-11 poprzednia treść i nadpisana wartość zostają w historii<br>`server/test/upkeep.test.ts`: SYNC-11 historia: doba w całości, tydzień co godzinę, potem raz na dobę, najwyżej 90 dni; konflikty zostają<br>`server/test/upkeep.test.ts`: SYNC-11 SYNC-30 po 90 dniach znika dziennik i treść usuniętych zadań, ale nie pamięć o urządzeniach |
| SYNC-12 | `tests/engine.test.ts`: SYNC-12 zmiana ponad limit serwera nie blokuje kolejki; rezygnacja przywraca wersję z serwera<br>`server/test/account.test.ts`: SYNC-12 SYNC-08 za duży plik: zmiana odrzucona i wskazana, następne przechodzą, także gdy odpowiedź zginie |
| SYNC-13 | `e2e-account/account.spec.ts`: SYNC-03 SYNC-06 SYNC-08 SYNC-13: praca bez sieci na obu urządzeniach, potem jedno zadanie z obiema zmianami<br>`e2e-account/account.spec.ts`: SYNC-13 SYNC-34: brak sieci i obca odpowiedź widać na ekranie, a gdy wszystko jest wysłane, nie widać nic<br>`tests/engine.test.ts`: SYNC-08 SYNC-13 nieprzyjęta zmiana zostaje na ekranie jako błąd, następne przechodzą, a „Spróbuj ponownie” ją wysyła<br>`tests/engine.test.ts`: SYNC-13 „czeka na wysłanie” pojawia się dopiero po chwili |
| SYNC-14 | planowane |
| SYNC-15 | `e2e-account/account.spec.ts`: ACC-10 SYNC-15: „To nie moje urządzenie” nie zapisuje zadań na dysku i nie loguje po odświeżeniu |
| SYNC-16 | `e2e-account/account.spec.ts`: SYNC-16: ⌘Z cofa własną zmianę także po wysłaniu<br>`tests/actions.test.ts`: SYNC-16 cofnięcie każdej akcji przywraca pliki co do bajtu<br>`tests/concurrent.test.ts`: SYNC-16 ⌘Z cofa tylko to, czego nikt później nie zmienił<br>`tests/concurrent.test.ts`: SYNC-06 SYNC-16 cofnięte opróżnienie kosza nie wygrywa z tytułem, który czeka na wysłanie<br>`tests/concurrent.test.ts`: SYNC-06 SYNC-16 cofnięcie nie wygrywa ze zmianą innej osoby, która dotarła później<br>`tests/engine.test.ts`: SYNC-16 ⌘Z i ⌘⇧Z działają też po wysłaniu i nie ruszają cudzych zmian |
| SYNC-17 | `server/test/upkeep.test.ts`: SYNC-17 serwer opróżnia kosz 30 dni od przyjęcia usunięcia, bez względu na datę w pliku<br>`server/test/upkeep.test.ts`: SYNC-17 zadanie przywrócone albo usunięte ponownie zaczyna 30 dni od nowa<br>`server/test/upkeep.test.ts`: SYNC-17 przywrócenie bez sieci wraca zadaniu życie także po opróżnieniu kosza |
| SYNC-27 | `e2e-account/account.spec.ts`: ACC-11 SYNC-27: wylogowanie ostrzega o niewysłanych zmianach i niczego nie zostawia na urządzeniu<br>`e2e-account/account.spec.ts`: SYNC-27 ACC-11: inna osoba na tym samym komputerze nie widzi moich zadań ani ich nie wysyła |
| SYNC-28 | `e2e-account/account.spec.ts`: SYNC-28: dwie karty mają te same zadania, bez duplikatów<br>`tests/engine.test.ts`: SYNC-28 dwie karty mają wspólną kolejkę: zmiana z jednej jest od razu w drugiej, nic się nie gubi ani nie podwaja |
| SYNC-29 | `tests/concurrent.test.ts`: SYNC-29 SYNC-30 po odtworzeniu z kopii starszej niż 7 dni urządzenie dalej synchronizuje<br>`tests/engine.test.ts`: SYNC-29 po odtworzeniu serwera z kopii urządzenie samo dosyła potwierdzone zmiany<br>`server/test/upkeep.test.ts`: SAFE-09 SYNC-29 odtworzenie z kopii: urządzenia dosyłają to, czego w kopii nie ma |
| SYNC-30 | `tests/concurrent.test.ts`: SYNC-29 SYNC-30 po odtworzeniu z kopii starszej niż 7 dni urządzenie dalej synchronizuje<br>`server/test/account.test.ts`: SYNC-04 SYNC-30 zgubiona odpowiedź: ponowiona zmiana wykonuje się raz<br>`server/test/upkeep.test.ts`: SYNC-11 SYNC-30 po 90 dniach znika dziennik i treść usuniętych zadań, ale nie pamięć o urządzeniach |
| SYNC-31 | `tests/concurrent.test.ts`: SYNC-31 nowa nazwa listy i pliku nie zrywa zmian z innego urządzenia |
| SYNC-32 | `tests/filename.test.ts`: SYNC-32 nazwy plików<br>`tests/filename.test.ts`: SYNC-32 nazwa niebezpieczna na którymkolwiek komputerze jest odrzucana, a zamiennik jest bezpieczny<br>`tests/filename.test.ts`: SYNC-32 nazwy różniące się tylko wielkością liter albo zapisem Unicode to ten sam plik<br>`tests/filename.test.ts`: SYNC-32 konto nie przyjmuje ścieżki spoza folderu ani dwóch plików o tej samej nazwie |
| SYNC-33 | `tests/engine.test.ts`: SYNC-33 gdy pamięć urządzenia nie działa, zapis się nie udaje, a zmiana czeka na kolejną próbę |
| SYNC-34 | `e2e-account/account.spec.ts`: SYNC-13 SYNC-34: brak sieci i obca odpowiedź widać na ekranie, a gdy wszystko jest wysłane, nie widać nic |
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
