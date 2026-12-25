# Plan: poprawki interfejsu – 24 cele `/goal`

Stan sprawdzony na `main` @ `24a35d4` (2026-12-25): `svelte-check` 0 błędów, 65 testów jednostkowych, e2e Chrome (Mac i telefon) 86 zaliczonych, 42 pominięte. Safari (WebKit) sprawdza CI.

Miejsce tego pliku w repozytorium: `specs/plans/poprawki-ui.md`. Cele odwołują się do tej ścieżki. Folder `specs/plans/` jest bezpieczny dla `scripts/coverage.mjs`, który czyta tylko foldery `NNN-nazwa`.

## 1. Decyzje

### Ustalone z właścicielem produktu (2026-12-25)

| Nr | Decyzja |
| --- | --- |
| D1 | Panel i arkusz szczegółów znikają. Opis edytuje się w wierszu, pozostałe akcje są w menu ⋯. |
| D2 | Usunięcie pojedynczego zadania nie pyta o potwierdzenie, pokazuje komunikat z „Cofnij”. Pytanie zostaje przy usuwaniu listy, „Usuń na zawsze” i „Opróżnij”. |
| D3 | Przełącznik haptyki widać tylko na urządzeniach, na których wibracje działają. |
| D4 | Nowe animacje: dodanie zadania, usunięcie i zniknięcie zadania, pojawienie się kosza na tablicy. Czas `dur-anim`, krzywa `ease`. Bez animacji ptaszka i bez konfetti. |
| D5 | Realizacja na gałęzi `poprawki-ui`, jeden commit na cel. Na `main` trafia całość po sprawdzeniu przez właściciela. |
| D6 | Potwierdzone Z1 (18 px wszędzie), Z3 (opis do 3 linii) i Z7 (podzadania odhaczane razem z zadaniem). |

### Założenia przyjęte w planie (zmień tutaj przed uruchomieniem celu)

| Nr | Założenie | Cel |
| --- | --- | --- |
| Z1 | Nazwa sekcji ma 18/24 px wszędzie: lista i tablica, Mac i iPhone. | T07 |
| Z2 | Menu ⋯ jest także na kartach tablicy (z „Usuń”), obok kosza. Bez tego karty nie da się przenieść do innej listy ani usunąć bez przeciągania. | T12 |
| Z3 | Opis w wierszu i na karcie: sformatowany, najwyżej 3 linie, linki klikalne. Cały tekst w edycji. | T12 |
| Z4 | Bez zaznaczonego zadania ↑ ↓ zmieniają listę. Enter albo → wchodzi do zadań, Esc albo ← wraca do list. | T15 |
| Z5 | Szerokość paska bocznego: 200–400 px, domyślnie 240, lista zachowuje co najmniej 360 px. Dwuklik w uchwyt przywraca 240. | T17 |
| Z6 | Gdy lista docelowa ma sekcję o tej samej nazwie, przeniesiona dostaje numer („W toku 2”). Sekcje się nie łączą. | T18 |
| Z7 | Odhaczenie zadania odhacza też jego otwarte podzadania (jeden krok ⌘Z). Odhaczenie ostatniego podzadania nie zamyka zadania. | T20 |
| Z8 | Licznik listy i kolumny liczy tylko zadania główne. | T20 |
| Z9 | Dźwięki i haptyka są domyślnie włączone. Ustawienia zostają na urządzeniu, nie w folderze. | T22, T23 |

## 2. Wynik weryfikacji Twojej listy

Kolejność jak w zgłoszeniu. „Wykonalne” oznacza, że da się wdrożyć na obecnej architekturze bez nowych bibliotek.

| # | Zadanie | Wynik | Co było do uzupełnienia lub poprawienia | Cel |
| --- | --- | --- | --- | --- |
| 1 | Strzałki po listach | Wykonalne | Brakowało: jak wejść z list do zadań samą klawiaturą i jak wrócić. Obecny test GEN-04 zakłada odwrotne zachowanie. | T15 |
| 2 | Tekst wyszukiwarki | Wykonalne | Poprawnie byłoby „którego szukasz”. Wyszukiwarka przeszukuje też opisy i nazwy list, więc tekst powinien to mówić. Tekst jest w dwóch miejscach. | T08 |
| 3 | Usuwanie z menu ⋯, bez karty | Wykonalne, duże | Panel to dziś jedyne miejsce na Macu do edycji opisu, przeniesienia do innej listy i przywrócenia z kosza. Najpierw trzeba przenieść te funkcje. | T12, T13 |
| 4 | Kosz na tablicy | Wykonalne | Brakowało: zachowania na iPhonie, konfliktu z przewijaniem przy dolnej krawędzi i sekcji nad koszem. | T14 |
| 5 | Usuwanie przez Backspace | Już działa | Otwiera okno potwierdzenia, którego Enter nie zatwierdza. Po D2 usuwa od razu, więc potrzebne są zabezpieczenia. | T11 |
| 6 | Zadanie znika po ponownym odhaczeniu | Błąd potwierdzony | Zniknęło 1,3 s po ostatnim odhaczeniu zamiast ok. 4,2 s. Stare odliczanie nie jest kasowane. | T02 |
| 7 | Tekst pustej listy | Wykonalne | Dwa zdania zamiast przecinka. „Nie masz jeszcze zadań” jest nieprawdą, gdy wszystkie są wykonane i ukryte. Na iPhonie „Stuknij”. | T09 |
| 8 | Dwuklik w pasku bocznym | Wykonalne | Musi dotyczyć tylko pustego miejsca, bo dwuklik w nazwę i ikonę listy ma już swoje działanie. | T16 |
| 9 | Usunięcie notatek | Wykonalne, ryzyko danych | Rozpoznawanie notatek musi zostać, inaczej staną się pustymi listami. Lista bez oznaczenia zniknęłaby po usunięciu z niej ostatniego zadania. | T10 |
| 10 | Design system | Częściowo istnieje | Są tokeny, stany, komponenty i opisy widoków. Brakuje odstępów, typografii, warstw, wymiarów oraz wspólnych komponentów menu. | T05 |
| 11 | Zmiana nazwy sekcji zmienia jej miejsce | Inna przyczyna | Sama zmiana nazwy nie przestawia. Sekcje z zadaniami są pokazywane przed pustymi, więc sekcja „skacze” po dodaniu pierwszego zadania. | T03 |
| 12 | Przeniesienie całej sekcji do innej listy, również za pomocą drag n drop | Wykonalne | Brakowało: co przy takiej samej nazwie i co z wykonanymi oraz usuniętymi zadaniami. Tablica nie ma dziś menu sekcji, choć opisuje je `board.md`. | T18 |
| 13 | Pogrubienie w menu sekcji | Błąd potwierdzony | Menu leży wewnątrz nagłówka i dziedziczy 600 / 15 px (menu listy: 400 / 14 px). Trzeba to naprawić przed zmianą na 18 px. | T06 |
| 14 | Podlisty | Wykonalne, największe | Wymaga zmiany konstytucji (zasada III). Przeniesienie zadania do innej listy spłaszcza dziś podzadania. „Dodaj podzadanie” małą literą. | T19, T20 |
| 15 | Dźwięki w ustawieniach | Wykonalne | Brakowało wartości domyślnej i miejsca zapisu. | T22 |
| 16 | Haptyka w ustawieniach | Ograniczone | Safari na iPhonie nie ma wibracji. Chrome na komputerze ma tę funkcję, ale nic nie robi, więc samo sprawdzenie funkcji nie wystarczy. | T23 |
| 17 | Informacja o autorze | Wykonalne | `AGENTS.md` zakazuje danych prywatnych w repozytorium. Trzeba zapisać świadomy wyjątek. | T24 |
| 18 | Nazwy sekcji 18 px, bez kreski | Wykonalne | 18 px nie ma w skali, więc test tokenów by nie przeszedł. Kreska jest pod nazwą sekcji, nie listy, i tylko na Macu. | T07 |
| 19 | Sortowanie sekcji w Inboxie | Błąd potwierdzony | Ta sama przyczyna co #11 i dotyczy każdej listy. W Inboxie widać ją najczęściej, bo nowe sekcje są puste. | T03 |
| 20 | Szerokość paska bocznego | Wykonalne | Brakowało wartości minimum i maksimum, resetu i zachowania przy wąskim oknie. | T17 |
| 21 | Animacje | Wykonalne | Zakres ustalony w D4. Nie mogą działać przy wczytaniu, zmianie listy i zmianach z zewnątrz. | T21 |
| 22 | Przycinanie sekcji | Błąd potwierdzony | Pojemnik z `overflow-x: auto` przycina też w pionie. Dodatkowo Esc nie anuluje przeciągania sekcji, choć wymaga tego DND-08. | T04 |

