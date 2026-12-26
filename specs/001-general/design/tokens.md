# Tokeny

Wszystkie wartości wyglądu mają jedno źródło: zmienne CSS w `src/ui/styles.css`.

| Gdzie | Co |
| --- | --- |
| `src/ui/styles.css`, blok `:root` | motyw jasny (i wartości wspólne) |
| `src/ui/styles.css`, `@media (prefers-color-scheme: dark)` | ciemny dla „Jak system” |
| `src/ui/styles.css`, `:root[data-theme="dark"]` | ciemny wybrany w Ustawieniach (te same wartości co wyżej) |
| `src/ui/styles.css`, `@media (prefers-reduced-motion: reduce)` | „Ogranicz ruch”: czasy animacji = 0 |
| `src/app/motion.ts` | odczyt `dur-anim` i `ease` dla animacji uruchamianych z kodu |
| `src/app/dnd.svelte.ts` (`HOLD_MS`), `src/app/reorder.ts`, `src/app/store.svelte.ts` | czasy, które nie są ruchem (`dur-hold`, `dur-done`) |
| `src/app/model.ts` (paleta) | 8 kolorów list – to dane w plikach, nie tokeny wyglądu (`data-model.md`) |
| `index.html`, `src/ui/App.svelte` | `theme-color` paska systemu: wartości `bg`, przełączane razem z motywem |

Komponenty (`src/ui/*.svelte`) używają tylko `var(--…)`. Test `tests/tokens.test.ts` sprawdza, że:

1. tabela poniżej i `styles.css` mają te same tokeny i wartości (jasny i ciemny),
2. w stylach komponentów i poza blokami tokenów nie ma kolorów zapisanych wprost (`#…`, `rgb(…)`),
3. rozmiary tekstu pochodzą ze skali na dole tego pliku, zaokrąglenia tylko z tokenów `radius-*`,
4. odstępy pochodzą ze skali, a `z-index` tylko z tokenów `z-*`,
5. każde przejście i animacja używa `dur-anim` i `ease` (żadnych czasów i krzywych wpisanych wprost).

Zmiana wartości = zmiana tutaj i w `styles.css` w jednym commicie. Nowy token tylko według GEN-01.

## Kolory i cienie

<!-- tokens:start -->
| Token | Jasny | Ciemny | Użycie |
| --- | --- | --- | --- |
| `accent` | #007aff | #0a84ff | Zaznaczenie, nowe zadanie, cel upuszczenia, fokus, przyciski główne |
| `blue` | #007aff | #0a84ff | Linki i ikony systemowe (= `accent`) |
| `success` | #34c759 | #30d158 | Wykonane, akcja „Wykonane” |
| `danger` | #ff3b30 | #ff453a | Usuwanie (tło przycisku, akcja „Usuń”) |
| `red` | #d70015 | #ff453a | Tekst akcji niszczącej na jasnym tle (kontrast AA) |
| `warning` | #ff9500 | #ff9f0a | Wymaga uwagi (S-11) |
| `text` | #1d1d1f | #f5f5f7 | Tytuły, treść |
| `text-2` | #3a3a3c | #d1d1d6 | Treść drugorzędna |
| `muted` | #6e6e73 | #98989d | Podpisy, liczniki |
| `faint` | #8e8e93 | #8e8e93 | Ikony nieaktywne, podpowiedzi |
| `text-muted` | #8e8e93 | #98989d | Notatki zadania, wykonane, usunięte |
| `circle` | #c7c7cc | #48484a | Obwódka kółka zadania |
| `sep` | #e5e5ea | #38383a | Linie oddzielające |
| `side-line` | #d8d8de | #38383a | Krawędź paska bocznego |
| `fill` | rgba(120, 120, 128, 0.12) | rgba(120, 120, 128, 0.24) | Tło przycisków w paskach, pól |
| `fill-2` | rgba(120, 120, 128, 0.22) | rgba(120, 120, 128, 0.36) | Przycisk wciśnięty |
| `bg` | #ffffff | #1c1c1e | Tło treści |
| `bg-2` | #f2f2f6 | #000000 | Ustawienia i ekran startowy |
| `side` | #f2f2f6 | #242426 | Pasek boczny, ekran „Listy”, kolumna tablicy |
| `bar` | rgba(255, 255, 255, 0.94) | rgba(28, 28, 30, 0.94) | Paski górne i dolne na iPhonie |
| `card` | #ffffff | #2c2c2e | Karta na tablicy, grupy na ekranie „Listy” i w Ustawieniach, okno wyszukiwania, przeciągana kopia, wybrany segment |
| `pop` | #ffffff | #2c2c2e | Menu, okna |
| `bg-hover` | rgba(120, 120, 128, 0.08) | rgba(120, 120, 128, 0.16) | Najechanie, dotknięcie (S-02) |
| `bg-active` | rgba(120, 120, 128, 0.18) | rgba(120, 120, 128, 0.28) | Wybrana lista w pasku bocznym |
| `bg-edit` | #ffffff | #000000 | Zadanie w edycji (S-04) |
| `text-edit` | #000000 | #ffffff | Tytuł i opis zadania w edycji (S-04), największy kontrast |
| `bg-selected` | rgba(0, 122, 255, 0.12) | rgba(10, 132, 255, 0.24) | Zaznaczone zadanie (S-03) |
| `scrim` | rgba(0, 0, 0, 0.25) | rgba(0, 0, 0, 0.5) | Przyciemnienie pod oknem |
| `toast` | rgba(29, 29, 31, 0.92) | rgba(72, 72, 74, 0.96) | Tło komunikatu |
| `toast-action` | #ffd60a | #ffd60a | Przycisk „Cofnij” w komunikacie |
| `on-accent` | #ffffff | #ffffff | Tekst na `accent`, `danger`, `success`, `toast` |
| `shadow-card` | 0 1px 3px rgba(0, 0, 0, 0.08) | 0 1px 3px rgba(0, 0, 0, 0.5) | Karta, wybrany segment, karty pod kopią kilku zadań (DND-13) |
| `shadow-edit` | 0 2px 12px rgba(0, 0, 0, 0.16) | 0 2px 12px rgba(0, 0, 0, 0.6) | Zadanie w edycji (S-04) |
| `shadow-lift` | 0 12px 32px rgba(0, 0, 0, 0.24) | 0 12px 32px rgba(0, 0, 0, 0.6) | Uniesiony element (S-07) |
| `shadow-pop` | 0 8px 30px rgba(0, 0, 0, 0.18) | 0 8px 30px rgba(0, 0, 0, 0.6) | Menu, wysunięty pasek boczny, pole „Usuń” |
| `shadow-dlg` | 0 20px 60px rgba(0, 0, 0, 0.3) | 0 20px 60px rgba(0, 0, 0, 0.7) | Okna (potwierdzenie, wyszukiwanie) |
| `radius-s` | 6px | 6px | Elementy wewnątrz innych (pozycja menu, wynik wyszukiwania, segment, kod, skrót, obwódka fokusu) |
| `radius-m` | 10px | 10px | Wiersze, karty, pola, przyciski, grupy, komunikaty w treści |
| `radius-l` | 14px | 14px | Unoszące się i duże: okna, menu, komunikat, kolumna tablicy, pływający +, grupy w ustawieniach na iPhonie |
| `radius-full` | 999px | 999px | Pigułki („Gotowe” w ustawieniach na iPhonie, paski szkieletu, przełącznik, liczba przy przeciąganiu kilku zadań) |
| `stroke` | 1px | 1px | Obwódka kółka |
| `drag-opacity` | 0.8 | 0.8 | Przezroczystość uniesionego elementu (S-07) |
| `stroke-target` | 2px | 2px | Ramka celu upuszczenia (S-08) |
| `dur-anim` | 200ms | 200ms | Jedyny czas ruchu w aplikacji: przejścia tła, dojazd na miejsce, zanikanie, okna, obrót i wjazd przy przeciąganiu |
| `ease` | cubic-bezier(0.2, 0.8, 0.2, 1) | cubic-bezier(0.2, 0.8, 0.2, 1) | Jedyna krzywa ruchu (także w animacjach z kodu, `src/app/motion.ts`) |
| `side-w` | 240px | 240px | Szerokość paska bocznego |
| `list-w` | 720px | 720px | Największa szerokość treści listy (GEN-12) |
| `col-w` | 272px | 272px | Szerokość kolumny tablicy (Mac) |
| `col-w-phone` | 290px | 290px | Szerokość kolumny tablicy (iPhone) |
| `z-raised` | 1 | 1 | Element nad sąsiadem w tym samym widoku (kółko, ramka celu, przeciągany wiersz) |
| `z-bar` | 10 | 10 | Paski i przyciski nad treścią (pływający +, wysunięty pasek boczny) |
| `z-menu` | 20 | 20 | Menu i okienka |
| `z-dialog` | 50 | 50 | Okna |
| `z-toast` | 60 | 60 | Komunikat, pasek błędu |
| `z-drag` | 100 | 100 | Przeciągany element – zawsze na wierzchu |
| `hit` | 44px | 44px | Najmniejszy obszar stuknięcia na dotyku (mniejszy przycisk dostaje niewidoczny margines) |
<!-- tokens:end -->

