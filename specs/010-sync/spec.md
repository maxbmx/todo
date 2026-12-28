# 010 – Synchronizacja

**Status**: Zatwierdzone do wdrożenia (2026-12-28), jeszcze niewdrożone · Dane i protokół: [data-model.md](./data-model.md) · Plan: [plan.md](./plan.md)

Todo dostaje opcjonalne konto. Serwer trzyma te same pliki `.md`, a przeglądarka, aplikacja na Macu i agenci AI synchronizują się z nim.

## Decyzje właściciela produktu (2026-12-27 i 2026-12-28)

- Źródłem prawdy są pliki Markdown, także na serwerze.
- Pełna praca offline od pierwszej wersji.
- Folder na dysku łączy z serwerem tylko jeden komputer (Mac). Dalej pliki rozwozi iCloud Drive.
- Numery zadań zna serwer; w plikach ich nie ma. Wyjątkiem będzie zadanie udostępnione innej osobie (etap 6, poza zakresem tej specyfikacji).
- Odhaczenie wygrywa z usunięciem.
- Tryb bez konta zostaje.

## Wymagania – konto w przeglądarce (etap 1)

- **SYNC-01** (planowane, etap 1) Konto jest opcjonalne. Bez konta aplikacja działa jak dotąd i nie wykonuje żadnego połączenia z serwerem.
- **SYNC-02** (planowane, etap 1) Serwer przechowuje każdy plik `.md` z folderu z listami bajt w bajt, także plik, którego aplikacja nie pokazuje (LIST-08). Plik, który nie jest poprawnym UTF-8, nie jest synchronizowany ani zmieniany, a aplikacja o tym mówi. Nowe konto dostaje pusty `inbox.md`.
- **SYNC-03** (planowane, etap 1) Zmiana jest najpierw zapisana trwale na urządzeniu, w kolejce, a dopiero potem wysyłana. Interfejs nie czeka na sieć: reakcja do 100 ms, także offline.
- **SYNC-04** (planowane, etap 1) Każda zmiana ma niepowtarzalny numer. Ponowiona wysyłka tej samej zmiany nie zmienia niczego drugi raz.
- **SYNC-05** (planowane, etap 1) Każde zadanie i podzadanie ma niezmienny numer, którego nie ma w pliku. Zadanie dodane offline dostaje numer na urządzeniu.
- **SYNC-06** (planowane, etap 1) Równoczesne zmiany z dwóch urządzeń dają wynik z tabeli „Równoczesne zmiany”, niezależnie od kolejności, w jakiej dotrą na serwer. „Wcześniejsza” i „późniejsza” odnoszą się do chwili, w której użytkownik zrobił zmianę, a nie ją wysłał, więc telefon po trzech tygodniach offline nie cofa nowszych zmian. Czas z urządzenia jest poprawiany o różnicę zegarów zmierzoną przy połączeniu i nigdy nie leży w przyszłości; tylko gdy zegar urządzenia skoczył i czasu nie da się ustalić, liczy się kolejność przyjęcia.
- **SYNC-07** (planowane, etap 1) Zmiana dotycząca kilku plików (przeniesienie zadania, usunięcie listy) zapisuje się w całości albo wcale; żadne urządzenie nie widzi stanu pośredniego.
- **SYNC-08** (planowane, etap 1) Po powrocie sieci urządzenie wysyła kolejkę w kolejności powstania i pobiera wszystko od ostatniej znanej wersji. Zmiana odrzucona przez serwer zostaje na urządzeniu i jest widoczna jako błąd (GEN-05).
- **SYNC-09** (planowane, etap 1) Zmiana jest widoczna na drugim otwartym urządzeniu w mniej niż 1 s w 95% przypadków.
- **SYNC-10** (planowane, etap 1) Każda wysyłka podaje wersję protokołu. Serwer przyjmuje kolejkę ze starszej wersji aplikacji, zanim poprosi o aktualizację. Aktualizacja i wycofanie wersji aplikacji nie kasują kopii lokalnej ani kolejki.
- **SYNC-11** (planowane, etap 1) Historia wersji plików jest trzymana 90 dni, coraz rzadziej: każda zmiana z ostatniej doby, potem jedna wersja na godzinę przez tydzień, dalej jedna na dobę. Wersja nadpisana przez konflikt zostaje zawsze całe 90 dni. Urządzenie, którego wspólna wersja jest starsza, wysyła ją razem ze zmianami, więc nie przepadają.
- **SYNC-12** (planowane, etap 1) Limity konta: 1 MB na plik, 1000 plików, 100 MB łącznie. Historia nie wlicza się do limitu. Przekroczenie daje komunikat, a zmiana czeka na urządzeniu.
- **SYNC-13** (planowane, etap 1) Stan synchronizacji jest widoczny w aplikacji: zsynchronizowano, liczba niewysłanych zmian, brak sieci, błąd z „Spróbuj ponownie”. Wygląd powstaje najpierw w `specs/001-general/design/`.
- **SYNC-14** (planowane, etap 1) iPhone: aplikacja zachęca do dodania na ekran początkowy przed zalogowaniem, bo Safari i aplikacja z ekranu początkowego mają osobną pamięć i osobne logowanie. Karta w Safari z niewysłanymi zmianami mówi o nich. Aplikacja prosi o trwałą pamięć i wysyła kolejkę od razu po otwarciu oraz po powrocie sieci.
- **SYNC-15** (planowane, etap 1) „To nie moje urządzenie”: zadania są tylko w pamięci karty, bez kolejki offline; wylogowanie i zamknięcie karty nic po sobie nie zostawiają.
- **SYNC-16** (planowane, etap 1) ⌘Z cofa własną ostatnią zmianę na tym urządzeniu. Nowsze zmiany z innych urządzeń zostają, także w tym samym zadaniu: cofane jest tylko to, czego nikt później nie zmienił.
- **SYNC-17** (planowane, etap 1) Z kontem „Ostatnio usunięte” czyści tylko serwer, po 30 dniach od przyjęcia usunięcia przez serwer. Data `❌` w pliku nie decyduje, więc zły zegar urządzenia niczego nie kasuje.
- **SYNC-27** (planowane, etap 1) Kopia lokalna i kolejka należą do konkretnego konta. Zalogowanie innego konta na tym samym urządzeniu nie pokazuje ich i nie wysyła.
- **SYNC-28** (planowane, etap 1) Kilka kart i okien na jednym urządzeniu ma wspólną kopię i kolejkę: zmiana z jednej jest od razu w drugiej, a wysyła tylko jedna.
- **SYNC-29** (planowane, etap 1) Po odtworzeniu serwera z kopii urządzenia rozpoznają to i wysyłają jeszcze raz zmiany potwierdzone w ostatnich 7 dniach. Nie traktują braku nowszych danych na serwerze jak usunięcia.
- **SYNC-30** (planowane, etap 1) Rozpoznawanie ponowień nie wygasa: serwer pamięta dla każdego urządzenia ostatnią przyjętą zmianę tak długo, jak urządzenie jest na liście.
- **SYNC-31** (planowane, etap 1) Listy i sekcje też mają numery, więc zmiana ich nazwy nie zrywa zmian z innych urządzeń.
- **SYNC-32** (planowane, etap 1) Nazwa pliku to jeden poziom, końcówka `.md`, zapis Unicode NFC, bez znaków i nazw zastrzeżonych w Windows, niepowtarzalna także bez rozróżniania wielkości liter. Sprawdza to serwer i osobno każde urządzenie przed zapisem; ścieżka z serwera nigdy nie wychodzi poza folder.
- **SYNC-33** (planowane, etap 1) Gdy pamięć urządzenia jest pełna lub niedostępna, zmiana nie wygląda na zapisaną: aplikacja mówi o tym od razu i nie przyjmuje po cichu kolejnych.
- **SYNC-34** (planowane, etap 1) Odpowiedź, która nie pochodzi od serwera Todo (strona logowania hotelowego Wi-Fi, błąd pośrednika), jest traktowana jak brak sieci. Nie zmienia kopii ani kolejki.

