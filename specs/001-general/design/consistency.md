# Spójność – decyzje

Ten plik zbiera decyzje, które obowiązują w całej aplikacji. Wymaganie GEN-01 i GEN-03.

## Zasada: bez efektów spoza specyfikacji

- Efekty wizualne (cień, poświata, gradient, rozmycie, animacja, kolorowe tło, nowy wygląd elementu) są dozwolone tylko wtedy, gdy są zapisane w specyfikacji.
- Nowy efekt wolno dodać wyłącznie po wspólnym ustaleniu z właścicielem produktu i najpierw zapisać tutaj, nigdy arbitralnie przy okazji innej zmiany.
- Wartości tylko z tokenów ([tokens.md](./tokens.md)); „Ogranicz ruch” = czasy animacji 0.
- Wyjątek od stylów (własny kolor, cień, odstęp, animacja) tylko na wyraźne polecenie właściciela produktu, zapisane w tym pliku z datą.

## Decyzje

- **Edycja w miejscu** (tytuł zadania, nazwa listy, sekcji, kolumny): jeden wygląd – sam kursor, bez ramki, tekst nie przesuwa się. Edytowane zadanie ma tło `bg-edit` (S-04); nazwy są bez tła. Tytuł zadania: kursor na końcu (także po dwukliku). Zmiana nazwy listy w pasku bocznym i kolumny na tablicy (dwuklik) zaznacza całą nazwę, jak w Finderze; nowa lista / sekcja – zaznaczona nazwa domyślna. Nazwa listy w nagłówku i sekcji na liście to zwykłe pole: kursor tam, gdzie kliknięto.
- **iPhone, zadanie**: stuknięcie = edycja w miejscu (tytuł zawija się, „Notatki” pod nim, ⋯ = menu). Stuknięcie w inne zadanie zapisuje bieżące i edytuje następne. Stuknięcie obok zapisuje.
- **Menu i okienka** („…”, menu sekcji, kolor i ikona): zamyka je stuknięcie / kliknięcie gdziekolwiek poza nimi i Esc.
- **Przyciski w paskach**: szare tło `fill`, zaokrąglenie `radius-m`; akcja niszcząca – tekst `red` w pasku i menu, tło `danger` w oknie potwierdzenia. Przycisk dodawania na iPhonie zawsze ten sam pływający + w prawym dolnym rogu (ekran list i lista).
- **Ekran „Listy” na iPhonie** = pasek boczny Maca: Szukaj, Inbox, listy, Ostatnio usunięte; grupy w kartach, ustawienia u góry obok tytułu, w stopce „Nowa lista”.
- **„Opróżnij”** na iPhonie w górnym pasku (tytuł nie jest ucinany), na Macu w nagłówku.
- **Dotyk (iOS Safari / PWA)**: pola tekstowe ≥ 16 px (bez powiększania strony), brak szarego błysku przy stuknięciu, przycisk przygasa pod palcem, efekty najechania tylko dla myszy, przytrzymanie nie otwiera menu systemowego, przeciąganie palcem nie przerywa się po `pointercancel`, warstwa akcji przesunięcia istnieje tylko w trakcie przesunięcia, kolor paska systemu zgodny z wybranym motywem.
- **Przeciąganie**: upuszczenie w pustym miejscu listy (pod ostatnim zadaniem, między sekcjami) trafia do najbliższej sekcji; ramka celu rysowana nad wierszami, zawsze pełna.
- **Komunikat z „Cofnij”** na iPhonie: z lewej, obok pływającego + (nigdy pod nim); bez + na całą szerokość; na ekranie „Listy” nad stopką.
- **Akcje przesunięcia (iPhone)**: odsłonięte ma najwyżej jeden wiersz; stuknięcie gdziekolwiek indziej je chowa; puszczenie palca / przycisku poza wierszem kończy przesunięcie (wiersz nigdy nie zostaje w pół drogi).
- **Przeciąganie sekcji i list**: przestawia się tylko przeciągany element i te, które robią mu miejsce; zadania bez sekcji (kolumna „Bez sekcji”) i Inbox zostają na swoich miejscach w trakcie i po upuszczeniu.
- **Cienie**: tylko to, co unosi się nad treścią – przeciągany element (`shadow-lift`), edytowane zadanie (`shadow-edit`), karta na tablicy (`shadow-card`), menu, okna, wysunięty pasek boczny i pole „Usuń” na tablicy. Przyciski (także pływający +) nie mają cienia.
- **Komunikat z „Cofnij”** opisuje jedną zmianę i cofa tylko ją: każda nowa zmiana (np. przeciągnięcie) zamyka poprzedni komunikat; komunikat bez zmiany do cofnięcia nie ma „Cofnij”. ⌘Z / ⇧⌘Z działają na całej historii.
- **Dźwięk** (ustalone z właścicielem produktu 2026-12-24): cichy „oderwanie” przy podniesieniu zadania, sekcji lub listy, „odłożenie” przy upuszczeniu oraz krótki dwutonowy dźwięk wykonania zadania. Syntezowane, bez plików; wycisza je „Dźwięki” w Ustawieniach (SET-05), tryb cichy telefonu i wyciszenie systemu. Innych dźwięków nie ma.
- **Przeciąganie sekcji i list palcem (iOS)**: tak jak zadań – `pointercancel` po przytrzymaniu nie przerywa przeciągania; kończy je podniesienie palca.