### Dodatkowe ryzyka, których nie było na liście

- **Skróty na niewidocznym zadaniu**: odhaczone zadanie po zniknięciu nadal jest zaznaczone. Bez pytania o potwierdzenie Backspace usunąłby coś, czego nie widać (T11).
- **Zaznaczanie tekstu w nazwie sekcji** myszą podnosi całą sekcję zamiast zaznaczać tekst (T03).
- **Zmiana nazwy sekcji w trakcie synchronizacji**: gdy ktoś dopisał zadanie tuż pod nagłówkiem, zadanie wypada z sekcji (T03).
- **`npm run verify`** uruchamia też Safari, a CI nie uruchamia `coverage`. Lokalnie potrzebny jest WebKit (T01).

## 3. Protokół wykonania każdego celu

1. **Start**: czyste drzewo na aktualnym `main`; przeczytaj `AGENTS.md`, konstytucję, sekcję celu z tego pliku i wskazane specyfikacje. Założenie niezgodne z kodem: zatrzymaj się i opisz różnicę.
2. **Specyfikacja przed kodem**: zmień `spec.md` obszaru, opis widoku w `design/ui/`, a przy nowym wyglądzie także rejestr ustaleń w `design/consistency.md`. Numery wymagań są podane w celu.
3. **Test przed kodem**: napisz test i pokaż, że nie przechodzi. Przy błędzie nazwa to „<ID> regresja: …” i wpis w `regressions.md`.
4. **Wdrożenie**: tylko zakres celu. Znaleziony obok problem zapisz w sekcji 6, nie naprawiaj.
5. **Testy**: `node scripts/coverage.mjs --write`, potem `npm run verify`. Obecne testy wolno zmienić tylko tam, gdzie cel to wymienia. Nie wolno ich pomijać ani osłabiać.
6. **Oględziny**: zrzuty zmienionego widoku na Macu (1280 × 800) i iPhonie (390 × 844), w jasnym i ciemnym motywie.
7. **Code review**: `git add -A` (inaczej przegląd pominie nowe pliki), potem `/code-review high --include-nits`. Agent bez tej komendy zleca przegląd osobnemu agentowi według listy z sekcji 4. Każda uwaga dostaje status: naprawiona albo odrzucona z powodem. Po poprawkach powtórz krok 5; po naprawie błędu ważnego powtórz też przegląd.
8. **Koniec**: jeden commit na `main` z numerem celu i ID wymagań, push, zielone CI (także Safari). Zaznacz cel w sekcji 6.

Push na `main` publikuje aplikację na GitHub Pages, dlatego każdy cel musi zostawić ją w pełni działającą.

### Jak uruchamiać

- Jeden cel = jedna nowa sesja (`/clear`), w kolejności T01–T24. W sesji może być aktywny tylko jeden cel, a nowy zastępuje poprzedni.
- `/goal` wymaga Claude Code 2.1.139 lub nowszego. Do pracy bez pytań włącz tryb automatyczny.
- Cel ocenia osobny model, który widzi tylko rozmowę. Nie uruchamia komend i nie czyta plików, dlatego każdy cel wymaga pokazania wyników w rozmowie.

## 4. Testy i code review

### Rodzaje testów

| Rodzaj | Kiedy | Co musi sprawdzić |
| --- | --- | --- |
| Jednostkowe (`tests/`) | Zmiana w `src/core/` lub czysta funkcja | Wynik co do bajtu, CRLF i LF, tabulatory, powtórzone nazwy, pusty plik, nieznane pola |
| e2e (`e2e/`) | Każda zmiana w interfejsie | Mac i iPhone, stan w trakcie, elementy obok bez zmian, brak błędów strony |
| Regresja | Każdy błąd | Dokładnie zgłoszony scenariusz, najpierw czerwony |
| Cofanie | Każda zmiana danych | Jedno ⌘Z przywraca plik co do bajtu, ⇧⌘Z ponawia |
| Niefunkcjonalne | Lista, wiersz, przeciąganie | GEN-09 (< 50 ms przy 1000 zadań), GEN-10 (300 gestów), GEN-06 (44 px) |
| Ruch i wygląd | Nowe style | `tokens.test.ts`, „Ogranicz ruch” = 0 ms, ciemny motyw |

Czas testuj zegarem Playwrighta (`page.clock`), nie czekaniem, żeby testy nie były losowe.

### Lista kontrolna przeglądu

- Dane: czy jakakolwiek ścieżka gubi linię pliku, nadpisuje nieodczytany plik albo zapisuje źródło przed celem?
- Historia: czy operacja to jeden krok ⌘Z, a „Cofnij” cofa tylko ją?
- Zakres: czy zmieniło się coś, czego cel nie dotyczy?
- Spójność: Mac i iPhone, lista i tablica, wspólny komponent zamiast kopii.
- Style: tylko tokeny, żadnych nowych efektów poza zapisanymi w specyfikacji.
- Dostępność: rola, etykieta, fokus, obsługa klawiaturą.
- Sprzątanie: martwy kod, style, teksty, testy i dokumenty po usuniętej funkcji.
- Testy: czy test nie przeszedłby bez zmiany? Czy nic nie osłabiono?

## 5. Cele

### Etap 0 – przygotowanie

#### T01 · Przygotowanie repozytorium

Źródło: nowe

**Weryfikacja.** Bez tego T10 i T13 nie przejdą: `coverage.mjs` nie zna wymagań wycofanych, choć `specs/README.md` o nich mówi. Testy e2e nie mają też dostępu do plików, więc nie sprawdzą zapisu ani ⌘Z.

**Zakres**

- Tryb pokazowy (`?demo`): dostęp dla testów e2e do treści plików, zmiany pliku „z zewnątrz” i błędu zapisu. Dziś testy nie widzą plików, a wiele celów wymaga porównania co do bajtu.
- Dodaj ten plik jako `specs/plans/poprawki-ui.md` i link w `specs/README.md`.
- `coverage.mjs`: wymaganie zapisane jako `- **NOTE-01** (wycofane RRRR-MM-DD) …` nie wymaga testu, ale jego ID nie może być użyte w nazwie testu.
- CI uruchamia także `npm run coverage`.
- `AGENTS.md`: `verify` wymaga `npx playwright install chromium webkit`; dodaj krok code review i zasadę „zmiana danych = test ⌘Z” do Definition of Done.

