# UI — Lista zadań

## 1. Cel widoku
Szybkie przeglądanie, dodawanie i odhaczanie zadań jednej listy przy minimalnej liczbie interakcji (od otwarcia do zapisanego zadania ≤ 3 kroki).

## 2. Layout
- **Mac**: kolumna treści obok paska bocznego; treść najwyżej 720 px, od lewej, nagłówek na całą szerokość (GEN-12).
  - Margines: 40 px u góry, 16 px po bokach, 56 px na dole.
  - Nagłówek, pod nim (16 px odstępu) grupy zadań.
- **iPhone**: pełna szerokość ekranu.
  - Margines: 8 px + bezpieczny obszar u góry, 16 px po bokach, 120 px na dole (miejsce na pływający +).
  - Pasek górny 44 px, nagłówek, grupy zadań.
- Zadania bez sekcji na górze, potem sekcje w kolejności z pliku (SEC-05 na tablicy).
- Odstępy: 4, 8, 12, 16, 24, 40 px.

## 3. Hierarchia komponentów
- MainView (`main.main`)
  - PhoneBar (iPhone): „‹ Listy”, „Więcej” (···)
  - SaveError (pasek błędu zapisu, gdy jest)
  - Header (`header.head`)
    - ListLook – kolorowe kółko z ikoną (przycisk koloru i ikony)
    - ListTitle – pole nazwy edytowane w miejscu (Inbox: zwykły nagłówek)
    - ViewSwitch – Lista / Tablica (Mac)
    - MoreButton (Mac) → menu listy
    - AddButton „+” (Mac)
  - Groups
    - Group (bez sekcji, potem każda sekcja)
      - SectionHeader – nazwa sekcji, menu sekcji
      - TaskRow ×n
        - Check (kółko)
        - TaskTitle, TaskNotes (opis, do 3 linii)
        - MoreButton ⋯ → menu zadania
        - Warn ⚠ (S-11)
        - Podzadania: TaskRow ×n, „+ Dodaj podzadanie” (TASK-14)
      - InlineAdd – nowe zadanie w miejscu
  - EmptyState
  - Fab „+” (iPhone)
  - Toast z „Cofnij” (Overlays)

## 4. Wygląd

| Element | Mac | iPhone |
| --- | --- | --- |
| Nazwa listy | 28/36 px, bold (700) | 32/40 px, bold |
| Nagłówek sekcji | 18/24 px, semibold, `text`, bez linii | to samo |
| Tytuł zadania | 14/20 px, regular, `text` | 17/24 px, regular |
| Opis pod tytułem (sformatowany, do 3 linii) | 12/16 px, `text-muted` | 14/20 px |
| ⋯ zadania | 28 × 20 px, `muted`, po najechaniu / zaznaczeniu | 28 × 24 px (obszar 44 px), w edycji |
| Wiersz zadania | 32 px (padding 6 × 10 px), zaokrąglenie `radius-m`, bez linii | min. 53 px (padding 14 px), linia 0,5 px `sep` na dole, bez zaokrągleń |
| Kółko | 20 × 20 px, obwódka 1 px `circle` | 24 × 24 px |
| Odstęp kółko–tekst | 10 px | 12 px |
| Przyciski w nagłówku | 32 × 32 px, tło `fill`, zaokrąglenie `radius-m`; „+” tło `accent` | „Więcej” 40 × 40 px (obszar stuknięcia 44 px) |
| Pływający + | – | 56 × 56 px, zaokrąglenie `radius-l`, `accent`, bez cienia; 20 px od prawej, 24 px + bezpieczny obszar od dołu |

- Tło białe (`bg`), w ciemnym motywie `bg` ciemne.
- Wykonane: kółko wypełnione `success` z ✓, tytuł `text-muted`, przekreślony.
- Kontenery bez cieni i obramowań.

## 5. Interakcje

### Dodawanie zadania (TASK-02)
- Mac: ⌘N (w przeglądarce N), „+” w nagłówku, dwuklik w puste miejsce, „Dodaj zadanie” w menu sekcji.
- iPhone: pływający +, dwa stuknięcia w puste miejsce.
- Wiersz z przerywanym kółkiem `accent` pojawia się na końcu sekcji, kursor w polu od razu.
- Enter zapisuje i otwiera kolejny pusty wiersz; klik / stuknięcie obok zapisuje i zamyka; Esc anuluje.
- Puste zadanie nie zostaje zapisane.

### Edycja zadania (TASK-05)
- Mac: dwuklik albo Enter na zaznaczonym; iPhone: stuknięcie w zadanie.
- Edycja w miejscu: ten sam krój i położenie tekstu, bez ramki; całe zadanie ma tło `bg-edit` (S-04); kursor na końcu.
- Tytuł zawija się, pod nim pole „Notatki”, po prawej ⋯ (menu, TASK-11).
- Enter (tytuł) / klik obok zapisuje; Esc anuluje zmiany.
- Stuknięcie w inne zadanie zapisuje bieżące i edytuje następne.

