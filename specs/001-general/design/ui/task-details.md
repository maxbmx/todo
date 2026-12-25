# UI — Szczegóły zadania

## 1. Cel widoku
Pełna edycja jednego zadania: tytuł, opis w Markdown, miejsce (lista › sekcja), przeniesienie, wykonanie, usunięcie.

## 2. Layout
- **Mac**: panel po prawej, 330 px, padding 40 × 20 × 20 px, linia 0,5 px `sep` z lewej. W oknie ≤ 1000 px nad listą, `shadow-pop`.
- **iPhone**: arkusz od dołu, 60 px od góry ekranu, zaokrąglenie `radius-l` u góry, tło `bg-2`, padding 8 × 16 px + bezpieczny obszar; pod nim przyciemnienie `scrim`.
- Bloki w kolumnie, odstęp 14 px (iPhone).

## 3. Hierarchia komponentów
- Detail
  - SheetBar (iPhone): uchwyt, tytuł, „Gotowe”
  - TopBar (Mac): „Zamknij”
  - Attention (S-11) – ostrzeżenie, gdy zapis się nie udał
  - TitleBox – tytuł (pole rośnie z tekstem), opis (podgląd Markdown / pole)
  - Where – „Lista › Sekcja”
  - MoveSelect – „Przenieś do…”
  - Actions – „Oznacz jako wykonane” / „Przywróć jako niewykonane”, „Usuń zadanie” (w koszu: „Przywróć”)

## 4. Wygląd

| Element | Mac | iPhone |
| --- | --- | --- |
| Pole tytułu i opisu | tło `card`, ramka 0,5 px `sep`, zaokrąglenie `radius-m`, padding 10 × 12 px | tło `card`, bez ramki, zaokrąglenie `radius-l`, padding 14 × 18 px |
| Tytuł | 17 px semibold | 20 px semibold |
| Opis | 13 px, `text-2`, interlinia 1,45 | 17 px |
| Miejsce | 12 px `muted` | 13 px |
| „Przenieś do…” | 34 px, tło `fill` | 52 px, tło `card`, zaokrąglenie `radius-l` |
| Przyciski akcji | 34 px | 52 px, jedna grupa `card`, linie 0,5 px między przyciskami |
| „Oznacz jako wykonane” | tekst `accent` | tekst `accent` |
| „Usuń zadanie” | tło `danger`, tekst `on-accent`, semibold | to samo |
| Uchwyt arkusza | – | 36 × 5 px, `circle`, zaokrąglenie `radius-full` |

## 5. Interakcje
- Zmiany zapisują się od razu (bez Zapisz / Anuluj).
- Klik w opis (poza linkiem) – edycja tekstu; klik obok – podgląd. Link otwiera się poza aplikacją (TASK-08).
- „Przenieś do…”: lista systemowa list i sekcji (TASK-07).
- Zamknięcie: Mac – „Zamknij”, Esc, klik w inne zadanie; iPhone – „Gotowe”, stuknięcie w tło, pociągnięcie arkusza w dół.
- „Usuń zadanie” – potwierdzenie (UNDO-01).

## 6. Stany widoku
- **Zadanie niewykonane** / **wykonane** (przycisk: „Oznacz jako wykonane” / „Przywróć jako niewykonane”).
- **Zadanie w koszu** – zamiast akcji „Przywróć”.
- **Błąd zapisu** – blok ostrzeżenia na tle `warning` 14%.
- **Pusty opis** – miejsce na opis o wysokości 48 px z podpowiedzią „Notatki”.

## 7. Animacje
- Arkusz: wjazd od dołu i zamknięcie pociągnięciem w `dur-anim`, krzywa `ease`.
- Panel na Macu: bez animacji.

## 8. Responsywność
- > 1000 px: panel obok listy; 701–1000 px: panel nad listą; ≤ 700 px: arkusz.

## 9. Dostępność
- Panel ma etykietę „Szczegóły zadania”; pola: „Tytuł”, „Notatki”, „Przenieś do…”; Esc zamyka.
- Ostrzeżenie o błędzie zapisu ma `role="alert"`.

## 10. Kryteria akceptacji
- [x] Tytuł zawija się i pole rośnie (Mac i iPhone).
- [x] Zmiany zapisują się bez przycisku Zapisz (TASK-06).
- [x] Zamknięcie pociągnięciem w dół (iPhone).
- [x] Czas arkusza z tokenu `dur-anim` (`tests/tokens.test.ts`).