**Gotowe, gdy**

- Zmiany w `src/` tylko dla `?demo`; zwykłe uruchomienie nie udostępnia niczego.
- `npm run verify` przechodzi z zainstalowanym WebKitem.

**Testy**

- Jednostkowy: wydziel sprawdzanie z `coverage.mjs` do funkcji i sprawdź cztery przypadki: aktywne z testem, aktywne bez testu, wycofane bez testu, test z ID wycofanym.
- e2e: odczyt pliku, zmiana z zewnątrz, błąd zapisu (zamyka lukę GEN-05 w `tests.md`), brak dostępu bez `?demo`.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T01 z załączonego pliku poprawki-ui.md (docelowo specs/plans/poprawki-ui.md) jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: coverage.mjs obsługuje wymagania wycofane, CI uruchamia coverage, AGENTS.md opisuje code review i WebKit, testy e2e w trybie ?demo czytają pliki, zmieniają je z zewnątrz i wywołują błąd zapisu, a zwykłe uruchomienie działa bez zmian. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T01. Dowody widoczne w rozmowie: (1) wynik nowych testów; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) git diff --stat potwierdza zakres; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 15 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

### Etap 1 – błędy

#### T02 · Ponowne odhaczenie resetuje odliczanie

Źródło: #6

**Weryfikacja.** Potwierdzone. `toggle()` w `store.svelte.ts` ustawia dwa `setTimeout` i nigdy ich nie kasuje, więc odliczanie z pierwszego odhaczenia działa dalej.

**Zakres**

- TASK-03: każde odhaczenie zaczyna pełne 4 s od nowa; otwarcie zadania kasuje odliczanie.
- Jeden zegar na zadanie. Kasuj go także przy cofnięciu, usunięciu, przeniesieniu, zmianie tytułu i otwarciu innego folderu.
- Popraw nieaktualny komentarz „10 s … 4 s” przy `DONE_SHOW_MS`.

**Gotowe, gdy**

- Odhacz, otwórz, odhacz: zadanie jest widoczne 4 s od ostatniego odhaczenia.
- Otwarte zadanie nigdy nie znika ani nie blednie.
- Dwa zadania o tym samym tytule mają niezależne odliczanie.

**Testy**

- e2e z `page.clock`, Mac i iPhone: 3× odhacz/otwórz co 1,5 s; widoczne w 3,9 s, znika po 4,2 s od ostatniego.
- e2e: odhacz, otwórz, odczekaj 10 s, zadanie nadal jest i ma pełną widoczność.
- e2e: odhacz, ⌘Z, odhacz.
- e2e: dwa zadania „Mleko” odhaczone w odstępie 2 s.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T02 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: wielokrotne odhaczanie i otwieranie zadania zawsze liczy 4 s od ostatniego odhaczenia, a otwarte zadanie nie znika. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T02. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 15 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T03 · Sekcje zostają w kolejności z pliku

Źródło: #11, #19

**Weryfikacja.** Potwierdzone i sprawdzone: `sectionsOf()` w `store.svelte.ts` ustawia najpierw sekcje z zadaniami, potem puste. Próbna zamiana kolejności źródeł naprawiła dodawanie i przeciąganie w Inboxie.

**Zakres**

- SEC-06 (nowe): kolejność sekcji na ekranie = kolejność nagłówków w pliku, w każdej liście i w Inboxie. „Bez sekcji” zawsze pierwsza.
- Kliknięte pole nazwy: przeciąganie myszą zaznacza tekst. Sekcję przenosi się, gdy pole nie ma fokusu.
- `mergeText`: zmiana nazwy nagłówka przy równoczesnym dopisaniu zadania tuż pod nim z zewnątrz zostawia nagłówek i zadanie na miejscu.
- Popraw `data-model.md`, jeśli kolejność nie jest tam opisana wprost.

**Gotowe, gdy**

- Dodanie pierwszego i usunięcie ostatniego zadania nie przestawia sekcji.
- Zmiana nazwy nie przestawia sekcji pustej ani pełnej.
- Pustą sekcję da się przenieść przed pełną i zostaje tam po ponownym otwarciu.

**Testy**

- e2e Inbox, tablica: sekcje A, B, C puste; dodaj zadanie do C; kolejność bez zmian; przenieś B przed A; sprawdź układ i plik.
- To samo na liście i na iPhonie (przytrzymanie).
- e2e: zmiana nazwy pierwszej, środkowej i ostatniej sekcji.
- e2e: zaznaczenie tekstu w nazwie nie daje `.group.lifted`.
- Jednostkowe `merge`: zmiana nazwy + dopisane zadanie pod nagłówkiem, nad nim i na końcu sekcji.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T03 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: kolejność sekcji zawsze odpowiada plikowi: po dodaniu zadania, zmianie nazwy, przeciągnięciu pustej sekcji w Inboxie i scaleniu zmian z zewnątrz. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T03. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 20 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T04 · Uniesiona sekcja nie jest przycinana, Esc anuluje

Źródło: #22

**Weryfikacja.** Potwierdzone zrzutem. `.board` ma `overflow-x: auto`, przez co przeglądarka przycina też w pionie. Osobno: Esc w trakcie przeciągania sekcji nic nie robi, a puszczenie zapisuje nową kolejność.

**Zakres**

- DND-09 (nowe): uniesioną sekcję, z obrotem i cieniem, widać w całości.
- Rysuj ją w warstwie nad aplikacją, tak jak zadania (`.ghost` w `Overlays.svelte`). Powiększanie marginesów tablicy nie wystarczy przy wysokich kolumnach. W tablicy zostaje miejsce o tym samym rozmiarze.
- DND-08: Esc przywraca kolejność także dla sekcji i list, bez zamykania czegokolwiek innego.

**Gotowe, gdy**

- Cień i rogi pełne z każdej strony, także przy krótkiej i bardzo wysokiej kolumnie.
- Przewijanie przy krawędzi i wjazd po upuszczeniu działają jak dotąd.
- Po Esc plik jest bez zmian, a puszczenie przycisku nic nie zapisuje.

**Testy**

- e2e: w trakcie przeciągania żaden przodek uniesionego elementu nie przycina (`overflow` inny niż `visible`).
- e2e: zrzut z kolumną 1-zadaniową i 30-zadaniową, Mac i iPhone.
- e2e: Esc dla sekcji na tablicy, sekcji na liście i listy w pasku bocznym.
- Obecne DND-02, DND-05 i DND-08 przechodzą bez zmian.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T04 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: uniesiona sekcja nie ma przodka, który ją przycina, a Esc anuluje przeciąganie sekcji i list bez zapisu. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T04. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 25 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

### Etap 2 – fundament i drobne zmiany

#### T05 · Spójny design system

Źródło: #10

**Weryfikacja.** Połowa istnieje: `tokens.md`, `components.md`, `states.md`, `consistency.md` i opisy 11 widoków, a test pilnuje kolorów, tekstu, zaokrągleń i ruchu. Brakuje reszty i dlatego podobne elementy są dziś kopiowane.

**Zakres**

- `design/README.md`: jedno wejście z zasadami, spisem i przepisem „jak dodać token, komponent, widok”.
- Nowe tokeny z obecnych wartości: odstępy, role tekstu (rozmiar, interlinia, grubość), warstwy `z-*` (dziś 16 różnych liczb), wymiary układu (240, 272, 290 px).
- Wspólne komponenty: `Menu`, `MenuItem`, `MoreIcon` (dziś 3 kopie ikony i 2 kopie zamykania menu), `Switch` do ustawień.
- `components.md`: dla każdego komponentu warianty, stany, wymiary, dostępność, plik i widoki, w których występuje.
- Popraw rozbieżności dokumentów z kodem. Wartości spoza skali wypisz w rejestrze do decyzji, nie zmieniaj ich.

