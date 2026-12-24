# Kontrakt interfejsu: stany zadania

Zadanie ma 11 stanów: standardowe wzorce Apple plus to, czego wymaga przeciąganie i zapis do plików. Każdy znak ma jedno znaczenie i jeden wygląd w wierszu, na karcie, na Macu i na iPhonie.

## Zasady

- Wiersz i karta zachowują się tak samo: te same stany, to samo tło.
- Jedyny efekt spoza standardowych wzorców to lekki obrót uniesionej karty.
- Efekty wizualne (cień, poświata, gradient, rozmycie, animacja, kolorowe tło, nowy wygląd elementu) tylko wtedy, gdy są zapisane w tym kontrakcie. Nowy efekt wolno dodać wyłącznie po wspólnym ustaleniu z właścicielem produktu i najpierw zapisać tutaj, nigdy arbitralnie przy okazji innej zmiany.
- Kolor nigdy nie występuje sam: każdy stan ma też kształt lub znak.
- Wartości tylko z tokenów (`src/ui/styles.css`); „Ogranicz ruch” = czasy animacji 0.

## Tokeny

| Token | Jasny | Ciemny | Użycie |
| --- | --- | --- | --- |
| `accent` | #007aff | #0a84ff | Zaznaczenie, nowe zadanie, cel upuszczenia, fokus |
| `success` | #34c759 | #30d158 | Wykonane |
| `danger` | #ff3b30 | #ff453a | Usuwanie |
| `warning` | #ff9500 | #ff9f0a | Wymaga uwagi |
| `text` / `text-muted` | #1d1d1f / #8e8e93 | #f5f5f7 / #98989d | Tytuł / notatki, wykonane, usunięte |
| `circle` | #c7c7cc | #48484a | Obwódka kółka |
| `bg-hover` | rgba(120,120,128,0.08) | rgba(120,120,128,0.16) | Najechanie, dotknięcie |
| `bg-selected` | rgba(0,122,255,0.12) | rgba(10,132,255,0.24) | Zaznaczenie |
| `card` / `shadow-card` | #ffffff / 0 1px 3px rgba(0,0,0,0.08) | #2c2c2e / 0 1px 3px rgba(0,0,0,0.5) | Karta |
| `shadow-lift` | 0 12px 32px rgba(0,0,0,0.24) | 0 12px 32px rgba(0,0,0,0.6) | Uniesione |
| `stroke` / `stroke-target` | 1 px / 2 px | 1 px / 2 px | Kółko / cel upuszczenia |
| `dur-anim` | 200 ms | 200 ms | Animacje (rozsuwanie, zanikanie) |
| `dur-tilt` | 150 ms | 150 ms | Obrót uniesionej karty |
| `dur-hold` | 400 ms | 400 ms | Przytrzymanie przed przeciąganiem (dotyk) |
| `dur-done` | 4 s | 4 s | Wykonane zostaje widoczne |

## Stany

