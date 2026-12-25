# Specyfikacja

Specyfikacja jest podzielona na obszary. Każdy obszar ma `spec.md` (wymagania i scenariusze) oraz `tests.md` (które testy sprawdzają które wymaganie). Wspólne zasady, format plików i wygląd są w `001-general`.

| Folder | Obszar | Prefiks ID |
| --- | --- | --- |
| [001-general](./001-general/spec.md) | Zasady wspólne, format plików, wygląd, testy | `GEN-` |
| [002-tasks](./002-tasks/spec.md) | Zadania: dodawanie, edycja, wykonanie, szczegóły, przesunięcia | `TASK-` |
| [003-lists](./003-lists/spec.md) | Listy, Inbox, ikona i kolor, widok, kolejność | `LIST-` |
| [004-sections](./004-sections/spec.md) | Sekcje i kolumny tablicy | `SEC-` |
| [005-drag-and-drop](./005-drag-and-drop/spec.md) | Przeciąganie zadań, sekcji i list | `DND-` |
| [006-trash-undo](./006-trash-undo/spec.md) | Kosz, komunikat „Cofnij”, ⌘Z | `UNDO-` |
| [007-search](./007-search/spec.md) | Wyszukiwanie | `SRCH-` |
| [008-notes](./008-notes/spec.md) | Notatki – wycofane | `NOTE-` |
| [009-settings](./009-settings/spec.md) | Folder, motyw, pasek boczny | `SET-` |
| plans: [poprawki interfejsu](./plans/poprawki-ui.md), [zaznaczanie wielu zadań](./plans/zaznaczanie-wielu.md) | Plany zmian przechodzących przez kilka obszarów | – |
| [archive](./archive/) | Dokumenty historyczne (MVP: plan, zadania, analiza) – tylko do wglądu | – |

## Gdzie co jest

| Co | Plik |
| --- | --- |
| Format plików Markdown (lista, zadanie, kosz, `index.md`) | [001-general/data-model.md](./001-general/data-model.md) |
| Tokeny (kolory, cienie, czasy, skale) i ich miejsce w kodzie | [001-general/design/tokens.md](./001-general/design/tokens.md) |
| **System projektowy – wejście** | [001-general/design/README.md](./001-general/design/README.md) |
| Komponenty (przyciski, pola, menu, arkusz, komunikat) | [001-general/design/components.md](./001-general/design/components.md) |
| Stany zadania S-01–S-11 i kursory | [001-general/design/states.md](./001-general/design/states.md) |
| Decyzje spójności i zasada „bez efektów spoza specyfikacji” | [001-general/design/consistency.md](./001-general/design/consistency.md) |
| Różnice Mac / Windows / iPhone (dotyk, iOS Safari) | [001-general/design/platforms.md](./001-general/design/platforms.md) |
| Opis interfejsu widok po widoku (layout, wymiary, interakcje, stany, kryteria) | [001-general/design/ui/](./001-general/design/ui/README.md) |
| Rodzaje testów i zasady | [001-general/testing.md](./001-general/testing.md) |
| Rejestr zgłoszonych błędów i ich testów | [001-general/regressions.md](./001-general/regressions.md) |

## Zasady

- Każde wymaganie ma ID (`TASK-05`) i nigdy nie zmienia numeru; usunięte wymaganie zostaje jako „wycofane”: `- **NOTE-01** (wycofane 2026-12-25) …`. Takie wymaganie nie potrzebuje testu, a żaden test nie może nosić jego ID.
- Nazwa testu zaczyna się od ID wymagań, które sprawdza: `TASK-05 iPhone: stuknięcie w inne zadanie…`. Test regresji ma dodatkowo słowo „regresja:”.
- `npm run verify` sprawdza, że każde wymaganie ma test (`scripts/coverage.mjs`), a wymaganie bez testu automatycznego jest wpisane w swoim `tests.md` w sekcji „Bez testu automatycznego” z powodem.
- Nowa funkcja = nowe wymagania w istniejącym obszarze albo nowy folder `0NN-nazwa`.

## Dawne numery (spec MVP → obecne ID)

| MVP | Teraz |
| --- | --- |
| FR-001 | LIST-01 |
| FR-002 | LIST-02 |
| FR-003 | TASK-01 |
| FR-004 | TASK-02 |
| FR-005 | TASK-03 |
| FR-006 | LIST-05 |
| FR-007 | LIST-07 |
| FR-008 | LIST-03, LIST-04 |
| FR-009 | SEC-01–SEC-05 |
| FR-010 | LIST-06 |
| FR-011 | DND-01–DND-08 |
| FR-012 | TASK-07 |
| FR-013 | TASK-05, TASK-06 |
| FR-014 | UNDO-01–UNDO-03, UNDO-05, UNDO-06 |
| FR-015 | SRCH-01, SRCH-02 |
| FR-016 | GEN-04 |
| FR-017 | SET-01, SET-02 |
| FR-018 | GEN-01, GEN-02, TASK-04 |
| FR-019 | GEN-05 |
| FR-020 | GEN-07 |
| FR-021 | NOTE-01–NOTE-03 |
| SC-001–SC-005 | GEN-08, GEN-09 i kryteria w 001-general |