### Zaznaczanie (Mac)
- Klik w wiersz zaznacza (S-03); ↑ ↓ zmieniają zaznaczenie, a bez zaznaczenia listę (GEN-13); ⌘↑ ⌘↓ przesuwają zadanie.
- Kilka naraz (Mac i Windows, TASK-15): Shift i klik, ⌘ / Ctrl i klik, Shift i ↑ ↓. Kółko albo Spacja zamyka wszystkie (TASK-16), przeciągnięcie jednego przenosi wszystkie (DND-13), kopia to plik kart z liczbą zadań (13 px, `on-accent` na `accent`).

### Ukończenie zadania (TASK-03)
- Kółko, Spacja (Mac) albo przesunięcie w prawo (iPhone).
- Kółko wypełnia się `success`, tytuł przekreślony, dźwięk (TASK-10).
- Gdy wykonane są ukryte: zadanie zostaje 4 s, potem znika w 200 ms. Gdy pokazane: zostaje na miejscu.
- Komunikat „Wykonano zadanie „<tytuł>”” z „Cofnij” (UNDO-04).

### Usuwanie
- Menu ⋯ → „Usuń zadanie”; Mac: Delete / Backspace na zaznaczonym; iPhone: przesunięcie w lewo → „Usuń”; tablica: upuszczenie na kosz (DND-10). Bez pytania, z „Cofnij” (UNDO-01).

### Przeciąganie
- Według [../../../005-drag-and-drop/spec.md](../../../005-drag-and-drop/spec.md).

## 6. Stany widoku
- **Pusta lista** – tekst na środku, 110 px od nagłówka, `faint`: teksty według LIST-09 (pusta albo same ukryte wykonane; iPhone: „Stuknij dwa razy…”). Znika, gdy otwarty jest nowy wiersz.
- **Domyślny** – zadania niewykonane, w grupach.
- **Z wykonanymi** – „Pokaż wykonane zadania (n)” w menu; wykonane na miejscu, przekreślone.
- **Błąd zapisu** – pasek nad listą (tło `danger` 12%, `radius-m`): „Nie udało się zapisać zmian…” + „Spróbuj ponownie” (iPhone: „Ponów”); zadania pliku z ⚠ (S-11).
- **Wczytywanie** – szkielet ekranu ([app.md](./app.md#6-stany-widoku), GEN-11).

## 7. Animacje
- Dodanie i zniknięcie zadania: GEN-14.
- Kółko (wypełnienie): 200 ms (`dur-anim`).
- Zniknięcie wykonanego: przezroczystość w `dur-anim`, krzywa `ease`, po 4 s.
- Tło najechania i zaznaczenia: 200 ms.
- Przeciąganie: wiersze stoją, ruszają się kopia i linia albo ramka celu; wjazd po upuszczeniu i obrót – wszystko `dur-anim`, krzywa `ease`.
- `prefers-reduced-motion`: wszystko natychmiast.

## 8. Responsywność
- ≤ 700 px – układ iPhone (tabela wyżej).
- Długie tytuły zawijają się (`overflow-wrap: anywhere`); w edycji na iPhonie pole rośnie z tekstem.
- Na dotyku pola ≥ 16 px; przytrzymanie nie zaznacza tekstu i nie otwiera menu systemowego.

## 9. Dostępność
- Każdy wiersz ma etykietę „<tytuł>, wykonane / niewykonane, sekcja <nazwa>”; wiersz jest fokusowalny; fokus z klawiatury: obwódka 2 px `accent`, odsunięta 2 px.
- Kółko to przycisk z etykietą „Oznacz jako wykonane” / „Oznacz jako niewykonane”.
- Przyciski ikonowe mają `aria-label` („Więcej”, „Dodaj nowe zadanie”, „Nowe zadanie”, „Zmień kolor i ikonę”, „Więcej: <tytuł>”).
- Pole nazwy listy: etykieta „Nazwa listy”; pole nowego zadania: „Tytuł nowego zadania”.
- Kontrast tekstu AA w obu motywach (`muted` i `text-muted` na `bg`).

## 10. Kryteria akceptacji
- [x] Brak przewijania poziomego przy 320 px (pomiar).
- [x] Obsługa bez myszy na Macu: ⌘N, ↑ ↓, Enter, Spacja, Delete, Esc (GEN-04).
- [x] Długie tytuły zawijają się (Mac i iPhone).
- [x] Pusta lista, domyślny, z wykonanymi, błąd zapisu – obsłużone.
- [x] Pole nowego zadania ma fokus od razu, także po stuknięciu w + na iPhonie (TASK-02).
- [x] Obszar stuknięcia kółka 44 × 46 px (kółko 24 × 24; obszar rośnie w prawo, bo wiersz przycina lewą krawędź) – GEN-06.
- [x] Treść najwyżej 720 px, nagłówek na całą szerokość (GEN-12).
