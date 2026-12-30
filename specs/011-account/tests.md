# Testy – Konto i logowanie

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| ACC-01 | `e2e-account/account.spec.ts`: ACC-01 ACC-03 SYNC-02: pierwsze logowanie, zadanie, a po odświeżeniu wszystko jest<br>`server/test/auth.test.ts`: ACC-01 ACC-03 ACC-06 pierwsze logowanie: kod, klucz dostępu, 10 kodów odzyskiwania, dopiero potem zadania<br>`server/test/auth.test.ts`: ACC-01 kod: 5 prób, 10 minut, jeden raz, nowy unieważnia poprzedni |
| ACC-02 | `e2e-account/account.spec.ts`: ACC-02 SYNC-09: drugie urządzenie loguje się kluczem i widzi zmiany od razu, w obie strony<br>`server/test/auth.test.ts`: ACC-02 klucz dostępu wystarcza za oba składniki, a wyzwanie działa raz<br>`server/test/auth.test.ts`: ACC-02 ACC-19 odrzuca klucz bez potwierdzenia użytkownika, z obcej strony i cudzy |
| ACC-03 | `e2e-account/account.spec.ts`: ACC-01 ACC-03 SYNC-02: pierwsze logowanie, zadanie, a po odświeżeniu wszystko jest<br>`e2e-account/account.spec.ts`: ACC-03 ACC-06: nowe urządzenie z samym e-mailem nie widzi zadań; kod odzyskiwania wpuszcza raz<br>`server/test/auth.test.ts`: ACC-01 ACC-03 ACC-06 pierwsze logowanie: kod, klucz dostępu, 10 kodów odzyskiwania, dopiero potem zadania<br>`server/test/auth.test.ts`: ACC-03 scenariusz 1: kto czyta tylko moją pocztę, nie zobaczy zadań, a jego próba nie zakłada nowego klucza<br>`server/test/auth.test.ts`: ACC-03 kod z aplikacji działa raz, a kod odzyskiwania znika po użyciu<br>`server/test/auth.test.ts`: ACC-03 znane urządzenie po kodzie z e-maila nie pyta o drugi składnik, wylogowane pyta<br>`server/test/auth.test.ts`: ACC-03 nie da się usunąć ostatniego drugiego składnika |
| ACC-04 | — (zob. niżej) |
| ACC-05 | `server/test/auth.test.ts`: ACC-05 adres bez dostępu dostaje tę samą odpowiedź, a kod nie wychodzi<br>`server/test/auth.test.ts`: ACC-05 regresja: właściciel dostaje kod od razu, bez czekania na dopisanie do listy; obcy nie<br>`server/test/auth.test.ts`: ACC-05 ACC-18 zajęty adres dostaje tę samą odpowiedź i nie da się go przejąć |
| ACC-06 | `e2e-account/account.spec.ts`: ACC-03 ACC-06: nowe urządzenie z samym e-mailem nie widzi zadań; kod odzyskiwania wpuszcza raz<br>`server/test/auth.test.ts`: ACC-01 ACC-03 ACC-06 pierwsze logowanie: kod, klucz dostępu, 10 kodów odzyskiwania, dopiero potem zadania<br>`server/test/auth.test.ts`: ACC-06 SAFE-08 baza nie zawiera kodów, tokenów ani sekretów w czytelnej postaci |
| ACC-07 | `e2e-account/account.spec.ts`: ACC-07 ACC-18: komunikaty odzyskiwania i niepełnego adresu<br>`server/test/auth.test.ts`: ACC-07 dostęp wraca po 72 godzinach, z przypomnieniami, a stare składniki i urządzenia przestają działać<br>`server/test/auth.test.ts`: ACC-07 zatrzymać je może tylko ktoś z drugim składnikiem |
| ACC-08 | `e2e-account/account.spec.ts`: ACC-08 ACC-13: ustawienia pokazują urządzenia, a ważna zmiana prosi o klucz dostępu<br>`e2e-account/account.spec.ts`: ACC-08 zdalne wylogowanie usuwa zadania z ekranu i z dysku, w każdej karcie, a na koncie zostają<br>`e2e-account/account.spec.ts`: ACC-08 ACC-11 laptop bez sieci czyści się po połączeniu, razem z niewysłanymi zmianami<br>`server/test/account.test.ts`: ACC-08 stałe połączenie po godzinie zamyka się zamiast wysłać cokolwiek, więc sesja jest sprawdzana od nowa<br>`server/test/auth.test.ts`: ACC-08 wylogowanie innego urządzenia działa od razu, także na stałym połączeniu; cudzego nie da się wylogować<br>`server/test/auth.test.ts`: ACC-08 ACC-11 urządzenie ma się wyczyścić tylko po zdalnym wylogowaniu, nie po wygaśnięciu |
| ACC-09 | `server/test/auth.test.ts`: ACC-09 ACC-10 sesja trwa, dopóki jest używana; cudze urządzenie najwyżej 12 godzin |
| ACC-10 | `e2e-account/account.spec.ts`: ACC-10 SYNC-15: „To nie moje urządzenie” nie zapisuje zadań na dysku i nie loguje po odświeżeniu<br>`e2e-account/account.spec.ts`: ACC-10 regresja: koniec sesji na cudzym urządzeniu zabiera zadania z ekranu<br>`server/test/auth.test.ts`: ACC-09 ACC-10 sesja trwa, dopóki jest używana; cudze urządzenie najwyżej 12 godzin |
| ACC-11 | `e2e-account/account.spec.ts`: ACC-11 SYNC-27: wylogowanie ostrzega o niewysłanych zmianach i niczego nie zostawia na urządzeniu<br>`e2e-account/account.spec.ts`: ACC-08 ACC-11 laptop bez sieci czyści się po połączeniu, razem z niewysłanymi zmianami<br>`e2e-account/account.spec.ts`: SYNC-27 ACC-11: inna osoba na tym samym komputerze nie widzi moich zadań ani ich nie wysyła<br>`tests/engine.test.ts`: ACC-11 koniec sesji nie usuwa kolejki<br>`server/test/auth.test.ts`: ACC-08 ACC-11 urządzenie ma się wyczyścić tylko po zdalnym wylogowaniu, nie po wygaśnięciu |
| ACC-12 | planowane |
| ACC-13 | `e2e-account/account.spec.ts`: ACC-08 ACC-13: ustawienia pokazują urządzenia, a ważna zmiana prosi o klucz dostępu<br>`server/test/auth.test.ts`: ACC-13 ACC-14 każda ważna zmiana wymaga świeżego potwierdzenia i wysyła e-mail<br>`server/test/auth.test.ts`: ACC-13 powtórzona odpowiedź klucza dostępu nie potwierdza drugi raz, także bez licznika użyć |
| ACC-14 | `server/test/auth.test.ts`: ACC-13 ACC-14 każda ważna zmiana wymaga świeżego potwierdzenia i wysyła e-mail |
| ACC-15 | planowane |
| ACC-16 | planowane |
| ACC-17 | planowane |
| ACC-18 | `e2e-account/account.spec.ts`: ACC-07 ACC-18: komunikaty odzyskiwania i niepełnego adresu<br>`server/test/auth.test.ts`: ACC-18 zmiana adresu: kod na nowy, wiadomość na stary, cofnięcie do 7 dni wylogowuje wszystkich<br>`server/test/auth.test.ts`: ACC-18 cofnięcie zmiany adresu usuwa klucz, który złodziej dodał po niej, ale nie klucz właściciela<br>`server/test/auth.test.ts`: ACC-05 ACC-18 zajęty adres dostaje tę samą odpowiedź i nie da się go przejąć |
| ACC-19 | `server/test/auth.test.ts`: ACC-02 ACC-19 odrzuca klucz bez potwierdzenia użytkownika, z obcej strony i cudzy |
| ACC-20 | `server/test/auth.test.ts`: ACC-20 cudze próby kodów nie blokują klucza dostępu ani zalogowanego urządzenia |
| ACC-21 | `server/test/auth.test.ts`: ACC-21 przechwycony adres powrotu nie loguje: potrzebny jest klucz urządzenia, a kod działa raz i 60 s |
<!-- coverage:end -->

## Bez testu automatycznego

- ACC-04: brak funkcji. Serwer nie ma adresu ani kolumny na hasło, a SMS-ów nie wysyła.