| Stan | Kiedy | Wygląd | Wyjście |
| --- | --- | --- | --- |
| S-01 Domyślny | Brak interakcji | Kółko 20 px (iPhone 24 px), `stroke` w `circle`; tytuł `text`; notatki `text-muted`, jedna linia | – |
| S-02 Najechanie | Kursor (Mac) / dotknięcie (iPhone; dłużej niż `dur-hold` → S-07) | Tło `bg-hover` | Kursor odchodzi, palec puszcza |
| S-03 Zaznaczone | Klik, ↑ ↓, wynik wyszukiwania (Mac); ⓘ (iPhone) | Tło `bg-selected`; panel (Mac) / arkusz (iPhone) szczegółów | Esc, „Zamknij”, inne zadanie |
| S-04 Edycja w miejscu | Dwuklik w tytuł, Enter (Mac); stuknięcie (iPhone) | Pole tekstowe, kursor na końcu; na iPhonie także pole „Notatki” pod tytułem i ⓘ po prawej | Enter / klik obok zapisuje; Esc anuluje |
| S-05 Wykonane | Kółko, Spacja, akcja „Wykonane” | Kółko `success` z ✓, tytuł `text-muted` przekreślony; przy ukrytych wykonanych znika po `dur-done` w `dur-anim` | Ponowny klik w kółko |
| S-06 Nowe | ⌘N, +, dwuklik w puste miejsce | Przerywane kółko `stroke` w `accent`, pole „Nowe zadanie” | Enter zapisuje i otwiera kolejne; klik obok zapisuje; Esc anuluje |
| S-07 Uniesione | Ruch o 6 px (Mac) / przytrzymanie `dur-hold` (dotyk) | Kopia na `card`, `shadow-lift`, obrót 2,5° narastający w `dur-tilt` i cofany przy upuszczeniu; w miejscu docelowym kopia 40%; sąsiedzi rozsuwają się w `dur-anim` | Puszczenie zapisuje; Esc przywraca |
| S-08 Cel upuszczenia | W trakcie S-07 nad sekcją, kolumną, listą w pasku bocznym | Obwódka `stroke-target` w `accent` | Zmiana celu, koniec |
| S-09 Akcje przesunięcia (iPhone) | Przesunięcie wiersza | Prawo: „Wykonane” na `success` (dla wykonanego „Przywróć” na `accent`); lewo: „Usuń” na `danger`; pełne przesunięcie wykonuje akcję | Stuknięcie akcji / obok |
| S-10 Fokus | Tab, VoiceOver | Pierścień fokusu w `accent`; VoiceOver: tytuł, status, sekcja; Enter zaznacza, Spacja odhacza | Inny element |
| S-11 Wymaga uwagi | Zmiana nie zapisała się w pliku | Ikona ⚠ 16 px w `warning`; w szczegółach opis i „Spróbuj ponownie” | Udany zapis |

Zadanie w „Ostatnio usuniętych” to S-01 z tytułem `text-muted`, bez kółka i bez przeciągania.

Łączenie: status (S-01, S-05, S-06) + najwyżej jedno tło (S-03 > S-02) + znaczniki (S-08, S-10, S-11); S-04 i S-07 zawsze wygrywają.

## Kursory (Mac/Windows)

| Element | Kursor |
| --- | --- |
| Pola edytowane jednym kliknięciem (nazwa listy w nagłówku, nazwa sekcji, pola w szczegółach, nowe zadanie) | I-belka |
| Tytuł zadania w wierszu, wiersz, lista w pasku bocznym, przyciski, menu, elementy nieaktywne | Strzałka |
| Karta na tablicy, nagłówek kolumny | Otwarta dłoń |
| W trakcie przeciągania | Zaciśnięta dłoń |
| Linki | Rączka |

## Przyciski w szczegółach

- „Oznacz jako wykonane” / „Przywróć jako niewykonane” / „Przywróć” – przycisk akcji z tekstem w `accent` (Mac i iPhone).
- „Usuń zadanie” / „Usuń na zawsze” – cały w `danger`, biały napis, zawsze z potwierdzeniem.

## Spójność (decyzje)