**Gotowe, gdy**

- Wygląd aplikacji bez zmian.
- Test tokenów obejmuje odstępy, warstwy i role tekstu.
- Każdy komponent z `src/ui` jest w `components.md` i odwrotnie.

**Testy**

- Porównanie zrzutów przed i po wszystkich ekranów z `screens.spec.ts` w obu motywach: 0 różnych pikseli.
- `tokens.test.ts`: `z-index` tylko z tokenów; odstęp spoza skali tylko z listy wyjątków.
- Jednostkowy: lista plików `src/ui/*.svelte` = lista w `components.md`.
- e2e GEN-03: menu listy i sekcji zamyka klik obok i Esc.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T05 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: design/README.md jest wejściem do design systemu, tokeny obejmują odstępy, tekst, warstwy i wymiary, menu to jeden komponent, a porównanie zrzutów przed i po pokazuje 0 różnic. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T05. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 40 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T06 · Menu sekcji bez pogrubienia

Źródło: #13

**Weryfikacja.** Potwierdzone pomiarem: menu sekcji 600 / 15 px, menu listy 400 / 14 px. Menu leży w `<h2>` i dziedziczy jego styl.

**Zakres**

- Menu sekcji poza nagłówkiem, na komponencie `Menu` z T05.
- `overlays.md`: pozycja menu ma jedną rolę tekstu, niezależną od miejsca otwarcia.

**Gotowe, gdy**

- Krój, rozmiar, grubość i odstępy takie same jak w menu listy, na Macu i iPhonie.
- Nagłówek sekcji dla czytnika ekranu nie zawiera pozycji menu.

**Testy**

- e2e regresja: porównaj `font-weight`, `font-size`, `line-height` i `padding` pozycji obu menu, Mac i iPhone.
- Obecne SEC-01–SEC-03 i GEN-03 bez zmian.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T06 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: pozycje menu sekcji mają te same wartości font-weight, font-size, line-height i padding co menu listy na Macu i iPhonie. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T06. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 12 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T07 · Nazwy sekcji 18 px, bez kreski

Źródło: #18

**Weryfikacja.** Wykonalne po T06. 18 px nie ma w skali, więc trzeba je dodać. Kreska to `box-shadow` na `h2` w `Groups.svelte`, tylko na Macu.

**Zakres**

- Skala tekstu: dodaj 18. Rola „nazwa sekcji” 18/24 px, grubość 600 (Z1).
- Usuń kreskę pod nazwą sekcji i martwy styl nagłówków.
- Długa nazwa w kolumnie 272 px nie wypycha licznika.
- Zapisz w rejestrze ustaleń, popraw `task-list.md` i `board.md`.

**Gotowe, gdy**

- 18 px w liście i na tablicy, na Macu i iPhonie, także w trakcie edycji nazwy.
- Edycja nazwy nie przesuwa tekstu ani wierszy pod spodem.

**Testy**

- e2e: rozmiar i brak `box-shadow` w czterech układach.
- e2e: nazwa z 60 znaków na tablicy, licznik widoczny, brak przewijania poziomego przy 320 px.
- `tokens.test.ts` przechodzi.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T07 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: nazwa sekcji ma 18/24 px w liście i na tablicy, na Macu i iPhonie, bez box-shadow, a tokens.md zawiera 18 w skali. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T07. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 12 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T08 · Podpowiedź w wyszukiwarce

Źródło: #2

**Weryfikacja.** Wykonalne. Tekst jest w `SearchModal.svelte` (Mac) i `MainView.svelte` (iPhone).

**Zakres**

- Nowy tekst: **„Wpisz fragment tytułu, opisu lub nazwy listy.”** (zgodnie z SRCH-02).
- Jedno źródło tekstu dla obu miejsc. Pole nadal „Szukaj zadań”.
- Popraw `search.md`.

**Gotowe, gdy**

- Ten sam tekst na Macu i iPhonie; po wpisaniu znaku znika.

**Testy**

- Zmień asercję w `search.spec.ts`, dodaj wariant iPhone.
- e2e: wyszukanie po tytule, opisie i nazwie listy, żeby tekst był prawdziwy.

**Zmiany w obecnych testach:** `e2e/search.spec.ts`: asercja starego tekstu.

```text
/goal Cel T08 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: puste wyszukiwanie na Macu i iPhonie pokazuje „Wpisz fragment tytułu, opisu lub nazwy listy.”, a test potwierdza wyszukiwanie po każdym z trzech pól. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T08. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecne testy wolno zmienić tylko tu: e2e/search.spec.ts: asercja starego tekstu. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 10 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T09 · Teksty pustej listy

Źródło: #7

**Weryfikacja.** Wykonalne. Trzeba rozróżnić listę naprawdę pustą od listy z ukrytymi wykonanymi.

**Zakres**

- Pusta: **„Nie masz jeszcze zadań. Kliknij dwa razy w puste miejsce, aby dodać nowe zadanie.”**
- Same wykonane i ukryte: **„Wszystkie zadania wykonane. Kliknij dwa razy w puste miejsce, aby dodać nowe zadanie.”**
- iPhone: „Stuknij dwa razy…”. Popraw `task-list.md`.

**Gotowe, gdy**

- Tekst znika po otwarciu nowego wiersza i nie miga przez 4 s po odhaczeniu ostatniego zadania.
- Kosz i wyszukiwanie mają swoje teksty bez zmian.

**Testy**

- e2e Mac i iPhone: nowa lista; lista po odhaczeniu wszystkich; lista z samymi usuniętymi zadaniami.
- e2e: brak przewijania poziomego przy 320 px.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T09 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: oba teksty pustej listy pojawiają się we właściwych stanach na Macu i iPhonie. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T09. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 10 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T10 · Usunięcie notatek z aplikacji

Źródło: #9

**Weryfikacja.** Wykonalne, ale łatwo tu uszkodzić dane. Sprawdzone: lista bez oznaczenia we frontmatterze, z której zniknie ostatnie zadanie, jest uznawana za notatkę. Po usunięciu notatek zniknęłaby z aplikacji.

**Zakres**

- NOTE-01–NOTE-03: wycofane. Usuń `NoteView.svelte`, `saveNote`, `noteBody`, `buildNotes`, wiersze notatek, ikonę, `note.md`, wpisy w dokumentach i README.
- LIST-08 (nowe): plik `.md` bez pól wyboru i bez oznaczenia listy nie jest pokazywany ani zmieniany. `isNote` zostaje pod nazwą opisującą plik, który nie jest listą.
- Pliki te nadal są w `store.files`, żeby nowa lista o tej samej nazwie dostała numer, a nie nadpisała pliku.
- Gdy zmiana w aplikacji usuwa ostatnie pole wyboru z listy bez oznaczenia, w tym samym kroku dopisz `view: list`.
- `pomysly.md` zostaje w danych pokazowych jako przypadek testowy.

**Gotowe, gdy**

- Zwykły plik `.md` nie pojawia się nigdzie i nie zmienia się ani o bajt.
- Dopisanie w nim zadania w Obsidianie pokazuje listę.

**Testy**

- Jednostkowe: rozpoznawanie pliku, który nie jest listą (z obecnego `notes.test.ts`).
- e2e: „Pomysły” nie ma w pasku, na iPhonie i w wyszukiwaniu.
- e2e: utworzenie listy „Pomysły” tworzy `pomysly-2.md`, a `pomysly.md` jest bez zmian.
- e2e: lista bez frontmattera, usuń i opróżnij albo przenieś ostatnie zadanie; lista zostaje; ⌘Z przywraca plik co do bajtu.

**Zmiany w obecnych testach:** `e2e/notes.spec.ts` usunięty, `tests/notes.test.ts` przepisany na LIST-08.

```text
/goal Cel T10 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: pliki bez zadań nie są pokazywane ani zmieniane, nowa lista ich nie nadpisuje, a lista bez oznaczenia nie znika po usunięciu ostatniego zadania. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T10. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecne testy wolno zmienić tylko tu: e2e/notes.spec.ts usunięty, tests/notes.test.ts przepisany na LIST-08. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 25 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

