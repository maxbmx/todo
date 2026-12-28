# Specyfikacja

Specyfikacja jest podzielona na obszary. Każdy obszar ma `spec.md` (wymagania i scenariusze) oraz `tests.md` (które testy sprawdzają które wymaganie). Wspólne zasady, format plików i wygląd są w `001-general`.

| Folder | Obszar | Prefiks ID |
| --- | --- | --- |
| [001-general](./001-general/spec.md) | Zasady wspólne, format plików, wygląd, testy | `GEN-` |
| [002-tasks](./002-tasks/spec.md) | Zadania: dodawanie, edycja, wykonanie, podzadania, zaznaczanie, przesunięcia | `TASK-` |
| [003-lists](./003-lists/spec.md) | Listy, Inbox, ikona i kolor, widok, kolejność | `LIST-` |
| [004-sections](./004-sections/spec.md) | Sekcje i kolumny tablicy | `SEC-` |
| [005-drag-and-drop](./005-drag-and-drop/spec.md) | Przeciąganie zadań, sekcji i list | `DND-` |
| [006-trash-undo](./006-trash-undo/spec.md) | Kosz, komunikat „Cofnij”, ⌘Z | `UNDO-` |
| [007-search](./007-search/spec.md) | Wyszukiwanie | `SRCH-` |
| [008-notes](./008-notes/spec.md) | Notatki – wycofane | `NOTE-` |
| [009-settings](./009-settings/spec.md) | Folder, motyw, pasek boczny | `SET-` |
| [010-sync](./010-sync/spec.md) | Synchronizacja z serwerem i folder na Macu – planowane | `SYNC-` |
| [011-account](./011-account/spec.md) | Konto, logowanie, 2FA – planowane | `ACC-` |
| [012-agents](./012-agents/spec.md) | MCP i API dla agentów AI – planowane | `AGT-` |
| [013-site](./013-site/spec.md) | Strona główna i dwa języki – planowane | `SITE-` |
| [014-security](./014-security/spec.md) | Bezpieczeństwo i działanie usługi – planowane | `SAFE-` |

## Gdzie co jest

| Co | Plik |
| --- | --- |
| Format plików Markdown (lista, zadanie, kosz, `index.md`) | [001-general/data-model.md](./001-general/data-model.md) |
| Tokeny (kolory, cienie, czasy, skale) i ich miejsce w kodzie | [001-general/design/tokens.md](./001-general/design/tokens.md) |
| **System projektowy – wejście** | [001-general/design/README.md](./001-general/design/README.md) |
| Komponenty (przyciski, pola, menu, okna, komunikat) | [001-general/design/components.md](./001-general/design/components.md) |
| Stany zadania S-01–S-11 i kursory | [001-general/design/states.md](./001-general/design/states.md) |
| Decyzje spójności i zasada „bez efektów spoza specyfikacji” | [001-general/design/consistency.md](./001-general/design/consistency.md) |
| Różnice Mac / Windows / iPhone (dotyk, iOS Safari) | [001-general/design/platforms.md](./001-general/design/platforms.md) |
| Opis interfejsu widok po widoku (layout, wymiary, interakcje, stany, kryteria) | [001-general/design/ui/](./001-general/design/ui/README.md) |
| Rodzaje testów i zasady | [001-general/testing.md](./001-general/testing.md) |
| Rejestr zgłoszonych błędów i ich testów | [001-general/regressions.md](./001-general/regressions.md) |

## Zasady

- Każde wymaganie ma ID (`TASK-05`) i nigdy nie zmienia numeru; usunięte wymaganie zostaje jako „wycofane”: `- **NOTE-01** (wycofane 2026-12-25) …`. Takie wymaganie nie potrzebuje testu, a żaden test nie może nosić jego ID.
- Wymaganie zatwierdzone, ale jeszcze niewdrożone: `- **SYNC-01** (planowane, etap 1) …`. Nie opisuje dzisiejszej aplikacji i nie potrzebuje testu. Oznaczenie znika w zmianie, która je wdraża; od tej chwili test jest obowiązkowy.
- Nazwa testu zaczyna się od ID wymagań, które sprawdza: `TASK-05 iPhone: stuknięcie w inne zadanie…`. Test regresji ma dodatkowo słowo „regresja:”.
- Każda reguła jest w jednym miejscu; inne dokumenty podają jej ID zamiast ją powtarzać.
- `npm run verify` sprawdza, że linki, pliki i ID w dokumentach istnieją, a każde wymaganie ma test (`scripts/coverage.mjs`), a wymaganie bez testu automatycznego jest wpisane w swoim `tests.md` w sekcji „Bez testu automatycznego” z powodem.
- Nowa funkcja = nowe wymagania w istniejącym obszarze albo nowy folder `0NN-nazwa`.
