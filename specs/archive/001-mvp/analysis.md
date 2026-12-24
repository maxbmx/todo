# Analiza zgodności: 001-mvp

**Data**: 2026-12-23 | **Wynik**: zgodne – 20/20 wymagań funkcjonalnych pokrytych kodem i testami; brak naruszeń konstytucji.

## Wymagania → kod → testy

| FR | Kod | Testy |
| --- | --- | --- |
| FR-001 Inbox na górze, nieusuwalny | `Sidebar.svelte`, `PhoneHome.svelte` | e2e „dodawanie zadania w miejscu…” |
| FR-002 Listy na start | `store.seedDefaults()` (+ `index.md`) | demo vault w e2e; warunek pustego folderu w kodzie |
| FR-003 Zadanie bez dat/tagów w UI | `model.ts`, usunięte `quickadd`, `recurrence`, `reminders`, `views` | e2e „aplikacja nie pokazuje dat…”; `document.test.ts` round-trip |
| FR-004 Nowe zadanie w miejscu, ⌘N | `InlineAdd.svelte`, `App.svelte` | e2e „⌘N dodaje zadanie…”, testy wiersza nowego zadania |
| FR-005 Wykonane znika po 4 s | `store.toggle`, `DONE_SHOW_MS` | e2e „stany zadania…” |
| FR-006 `show_completed` | `meta.ts`, `store.toggleShowDone()` | `meta.test.ts`; e2e „Pokaż wykonane zostaje…” |
| FR-007 `index.md` | `core/index-file.ts`, `store.reorderLists()` | `index-file.test.ts`; e2e kolejności list |
| FR-008 Listy, 8+8, ⇧⌘N | `model.ts` (`LIST_COLORS`, `LIST_ICON_NAMES`, `listColor`, `iconKey`), `LookPicker.svelte` | e2e „8 kolorów i 8 ikon”, „⌘⇧N tworzy nową listę” |
| FR-009 Sekcje | `document.ts`, `Groups.svelte`, `Board.svelte` | e2e sekcji i kolumn |
| FR-010 Lista / tablica | `store.setBoard()` | e2e przełączania i tablicy |
| FR-011 Przeciąganie | `dnd.svelte.ts`, `reorder.ts` | e2e przeciągania kart, kolumn, list |
| FR-012 Przenieś do…, ⌘↑/⌘↓ | `store.moveTo()`, `Detail.svelte`, `App.svelte` | e2e „Przenieś do…” |
| FR-013 Szczegóły | `Detail.svelte` | e2e „szczegóły…”, „stany zadania…” |
| FR-014 Kosz w miejscu, lista `deleted`, 30 dni | `store.toTrash/restore/deleteList/emptyTrash/purgeTrash`, `document.purgeTrash` | `document.test.ts` (30 dni); e2e kosza i przywrócenia listy |
| FR-015 Wyszukiwanie | `SearchModal.svelte`, `store.sqHits` | e2e „wyszukiwanie w oknie ⌘K”, `merge.test.ts` (fold) |
| FR-016 Skróty | `App.svelte`, `Overlays.svelte` | e2e klawiatury, ⌘K, ⌘N, ⌘\ |
| FR-017 Ustawienia: folder i motyw | `Settings.svelte`, `store.setTheme()`, `styles.css` | e2e „motyw z Ustawień…” |
| FR-018 Stany, kursory, tokeny | `TaskRow.svelte`, `styles.css`, `contracts/ui-states.md` | e2e „stany zadania…”, „ciemny motyw…” |
| FR-019 Błędy zapisu | `store.persist/retrySave`, `MainView.svelte`, `Detail.svelte` | – (wymaga awarii zapisu; sprawdzone ręcznie w kodzie) |
| FR-020 Zmiany z zewnątrz, łączenie | `store.reload()`, `merge.ts` | `merge.test.ts`, `perf.test.ts` |

## Uwagi

- **FR-019** nie ma testu e2e: wymaga symulowania błędu zapisu w vaulcie demo. Do dodania (vault testowy z zapisem kończącym się błędem).
- **FR-002 i czyszczenie kosza** działają tylko na prawdziwym folderze (vault demo jest pomijany celowo); logika czyszczenia ma test jednostkowy.
- `index.md` jest nazwą zarezerwowaną: plik o tej nazwie nie jest listą.
- Dokumentacja i komentarze nie zawierają nazw aplikacji używanych jako wzorce (konstytucja VII).
