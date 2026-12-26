# Stany zadania i kursory

Zadanie ma 11 stanów: standardowe wzorce Apple plus to, czego wymaga przeciąganie i zapis do plików. Każdy znak ma jedno znaczenie i jeden wygląd w wierszu, na karcie, na Macu i na iPhonie. Wartości (`accent`, `dur-hold`…) to tokeny z [tokens.md](./tokens.md).

- Wiersz i karta zachowują się tak samo: te same stany, to samo tło.
- Kolor nigdy nie występuje sam: każdy stan ma też kształt lub znak.
- Jedyny efekt spoza standardowych wzorców to lekki obrót uniesionej karty.

## Stany

| Stan | Kiedy | Wygląd | Wyjście |
| --- | --- | --- | --- |
| S-01 Domyślny | Brak interakcji | Kółko 20 px (iPhone 24 px), `stroke` w `circle`; tytuł `text`; opis `text-muted`, do 3 linii (TASK-12) | – |
| S-02 Najechanie | Kursor (Mac) / dotknięcie (iPhone; dłużej niż `dur-hold` → S-07) | Tło `bg-hover` | Kursor odchodzi, palec puszcza |
| S-03 Zaznaczone | Klik, ↑ ↓, wynik wyszukiwania; kilka: Shift / ⌘ / Ctrl i klik, Shift i ↑ ↓ (TASK-15) | Tło `bg-selected`, widoczne ⋯ (przy kilku tylko po najechaniu); układ się nie zmienia | Esc, ←, inne zadanie |
| S-04 Edycja w miejscu | Dwuklik, Enter na zaznaczonym (Mac); stuknięcie (iPhone) | Tło `bg-edit` z delikatnym cieniem `shadow-edit` pod całym zadaniem (bez tła S-03), tytuł i opis w `text-edit` (kontrast co najmniej 15:1); pole tytułu (zawija się, kursor na końcu), pod nim „Notatki”, po prawej ⋯ | Enter (Mac) / klik obok zapisuje; Esc anuluje |
| S-05 Wykonane | Kółko, Spacja, akcja „Wykonane” | Kółko `success` z ✓, tytuł `text-muted` przekreślony; przy ukrytych wykonanych znika po `dur-done` w `dur-anim` | Ponowny klik w kółko |
| S-06 Nowe | ⌘N, +, dwuklik w puste miejsce | Przerywane kółko `stroke` w `accent`, pole „Nowe zadanie” | Enter zapisuje i otwiera kolejne; klik obok zapisuje; Esc anuluje |
| S-07 Uniesione | Ruch o 6 px (Mac) / przytrzymanie `dur-hold` (dotyk) | Kopia na `card`, `shadow-lift`, przezroczystość `drag-opacity` (widać, co jest pod nią), obrót 2,5° narastający w `dur-anim` i cofany przy upuszczeniu; zadanie, sekcja, kolumna i lista zostają na swoim miejscu z przezroczystością 40%, inne elementy się nie ruszają; kopia sekcji i kolumny to sam nagłówek; przy kilku zadaniach kopia to plik kart, przesuniętych o 4 px, z liczbą na `accent` w lewym górnym rogu (DND-13) | Puszczenie zapisuje; Esc przywraca |
| S-08 Cel upuszczenia | W trakcie S-07 nad sekcją, kolumną, zadaniem, pod które trafi jako podzadanie (DND-11), listą w pasku bocznym | Obwódka `stroke-target` w `accent`; między zadaniami, sekcjami, kolumnami (pionowo) i listami linia tej samej grubości i koloru, dla podzadań wcięta. Leżą nad przeciąganą kopią | Zmiana celu, koniec |
| S-09 Akcje przesunięcia (iPhone) | Przesunięcie wiersza | Prawo: „Wykonane” na `success` (dla wykonanego „Przywróć” na `accent`); lewo: „Usuń” na `danger`; pełne przesunięcie wykonuje akcję | Stuknięcie akcji / obok |
| S-10 Fokus | Tab, VoiceOver | Pierścień fokusu w `accent`; VoiceOver: tytuł, status, sekcja; Enter zaznacza, Spacja odhacza | Inny element |
| S-11 Wymaga uwagi | Zmiana nie zapisała się w pliku | Ikona ⚠ 16 px w `warning`; nad listą pasek z „Spróbuj ponownie” | Udany zapis |

Zadanie w „Ostatnio usuniętych” to S-01 z tytułem `text-muted`, bez kółka i bez przeciągania.

Łączenie: status (S-01, S-05, S-06) + najwyżej jedno tło (S-03 > S-02) + znaczniki (S-08, S-10, S-11); S-04 i S-07 zawsze wygrywają.

## Kursory (Mac/Windows)

| Element | Kursor |
| --- | --- |
| Pola edytowane jednym kliknięciem (nazwa listy w nagłówku, nazwa sekcji, pola edycji, nowe zadanie) | I-belka |
| Tytuł zadania w wierszu, wiersz, lista w pasku bocznym, przyciski, menu, elementy nieaktywne | Strzałka |
| Karta na tablicy, nagłówek kolumny | Otwarta dłoń |
| W trakcie przeciągania | Zaciśnięta dłoń |
| Uchwyt szerokości paska bocznego | Strzałki w bok (`col-resize`) |
| Linki | Rączka |
