# UI — Ustawienia

## 1. Cel widoku
Folder z listami, motyw, dźwięki i wibracje oraz informacja o autorze (SET-01, SET-02, SET-05–SET-07).

## 2. Layout
- **Mac**: okno 480 px na środku, tło `bg-2`, padding 12 × 16 × 22 px.
- **iPhone**: pełny ekran, padding 16 px po bokach.
- Strona główna i podstrona „Otwórz folder” (ten sam pasek z „Wstecz”).

## 3. Hierarchia komponentów
- Settings
  - Bar: tytuł „Ustawienia” / „Otwórz folder”, „Gotowe”
  - Section „Folder z listami”: nazwa folderu, ścieżka, „Otwórz inny folder ›”; po zalogowaniu zamiast niej grupa konta ([account.md](./account.md))
  - Section „Wygląd”: przełącznik Jak system / Jasny / Ciemny
  - Section „Dźwięki” / „Dźwięki i wibracje”: Switch „Dźwięki”, Switch „Wibracje” (tylko gdzie działają)
  - Note: jak aplikacja zapisuje pliki
  - About: autor i wersja, 12/16 px (iPhone 15/20 px) `muted`, na środku
  - Podstrona: opis, „Ostatnio otwierane”, „Otwórz folder”, „Utwórz nowy folder”

## 4. Wygląd
- Tytuł paska 16 px semibold; „Gotowe” `accent`.
- Nagłówki sekcji: Mac 12 px wersaliki `muted`; iPhone 17 px semibold `faint`.
- Grupa: tło `card`, zaokrąglenie `radius-m` (iPhone `radius-l`); wiersz 44 px (iPhone 52 px), linia 0,5 px między wierszami.
- „Otwórz folder”: 48 px, tło `accent`, zaokrąglenie `radius-m`.

## 5. Interakcje
- Zmiana motywu działa od razu i zostaje na urządzeniu.
- Dźwięki i wibracje: zmiana od razu, zostaje na urządzeniu.
- „Gotowe” / Esc / ⌘, zamyka.

## 6. Stany widoku
- **Domyślny**, **podstrona folderu**, **brak dostępu do folderu** (komunikat `red`).

## 7. Animacje
- Okno: `dur-anim`, `ease` (jak inne okna).

## 8. Responsywność
- ≤ 700 px – pełny ekran.

## 9. Dostępność
- Przełączniki wł. / wył.: `role="switch"`, klawisz Spacja.
- Przełącznik motywu: `role="radiogroup"`, opcje `role="radio"` z `aria-checked`.

## 10. Kryteria akceptacji
- [x] Motyw zostaje po ponownym uruchomieniu (SET-02).
- [x] Brak ustawień powiadomień i list inteligentnych (SET-01).