### Etap 3 – usuwanie, menu, nawigacja

#### T11 · Usuwanie zadania bez potwierdzenia, Backspace

Źródło: #5

**Weryfikacja.** Backspace i Delete już działają, ale otwierają okno, którego Enter nie zatwierdza. Po D2 zadanie znika od razu, więc skrót musi być bezpieczny. Zgodne z zasadą II konstytucji: potwierdzenie dotyczy operacji nieodwracalnych.

**Zakres**

- UNDO-01: usunięcie zadania (przycisk, przesunięcie, Backspace, Delete) od razu przenosi do kosza i pokazuje „Cofnij”.
- Potwierdzenie zostaje dla: „Usuń na zawsze”, „Opróżnij”, „Usuń listę”. Enter zatwierdza okno.
- Skróty działają tylko na widocznym zadaniu. Gdy zaznaczone zadanie zniknie z widoku, zaznaczenie znika.
- Przytrzymany klawisz usuwa najwyżej jedno zadanie (`event.repeat`). Po usunięciu zaznacza się następne, a przy ostatnim poprzednie.
- Popraw README, listę skrótów i `overlays.md`.

**Gotowe, gdy**

- Backspace w polu tekstowym nigdy nie usuwa zadania.
- Usunięte zadanie wraca przez „Cofnij” i ⌘Z z opisem i miejscem.

**Testy**

- e2e: Backspace i Delete na liście i tablicy, potem „Cofnij”.
- e2e: Backspace w edycji tytułu, wyszukiwaniu, nazwie listy i sekcji.
- e2e: odhacz zaznaczone zadanie, poczekaj aż zniknie, Backspace nic nie usuwa.
- e2e: przytrzymany Backspace usuwa jedno.
- e2e: w koszu Backspace pyta.

**Zmiany w obecnych testach:** testy UNDO-01, TASK-06 i TASK-09, które klikają „Usuń” w oknie potwierdzenia pojedynczego zadania.

```text
/goal Cel T11 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: usunięcie zadania każdą drogą działa od razu z „Cofnij”, a Backspace nie usuwa zadania niewidocznego, edytowanego ani kilku naraz przy przytrzymaniu. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T11. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecne testy wolno zmienić tylko tu: testy UNDO-01, TASK-06 i TASK-09, które klikają „Usuń” w oknie potwierdzenia pojedynczego zadania. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 20 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T12 · Menu ⋯ zadania i opis w wierszu

Źródło: #3

**Weryfikacja.** Wykonalne. To pierwszy z dwóch kroków: wiersz przejmuje funkcje panelu, panel jeszcze zostaje, więc aplikacja cały czas działa.

**Zakres**

- TASK-11 (nowe) menu ⋯: „Przenieś do…” (listy i sekcje), „Usuń zadanie”. W koszu: „Przywróć”, „Usuń na zawsze…”.
- Mac: ⋯ widać po najechaniu, przy fokusie i zaznaczeniu; prawy przycisk myszy otwiera to samo menu. Miejsce na ⋯ jest zarezerwowane, tekst nie skacze.
- iPhone: ⋯ obok ⓘ w edycji (ⓘ i arkusz znikają w T13). W koszu ⋯ widać zawsze. Przesunięcia bez zmian.
- TASK-12 (nowe) opis: w wierszu i na karcie sformatowany, do 3 linii, linki klikalne. Dwuklik albo Enter na Macu edytuje tytuł i „Notatki”, jak na iPhonie (Z2, Z3).
- Długi opis i lista miejsc przewijają się; menu nie wychodzi poza okno.

**Gotowe, gdy**

- Każdą akcję z panelu da się wykonać bez panelu, myszą, klawiaturą i dotykiem.
- Kliknięcie ⋯ nie zaznacza, nie edytuje i nie przeciąga zadania.

**Testy**

- e2e lista i tablica, Mac i iPhone: przeniesienie do innej listy i sekcji, usunięcie, przywrócenie, usunięcie na zawsze.
- e2e: edycja opisu na Macu, zapis po kliknięciu obok, Esc anuluje.
- e2e: link w opisie otwiera się, HTML nie działa.
- e2e: menu klawiaturą (Enter, strzałki, Esc) i prawym przyciskiem.
- GEN-06, GEN-09 i GEN-10.

**Zmiany w obecnych testach:** TASK-05: na Macu edycja obejmuje też „Notatki”.

```text
/goal Cel T12 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: każda akcja z panelu szczegółów jest dostępna z wiersza lub menu ⋯ na liście i tablicy, na Macu i iPhonie, a opis edytuje się w wierszu. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T12. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecne testy wolno zmienić tylko tu: TASK-05: na Macu edycja obejmuje też „Notatki”. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 35 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T13 · Usunięcie panelu i arkusza szczegółów

Źródło: #3

**Weryfikacja.** Wykonalne po T12. Od panelu zależą też: Enter (szuka pola w panelu), wynik wyszukiwania i test helper `openTask`.

**Zakres**

- TASK-06: wycofane. TASK-08 i S-03: opis w wierszu, zaznaczenie to samo tło, bez panelu.
- Usuń ⓘ na iPhonie, `Detail.svelte`, style `.sheet` i `.aside`, próg 1000 px, `task-details.md` i wzmianki w dokumentach oraz README.
- Wynik wyszukiwania zaznacza zadanie i przewija do niego. Na iPhonie podświetla je tłem S-03 do pierwszego stuknięcia.
- Błąd zapisu (S-11): ⚠ przy zadaniu i pasek nad listą wystarczają; sprawdź, że „Spróbuj ponownie” działa.

**Gotowe, gdy**

- Kliknięcie zadania tylko je zaznacza, lista nie zmienia szerokości.
- W kodzie nie ma nieużywanych stylów, importów ani tekstów po panelu.

**Testy**

- Przepisz testy panelu na menu i edycję w wierszu; każda sprawdzana funkcja zostaje pokryta.
- e2e: szerokość listy przed i po kliknięciu taka sama.
- e2e: wynik wyszukiwania poza ekranem i na dalszej kolumnie tablicy, Mac i iPhone.
- `rg "Detail|\.sheet|\.aside" src e2e` nie zwraca odwołań do panelu.

**Zmiany w obecnych testach:** testy TASK-06, TASK-07, TASK-08, SRCH-01, UNDO-01, UNDO-02 i UNDO-05 korzystające z panelu; `openTask`; `screens.spec.ts`.