- **Edycja w miejscu** (tytuł zadania, nazwa listy, sekcji, kolumny): jeden wygląd – sam kursor, bez ramki i tła, tekst nie przesuwa się. Tytuł zadania: kursor na końcu (także po dwukliku). Zmiana nazwy listy w pasku bocznym i kolumny na tablicy (dwuklik) zaznacza całą nazwę, jak w Finderze; nowa lista / sekcja – zaznaczona nazwa domyślna. Nazwa listy w nagłówku i sekcji na liście to zwykłe pole: kursor tam, gdzie kliknięto.
- **iPhone, zadanie**: stuknięcie = edycja w miejscu (tytuł zawija się, „Notatki” pod nim, ⓘ = szczegóły). Stuknięcie w inne zadanie zapisuje bieżące i edytuje następne. Stuknięcie obok zapisuje.
- **Menu i okienka** („…”, menu sekcji, kolor i ikona): zamyka je stuknięcie / kliknięcie gdziekolwiek poza nimi i Esc.
- **Przyciski w paskach**: szare tło `fill`, zaokrąglenie `radius`; akcja niszcząca – tekst `danger` (w pasku) albo całe tło `danger` (w szczegółach). Przycisk dodawania na iPhonie zawsze ten sam pływający + w prawym dolnym rogu (ekran list i lista).
- **Ekran „Listy” na iPhonie** = pasek boczny Maca: Szukaj, Inbox, listy, Ostatnio usunięte; stopka „Nowa lista” + ustawienia.
- **„Opróżnij”** na iPhonie w górnym pasku (tytuł nie jest ucinany), na Macu w nagłówku.
- **Dotyk (iOS Safari / PWA)**: pola tekstowe ≥ 16 px (bez powiększania strony), brak szarego błysku przy stuknięciu, przycisk przygasa pod palcem, efekty najechania tylko dla myszy, przytrzymanie nie otwiera menu systemowego, przeciąganie palcem nie przerywa się po `pointercancel`, warstwa akcji przesunięcia istnieje tylko w trakcie przesunięcia, kolor paska systemu zgodny z wybranym motywem.
- **Przeciąganie**: upuszczenie w pustym miejscu listy (pod ostatnim zadaniem, między sekcjami) trafia do najbliższej sekcji; ramka celu rysowana nad wierszami, zawsze pełna.
- **Szczegóły**: tytuł zawsze cały (pole rośnie z tekstem, Enter kończy edycję). Na Macu w oknie węższym niż 1000 px panel nachodzi na listę z cieniem zamiast ją ściskać.
- **Komunikat z „Cofnij”** na iPhonie: z lewej, obok pływającego + (nigdy pod nim); bez + na całą szerokość; na ekranie „Listy” nad stopką.
- **Akcje przesunięcia (iPhone)**: odsłonięte ma najwyżej jeden wiersz; stuknięcie gdziekolwiek indziej je chowa; puszczenie palca / przycisku poza wierszem kończy przesunięcie (wiersz nigdy nie zostaje w pół drogi).
- **Arkusz szczegółów (iPhone)**: uchwyt na górze; zamyka go „Gotowe”, stuknięcie w tło albo pociągnięcie w dół za górny pasek (ponad 90 px).
- **Przeciąganie sekcji i list**: przestawia się tylko przeciągany element i te, które robią mu miejsce; zadania bez sekcji (kolumna „Bez sekcji”) i Inbox zostają na swoich miejscach w trakcie i po upuszczeniu.
- **Cienie**: tylko to, co unosi się nad treścią – przeciągany element (`shadow-lift`), karta na tablicy (`shadow-card`), menu, okna, wysunięty pasek boczny i panel szczegółów w wąskim oknie. Przyciski (także pływający +) nie mają cienia.
- **Komunikat z „Cofnij”** opisuje jedną zmianę i cofa tylko ją: każda nowa zmiana (np. przeciągnięcie) zamyka poprzedni komunikat; komunikat bez zmiany do cofnięcia nie ma „Cofnij”. ⌘Z / ⇧⌘Z działają na całej historii.
- **Dźwięk** (ustalone z właścicielem produktu 2026-12-24): cichy „oderwanie” przy podniesieniu zadania, sekcji lub listy, „odłożenie” przy upuszczeniu oraz krótki dwutonowy dźwięk wykonania zadania. Syntezowane, bez plików; wycisza je tryb cichy telefonu i wyciszenie systemu. Innych dźwięków nie ma.
- **Przeciąganie sekcji i list palcem (iOS)**: tak jak zadań – `pointercancel` po przytrzymaniu nie przerywa przeciągania; kończy je podniesienie palca.
