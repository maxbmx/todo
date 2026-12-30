# Testy

Każda zmiana ma testy ze wszystkich czterech rodzajów, które jej dotyczą. Przed wypchnięciem: `npm run verify`:

1. `svelte-check` – typy,
2. `vitest` – testy jednostkowe, w tym `tests/tokens.test.ts` (tokeny i skale, [design/tokens.md](./design/tokens.md)),
3. `node scripts/coverage.mjs` – każde wymaganie (`GEN-01`, `TASK-05`…) ma test albo wpis „Bez testu automatycznego” w `tests.md` swojego obszaru, a linki, pliki i ID wymienione w dokumentach istnieją i każdy plik testów jest w tabeli niżej,
4. `playwright` – e2e na Macu (Chrome) i iPhonie (Chrome); CI dodatkowo Safari (WebKit).

Tryb konta: `npm run e2e:account` (prawdziwy serwer, aplikacja i strona logowania pod trzema adresami; tylko Chrome, bo programowy klucz dostępu ma tylko on) i `npm test` w `server/`.

## Pliki testów

| Obszar | e2e | Jednostkowe |
| --- | --- | --- |
| 001 Ogólne | `e2e/general.spec.ts`, `e2e/screens.spec.ts`, `e2e/motion.spec.ts`, `e2e/review.spec.ts`, `e2e/integrity.spec.ts` | `tokens`, `document`, `merge`, `perf`, `sound`, `motion`, `coverage`, `review`, `security`, `icons` |
| 002 Zadania | `e2e/tasks.spec.ts`, `e2e/subtasks.spec.ts`, `e2e/multi.spec.ts` | `task`, `markdown`, `subtasks`, `multi`, `shortcut` |
| 003 Listy | `e2e/lists.spec.ts` | `meta`, `index-file`, `plain-file` |
| 004 Sekcje | `e2e/sections.spec.ts` | `document`, `subtasks` |
| 005 Przeciąganie | `e2e/dnd.spec.ts`, `e2e/nesting.spec.ts`, `e2e/multi.spec.ts` | `reorder`, `nesting`, `multi` |
| 006 Kosz i cofanie | `e2e/trash-undo.spec.ts` | `document`, `task` |
| 007 Wyszukiwanie | `e2e/search.spec.ts` | `merge` |
| 009 Ustawienia | `e2e/settings.spec.ts` | `version`, `sound` |
| 010 Synchronizacja | `e2e-account/account.spec.ts` | `actions`, `concurrent`, `sync-random`, `filename`, `engine`, `server/test/account`, `server/test/upkeep`, `server/test/limits` |
| 011 Konto | `e2e-account/account.spec.ts` | `server/test/auth` |
| 014 Bezpieczeństwo | `e2e-account/account.spec.ts` | `deploy`, `server/test/auth`, `server/test/upkeep`, `server/test/limits` |

Wspólne funkcje e2e: `e2e/helpers.ts`, także dostęp do plików trybu pokazowego: `files`, `file`, `external` (zmiana z zewnątrz), `failWrites` (błąd zapisu), `undo`, `redo`. Testy tylko na telefon są w bloku `test.describe("iPhone", …)` z `phoneOnly()`.

## Nazwy testów

`<ID wymagań> [Mac|iPhone]: <co sprawdza>`, np. `DND-05 iPhone: przeciąganie palcem przetrwa pointercancel`. Test zgłoszonego błędu: `<ID> regresja: …`.

## 1. Jednostkowe (Vitest, `tests/`)

Czyste funkcje bez interfejsu: parser i zapis Markdown (`document`, `task`, `meta`, `index-file`), łączenie zmian (`merge`), podgląd Markdown, kolejność po przeciągnięciu (`reorder`, `nesting`, `multi`), rozpoznawanie zwykłych plików (`plain-file.test.ts`), dźwięki bez Web Audio (`sound.test.ts`), czyszczenie kosza po 30 dniach. Przypadki brzegowe: puste pliki, nieznane pola, powtórzone tytuły, zadania bez sekcji, kolejność z nieznanymi elementami.

## 2. Funkcjonalne (Playwright, `e2e/`)

Każdy scenariusz akceptacyjny ze `spec.md` na Macu (Chrome) i iPhonie (Chrome, w CI także Safari): dodawanie, odhaczanie, przeciąganie zadań / sekcji / list, przesunięcia, edycja w miejscu, menu ⋯ i „Przenieś do…”, kosz, wyszukiwanie, ustawienia, motyw. Sprawdzany jest stan w trakcie interakcji (nie tylko wynik) i elementy obok (zadania bez sekcji, Inbox, inne wiersze).

## 3. Niefunkcjonalne

| Obszar | Kryterium | Test |
| --- | --- | --- |
| Wydajność | operacja na liście 1 000 zadań < 50 ms | `perf.test.ts` |
| Odporność | 300 losowych gestów: brak błędów strony, brak zawieszonych stanów (przeciąganie, przesunięcie) | „niefunkcjonalny: 300 losowych gestów…” |
| Dotyk / iOS | pola ≥ 16 px, brak menu systemowego przy przytrzymaniu, przeciąganie po `pointercancel` | testy wyżej |
| Dostępność | etykiety przycisków i pól, fokus klawiatury, VoiceOver czyta tytuł, status, sekcję | e2e używają ról i etykiet |
| Bezpieczeństwo | HTML w opisie nie jest wykonywany, linki tylko http(s)/mailto | `markdown.test.ts`, e2e Markdown |
| Dane | niedostępny folder ≠ pusty, scalanie zmian z zewnątrz, nic nie ginie | `merge.test.ts`, `document.test.ts` |
| Ruch | „Ogranicz ruch” wyłącza animacje | styl globalny, przegląd zrzutów |

## 4. Regresyjne

Rejestr: [regressions.md](./regressions.md).

## Specyfikacja też może być błędna

Test zgodny ze specyfikacją nie dowodzi, że funkcja jest użyteczna. Przy każdej funkcji przeciągania sprawdzamy macierz „co × dokąd” (zadanie, podzadanie, zadanie z podzadaniami, grupa × inne miejsce, sekcja, inne zadanie, inna lista, kosz). Każde pole, które nic nie robi, jest ograniczeniem: trzeba je wprost pokazać właścicielowi produktu przed wdrożeniem.

## Symulator iPhone’a

`e2e-ios/run.mjs` steruje prawdziwym Safari na symulatorze iPhone’a (Appium): stuknięcia, przesunięcia, przeciąganie i klawiatura ekranowa. Uruchamia go workflow „iPhone (symulator)” na macOS przy każdej zmianie na `main`; zrzuty są w artefaktach. Playwright z profilem iPhone’a nie ma klawiatury ekranowej, więc nie widzi, że zniknęła albo zasłania pole. Każda zmiana pól, dotyku i przewijania na telefonie musi przejść ten przebieg. Lokalnie na Macu: uruchomiony symulator, `appium`, `node e2e/serve.mjs` i `UDID=… node e2e-ios/run.mjs "nazwa scenariusza"`.
