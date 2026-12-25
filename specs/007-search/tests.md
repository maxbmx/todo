# Testy – Wyszukiwanie

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| SRCH-01 | `e2e/search.spec.ts`: SRCH-01: Mac: wyszukiwanie w oknie ⌘K – strzałki, Enter otwiera zadanie, Esc zamyka<br>`e2e/search.spec.ts`: SRCH-01 iPhone: wyszukiwanie i otwarcie wyniku |
| SRCH-02 | `e2e/search.spec.ts`: SRCH-02: podpowiedź i wyszukiwanie po tytule, opisie i nazwie listy, bez zwykłych plików<br>`tests/merge.test.ts`: SRCH-02 wyszukiwanie |
<!-- coverage:end -->

## Bez testu automatycznego
 Brak.
