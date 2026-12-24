# UI — Okna, menu i komunikaty

## 1. Cel widoku
Krótkie decyzje i informacje bez opuszczania bieżącego ekranu: potwierdzenie, menu, wybór koloru i ikony, komunikat z „Cofnij”, lista skrótów.

## 2. Layout
- **Potwierdzenie**: okno na środku, Mac 300 px, iPhone 280 px; pod spodem `scrim`.
- **Menu**: przy przycisku, który je otworzył, min. 210 px.
- **Komunikat**: Mac – na środku u dołu, 24 px od dołu; iPhone – od 16 px z lewej do 92 px z prawej (obok pływającego +), na ekranie „Listy” 72 px wyżej.
- **Skróty klawiszowe** (`?`): okno 640 px, dwie kolumny.

## 3. Hierarchia komponentów
- Overlays
  - ConfirmDialog: tytuł, opis, „Anuluj”, akcja (czerwona przy usuwaniu)
  - Toast: tekst, „Cofnij”
  - ShortcutsDialog
  - DragGhost (kopia przeciąganego elementu)
- Menu listy, menu sekcji
- LookPicker: 8 kolorów, 8 ikon

## 4. Wygląd
- Okno: tło `pop`, zaokrąglenie 14 px, `shadow-dlg`.
- Menu: tło `pop`, zaokrąglenie 12 px, padding 6 px, `shadow-pop`; pozycja 8 × 10 px, zaokrąglenie 8 px; linia 0,5 px `sep` między grupami; akcja niszcząca `red`.
- Komunikat: tło `toast`, tekst `on-accent`, zaokrąglenie 12 px; „Cofnij” `toast-action`, semibold.
- Przyciski potwierdzenia: Mac 32 px, iPhone 44 px / 17 px, zaokrąglenie 12 px.

## 5. Interakcje
- Menu i okienka zamyka klik / stuknięcie obok i Esc (GEN-03).
- Potwierdzenie: Esc = Anuluj, klik w przyciemnienie = Anuluj.
- Komunikat znika po 6 s albo przy następnej zmianie; „Cofnij” cofa tylko swoją zmianę (UNDO-04).

## 6. Stany widoku
- Komunikat z „Cofnij” i bez (informacja).
- Potwierdzenie zwykłe i niszczące.

## 7. Animacje
- Przyciemnienie 150 ms, okno 180 ms (skala 0,97 → 1) – zob. README, czasy poza tokenami.

## 8. Responsywność
- ≤ 700 px: większe przyciski potwierdzenia, komunikat obok pływającego +.

## 9. Dostępność
- Komunikat `role="status"`; potwierdzenie `role="alertdialog"`; skróty `role="dialog"`; menu `role="menu"`, pozycje `menuitem`.

## 10. Kryteria akceptacji
- [x] Menu zamyka się po stuknięciu obok (GEN-03).
- [x] Komunikat nie zasłania pływającego + (UNDO-04).
- [x] „Cofnij” cofa tylko swoją zmianę (UNDO-04).
