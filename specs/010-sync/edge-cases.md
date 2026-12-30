# Próby zepsucia

Lista dla testera. Każda próba ma jeden oczekiwany wynik i wymaganie, które go opisuje. Próby etapu 1 i 2 stają się testami automatycznymi; oznaczone **ręcznie** wykonuje się na prawdziwych urządzeniach przed bramką etapu.

Zasada nadrzędna: gdy wynik jest niepewny, zadanie zostaje i jest komunikat. Lepszy widoczny duplikat niż ciche zniknięcie.

## Sieć i kolejka

| Próba | Oczekiwany wynik | Wymaganie |
| --- | --- | --- |
| Sieć znika po wysłaniu, przed odpowiedzią | Zmiana wykonana raz | SYNC-04 |
| Ta sama zmiana wysłana ponownie po 100 dniach | Wykonana raz | SYNC-30 |
| Sieć pojawia się i znika co sekundę | Kolejka maleje, kolejność zostaje | SYNC-08 |
| Hotelowe Wi-Fi odpowiada własną stroną | Jak brak sieci, dane bez zmian | SYNC-34 |
| Zamknięcie karty w trakcie zapisu | Zmiana jest cała albo nie ma jej wcale, nigdy tylko na ekranie | SYNC-03 |
| 500 zmian offline naraz | Wszystkie wysłane; interfejs działa w trakcie | SYNC-08, SYNC-03 |
| Zmiana odrzucona przez limit | Zostaje na urządzeniu z komunikatem, następne przechodzą | SYNC-12 |
| Telefon po trzech tygodniach offline ze starym tytułem | Nowszy tytuł z innego urządzenia zostaje | SYNC-06 |

## Zegary i daty

| Próba | Oczekiwany wynik | Wymaganie |
| --- | --- | --- |
| Zegar telefonu ustawiony na 2040 r. | Jego zmiany nie wygrywają na zawsze | SYNC-06 |
| Zegar na 2020 r., usunięcie zadania | Zadanie jest w „Ostatnio usuniętych” 30 dni | SYNC-17 |
| Odhaczenie o 23:59, wysyłka po północy, inna strefa czasowa | Data wykonania z urządzenia, na którym odhaczono | SYNC-06 |
| Zmiana czasu z letniego na zimowy między dwiema zmianami | Kolejność zmian zostaje | SYNC-06 |

## Urządzenie i przeglądarka

| Próba | Oczekiwany wynik | Wymaganie |
| --- | --- | --- |
| Dwie karty, zmiana w obu naraz | Jedna kolejka, obie zmiany, bez duplikatów | SYNC-28 |
| Pełna pamięć urządzenia | Komunikat od razu, zmiana nie udaje zapisanej | SYNC-33 |
| Tryb prywatny | Działa jak cudze urządzenie albo mówi, że nie może zapisać | SYNC-33, SYNC-15 |
| iPhone: praca w karcie Safari, potem dodanie do ekranu początkowego | Nowe logowanie; karta mówi o niewysłanych zmianach | SYNC-14 |
| Safari skasowało dane (**ręcznie**) | Ponowne logowanie, dane z serwera, brak uszkodzonego stanu | SYNC-14 |
| Skradziony laptop z niewysłanymi zmianami, zdalne wylogowanie, laptop łączy się po miesiącach | Zadania i kolejka znikają z dysku, także z drugiej karty | ACC-08 |
| Nowa wersja aplikacji, a potem jej wycofanie | Kopia i kolejka działają w obu | SYNC-10, SAFE-11 |
| Dwa konta na zmianę na jednym komputerze | Zadania i kolejki się nie mieszają | SYNC-27 |
| Cudzy komputer: zamknięcie karty, „Wstecz”, przywrócenie sesji przeglądarki | Żadnych zadań na ekranie ani w pamięci | SYNC-15, ACC-10 |
| ⌘Z po zmianie tego samego zadania na innym urządzeniu | Cofnięte tylko to, czego nikt później nie zmienił | SYNC-16 |

## Zadania, sekcje, listy

| Próba | Oczekiwany wynik | Wymaganie |
| --- | --- | --- |
| Każda para z tabeli „Równoczesne zmiany”, w obu kolejnościach | Wynik z tabeli | SYNC-06 |
| X pod Y i równocześnie Y pod X | Jedna zmiana wygrywa, oba zadania widać | SYNC-06 |
| 50 zadań o tym samym tytule, odhaczenie 37. | Odhaczone dokładnie to | SYNC-05 |
| Awaria w połowie przenoszenia między listami | Zadanie jest w jednej liście | SYNC-07 |
| Dwie listy „Zakupy” utworzone offline | Dwie listy, dwa pliki | SYNC-06, SYNC-32 |
| Lista „CON”, „../../etc”, „🙂”, 300 znaków, sama spacja | Bezpieczna nazwa pliku; nazwa listy bez zmian | SYNC-32 |
| „Żółć.md” zapisane dwoma sposobami Unicode | Jeden plik | SYNC-32 |
| 5000 zadań w 100 listach | Cele wydajności spełnione | SAFE-15, SYNC-09 |

## Folder, iCloud, Obsidian, git