### Równoczesne zmiany

| Pierwsze urządzenie | Drugie urządzenie | Wynik |
| --- | --- | --- |
| Zmienia jedno zadanie | Zmienia inne w tej samej liście | Obie zmiany |
| Zmienia tytuł | Odhacza | Jedno zadanie: nowy tytuł, odhaczone |
| Zmienia tytuł | Zmienia opis | Jedno zadanie z obiema zmianami |
| Zmienia tytuł | Zmienia tytuł | Późniejszy tytuł; wcześniejszy w historii |
| Zmienia opis | Zmienia opis | Połączenie linii; przy zmianie tej samej linii późniejsza, wcześniejsza w historii |
| Przenosi do innej listy | Odhacza | Jedno zadanie w nowej liście, odhaczone |
| Przenosi do listy A | Przenosi do listy B | Jedno zadanie, w liście z późniejszej zmiany |
| Usuwa | Odhacza | Zostaje, odhaczone |
| Usuwa | Zmienia tytuł lub opis | Zostaje w „Ostatnio usuniętych” z nową treścią |
| Usuwa listę | Dodaje do niej zadanie | Lista zostaje z nowym zadaniem; pozostałe jej zadania są w koszu |
| Usuwa zadanie | Dodaje do niego podzadanie | Zadanie wraca z nowym podzadaniem |
| Robi z X podzadanie Y | Robi z Y podzadanie X | Wygrywa wcześniejsza zmiana; późniejsza jest pomijana, oba zadania widać |
| Opróżnia „Ostatnio usunięte” | Przywraca z nich zadanie | Zadanie przywrócone |
| Zmienia nazwę sekcji | Dodaje do niej zadanie | Zadanie w sekcji z nową nazwą |
| Usuwa sekcję | Dodaje do niej zadanie | Sekcja zostaje z nowym zadaniem |
| Tworzy listę „Zakupy” | Tworzy listę „Zakupy” | Dwie listy; druga dostaje plik z kolejnym numerem |
| Zmienia kolejność list | Zmienia kolejność list | Późniejsza kolejność; żadna lista nie znika |

