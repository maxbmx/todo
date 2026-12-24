# Tasks: Todo MVP

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [data-model.md](./data-model.md), [contracts/ui-states.md](./contracts/ui-states.md)
**Tests**: wymagane (konstytucja VI) – każde zadanie zachowania ma test jednostkowy lub e2e.

## Format: `[ID] [P?] [Story] Opis`

- **[P]**: można robić równolegle (inne pliki, brak zależności)
- **[US#]**: historia użytkownika ze specyfikacji

## Phase 1: Setup

- [x] T001 Spec Kit w repo: `.specify/`, umiejętności w `.agents/skills/`, `AGENTS.md`, `CLAUDE.md` → `AGENTS.md`
- [x] T002 Konstytucja w `.specify/memory/constitution.md`

## Phase 2: Foundational

- [x] T003 Usunąć kod dat, przypomnień, powtórzeń, szybkiego dodawania z datami i list inteligentnych: `src/core/{quickadd,recurrence,reminders,views}.ts`, ich testy, `src/platform/notifications.ts`, gałęzie w `store`, `model`, `groups`, `MainView`; `dates.ts` ograniczyć do dzisiejszej daty i porównań (FR-003)
- [x] T004 Test round-trip: zadanie z datą, tagiem i `🔁` odczytane, odhaczone i zapisane zachowuje pola w `tests/document.test.ts` (SC-002)

## Phase 3: US1 – Szybkie dodanie (P1)

- [x] T005 [US1] ⌘N = nowe zadanie na aktywnej liście lub w Inboxie; w przeglądarce także N; w `src/ui/App.svelte` (FR-004, FR-016)
- [x] T006 [US1] e2e: ⌘N na pustej liście i w Inboxie w `e2e/app.spec.ts`

## Phase 4: US2 – Odhaczanie i porządkowanie (P1)

- [x] T007 [US2] „Przenieś do…” w szczegółach: wybór listy i sekcji, `store.moveTo()` w `src/ui/Detail.svelte`, `src/app/store.svelte.ts` (FR-012)
- [x] T008 [US2] e2e: przeniesienie zadania przez „Przenieś do…” zachowuje tytuł, opis i status

## Phase 5: US3 – Listy, sekcje, tablica (P2)

- [x] T009 [P] [US3] Rdzeń indeksu: `parseIndex` / `writeIndex` w `src/core/index-file.ts` + testy w `tests/index-file.test.ts` (FR-007)
- [x] T010 [US3] Kolejność list z `index.md`; zapis przy przeciągnięciu i przy domyślnych listach; `index.md` nie jest listą (FR-007)
- [x] T011 [US3] `show_completed` we frontmatter: odczyt w `model.ts`, przełącznik zapisuje plik (FR-006)
- [x] T012 [US3] ⌘⇧N = nowa lista (FR-008)
- [x] T013 [P] [US3] 8 ikon i 8 kolorów w `model.ts`, `LookPicker.svelte`; starsze wartości wyświetlane jako najbliższy odpowiednik (FR-008)
- [x] T014 [US3] e2e: kolejność list w `index.md`, „Pokaż wykonane” zostaje po zmianie listy, ⌘⇧N, 8+8 w wyborze

## Phase 6: US4 – Opis w Markdown (P2)

- [x] T015 [P] [US4] Renderer Markdown z escapowaniem w `src/core/markdown.ts` + testy w `tests/markdown.test.ts` (bez wykonywania HTML)
- [x] T016 [US4] Podgląd opisu w szczegółach, klik przełącza na edycję, linki otwierają się poza aplikacją w `src/ui/Detail.svelte`
- [x] T017 [US4] e2e: pogrubienie i link w podglądzie, klik → edycja

## Phase 7: US6 – Kosz (P2)

- [x] T018 [US6] Usunięcie listy = `deleted: data` we frontmatter + zadania `[-]`; lista znika z paska; przywrócenie zadania przywraca listę (FR-014)
- [x] T019 [US6] Przywrócenie w tym samym miejscu (z zachowaniem wcześniejszego „wykonane”); etykieta „Przywróć”
- [x] T020 [US6] Czyszczenie po 30 dniach przy wczytaniu folderu, poza historią ⌘Z; „Opróżnij” usuwa też usunięte listy
- [x] T021 [P] [US6] Testy jednostkowe czyszczenia (`purgeTrash`) w `tests/document.test.ts`; e2e: usunięcie i przywrócenie listy

## Phase 8: US7 – Ustawienia i wygląd (P3)

- [x] T022 [US7] Motyw: Jak system / Jasny / Ciemny w Ustawieniach; `data-theme` + tokeny w `styles.css` (FR-017)
- [x] T023 [US7] e2e: wybór „Ciemny” zmienia tło i zostaje po przeładowaniu

## Phase 9: Polish

- [x] T024 README: format plików (index, show_completed, deleted, kosz 30 dni), skróty, motyw
- [x] T025 Analiza zgodności spec ↔ kod (`speckit-analyze`) i wpis wyniku w `specs/001-mvp/analysis.md`
- [x] T026 Pełne testy: `npm test`, `npx svelte-check`, e2e (desktop + iPhone), CI na `main`

## Dependencies & Execution Order

- Phase 2 przed wszystkimi historiami (usunięcie kodu dat dotyka `store` i `model`).
- US1 i US2 (P1) przed US3–US7; T009 i T015 można robić równolegle.
- Phase 9 na końcu.