```text
/goal Cel T13 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: panel i arkusz szczegółów nie istnieją w kodzie, testach i dokumentach, a każda ich funkcja ma test w nowej postaci. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T13. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecne testy wolno zmienić tylko tu: testy TASK-06, TASK-07, TASK-08, SRCH-01, UNDO-01, UNDO-02 i UNDO-05 korzystające z panelu; openTask; screens.spec.ts. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 25 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T14 · Kosz na tablicy przy przeciąganiu

Źródło: #4

**Weryfikacja.** Wykonalne. Dolna krawędź ekranu przewija dziś widok podczas przeciągania, więc bez wyjątku tablica jechałaby, gdy karta jest nad koszem.

**Zakres**

- DND-10 (nowe): po uniesieniu karty na tablicy na dole okna pojawia się pole „Usuń” z ikoną kosza; upuszczenie usuwa jak w UNDO-01.
- Wygląd: tło `pop`, `shadow-pop`, `radius-l`, wysokość 56 px. Nad celem ramka `stroke-target` w `danger`. Zapisz w rejestrze ustaleń.
- Pojawia się od dołu w `dur-anim` (D4). iPhone: nad bezpiecznym obszarem, pływający + ukryty na czas przeciągania.
- Kosz ma pierwszeństwo przed kolumną i wyłącza przewijanie przy dolnej krawędzi. Sekcji nie da się tu upuścić.

**Gotowe, gdy**

- Bez przeciągania kosza nie widać i nie zasłania tablicy.
- Upuszczenie obok kosza albo Esc nic nie usuwa.
- Pozostałe karty zostają na miejscach.

**Testy**

- e2e Mac (mysz) i iPhone (dotyk): usuń, „Cofnij”, karta wraca na to samo miejsce.
- e2e: Esc nad koszem; wyjście znad kosza i upuszczenie w kolumnie.
- e2e: kolumna wyższa niż okno, karta nad koszem przez 1 s, brak przewijania.
- e2e: przeciąganie sekcji i widok listy nie pokazują kosza.
- DND-05 (`pointercancel`) nad koszem.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T14 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: kartę da się usunąć przez upuszczenie na kosz myszą i palcem, cofnąć, a Esc i upuszczenie obok niczego nie usuwają. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T14. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 25 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T15 · Strzałki po listach i zadaniach

Źródło: #1

**Weryfikacja.** Wykonalne po T13. Reguła bez dodatkowego stanu: nie ma zaznaczonego zadania, więc strzałki zmieniają listę.

**Zakres**

- GEN-13 (nowe): bez zaznaczonego zadania ↑ ↓ przechodzą po Inbox, listach i „Ostatnio usunięte” w kolejności z paska, bez zawijania.
- Enter albo → zaznacza pierwsze zadanie. Esc albo ← czyści zaznaczenie i wraca do list (Z4). Klik w zadanie przełącza na zadania.
- Fokus klawiatury idzie za wybraną listą. Enter i Spacja nie uruchamiają przy tym ponownie przycisku w pasku.
- ⌘↑ ⌘↓ bez zmian. Popraw GEN-04, `states.md`, README i okno skrótów.

**Gotowe, gdy**

- Kliknięcie listy i 3× ↓ otwiera trzecią listę niżej.
- Strzałki w polu tekstowym, menu, oknie i wyszukiwarce działają jak dotąd.
- Schowany pasek boczny: strzałki nadal zmieniają listę.

**Testy**

- e2e: klik w pasku, ↑ ↓, oba końce listy.
- e2e: klik w zadanie, ↓ idzie po zadaniach; Esc, ↓ zmienia listę.
- e2e: Enter, → i ← na liście, tablicy i pustej liście.
- e2e: usunięcie i odhaczenie zaznaczonego zadania, potem ↓.

**Zmiany w obecnych testach:** GEN-04: przed ↓ dochodzi Enter.

```text
/goal Cel T15 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: po kliknięciu listy strzałki zmieniają listy, po zaznaczeniu zadania chodzą po zadaniach, a Enter, →, ← i Esc przełączają między nimi. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T15. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecne testy wolno zmienić tylko tu: GEN-04: przed ↓ dochodzi Enter. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 20 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T16 · Dwuklik w pasku bocznym tworzy listę

Źródło: #8

**Weryfikacja.** Wykonalne. Na iPhonie odpowiednikiem są dwa stuknięcia w puste miejsce ekranu „Listy”.

**Zakres**

- LIST-03: dwuklik w puste miejsce paska otwiera pole „Nowa lista”, to samo co ⌘⇧N.
- Puste miejsce to tło i odstępy. Nie: wiersze, nazwy, ikony, stopka, przyciski, uchwyt szerokości.
- Popraw `lists-nav.md` i `platforms.md`.

**Gotowe, gdy**

- Dwuklik w nazwę listy nadal zmienia nazwę, a w ikonę otwiera kolory.
- Pusta nazwa i Esc nie tworzą listy.
- Drugi dwuklik przy otwartym polu nie gubi wpisanego tekstu.

**Testy**

- e2e Mac i iPhone: puste miejsce, nazwa, Enter, lista istnieje.
- e2e: dwuklik w nazwę, ikonę, Inbox, „Szukaj” i stopkę nie otwiera pola.
- e2e: schowany pasek wysunięty po najechaniu nie znika w trakcie wpisywania.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T16 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: dwuklik lub dwa stuknięcia w puste miejsce paska i ekranu „Listy” otwierają pole nowej listy, a dwuklik w elementy działa jak dotąd. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T16. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 12 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T17 · Zmiana szerokości paska bocznego

Źródło: #20

**Weryfikacja.** Wykonalne. Szerokość 240 px jest wpisana w `Sidebar.svelte` i `Skeleton.svelte`.

**Zakres**

- SET-04 (nowe): uchwyt na prawej krawędzi paska, tylko okno > 700 px. Zakres i reset według Z5.
- Zapis w ustawieniach urządzenia po puszczeniu, nie w trakcie ruchu. Zła lub zbyt duża wartość jest przycinana przy starcie i zmianie okna.
- Uchwyt poza przewijanym obszarem. Kursor `col-resize`, bez nowych efektów. `role="separator"` z wartościami, ← → zmieniają o 16 px.
- Szkielet wczytywania i wysunięty pasek używają tej samej szerokości.

**Gotowe, gdy**

- Szerokość zostaje po ponownym uruchomieniu oraz po schowaniu i pokazaniu paska.
- Przeciąganie uchwytu nie zaznacza tekstu i nie rusza list.
- Zwężenie okna nie nadpisuje zapisanej szerokości.

**Testy**

- e2e: 240 → 320, przeładowanie, 320.
- e2e: ruch poza oba końce zakresu; okno 720 px.
- e2e: zapisane `9999`, `-5` i tekst nie psują startu.
- e2e: klawiatura i dwuklik w uchwyt.
- e2e iPhone: brak uchwytu.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T17 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: szerokość paska zmienia się myszą i klawiaturą w zakresie 200–400 px, zostaje po przeładowaniu, a błędne zapisane wartości są przycinane. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T17. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 20 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

### Etap 4 – sekcje, podzadania, animacje

#### T18 · Przeniesienie sekcji do innej listy

Źródło: #12

**Weryfikacja.** Wykonalne. Rdzeń nie ma takiej funkcji, a tablica nie ma menu sekcji.

**Zakres**