| Próba | Oczekiwany wynik | Wymaganie |
| --- | --- | --- |
| Obsidian zapisuje starszą wersję z poprawką (**także ręcznie**) | Jest poprawka i zmiana z serwera | SYNC-35 |
| Plik wyzerowany do 0 bajtów | Synchronizacja staje i pyta | SYNC-21 |
| Folder przeniesiony, odłączony dysk, wylogowany iCloud (**ręcznie**) | Staje i pyta, konto nietknięte | SYNC-21 |
| Wszystkie listy usunięte na koncie przez agenta lub błąd | Pliki na Macu zostają, pytanie | SYNC-21 |
| Plik niepobrany z iCloud, bez sieci (**ręcznie**) | Czeka, nic nie usuwa | SYNC-22 |
| Kopia konfliktowa iCloud (**ręcznie**) | Pytanie, nie nowa lista | SYNC-24 |
| Zmiana nazwy pliku w Finderze i równoczesna zmiana zadania w telefonie | Jedna lista z nową nazwą pliku i zmianą | SYNC-36 |
| `git checkout` starszej wersji całego folderu | Traktowany jak zmiana użytkownika; historia pozwala wrócić | SYNC-11, SYNC-21 |
| Nierozwiązany konflikt gita w pliku | Plik wstrzymany, wskazany w aplikacji | SYNC-37 |
| Plik w kodowaniu innym niż UTF-8 | Nietknięty, komunikat | SYNC-02 |
| Skopiowana linia z tym samym `^id` | Drugie zadanie, nie to samo | SYNC-20 |
| Ręczne usunięcie 10 linii w edytorze | Przechodzi, komunikat z przywróceniem | SYNC-21 |
| Mac uśpiony na tydzień, zmiany po obu stronach (**ręcznie**) | Po wybudzeniu połączone bez pytania | SYNC-19 |
| Aplikacja usunięta i zainstalowana od nowa, folder i konto pełne | Podgląd, identyczne zadania bez duplikatów | SYNC-23 |
| Folder podłączony do konta A, logowanie na konto B | Pytanie przed jakimkolwiek zapisem | SYNC-38 |
| Drugi komputer też łączy folder | Ostrzeżenie, jeden łącznik | SYNC-18 |

## Konto i ataki

| Próba | Oczekiwany wynik | Wymaganie |
| --- | --- | --- |
| Zmiana identyfikatora konta w żądaniu, w każdym adresie API | Odmowa i wpis w dzienniku | SAFE-01, SAFE-08 |
| Ciasteczko skopiowane na inny komputer | Odmowa | SAFE-05 |
| Przechwycony adres powrotu z logowania | Nie loguje | ACC-21 |
| 1000 błędnych kodów na cudzy e-mail | Właściciel nadal loguje się passkeyem | ACC-20 |
| Sprawdzanie, czy e-mail ma konto, po treści i czasie odpowiedzi | Brak różnicy | ACC-05 |
| Przejęta skrzynka e-mail | Bez drugiego składnika brak zadań, właściciel powiadomiony | ACC-03, ACC-14 |
| Skradziony odblokowany telefon blokuje odzyskanie | Nie może bez drugiego składnika | ACC-07 |
| Utrata e-maila, passkey działa | Zmiana adresu w Ustawieniach | ACC-18 |
| Wylogowanie urządzenia z otwartym połączeniem | Połączenie zamknięte do minuty | ACC-08 |
| Usunięcie konta przy podłączonym folderze | Pliki na Macu zostają | ACC-15 |
| Turnstile zablokowany | Powód i logowanie passkeyem | SAFE-21 |
| Skrypt w tytule, opisie, nazwie listy i nazwie pliku | Zwykły tekst | SAFE-03 |
| Plik 1 MB zbudowany tak, żeby spowolnić odczyt | Odpowiedź do 1 s | SAFE-22 |
| Odtworzenie serwera z wczorajszej kopii | Zmiany z ostatnich 7 dni wracają z urządzeń | SYNC-29, SAFE-09 |
| Awaria Cloudflare | Aplikacja działa offline, alarm przychodzi | SYNC-03, SAFE-12 |

## Agenci

| Próba | Oczekiwany wynik | Wymaganie |
| --- | --- | --- |
| Tytuł z nową linią i `- [ ] Drugie` | Jedno zadanie | AGT-12 |
| Opis z nagłówkiem sekcji lub nagłówkiem pliku | Zwykły tekst opisu | AGT-12 |
| Numer zadania z innego konta | Jak nieznany numer | AGT-05, SAFE-01 |
| Agent usuwa wszystko | Wstrzymany po 50, reszta do cofnięcia jednym ruchem | AGT-13, AGT-06 |
| Agent w pętli dodaje to samo | Limit, a ponowienia bez duplikatów | AGT-09, AGT-11 |
| Token tylko do odczytu próbuje zmiany | Odmowa | AGT-03 |

## Czego nie da się w pełni naprawić

- iCloud potrafi sam odrzucić jedną z dwóch zmian, zanim plik dotrze na Maca. Todo może ją pokazać tylko wtedy, gdy iCloud zostawi kopię konfliktową.
- Zmiany z telefonu zgubionego przed połączeniem z siecią przepadają.
- iPhone nie wysyła zmian w tle, dopóki Todo jest stroną, a nie aplikacją.
- Po utracie e-maila, passkeya, kodów i wszystkich urządzeń konta nie da się odzyskać.
