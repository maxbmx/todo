# Plan testów – MVP

Każda zmiana ma testy ze wszystkich czterech rodzajów, które jej dotyczą. Przed wypchnięciem: `npm run verify` (svelte-check, testy jednostkowe, e2e na Macu i iPhonie); CI dodatkowo uruchamia e2e w Safari (WebKit).

## 1. Jednostkowe (Vitest, `tests/`)

Czyste funkcje bez interfejsu: parser i zapis Markdown (`document`, `task`, `meta`, `index-file`), łączenie zmian (`merge`), podgląd Markdown, kolejność w trakcie przeciągania (`arrangeBy`), rozpoznawanie notatek (`notes.test.ts`), dźwięki bez Web Audio (`sound.test.ts`), czyszczenie kosza po 30 dniach. Przypadki brzegowe: puste pliki, nieznane pola, powtórzone tytuły, zadania bez sekcji, kolejność z nieznanymi elementami.

## 2. Funkcjonalne (Playwright, `e2e/`)

Każdy scenariusz akceptacyjny ze `spec.md` na Macu (Chrome) i iPhonie (Chrome, w CI także Safari): dodawanie, odhaczanie, przeciąganie zadań / sekcji / list, przesunięcia, edycja w miejscu, szczegóły i „Przenieś do…”, kosz, wyszukiwanie, ustawienia, motyw. Sprawdzany jest stan w trakcie interakcji (nie tylko wynik) i elementy obok (zadania bez sekcji, Inbox, inne wiersze).

## 3. Regresyjne (`e2e/`, nazwa testu zaczyna się od „regresja:”)

Każdy zgłoszony błąd dostaje test odtwarzający dokładnie zgłoszony scenariusz, napisany przed poprawką (musi nie przechodzić na starym kodzie). Do tego kombinacje akcji, które ten błąd ujawnił.

| Zgłoszony błąd | Test |
| --- | --- |
| Sortowanie sekcji przenosiło zadania bez sekcji na koniec | „przeciąganie sekcji nie rusza zadań bez sekcji (w trakcie i po upuszczeniu)” + `arrange.test.ts` |
| „Cofnij” po odhaczeniu cofało późniejsze przeciągnięcie i zostawiało zadanie wykonane | „regresja: „Cofnij” po odhaczeniu nie cofa późniejszego przeciągnięcia…”, „regresja: dwa komunikaty po sobie…”, „regresja: „Cofnij” w komunikacie przywraca zadanie…” |
| Przeciąganie palcem przerywane w Safari (pointercancel) | „lista: przeciąganie palcem przetrwa pointercancel (jak w iOS Safari)” |
| Upuszczenie pod ostatnim zadaniem nic nie robiło | „lista: upuszczenie pod ostatnim zadaniem przenosi na koniec” |
| Stuknięcie w inne zadanie w trakcie edycji nic nie robiło | „edycja w miejscu: stuknięcie w inne zadanie zapisuje pierwsze i edytuje drugie” |
| Kilka wierszy z odsłoniętymi akcjami, wiersz w pół przesunięcia | „akcje przesunięcia ma najwyżej jeden wiersz…”, test losowych gestów |
| Menu nie zamykało się po stuknięciu obok | „menu sekcji i kolor listy zamyka stuknięcie obok” |
| iOS powiększał stronę przy polach < 16 px | „pola tekstowe na telefonie mają co najmniej 16 px” |

Kombinacje sprawdzane zawsze po zmianie historii / komunikatów / przeciągania: akcja z komunikatem → inna akcja → „Cofnij”; przeciągnięcie wykonanego zadania; przeciągnięcie przy otwartej edycji, menu albo szczegółach; ⌘Z / ⇧⌘Z po każdej z nich.

## 4. Niefunkcjonalne

| Obszar | Kryterium | Test |
| --- | --- | --- |
| Wydajność | operacja na liście 1 000 zadań < 50 ms | `perf.test.ts` |
| Odporność | 300 losowych gestów: brak błędów strony, brak zawieszonych stanów (przeciąganie, przesunięcie) | „niefunkcjonalny: 300 losowych gestów…” |
| Dotyk / iOS | pola ≥ 16 px, brak menu systemowego przy przytrzymaniu, przeciąganie po `pointercancel` | testy wyżej |
| Dostępność | etykiety przycisków i pól, fokus klawiatury, VoiceOver czyta tytuł, status, sekcję | e2e używają ról i etykiet |
| Bezpieczeństwo | HTML w opisie nie jest wykonywany, linki tylko http(s)/mailto | `markdown.test.ts`, e2e Markdown |
| Dane | niedostępny folder ≠ pusty, scalanie zmian z zewnątrz, nic nie ginie | `merge.test.ts`, `document.test.ts` |
| Ruch | „Ogranicz ruch” wyłącza animacje | styl globalny, przegląd zrzutów |
