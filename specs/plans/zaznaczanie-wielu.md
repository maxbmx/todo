# Plan: zaznaczanie wielu zadań (Mac i Windows)

Stan: propozycja, czeka na zgodę właściciela produktu. Kod bez zmian. iPhone poza zakresem – osobne zadanie później.

## Ustalone z właścicielem produktu (2026-12-25)

- Zaznacza: Shift i kliknięcie (zakres), ⌘ / Ctrl i kliknięcie (pojedyncze), Shift i ↑ ↓.
- Działania na wielu naraz: tylko przeciąganie oraz kliknięcie kółka jednego z zaznaczonych, które zamyka wszystkie.
- Bez paska akcji i bez działań masowych w menu.

## Zachowanie

| Czynność | Wynik |
| --- | --- |
| Kliknięcie zadania | Zaznacza tylko je; od niego liczy się zakres |
| Shift i kliknięcie | Wszystko od zadania początkowego do klikniętego, w kolejności na ekranie, także przez granice sekcji i kolumn |
| ⌘ (Mac) / Ctrl (Windows) i kliknięcie | Dodaje albo odejmuje jedno zadanie |
| Shift i ↑ ↓ | Powiększa albo zmniejsza zakres o jedno zadanie |
| ↑ ↓, kliknięcie bez klawisza | Wraca do jednego zaznaczonego |
| Esc, ←, zmiana listy lub widoku | Czyści zaznaczenie |
| Przeciągnięcie jednego z zaznaczonych | Jadą wszystkie, w swojej kolejności: w inne miejsce, do sekcji, kolumny, listy w pasku bocznym albo na kosz tablicy |
| Przeciągnięcie niezaznaczonego | Jedzie tylko ono i ono się zaznacza |
| Kółko zaznaczonego, otwartego zadania | Zamyka wszystkie zaznaczone otwarte |
| Kółko zaznaczonego, wykonanego zadania | Otwiera wszystkie zaznaczone wykonane |
| Kółko niezaznaczonego zadania | Dotyczy tylko jego |

Każda operacja to jeden krok ⌘Z i jeden komunikat: „Wykonano 3 zadania”, „Przeniesiono 5 zadań do „Praca › W toku””.

## Założenia do potwierdzenia

| Nr | Założenie |
| --- | --- |
| W1 | Spacja działa jak kółko, czyli zamyka wszystkie zaznaczone. |
| W2 | Backspace, Enter i ⌘↑ ⌘↓ przy kilku zaznaczonych nic nie robią. Kilka zadań usuwa tylko upuszczenie na kosz tablicy. |
| W3 | ⋯ i prawy przycisk myszy zostawiają zaznaczone tylko jedno zadanie i dotyczą tylko jego. |
| W4 | Grupowo zaznacza się zadania główne. Podzadania jadą i zamykają się razem z nimi, nie zaznacza się ich osobno w grupie. |
| W5 | Przeciągana kopia pokazuje chwycone zadanie i obok tekst „3 zadania”; pozostałe znikają ze swoich miejsc na czas przeciągania. Bez nowych cieni i animacji. |
| W6 | W koszu i wynikach wyszukiwania zaznacza się jedno zadanie, jak dziś. |

## Wymagania

- **TASK-15**: zaznaczanie wielu zadań. **TASK-16**: zamykanie i otwieranie zaznaczonych. **DND-13**: przeciąganie zaznaczonych.
- Do zmiany: GEN-04, GEN-13, S-03 i S-07 w `states.md`, UNDO-04, okno skrótów, README.

## Na co uważać w kodzie

- `store.selected` to dziś jedno id. Dochodzi lista zaznaczonych i początek zakresu; `selected` zostaje jako zadanie aktywne.
- Naciśnięcie przycisku na jednym z zaznaczonych nie może od razu zawęzić zaznaczenia, bo nie dałoby się ich przeciągnąć. Zawęża dopiero puszczenie bez ruchu.
- Id zależy od tytułu i numeru wystąpienia, więc po każdej zmianie przesuwa się przy powtórzonych tytułach. Potrzebna jest jedna funkcja rdzenia na wszystkie bloki naraz, nie pętla po pojedynczych przeniesieniach.
- Przeniesienie między plikami: jeden zapis historii dla obu plików, najpierw plik docelowy.
- Ctrl i kliknięcie na Macu to prawy przycisk myszy, dlatego tam działa tylko ⌘.
- Zadanie, które znika z widoku (np. wykonane po 4 s), wypada też z zaznaczenia.

## Kolejność prac

1. **T25 Zaznaczanie** (TASK-15): stan, mysz, klawiatura, wygląd S-03 na wielu wierszach i kartach.
2. **T26 Zamykanie grupowe** (TASK-16): kółko i Spacja, wspólne odliczanie 4 s, komunikat z odmianą liczebnika.
3. **T27 Przeciąganie grupowe** (DND-13): funkcja rdzenia, lista i tablica, pasek boczny, kosz.
4. Pełne testy, code review, oględziny w obu motywach.

## Testy

- **Jednostkowe**: przeniesienie kilku bloków w jednym pliku i między plikami; rozrzucone zadania; powtórzone tytuły; podzadania i opisy; cel wewnątrz zaznaczonej grupy; CRLF; odmiana „1 zadanie, 2 zadania, 5 zadań, 22 zadania”.
- **Zaznaczanie (e2e, lista i tablica)**: zakres w dół, w górę i przez sekcje; zmiana kierunku; ⌘ dodaje i odejmuje; Shift i strzałki; Esc; zmiana listy.
- **Zamykanie**: grupa mieszana, grupa z podzadaniami, kółko spoza grupy, „Cofnij” i ⌘Z przywracają pliki co do bajtu.
- **Przeciąganie**: do sekcji, kolumny, innej listy, Inboxu i na kosz; kolejność zostaje; Esc i upuszczenie na grupę nic nie psują; stan w trakcie i zadania obok.
- **Regresja**: pojedyncze zaznaczanie, dwuklik, strzałki i przeciąganie jednego zadania działają jak dotąd.
- **Wydajność**: 200 zaznaczonych z 1000 zadań, operacja poniżej 50 ms.
