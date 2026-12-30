# Platformy

Każda zmiana obowiązuje na wszystkich platformach. Ten plik opisuje tylko to, co się różni.

**Dostęp do plików:** aplikacja na komputer oraz Chrome i Edge na komputerze czytają i zapisują wybrany folder. Safari (także na iPhonie, z ekranu początkowego) i Firefox nie dają stronom dostępu do folderów, więc bez konta działa tam tylko tryb pokazowy (SET-01).

**Konto (nieobowiązkowe):** działa w każdej przeglądarce, także bez sieci; kopia zadań i kolejka zmian są w pamięci przeglądarki, osobno dla każdego konta. Na iPhonie Safari i aplikacja z ekranu początkowego mają osobną pamięć i osobne logowanie (SYNC-14). Synchronizacja folderu na Macu: etap 2. Ekrany: [ui/account.md](./ui/account.md).

| | Mac / Windows (Tauri, przeglądarka) | iPhone (Safari, aplikacja na ekranie początkowym) |
| --- | --- | --- |
| Układ | pasek boczny (zmienna szerokość) + lista | ekran „Listy” (= pasek boczny) → lista |
| Edycja zadania | dwuklik / Enter: tytuł i „Notatki” w miejscu | stuknięcie: tytuł i „Notatki” w miejscu |
| Nowe zadanie | ⌘N (w przeglądarce też N), +, dwuklik w puste miejsce | pływający + , dwa stuknięcia w puste miejsce |
| Przeciąganie | ruch o 6 px | przytrzymanie `dur-hold`; ruch w bok wcześniej = przesunięcie |
| Akcje na wierszu | Spacja, Delete, ⋯ po najechaniu, prawy przycisk myszy | przesunięcie w prawo / lewo, ⋯ w edycji |
| Nowa lista | ⌘⇧N, dwuklik w puste miejsce paska | „Nowa lista”, dwa stuknięcia w puste miejsce ekranu „Listy” |
| Zmiana nazwy listy | dwuklik w pasku bocznym, pole w nagłówku | przytrzymanie na ekranie „Listy”, pole w nagłówku |
| Skrót globalny | ⌘⇧Spacja w aplikacji na komputer (TASK-18) | – |
| Wibracja przy podniesieniu | nie ma czym wibrować | Safari nie udostępnia wibracji stronom; działa w Chrome na Androidzie (SET-06) |

## Dotyk (iOS Safari / PWA)

- Pola tekstowe ≥ 16 px – inaczej Safari powiększa stronę przy pisaniu.
- Obszar stuknięcia każdego przycisku ≥ 44 × 44 px (`hit`): mniejszy przycisk dostaje niewidoczny margines (`::before`), wygląd się nie zmienia. Kółko zadania rośnie w prawo, bo wiersz przycina lewą krawędź.
- Brak szarego błysku przy stuknięciu; przycisk przygasa pod palcem; efekty najechania tylko dla myszy (`@media (hover: hover)`).
- Przytrzymanie nie otwiera menu systemowego ani zaznaczania tekstu na przyciskach.
- Safari przerywa zdarzenia wskaźnika po przytrzymaniu (`pointercancel`): przeciąganie prowadzą dalej zdarzenia dotyku, kończy je podniesienie palca (DND-05).
- Warstwa akcji przesunięcia istnieje tylko w trakcie przesunięcia (bez kolorowych krawędzi wierszy).
- Kolor paska systemu (`theme-color`) zgodny z wybranym motywem.
- Pola i przyciski nie wychodzą poza ekran, nie nachodzą na siebie, zostawiają miejsce na bezpieczne obszary (`env(safe-area-inset-*)`).

## Przeglądarki w testach

Chrome (Mac i telefon) lokalnie; Safari (WebKit) w CI. Szczegóły: [../testing.md](../testing.md).
