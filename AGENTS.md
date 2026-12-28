# AGENTS.md

Instrukcje dla każdego agenta AI (i człowieka) pracującego w tym repozytorium. To jedyne źródło instrukcji; pliki konkretnych narzędzi (np. `CLAUDE.md`) tylko tu odsyłają.

## Projekt

Todo – zadania zapisywane w plikach Markdown (format Obsidian Tasks). Jedna baza kodu: Tauri 2 + Svelte 5 + TypeScript dla Maca, Windows, iPhone'a (aplikacja webowa) i przeglądarki.

## Praca spec-driven (GitHub Spec Kit)

1. Zasady: `.specify/memory/constitution.md` – obowiązują zawsze.
2. Każda zmiana zachowania zaczyna się w specyfikacji obszaru: `specs/<NNN-obszar>/spec.md` (mapa obszarów: `specs/README.md`). Wymaganie ma stałe ID (`TASK-05`); nowe wymaganie dostaje kolejny numer w swoim obszarze.
3. Większa zmiana: plan i zadania w folderze obszaru (`plan.md`, `tasks.md`), potem wdrożenie i analiza zgodności. Po wdrożeniu plan się usuwa: obowiązuje specyfikacja.
4. Kroki Spec Kit są umiejętnościami w `.agents/skills/speckit-*/SKILL.md` (constitution, specify, clarify, plan, tasks, analyze, checklist, implement, converge). Agent, który obsługuje skille, wywołuje je po nazwie; inny agent czyta plik `SKILL.md` i wykonuje kroki ręcznie.
5. Kod sprzeczny ze specyfikacją jest błędem – albo poprawiamy kod, albo najpierw specyfikację (za zgodą właściciela produktu).

Ważne dokumenty:

- `specs/001-general/data-model.md` – format plików,
- `specs/001-general/design/tokens.md` – tokeny i gdzie są w kodzie,
- `specs/001-general/design/states.md` – stany zadania i kursory,
- `specs/001-general/design/ui/` – opis każdego widoku (szablon `_template.md`),
- `specs/001-general/design/consistency.md` – decyzje spójności i zasada „bez efektów spoza specyfikacji”,
- `specs/001-general/testing.md` i `regressions.md` – testy i rejestr błędów.

## Komendy

```sh
npm ci
npm run dev                      # aplikacja w przeglądarce (tryb pokazowy: ?demo)
npm test                         # Vitest (rdzeń)
npx svelte-check --tsconfig ./tsconfig.json
npx playwright test --project=desktop-chrome --project=iphone-chrome   # e2e
node scripts/coverage.mjs        # każde wymaganie ma test (--write: odświeża tabele w specs/*/tests.md)
npx playwright install chromium webkit   # raz; bez WebKitu pełne verify nie przejdzie (Safari sprawdza też CI)
npm run verify                   # wszystko powyżej, e2e także w Safari
```

## Zasady pracy

- Każda zmiana interfejsu obowiązuje na komputerze i na iPhonie; spójność wyglądu i zachowania.
- Wygląd według własnego systemu projektowego (`specs/001-general/design/`); Apple HIG to punkt odniesienia, nie obowiązek. Kolory, grubości, zaokrąglenia i czasy tylko z tokenów w `src/ui/styles.css` (jasny i ciemny motyw).
- Dane użytkownika to pliki Markdown: nie nadpisuj nieodczytanych plików, zachowuj nieznane pola, nie traktuj niedostępnego folderu jak pustego.
- Każda zmiana zachowania ma test (Vitest lub e2e); przed wypchnięciem muszą przechodzić testy, svelte-check i e2e.
- Zmiany trafiają bezpośrednio na `main` (CI: testy, iPhone Safari, GitHub Pages).
- Nie zapisuj w repozytorium sekretów, danych prywatnych ani nazw aplikacji używanych jako wzorce. Wyjątek za zgodą właściciela: podpis autora w Ustawieniach (SET-07).
- Teksty interfejsu i dokumentacja po polsku. Angielska wersja interfejsu i strony: SITE-08, SITE-09.
- Wymagania z oznaczeniem „planowane, etap N” (`specs/README.md`) nie opisują dzisiejszej aplikacji; nie wdrażaj ich bez zadania w `tasks.md` obszaru.

## Definition of Done

Zmiana jest gotowa, gdy:

- Działa tak samo na komputerze i na iPhonie, w jasnym i ciemnym motywie.
- Jest zgodna z założonymi stylami: tokenami (`specs/001-general/design/tokens.md` = `src/ui/styles.css`), stanami (`design/states.md`) i decyzjami spójności (`design/consistency.md`). Żadnych wyjątków (własny kolor, cień, odstęp, animacja, inny wygląd tego samego elementu) bez wyraźnego polecenia właściciela produktu; takie polecenie zapisuje się w specyfikacji.
- Interakcja (przeciąganie zadań, sekcji i list, przesunięcie, edycja w miejscu) nie zmienia niczego poza tym, czego dotyczy: elementy obok (zadania bez sekcji, Inbox, inne wiersze) zostają na swoich miejscach w trakcie i po zakończeniu, na liście i na tablicy. Sprawdza to test e2e stanu w trakcie, nie tylko wyniku.
- Ma testy według `specs/001-general/testing.md`, z ID wymagań w nazwie testu: jednostkowe, funkcjonalne, regresyjne i niefunkcjonalne, które jej dotyczą. Każdy zgłoszony błąd ma test „<ID> regresja: …” i wpis w `specs/001-general/regressions.md` odtwarzający zgłoszony scenariusz, napisany przed poprawką, oraz testy kombinacji akcji, które ten błąd ujawnił.
- Zmiana danych (plików) ma test cofania: jedno ⌘Z przywraca pliki co do bajtu. Pliki trybu pokazowego czytają funkcje `files`, `external`, `failWrites` z `e2e/helpers.ts`.
- Przeszła code review całego diffu (dane, ⌘Z, zakres, spójność Mac/iPhone, tokeny, dostępność, martwy kod); każda uwaga jest poprawiona albo odrzucona z powodem.
- Przed wypchnięciem przechodzi `npm run verify` (svelte-check, testy jednostkowe, e2e); po wypchnięciu CI jest zielone.
- Specyfikacja (w tym opis widoku w `specs/001-general/design/ui/`) opisuje to samo co aplikacja.

