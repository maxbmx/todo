# AGENTS.md

Instrukcje dla każdego agenta AI (i człowieka) pracującego w tym repozytorium. To jedyne źródło instrukcji; pliki konkretnych narzędzi (np. `CLAUDE.md`) tylko tu odsyłają.

## Projekt

Todo – zadania zapisywane w plikach Markdown (format Obsidian Tasks). Jedna baza kodu: Tauri 2 + Svelte 5 + TypeScript dla Maca, Windows, iPhone'a (aplikacja webowa) i przeglądarki.

## Praca spec-driven (GitHub Spec Kit)

1. Zasady: `.specify/memory/constitution.md` – obowiązują zawsze.
2. Każda zmiana zachowania zaczyna się w specyfikacji: `specs/<NNN-nazwa>/spec.md` (obecnie `specs/001-mvp/`).
3. Potem `plan.md`, `tasks.md`, wdrożenie, analiza zgodności.
4. Kroki Spec Kit są umiejętnościami w `.agents/skills/speckit-*/SKILL.md` (constitution, specify, clarify, plan, tasks, analyze, checklist, implement, converge). Agent, który obsługuje skille, wywołuje je po nazwie; inny agent czyta plik `SKILL.md` i wykonuje kroki ręcznie.
5. Kod sprzeczny ze specyfikacją jest błędem – albo poprawiamy kod, albo najpierw specyfikację (za zgodą właściciela produktu).

Ważne dokumenty: `specs/001-mvp/data-model.md` (format plików), `specs/001-mvp/contracts/ui-states.md` (stany, tokeny, kursory).

## Komendy

```sh
npm ci
npm run dev                      # aplikacja w przeglądarce (tryb pokazowy: ?demo)
npm test                         # Vitest (rdzeń)
npx svelte-check --tsconfig ./tsconfig.json
npx playwright test --project=desktop-chrome --project=iphone-chrome   # e2e
```

## Zasady pracy

- Każda zmiana interfejsu obowiązuje na komputerze i na iPhonie; spójność wyglądu i zachowania.
- Wygląd według Apple Human Interface Guidelines; kolory, grubości i czasy tylko z tokenów w `src/ui/styles.css` (jasny i ciemny motyw).
- Dane użytkownika to pliki Markdown: nie nadpisuj nieodczytanych plików, zachowuj nieznane pola, nie traktuj niedostępnego folderu jak pustego.
- Każda zmiana zachowania ma test (Vitest lub e2e); przed wypchnięciem muszą przechodzić testy, svelte-check i e2e.
- Zmiany trafiają bezpośrednio na `main` (CI: testy, iPhone Safari, GitHub Pages).
- Nie zapisuj w repozytorium sekretów, danych prywatnych ani nazw aplikacji używanych jako wzorce.
- Teksty interfejsu i dokumentacja po polsku.

## Definition of Done

Zmiana jest gotowa, gdy:

- Działa tak samo na komputerze i na iPhonie, w jasnym i ciemnym motywie.
- Jest zgodna z założonymi stylami: kontraktem stanów (`specs/001-mvp/contracts/ui-states.md`, w tym sekcja „Spójność”) i tokenami w `src/ui/styles.css`. Żadnych wyjątków (własny kolor, cień, odstęp, animacja, inny wygląd tego samego elementu) bez wyraźnego polecenia właściciela produktu; takie polecenie zapisuje się w specyfikacji.
- Interakcja (przeciąganie zadań, sekcji i list, przesunięcie, edycja w miejscu) nie zmienia niczego poza tym, czego dotyczy: elementy obok (zadania bez sekcji, Inbox, inne wiersze) zostają na swoich miejscach w trakcie i po zakończeniu, na liście i na tablicy. Sprawdza to test e2e stanu w trakcie, nie tylko wyniku.
- Ma testy według `specs/001-mvp/test-plan.md`: jednostkowe, funkcjonalne, regresyjne i niefunkcjonalne, które jej dotyczą. Każdy zgłoszony błąd ma test „regresja: …” odtwarzający zgłoszony scenariusz, napisany przed poprawką, oraz testy kombinacji akcji, które ten błąd ujawnił.
- Przed wypchnięciem przechodzi `npm run verify` (svelte-check, testy jednostkowe, e2e); po wypchnięciu CI jest zielone.
- Specyfikacja i prototyp opisują to samo co aplikacja.