- SEC-07 (nowe): menu sekcji → „Przenieś do listy…”. Cała sekcja trafia na koniec wybranej listy lub Inboxu.
- SEC-08 (nowe): menu sekcji także w nagłówku kolumny na tablicy, te same pozycje.
- Przenoszony jest surowy blok pliku: wykonane, usunięte, opisy, podzadania, zwykły tekst i nieznane pola. Końce linii dopasowane do pliku docelowego.
- Ta sama nazwa: numer (Z6). Jeden krok ⌘Z. Zapis najpierw do pliku docelowego, potem do źródła.
- DND-12 (dodane 2026-12-25): sekcję z listy i z tablicy można też upuścić na listę lub Inbox w pasku bocznym (Mac). Na iPhonie nie ma paska, więc zostaje menu.
- Komunikat „Przeniesiono sekcję „X” do „Y”” z „Cofnij”. Widok zostaje na liście źródłowej.

**Gotowe, gdy**

- Suma linii z zadaniami w obu plikach przed i po jest taka sama.
- Usunięte zadanie z przeniesionej sekcji wraca z kosza do nowej listy.
- Błąd zapisu nie gubi sekcji.

**Testy**

- Jednostkowe: sekcja pierwsza, środkowa, ostatnia i pusta; CRLF → LF; ta sama nazwa; frontmatter; blok kodu; nagłówek `###`.
- e2e lista i tablica, Mac i iPhone: przenieś, sprawdź oba pliki, ⌘Z przywraca oba co do bajtu.
- e2e: przeniesienie do Inboxu, którego pliku jeszcze nie ma.
- Test błędu zapisu po zapisaniu pierwszego pliku.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T18 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: całą sekcję da się przenieść do innej listy z listy i tablicy bez utraty żadnej linii, a jedno ⌘Z przywraca oba pliki co do bajtu. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T18. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 30 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T19 · Podzadania: format i dane

Źródło: #14

**Weryfikacja.** Wykonalne. Pliki z podzadaniami są już zachowywane, ale przeniesienie do innej listy je spłaszcza: opis podzadania się odrywa, a wnuk staje się dzieckiem (sprawdzone). Zasada III konstytucji opisuje zadanie jako tytuł, opis i status, więc trzeba ją zmienić.

**Zakres**

- Konstytucja 1.3.0: zadanie może mieć podzadania jednego poziomu (zgoda właściciela: to zadanie).
- TASK-13 (nowe) i `data-model.md`: podzadanie to wcięte pole wyboru pod zadaniem, po opisie zadania. Wcięcie jak u istniejących podzadań, inaczej 4 spacje.
- Głębsze poziomy z Obsidiana zostają w pliku i przenoszą się z zadaniem, ale nie są pokazywane.
- Funkcje rdzenia: odczyt, dodanie, zmiana, usunięcie i zmiana kolejności podzadania. Identyfikator podzadania zawiera zadanie nadrzędne.
- Napraw przenoszenie w `move` i `moveTo`: blok zachowuje względne wcięcia. Zadania nie da się wstawić między cudze podzadania.
- Interfejs jeszcze bez zmian.

**Gotowe, gdy**

- Odczyt i zapis pliku z podzadaniami bez edycji nie zmienia bajtu (GEN-08).
- Przeniesienie zadania zachowuje całe drzewo.

**Testy**

- Jednostkowe: tabulator, 2 i 4 spacje, CRLF, opis zadania i podzadania, 3 poziomy, te same tytuły w dwóch zadaniach, znaczniki `*` i `1.`.
- Jednostkowe `merge`: dwa zadania z podzadaniem „Kupić”, zmiana po obu stronach.
- e2e regresja: przeniesienie zadania z drzewem menu i przeciąganiem.
- `perf.test.ts`: 1000 zadań po 5 podzadań < 50 ms.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T19 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: rdzeń odczytuje i zmienia podzadania bez utraty danych, przeniesienie zachowuje całe drzewo, a konstytucja 1.3.0 i data-model.md opisują podzadania. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T19. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) git diff --stat potwierdza zakres; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 30 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T20 · Podzadania w interfejsie

Źródło: #14

**Weryfikacja.** Wykonalne po T12 i T19. Przycisk pod każdym zadaniem zaśmieciłby listę, dlatego pierwsze podzadanie dodaje się z menu.

**Zakres**

- TASK-14 (nowe): podzadania pod zadaniem, wcięte do początku jego tytułu, te same stany S-01–S-11, na liście i karcie.
- Menu ⋯ → „Dodaj podzadanie”. Gdy podzadania już są, pod ostatnim jest „+ Dodaj podzadanie”, w stylu „+ Dodaj zadanie” z tablicy.
- Enter dodaje kolejne, Esc anuluje. Odhaczanie według Z7, liczniki według Z8.
- Podzadanie ma własne menu ⋯: „Przenieś do…” (staje się zwykłym zadaniem) i „Usuń”. Usunięte trafia do kosza z nazwą zadania i wraca pod nie.
- DND-11 (nowe): podzadanie przeciąga się w obrębie swojego zadania i do kosza na tablicy. Przeciąganie zadania zabiera podzadania.
- Wyszukiwanie znajduje podzadania. Strzałki idą po zadaniu i jego podzadaniach.
- Poza zakresem: zwijanie, drugi poziom, zamiana zadania w podzadanie.

**Gotowe, gdy**

- Brak przewijania poziomego przy 320 px, obszar stuknięcia 44 px.
- Zadanie w koszu nie zostawia osieroconych podzadań na liście.

**Testy**

- e2e lista i tablica, Mac i iPhone: dodaj 3 podzadania, odhacz, zmień kolejność, usuń, „Cofnij”.
- e2e: odhaczenie i otwarcie zadania z podzadaniami, jedno ⌘Z.
- e2e: usunięcie i przywrócenie zadania oraz samego podzadania.
- e2e: wyszukanie podzadania i strzałki.
- GEN-06, GEN-09, GEN-10 z podzadaniami.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T20 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: podzadania jednego poziomu da się dodać, edytować, odhaczyć, przestawić, usunąć i wyszukać na liście i tablicy, na Macu i iPhonie. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T20. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 40 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T21 · Animacje dodania i usunięcia

Źródło: #21

**Weryfikacja.** Wykonalne. Zadania mają już płynne rozsuwanie przy przeciąganiu (`flip` w `reorder.ts`), więc trzeba użyć go ponownie.

**Zakres**

- GEN-14 (nowe): nowe zadanie i podzadanie pojawia się w `dur-anim`, a sąsiednie dojeżdżają. Usunięte, przeniesione i ukryte po wykonaniu zanika, a kolejne dojeżdżają.
- Tylko po akcji w aplikacji. Bez animacji przy starcie, zmianie listy i widoku, wyszukiwaniu oraz zmianach z zewnątrz.
- Animuj tylko `transform` i `opacity`. Wpisz do rejestru ustaleń i opisów widoków.

**Gotowe, gdy**

- Szybkie dodanie 5 zadań Enterem nie gubi znaków ani fokusu.
- „Ogranicz ruch”: zmiana natychmiast.
- Zmiana w trakcie animacji nie zostawia elementu w złym miejscu.

**Testy**

- e2e: `getAnimations()` po dodaniu i usunięciu, pozycje po zakończeniu.
- e2e: brak animacji przy zmianie listy i zmianie pliku z zewnątrz.
- e2e z `reducedMotion: "reduce"`.
- e2e: 5 zadań wpisanych bez przerw.
- GEN-09 i GEN-10.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T21 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: dodanie i zniknięcie zadania jest animowane tylko po akcji w aplikacji, tokenami dur-anim i ease, a przy „Ogranicz ruch” zmiana jest natychmiastowa. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T21. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 20 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

### Etap 5 – ustawienia

#### T22 · Ustawienia: dźwięki