## Czasy w kodzie

| Token | Wartość | Plik |
| --- | --- | --- |
| `dur-hold` | 400 ms | `src/app/dnd.svelte.ts` (`HOLD_MS`), `src/app/reorder.ts` |
| `dur-done` | 4 s | `src/app/store.svelte.ts` |
| próg przeciągania myszą | 6 px | `src/app/dnd.svelte.ts`, `src/app/reorder.ts` |

## Skale (wartości dozwolone w stylach)

Wartości z tych skal wpisuje się wprost w style komponentów; inna wartość = błąd testu.

<!-- scale:font-size -->
Rozmiar tekstu (px, według tekstów systemowych Apple): 12, 13, 14, 15, 16, 17, 18, 20, 28, 32; na dotyku pola `max(16px, 1em)`. Poza skalą jest tylko znaczek skrótu klawiszowego: 11 px.

| Rola | Mac | iPhone |
| --- | --- | --- |
| Nazwa listy | 28/36, 700 | 32/40, 700 |
| Nazwa sekcji (lista i tablica) | 18/24, 600 | 18/24, 600 |
| Tytuł zadania, pole nowego zadania | 14/20, 400 | 17/24, 400 |
| Opis zadania | 12, 400 | 14, 400 |
| Menu, przyciski | 14, 400 / 500 | 17, 400 / 500 |
| Podpisy, liczniki w pasku bocznym | 12, 400 | 14–17, 400 |

<!-- scale:space -->
Odstępy (`gap`, `padding`, `margin`, px): 1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 40, 48, 56, 110, 120, 160. Podstawowe są 4, 8, 12, 16, 24, 40; pozostałe zostały z wcześniejszych widoków i nie dodajemy kolejnych.

Warstwy: `z-*` z tabeli, w razie potrzeby `calc(var(--z-…) ± 1)` albo `± 2`; liczba wpisana wprost = błąd testu.

<!-- scale:radius -->
Zaokrąglenie: `var(--radius-s)`, `var(--radius-m)`, `var(--radius-l)`, `var(--radius-full)`, a poza tym tylko 0, 50% (koło) i `inherit`.

Ustalone z właścicielem produktu 2026-12-25 (wcześniej 19 różnych wartości).
