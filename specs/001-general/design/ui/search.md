# UI — Wyszukiwanie

## 1. Cel widoku
Znalezienie zadania w całym folderze w kilka sekund i przejście do niego.

## 2. Layout
- **Mac**: okno na środku, 560 px (maks. szerokość okna − 40 px), 120 px od góry; nad treścią przyciemnienie `scrim`.
- **iPhone**: osobny ekran z polem wyszukiwania (38 px, tło `fill`, `radius-m`) i wynikami jak lista zadań.

## 3. Hierarchia komponentów
- SearchModal (Mac)
  - SearchField – lupa, pole, skrót „esc”
  - Results – wynik ×n: kółko 16 px, tytuł, nazwa listy
  - EmptyHint
- MainView w trybie wyszukiwania (iPhone): pole, grupy wyników

## 4. Wygląd
- Okno: tło `card`, zaokrąglenie `radius-l`, `shadow-dlg`.
- Pole: 16/20 px, padding 16 px, linia 0,5 px `sep` pod spodem.
- Wynik: 14/20 px, padding 8 px, zaokrąglenie `radius-s`; wybrany – tło `bg-selected`; nazwa listy 12/16 px `muted`.
- Wyniki: maks. 360 px wysokości, przewijane.

## 5. Interakcje
- ⌘K (także / i ⌘F) albo „Szukaj” otwiera z fokusem w polu; wyniki zmieniają się przy każdym znaku (SRCH-02).
- ↑ ↓ wybierają wynik, Enter otwiera listę zadania i zaznacza je, Esc zamyka (SRCH-01).

## 6. Stany widoku
- **Puste pole** – „Wpisz fragment tytułu, opisu lub nazwy listy.”
- **Brak wyników** – „Brak wyników.”
- **Wyniki** – lista, pierwszy wybrany.

## 7. Animacje
- Pojawienie okna (skala 0,97 → 1) i przyciemnienie: `dur-anim`, `ease`.

## 8. Responsywność
- ≤ 700 px – ekran wyszukiwania zamiast okna.

## 9. Dostępność
- Pole z etykietą „Szukaj”; wyniki to przyciski; obsługa w całości klawiaturą.

## 10. Kryteria akceptacji
- [x] Obsługa bez myszy (SRCH-01).
- [x] Wielkość liter i polskie znaki bez znaczenia (SRCH-02).
- [x] Wszystkie stany obsłużone.
