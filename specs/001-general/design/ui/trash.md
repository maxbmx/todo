# UI — Ostatnio usunięte

## 1. Cel widoku
Przywrócenie przypadkowo usuniętego zadania albo listy i trwałe opróżnienie kosza.

## 2. Layout
- Jak lista zadań ([task-list.md](./task-list.md)); jedna grupa, najnowsze usunięte na górze; pod tytułem nazwa listy, z której pochodzi zadanie.
- „Opróżnij” w nagłówku (Mac) / w pasku górnym (iPhone), tekst `red`.

## 3. Hierarchia komponentów
- MainView (widok kosza)
  - Header: tytuł „Ostatnio usunięte”, „Opróżnij”
  - Group
    - TaskRow (usunięte): tytuł, nazwa listy
  - EmptyState

## 4. Wygląd
- Wiersz: tytuł `text-muted`; pod nim nazwa listy 12 px `text-muted` (iPhone 14 px).
- Data usunięcia jest tylko w pliku (`❌ data`), interfejs jej nie pokazuje.

## 5. Interakcje
- Zaznaczenie / stuknięcie otwiera szczegóły z „Przywróć” (UNDO-02).
- Usuniętych zadań nie da się przeciągać ani odhaczać.
- „Opróżnij” – potwierdzenie, potem trwałe usunięcie (UNDO-03).

## 6. Stany widoku
- **Pusty** – „Nic tu nie ma.”
- **Domyślny** – usunięte zadania w grupach.

## 7. Animacje
- Jak lista zadań.

## 8. Responsywność
- Jak lista zadań.

## 9. Dostępność
- „Opróżnij” to przycisk tekstowy; potwierdzenie to `alertdialog`, Esc = Anuluj.

## 10. Kryteria akceptacji
- [x] Przywrócone zadanie wraca na swoją listę i do swojej sekcji (UNDO-02).
- [x] Opróżnienie wymaga potwierdzenia (UNDO-03).
