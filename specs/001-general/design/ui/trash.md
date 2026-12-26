# UI — Ostatnio usunięte

## 1. Cel widoku
Przywrócenie przypadkowo usuniętego zadania albo listy i trwałe opróżnienie kosza.

## 2. Layout
- Jak lista zadań ([task-list.md](./task-list.md)); jedna grupa, najnowsze usunięte na górze; sam tytuł, bez nazwy listy (UNDO-07).
- „Opróżnij” w nagłówku (Mac) / w pasku górnym (iPhone), tekst `red`.

## 3. Hierarchia komponentów
- MainView (widok kosza)
  - Header: tytuł „Ostatnio usunięte”, „Opróżnij”
  - Group
    - TaskRow (usunięte): tytuł
  - EmptyState

## 4. Wygląd
- Wiersz: tytuł `text-muted`, bez nazwy listy (listy mogło już nie być w plikach).
- Data usunięcia jest tylko w pliku (`❌ data`), interfejs jej nie pokazuje.

## 5. Interakcje
- Menu ⋯ (Mac: po najechaniu, zaznaczeniu albo prawym przyciskiem; iPhone: zawsze widoczne, otwiera je też stuknięcie w wiersz): „Przywróć” (UNDO-02), „Usuń na zawsze…” z potwierdzeniem.
- Usuniętych zadań nie da się przeciągać ani odhaczać.
- „Opróżnij” – potwierdzenie, potem trwałe usunięcie (UNDO-03).

## 6. Stany widoku
- **Pusty** – „Nic tu nie ma.”
- **Domyślny** – usunięte zadania w jednej grupie.

## 7. Animacje
- Jak lista zadań.

## 8. Responsywność
- Jak lista zadań.

## 9. Dostępność
- „Opróżnij” to przycisk tekstowy; potwierdzenie to `alertdialog`, Esc = Anuluj.

## 10. Kryteria akceptacji
- [x] Przywrócone zadanie wraca na swoją listę i do swojej sekcji (UNDO-02).
- [x] Opróżnienie wymaga potwierdzenia (UNDO-03).