## Wymagania – folder na Macu (etap 2)

- **SYNC-18** (planowane, etap 2) Folder z serwerem łączy najwyżej jedno urządzenie na konto. Drugie dostaje ostrzeżenie i może przejąć tę rolę; poprzednie przestaje wtedy zapisywać.
- **SYNC-19** (planowane, etap 2) Aplikacja na Macu synchronizuje także z zamkniętym oknem, pokazuje stan w pasku menu i może startować z systemem. Po wybudzeniu Maca nadrabia zmiany bez udziału użytkownika.
- **SYNC-20** (planowane, etap 2) Zmiana w pliku jest porównywana z ostatnią wspólną wersją i przypisywana do zadań: po identyfikatorze bloku Obsidiana, potem po treści i miejscu. Skopiowana linia z tym samym identyfikatorem jest nowym zadaniem. Gdy nie da się wskazać jednego zadania, zostają obie wersje i pojawia się komunikat.
- **SYNC-21** (planowane, etap 2) Synchronizacja staje i pyta, gdy folder jest niedostępny lub pusty, gdy plik z zadaniami stał się pusty (0 bajtów) albo gdy po jednej ze stron, w folderze lub na koncie, zniknęła naraz więcej niż połowa list. Nic nie jest wtedy usuwane po żadnej stronie. Gdy z pliku zniknie naraz co najmniej 5 zadań, zmiana przechodzi, a komunikat pozwala je przywrócić.
- **SYNC-22** (planowane, etap 2) Plik, którego treści iCloud nie pobrał na dysk, nie jest pustym ani usuniętym plikiem: aplikacja prosi system o pobranie i czeka.
- **SYNC-23** (planowane, etap 2) Pierwsze połączenie folderu i konta, gdy zadania są po obu stronach, pokazuje podgląd wyniku. Przed zapisem powstaje kopia obu stron, z której można wrócić.
- **SYNC-24** (planowane, etap 2) Kopia konfliktowa iCloud (np. `praca 2.md` obok `praca.md`) nie trafia na serwer jako lista; aplikacja pokazuje ją i pyta, co z nią zrobić.
- **SYNC-25** (planowane, etap 2) Zapis własnej zmiany do folderu nie wraca na serwer jako nowa zmiana.
- **SYNC-26** (planowane, etap 2) Wszystkie pliki konta można w każdej chwili pobrać jako ZIP, identyczne z tym, co byłoby w folderze.
- **SYNC-35** (planowane, etap 2) Edytor, który zapisze starszą wersję pliku tuż po zmianie z serwera, nie cofa tej zmiany. Plik jest porównywany z obecną i poprzednią wspólną wersją, a za zmianę użytkownika uznaje się tę różnicę, która jest mniejsza. Aplikacja nie zapisuje pliku, który zmienił się w ostatnich 3 s.
- **SYNC-36** (planowane, etap 2) Zmiana nazwy pliku poza aplikacją jest zmianą nazwy, a nie usunięciem listy i dodaniem nowej.
- **SYNC-37** (planowane, etap 2) Plik ze znacznikami konfliktu gita (`<<<<<<<`) nie jest synchronizowany, dopóki użytkownik go nie poprawi; aplikacja wskazuje ten plik.
- **SYNC-38** (planowane, etap 2) Folder jest przypisany do jednego konta. Po zalogowaniu innego aplikacja pyta, zanim cokolwiek wyśle lub zapisze.

