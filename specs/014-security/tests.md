# Testy – Bezpieczeństwo i działanie usługi

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| SAFE-01 | `server/test/auth.test.ts`: SAFE-01 cudzego konta nie da się wskazać w żądaniu |
| SAFE-02 | `server/test/upkeep.test.ts`: SAFE-02 SAFE-08 w bazie konta i w kopii nie ma treści, nazw plików ani notatek<br>`server/test/upkeep.test.ts`: SAFE-02 klucz główny da się wymienić: stary otwiera, nowy zapisuje, potem stary jest zbędny |
| SAFE-03 | `e2e-account/account.spec.ts`: SAFE-03 regresja: serwer zabrania doklejania skryptów do stron po drodze<br>`e2e-account/account.spec.ts`: SAFE-03 SAFE-04: aplikacja i logowanie nie ładują niczego z obcych adresów, a błędów CSP nie ma |
| SAFE-04 | `e2e-account/account.spec.ts`: SAFE-03 SAFE-04: aplikacja i logowanie nie ładują niczego z obcych adresów, a błędów CSP nie ma<br>`tests/deploy.test.ts`: SAFE-04 SAFE-17 trzy osobne adresy, bez adresu workers.dev, kopie w UE<br>`server/test/auth.test.ts`: SAFE-04 każdy adres przyjmuje tylko swoje strony i swoje ścieżki |
| SAFE-05 | `server/test/auth.test.ts`: SAFE-05 samo ciasteczko nie wystarcza; podpis innego klucza, innej treści, innego adresu i stary są odrzucane<br>`server/test/auth.test.ts`: SAFE-05 ciasteczko jest przypisane do jednego adresu i niewidoczne dla skryptów<br>`server/test/auth.test.ts`: SAFE-05 bez sekretów serwer jest zamknięty |
| SAFE-06 | `server/test/auth.test.ts`: SAFE-06 SAFE-07 bez Turnstile i ponad limit kod nie wychodzi |
| SAFE-07 | `server/test/auth.test.ts`: SAFE-07 limit liczy sieć /64, więc zmiana adresu IPv6 go nie omija<br>`server/test/auth.test.ts`: SAFE-06 SAFE-07 bez Turnstile i ponad limit kod nie wychodzi<br>`server/test/auth.test.ts`: SAFE-07 za duże i uszkodzone żądanie jest odrzucane |
| SAFE-08 | `server/test/auth.test.ts`: ACC-06 SAFE-08 baza nie zawiera kodów, tokenów ani sekretów w czytelnej postaci<br>`server/test/upkeep.test.ts`: SAFE-02 SAFE-08 w bazie konta i w kopii nie ma treści, nazw plików ani notatek |
| SAFE-10 | `tests/deploy.test.ts`: SAFE-10 regresja: drugie wdrożenie nie zakłada wysyłki e-maili ponownie<br>`tests/deploy.test.ts`: SAFE-10 bez kompletu sekretów nie ma wdrożenia, a komunikat nie zawiera ich wartości |
| SAFE-14 | planowane |
| SAFE-16 | planowane |
| SAFE-17 | `tests/deploy.test.ts`: SAFE-04 SAFE-17 trzy osobne adresy, bez adresu workers.dev, kopie w UE |
| SAFE-18 | planowane |
| SAFE-09 | `server/test/upkeep.test.ts`: SAFE-09 SYNC-29 odtworzenie z kopii: urządzenia dosyłają to, czego w kopii nie ma<br>`server/test/upkeep.test.ts`: SAFE-09 kopia powstaje tylko po zmianie i znika po 35 dniach<br>`server/test/upkeep.test.ts`: SAFE-09 SAFE-12 próba odtworzenia, kopia logowania, zlecone odtworzenie i alarm do właściciela<br>`server/test/upkeep.test.ts`: SAFE-09 próba odtworzenia zauważa kopię inną niż konto |
| SAFE-11 | planowane |
| SAFE-12 | `server/test/upkeep.test.ts`: SAFE-09 SAFE-12 próba odtworzenia, kopia logowania, zlecone odtworzenie i alarm do właściciela |
| SAFE-13 | planowane |
| SAFE-15 | `tests/filename.test.ts`: SAFE-22 SAFE-15 duży i złośliwy plik nie zatrzymuje konta<br>`server/test/limits.test.ts`: SAFE-15 SYNC-09 konto z 5000 zadań w 100 listach: zapis poniżej 50 ms |
| SAFE-19 | `tests/engine.test.ts`: SAFE-19 uszkodzona kopia na urządzeniu naprawia się z serwera, a niewysłana zmiana zostaje<br>`server/test/upkeep.test.ts`: SAFE-19 zła suma: urządzenie dostaje wszystkie pliki, a właściciel alarm; dobra suma: nic |
| SAFE-20 | `server/test/upkeep.test.ts`: SAFE-20 gdy pierwszy dostawca zawiedzie, list wysyła drugi; kolejność zmienia ustawienie |
| SAFE-21 | planowane |
| SAFE-22 | `tests/filename.test.ts`: SAFE-22 złośliwe dane<br>`tests/filename.test.ts`: SAFE-22 koniec linii w tytule, opisie, nazwie sekcji i listy nie dodaje zadań ani sekcji<br>`tests/filename.test.ts`: SAFE-22 niezamknięty blok kodu w opisie nie ukrywa zadań pod spodem<br>`tests/filename.test.ts`: SAFE-22 czynności na nieznanych i własnych numerach nie psują pliku<br>`tests/filename.test.ts`: SAFE-22 SAFE-15 duży i złośliwy plik nie zatrzymuje konta<br>`server/test/account.test.ts`: SAFE-22 AGT-12 żądanie o złym kształcie jest odrzucane w całości<br>`server/test/limits.test.ts`: SAFE-22 złośliwe pliki o największym rozmiarze |
<!-- coverage:end -->

## Bez testu automatycznego

Brak.