## Rejestr ustaleń z właścicielem produktu

| Data | Ustalenie |
| --- | --- |
| 2026-12-23 | Obrót uniesionej karty (2,5°) jako jedyny efekt spoza wzorców Apple |
| 2026-12-24 | Animacja wjazdu po upuszczeniu i dojazd sąsiadów (`dur-anim`) |
| 2026-12-24 | Dźwięki: oderwanie, odłożenie, wykonanie zadania |
| 2026-12-24 | Pływający + bez cienia; cienie tylko dla elementów unoszących się nad treścią |
| 2026-12-25 | Apple HIG to punkt odniesienia, nie obowiązek; odstępstwa zapisujemy tutaj |
| 2026-12-25 | Obszar stuknięcia na dotyku co najmniej 44 × 44 px (`hit`), bez zmiany wyglądu przycisków |
| 2026-12-25 | Jeden czas ruchu `dur-anim` (200 ms) i jedna krzywa `ease` dla wszystkiego, także okien i arkusza (`dur-tilt` usunięty) |
| 2026-12-25 | Bez ograniczenia szerokości: nagłówek i treść listy na całą szerokość kolumny, w liście i na tablicy (wycofane krótko obowiązujące 720 px) |
| 2026-12-25 | Cztery zaokrąglenia: 6 / 10 / 14 px i pigułka (`radius-s/m/l/full`) |
| 2026-12-25 | Stan wczytywania: statyczny szkielet ekranu, pojawia się po 200 ms (GEN-11) |
| 2026-12-25 | Nazwa sekcji 18/24 px wszędzie (lista i tablica, Mac i iPhone), bez kreski; 18 px dodane do skali |
| 2026-12-25 | Menu to jeden komponent: ten sam krój, rozmiar i odstępy w liście, sekcji i zadaniu |
| 2026-12-25 | Notatki wycofane: aplikacja pokazuje tylko listy zadań (LIST-08) |
| 2026-12-25 | Bez panelu i arkusza szczegółów: opis i tytuł edytuje się w wierszu, reszta w menu ⋯ |
| 2026-12-25 | Usunięcie zadania bez pytania, z „Cofnij”; pytają tylko operacje nieodwracalne i usunięcie listy |
| 2026-12-25 | Opis w wierszu i na karcie sformatowany, do 3 linii |
| 2026-12-25 | Pole „Usuń” na tablicy w trakcie przeciągania: `pop`, `shadow-pop`, `radius-l`, wjazd od dołu w `dur-anim`, ramka celu w `danger` |
| 2026-12-25 | Szerokość paska bocznego 200–400 px, uchwyt bez własnego wyglądu (tylko kursor i fokus) |
| 2026-12-25 | Podzadania jednego poziomu, wcięte do początku tytułu; na tablicy wewnątrz karty zadania |
| 2026-12-25 | Ruch przy dodaniu i zniknięciu zadania (GEN-14); bez animacji znaku wykonania i bez konfetti |
| 2026-12-25 | Ustawienia: przełączniki dźwięków i wibracji (wibracje tylko tam, gdzie działają), podpis autora |
| 2026-12-25 | Lista najwyżej 720 px (nagłówek i treść, od lewej), tablica na całą szerokość – zastępuje ustalenie „bez ograniczenia szerokości” |
| 2026-12-25 | Komunikat zawsze nazywa czynność i zadanie, np. „Wykonano zadanie „Kupić mleko””; tytuł dłuższy niż 40 znaków jest skracany |
| 2026-12-25 | Sekcja przeciągana nad pasek boczny zwija się do nagłówka przy kursorze (szerokość 240 px), żeby nie zasłaniać list |
| 2026-12-25 | Nagłówek listy (nazwa i przyciski) na całą szerokość; 720 px ogranicza tylko treść listy |
| 2026-12-25 | Przeciągane zadanie, sekcja, kolumna i lista są lekko przezroczyste (`drag-opacity` 0.8), żeby było widać miejsce pod nimi |
| 2026-12-25 | Przeciąganie zadania: na środek innego zadania – podzadanie (ramka), na krawędź – między zadania (linia). Linia zastępuje rozsuwanie wierszy i przygaszoną kopię w miejscu upuszczenia; lista stoi w miejscu |
| 2026-12-25 | Ta sama linia przy zmianie kolejności list, sekcji i kolumn (pionowa); kopia sekcji i kolumny to sam nagłówek. Nic się już nie rozsuwa w trakcie przeciągania |
| 2026-12-25 | Edytowane zadanie: białe tło i delikatny cień (`shadow-edit`), czarny tytuł i opis; w ciemnym motywie czarne tło i biały tekst. Największy kontrast, inny wygląd niż niebieskie zaznaczenie |
| 2026-12-26 | Przeciąganie kilku zadań: plik kart i niebieskie kółko z liczbą zamiast tekstu „3 zadania” |
| 2026-12-26 | Ekran „Listy” na iPhonie: tytuł i ustawienia u góry, grupy w białych kartach jak w Ustawieniach (LIST-10) |