## Wymagania – aplikacja na iPhone'a (etap 4)

- **SYNC-39** (planowane, etap 4) Przed zaproszeniem pierwszych osób powstaje aplikacja na iPhone'a z tego samego kodu (Tauri). Kopia i kolejka są w pamięci aplikacji, której system nie czyści jak danych strony. Wymagania etapu 1 i wygląd są takie same jak w przeglądarce.

## Scenariusze akceptacyjne

1. **Samolot (etap 1).** Zakładając, że iPhone jest offline, gdy dodaję trzy zadania i odhaczam jedno, a na Windows zmieniam tytuł odhaczonego, to po powrocie sieci oba urządzenia mają trzy nowe zadania i jedno odhaczone z nowym tytułem.
2. **Zerwane połączenie (etap 1).** Zakładając, że sieć znika po wysłaniu zmiany, ale przed odpowiedzią, gdy urządzenie ponawia wysyłkę, to zadanie istnieje raz.
3. **Miesiąc bez aktualizacji (etap 1).** Zakładając, że aplikacja ma starszą wersję i pięć zmian w kolejce, gdy się łączy, to serwer przyjmuje pięć zmian, a dopiero potem aplikacja prosi o odświeżenie.
4. **Obsidian (etap 2).** Zakładając, że odhaczam zadanie w Obsidianie na iPhonie, gdy iCloud dostarczy plik na Maca, to Todo w przeglądarce pokazuje je jako wykonane.
5. **Zniknięty folder (etap 2).** Zakładając, że folder na Macu nagle jest pusty, gdy działa synchronizacja, to na koncie są wszystkie listy, a Mac pokazuje pytanie.
6. **Spóźniony telefon (etap 1).** Zakładając, że telefon jest offline od trzech tygodni z nowym tytułem zadania, a tydzień temu zmieniłem ten tytuł na Windows, gdy telefon się połączy, to zostaje tytuł z Windows, a tytuł z telefonu jest w historii.
7. **Otwarty edytor (etap 2).** Zakładając, że Obsidian ma otwarty plik, a telefon w tym czasie odhaczył zadanie, gdy Obsidian zapisze swoją starszą wersję z inną poprawką, to są obie zmiany.

Próby zepsucia aplikacji: [edge-cases.md](./edge-cases.md).

## Kryteria sukcesu

- 0 utraconych i 0 zdublowanych zadań w teście losowym: 10 000 przebiegów, 3 urządzenia, losowa kolejność zmian, zerwania i ponowienia.
- Każdy wiersz tabeli „Równoczesne zmiany” ma test w obu kolejnościach.
- 30 dni używania przez właściciela bez ręcznej interwencji i bez utraty danych. To warunek rozpoczęcia bety.

## Poza zakresem

- Konflikty rozstrzygnięte przez sam iCloud, zanim plik dotrze na Maca: Todo nie widzi odrzuconej wersji, chyba że iCloud zostawi kopię konfliktową (SYNC-24).
- Udostępnianie zadań i wspólne listy.
- Szyfrowanie end-to-end: serwer musi czytać pliki, żeby łączyć zmiany i obsługiwać agentów.
- Podłączenie folderu bezpośrednio na Windows i iPhonie.
