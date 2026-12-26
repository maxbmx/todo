# Spójność – decyzje

Ten plik zbiera decyzje, które obowiązują w całej aplikacji. Wymaganie GEN-01 i GEN-03.

## Zasada: bez efektów spoza specyfikacji

- Efekty wizualne (cień, poświata, gradient, rozmycie, animacja, kolorowe tło, nowy wygląd elementu) są dozwolone tylko wtedy, gdy są zapisane w specyfikacji.
- Nowy efekt wolno dodać wyłącznie po wspólnym ustaleniu z właścicielem produktu i najpierw zapisać tutaj, nigdy arbitralnie przy okazji innej zmiany.
- Wartości tylko z tokenów ([tokens.md](./tokens.md)); „Ogranicz ruch” = czasy animacji 0.
- Wyjątek od stylów (własny kolor, cień, odstęp, animacja) tylko na wyraźne polecenie właściciela produktu, zapisane w tym pliku z datą.

## Decyzje

Tu są tylko decyzje, których nie ma w wymaganiach. Każda reguła ma jedno miejsce:

| Temat | Gdzie |
| --- | --- |
| Edycja i menu zadania, przesunięcia | TASK-05, TASK-09, TASK-11 |
| Zamykanie menu i okienek | GEN-03 |
| Ekran „Listy” na iPhonie | LIST-10 |
| Przeciąganie | DND-01–DND-13 |
| Komunikat, „Cofnij”, „Opróżnij” | UNDO-03, UNDO-04, [ui/overlays.md](./ui/overlays.md) |
| Szerokość listy | GEN-12 |
| Dotyk (iOS Safari) | [platforms.md](./platforms.md) |

- **Edycja w miejscu** (tytuł zadania, nazwa listy, sekcji, kolumny): jeden wygląd – sam kursor, bez ramki, tekst nie przesuwa się. Edytowane zadanie ma tło `bg-edit` (S-04); nazwy są bez tła. Tytuł zadania: kursor na końcu (także po dwukliku). Zmiana nazwy listy w pasku bocznym i kolumny na tablicy (dwuklik) zaznacza całą nazwę, jak w Finderze; nowa lista / sekcja – zaznaczona nazwa domyślna. Nazwa listy w nagłówku i sekcji na liście to zwykłe pole: kursor tam, gdzie kliknięto.
- **Przyciski w paskach**: szare tło `fill`, zaokrąglenie `radius-m`; akcja niszcząca – tekst `red` w pasku i menu, tło `danger` w oknie potwierdzenia. Przycisk dodawania na iPhonie zawsze ten sam pływający + w prawym dolnym rogu (ekran list i lista).
- **Cienie**: tylko to, co unosi się nad treścią – przeciągany element (`shadow-lift`, karty pod nim `shadow-card`), edytowane zadanie (`shadow-edit`), karta na tablicy (`shadow-card`), menu, okna, wysunięty pasek boczny i pole „Usuń” na tablicy. Przyciski (także pływający +) nie mają cienia.
- **Dźwięk** (ustalone z właścicielem produktu 2026-12-24): cichy „oderwanie” przy podniesieniu zadania, sekcji lub listy, „odłożenie” przy upuszczeniu oraz krótki dwutonowy dźwięk wykonania zadania. Syntezowane, bez plików; wycisza je „Dźwięki” w Ustawieniach (SET-05), tryb cichy telefonu i wyciszenie systemu. Innych dźwięków nie ma.

## Rejestr ustaleń z właścicielem produktu

Tylko obowiązujące ustalenia; zastąpione usuwa się (historia jest w gicie).

| Data | Ustalenie |
| --- | --- |
| 2026-12-23 | Obrót uniesionej karty (2,5°) jako jedyny efekt spoza wzorców Apple |
| 2026-12-24 | Animacja wjazdu po upuszczeniu i dojazd sąsiadów (`dur-anim`) |
| 2026-12-24 | Dźwięki: oderwanie, odłożenie, wykonanie zadania |
| 2026-12-24 | Pływający + bez cienia; cienie tylko dla elementów unoszących się nad treścią |
| 2026-12-25 | Apple HIG to punkt odniesienia, nie obowiązek; odstępstwa zapisujemy tutaj |
| 2026-12-25 | Obszar stuknięcia na dotyku co najmniej 44 × 44 px (`hit`), bez zmiany wyglądu przycisków |
| 2026-12-25 | Jeden czas ruchu `dur-anim` (200 ms) i jedna krzywa `ease` dla wszystkiego, także okien |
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
| 2026-12-25 | Komunikat zawsze nazywa czynność i zadanie, np. „Wykonano zadanie „Kupić mleko””; tytuł dłuższy niż 40 znaków jest skracany |
| 2026-12-25 | Treść listy najwyżej 720 px, od lewej; nagłówek listy i tablica na całą szerokość (GEN-12) |
| 2026-12-25 | Przeciągane zadanie, sekcja, kolumna i lista są lekko przezroczyste (`drag-opacity` 0.8), żeby było widać miejsce pod nimi |
| 2026-12-25 | Przeciąganie zadania: na środek innego zadania – podzadanie (ramka), na krawędź – między zadania (linia). Linia zastępuje rozsuwanie wierszy i przygaszoną kopię w miejscu upuszczenia; lista stoi w miejscu |
| 2026-12-25 | Ta sama linia przy zmianie kolejności list, sekcji i kolumn (pionowa); kopia sekcji i kolumny to sam nagłówek. Nic się już nie rozsuwa w trakcie przeciągania |
| 2026-12-25 | Edytowane zadanie: białe tło i delikatny cień (`shadow-edit`), czarny tytuł i opis; w ciemnym motywie czarne tło i biały tekst. Największy kontrast, inny wygląd niż niebieskie zaznaczenie |
| 2026-12-26 | Przeciąganie kilku zadań: plik kart i niebieskie kółko z liczbą zamiast tekstu „3 zadania” |
| 2026-12-26 | Ekran „Listy” na iPhonie: tytuł i ustawienia u góry, grupy w białych kartach jak w Ustawieniach (LIST-10) |
| 2026-12-26 | Nowe logo z kropek: niebiesko-zielony okrąg z zielonym znakiem wykonania na białym tle (GEN-17) |
