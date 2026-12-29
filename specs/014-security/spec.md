# 014 – Bezpieczeństwo i działanie usługi

**Status**: Zatwierdzone do wdrożenia (2026-12-28), jeszcze niewdrożone · Zagrożenia: [threat-model.md](./threat-model.md) · Stan dzisiejszy, bez serwera: [SECURITY.md](../../SECURITY.md)

Cel: OWASP ASVS 5.0, pełny poziom 2 i wybrane wymagania poziomu 3. Usługa działa bez stałej obsługi.

## Wymagania – zabezpieczenia

- **SAFE-01** (planowane, etap 1) Każde konto ma osobną bazę. Identyfikator konta pochodzi wyłącznie z sesji lub tokenu, nigdy z treści żądania. Każdy adres API ma test próby dostępu do cudzego konta.
- **SAFE-02** (planowane, etap 1) Treść plików, historia i kopie zapasowe są dodatkowo szyfrowane kluczem konta, a klucze kont kluczem głównym spoza bazy. Klucz główny da się wymienić bez przerwy w działaniu.
- **SAFE-03** (planowane, etap 1) Aplikacja z zadaniami nie ładuje żadnego zewnętrznego skryptu; ścisłe CSP, także w odpowiedziach z błędem. Treść zadań wyświetla się według GEN-15.
- **SAFE-04** (planowane, etap 1) Osobne adresy mają strona główna (`todo.sleziak.com`), logowanie (`login.todo.sleziak.com`), aplikacja (`app.todo.sleziak.com`) i API (`api.todo.sleziak.com`). Ciasteczka są przypisane do jednego adresu (`__Host-`), więc inne strony w `sleziak.com` ich nie widzą ani nie podmienią. Błąd w jednym nie daje dostępu do sesji w drugim.
- **SAFE-05** (planowane, etap 1) Sesja jest w ciasteczku `Secure`, `HttpOnly`, `SameSite`, przypisanym do jednego adresu. Żądania i otwarcie stałego połączenia podpisuje klucz urządzenia, którego nie da się odczytać z przeglądarki; samo skradzione ciasteczko nie wystarcza.
- **SAFE-06** (planowane, etap 1) Cloudflare Turnstile chroni logowanie, rejestrację i wysyłkę kodu. Jego skrypt działa tylko pod adresem logowania. Wynik sprawdza serwer.
- **SAFE-07** (planowane, etap 1) Limity prób i wysyłki kodów na adres e-mail, adres sieciowy i konto; limity żądań i rozmiaru na każdym adresie API.
- **SAFE-08** (planowane, etap 1) Dziennik zdarzeń bezpieczeństwa: logowania, zmiany zabezpieczeń, tokeny, odmowy dostępu. Żaden dziennik nie zawiera treści zadań, kodów ani tokenów; sprawdza to test.
- **SAFE-10** (planowane, etap 1) Zależności przypięte, skan podatności i sekretów w CI, najmniejsze uprawnienia. Na produkcję trafia tylko kod po zielonych testach. Aplikacje i ich aktualizacje są podpisane.
- **SAFE-14** (planowane, etap 4) Niezależny test penetracyjny przed otwarciem rejestracji; wszystkie poważne uwagi poprawione i sprawdzone ponownie.
- **SAFE-16** (planowane, etap 4) Procedura na wypadek incydentu: kto decyduje, jak odciąć dostęp, wymienić klucze i powiadomić użytkowników oraz urząd. Adres do zgłoszeń w `security.txt`.
- **SAFE-17** (planowane, etap 1) Bazy kont i zadań oraz kopie zapasowe są w jurysdykcji UE, ustawionej przy tworzeniu. Wyjątki, np. sprawdzanie Turnstile, wymienia polityka prywatności.
- **SAFE-18** (planowane, etap 1) Konta właściciela w Cloudflare, GitHubie, u rejestratora domeny i w poczcie mają 2FA na kluczu sprzętowym i drugi klucz w zapasie.

## Wymagania – działanie bez obsługi

- **SAFE-09** (planowane, etap 1) Zaszyfrowana kopia każdego zmienionego konta raz na dobę, poza bazą, trzymana 35 dni. Raz w tygodniu automatyczna próba odtworzenia losowego konta i porównanie z oryginałem.
- **SAFE-11** (planowane, etap 1) Wdrożenie jest stopniowe i wycofuje się samo, gdy rośnie liczba błędów. Zmiana struktury bazy działa ze starą i nową wersją kodu.
- **SAFE-12** (planowane, etap 1) Alarm na e-mail i telefon: niedostępność, wzrost błędów, nieudana kopia lub próba odtworzenia, rozbieżność danych, nietypowy koszt. Monitoring działa poza Cloudflare.
- **SAFE-13** (planowane, etap 1) Tabela ASVS poziomu 2: każde wymaganie ma test, opis albo powód, dla którego nie dotyczy.
- **SAFE-15** (planowane, etap 1) Serwer obsługuje zapis w mniej niż 50 ms, bez czasu sieci, w 95% żądań, dla konta z 5000 zadań w 100 listach.
- **SAFE-19** (planowane, etap 1) Urządzenie i serwer porównują sumy kontrolne plików przy połączeniu. Rozbieżność naprawia się z serwera, bez utraty kolejki, i trafia do alarmów.
- **SAFE-20** (planowane, etap 1) Awaria dostawcy e-maili nie zatrzymuje logowania passkeyem ani zalogowanych urządzeń. Kody da się wysłać przez drugiego dostawcę bez wdrożenia.
- **SAFE-21** (planowane, etap 1) Gdy Turnstile się nie wczyta (blokada reklam, sieć firmowa), użytkownik widzi powód i może zalogować się passkeyem.
- **SAFE-22** (planowane, etap 1) Żadne pojedyncze żądanie nie zajmuje serwera na dłużej niż 1 s. Sprawdza to zestaw złośliwych plików o największym dozwolonym rozmiarze.

## Kryteria sukcesu

- 30 dni bez ręcznej interwencji i bez utraty danych przed betą.
- Pełne odtworzenie konta z kopii w mniej niż godzinę.

## Zostaje po stronie właściciela

Opłaty, zgoda na duże aktualizacje, decyzje przy incydencie, a po starcie publicznym odpowiadanie użytkownikom.