Źródło: #15

**Weryfikacja.** Wykonalne. Wszystkie dźwięki przechodzą przez `src/app/sound.ts`.

**Zakres**

- SET-05 (nowe): sekcja „Dźwięki i wibracje”, przełącznik „Dźwięki” (komponent `Switch`), domyślnie włączony.
- Wyłączone: nic nie gra i nie powstaje `AudioContext`. Zmiana działa od razu.
- Popraw `settings.md` („nic więcej”), `consistency.md`, `data-model.md` i TASK-10, DND-06.

**Gotowe, gdy**

- Wybór zostaje po ponownym uruchomieniu. Starsze ustawienia bez tego klucza = włączone.

**Testy**

- e2e Mac i iPhone: wyłącz, odhacz i przeciągnij, `__sounds` puste; włącz, dźwięk wraca bez przeładowania.
- e2e: przeładowanie zachowuje wybór.
- Jednostkowy w `sound.test.ts`.
- e2e: przełącznik klawiaturą, rola `switch`.

**Zmiany w obecnych testach:** „SET-01 iPhone: ustawienia: tylko folder z listami”: nowa nazwa i zakres.

```text
/goal Cel T22 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: przełącznik „Dźwięki” wycisza wszystkie dźwięki od razu i zostaje po przeładowaniu. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T22. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecne testy wolno zmienić tylko tu: „SET-01 iPhone: ustawienia: tylko folder z listami”: nowa nazwa i zakres. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 12 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T23 · Ustawienia: haptyka

Źródło: #16

**Weryfikacja.** Ograniczone przez platformy. `navigator.vibrate` nie istnieje w Safari na iPhonie, a w Chrome na komputerze istnieje, ale nic nie robi.

**Zakres**

- SET-06 (nowe): przełącznik „Wibracje” w tej samej sekcji, domyślnie włączony, widoczny tylko gdy jest `navigator.vibrate` i głównym wskaźnikiem jest palec (`pointer: coarse`).
- Jedna funkcja `haptic()` zamiast dwóch wywołań w `dnd.svelte.ts` i `reorder.ts`.
- `platforms.md`: gdzie działa i dlaczego nie na iPhonie i Macu.

**Gotowe, gdy**

- Na iPhonie i komputerze przełącznika nie ma, a nagłówek sekcji brzmi „Dźwięki”.
- Wyłączone: ani jednego wywołania wibracji.

**Testy**

- e2e `iphone-chrome` (udaje Androida): przełącznik jest; podstaw `navigator.vibrate` i policz wywołania dla włączonego i wyłączonego.
- e2e `desktop-chrome` i `iphone-safari`: przełącznika nie ma.
- `rg "navigator.vibrate" src` pokazuje jedno miejsce.
- Ręcznie: telefon z Androidem.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T23 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: przełącznik „Wibracje” widać tylko na urządzeniu dotykowym z obsługą wibracji, wyłącza każde wywołanie i zostaje po przeładowaniu. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T23. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 12 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

#### T24 · Ustawienia: informacja o autorze

Źródło: #17

**Weryfikacja.** Wykonalne. `AGENTS.md` zakazuje danych prywatnych, więc wyjątek trzeba zapisać wprost.

**Zakres**

- SET-07 (nowe): na dole Ustawień „Autor: Maksymilian Śleziak, Ageno” i pod spodem „Wersja 0.1.0”, tekst 12 px `muted` (iPhone 15 px).
- Wersja z `package.json` przy budowaniu, nie wpisana ręcznie.
- `AGENTS.md`: wyjątek dla podpisu autora. Bez linków, logo i adresów.

**Gotowe, gdy**

- Podpis widać na stronie głównej Ustawień, nie na podstronie folderu.
- Mieści się przy 320 px.

**Testy**

- e2e Mac i iPhone: podpis i wersja zgodna z `package.json`.
- Zrzuty w obu motywach.
- Jednostkowy: `package.json`, `tauri.conf.json` i `Cargo.toml` mają tę samą wersję.

**Zmiany w obecnych testach:** brak.

```text
/goal Cel T24 z pliku specs/plans/poprawki-ui.md jest wykonany według protokołu z sekcji 3 tego pliku. Stan końcowy: Ustawienia pokazują autora i wersję zgodną z package.json na Macu i iPhonie. Spełnione są wszystkie punkty „Zakres”, „Gotowe, gdy” i „Testy” celu T24. Dowody widoczne w rozmowie: (1) nowe testy uruchomione przed zmianą kodu nie przechodzą, po zmianie przechodzą; (2) końcowy wynik npm run verify z kodem 0 i liczbą testów, bez nowych pominiętych; (3) wynik code review i lista uwag, każda ze statusem naprawiona albo odrzucona z powodem, bez otwartych błędów ważnych; (4) zrzuty zmienionych widoków na Macu i iPhonie w obu motywach obejrzane i opisane; (5) hash commita na main, pusty wynik git status --short i zielone CI dla tego commita. Obecnych testów nie zmieniaj. Nie zmieniaj niczego spoza zakresu. Zatrzymaj się po 10 turach albo gdy potrzebna jest decyzja właściciela i opisz, co zostało.
```

## 6. Postęp i znaleziska

- [x] T01 Przygotowanie repozytorium
- [x] T02 Ponowne odhaczenie resetuje odliczanie
- [x] T03 Sekcje zostają w kolejności z pliku
- [x] T04 Uniesiona sekcja nie jest przycinana, Esc anuluje
- [x] T05 Spójny design system
- [x] T06 Menu sekcji bez pogrubienia
- [x] T07 Nazwy sekcji 18 px, bez kreski
- [x] T08 Podpowiedź w wyszukiwarce
- [x] T09 Teksty pustej listy
- [x] T10 Usunięcie notatek z aplikacji
- [x] T11 Usuwanie zadania bez potwierdzenia, Backspace
- [x] T12 Menu ⋯ zadania i opis w wierszu
- [x] T13 Usunięcie panelu i arkusza szczegółów
- [x] T14 Kosz na tablicy przy przeciąganiu
- [x] T15 Strzałki po listach i zadaniach
- [x] T16 Dwuklik w pasku bocznym tworzy listę
- [x] T17 Zmiana szerokości paska bocznego
- [x] T18 Przeniesienie sekcji do innej listy
- [x] T19 Podzadania: format i dane
- [x] T20 Podzadania w interfejsie
- [x] T21 Animacje dodania i usunięcia
- [x] T22 Ustawienia: dźwięki
- [x] T23 Ustawienia: haptyka
- [x] T24 Ustawienia: informacja o autorze

Znaleziska spoza zakresu dopisuj tutaj: data, cel, opis, plik.

- 2026-12-25, T21: animacje uruchamiane z kodu trwały w wersji produkcyjnej 0,2 ms zamiast 200 ms; naprawione (`src/app/motion.ts`).
- 2026-12-25, T15: przewijanie do zadania z wyszukiwania nie działało, bo id zawiera znak, którego nie da się zapisać w selektorze CSS; naprawione (`store.reveal`).
- 2026-12-25, T12: na dotyku niewidoczny obszar stuknięcia wiersza zasłaniał linki w opisie; naprawione.
- 2026-12-25: etapy 1–4 mają wspólne commity (T02–T04, T05–T10, T11–T17, T18–T21), bo cele zmieniają te same pliki.
- Do zrobienia osobno: `removeSection`, `renameSection` i `insertTask` nie pomijają nagłówków `##` wewnątrz bloków kodu (`src/core/document.ts`).
