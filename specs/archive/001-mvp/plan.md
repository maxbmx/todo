# Implementation Plan: Todo MVP

**Branch**: `001-mvp` (na `main`) | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

Aplikacja do zadań zapisywanych w plikach Markdown (format Obsidian Tasks), jedna baza kodu dla Maca, Windows, iPhone'a i przeglądarki. Plan domyka różnice między obecną aplikacją a specyfikacją 001: skróty ⌘N/⌘⇧N, kosz z powrotem na miejsce i czyszczeniem po 30 dniach, opis w Markdown, motyw w ustawieniach, 8 ikon i 8 kolorów, „Przenieś do…”, kolejność list w `index.md`, „Pokaż wykonane” we frontmatter oraz usunięcie nieużywanego kodu dat.

## Technical Context

**Language/Version**: TypeScript 5, Svelte 5 (runes), Rust (Tauri 2, tylko powłoka)
**Primary Dependencies**: Tauri 2 (plugins: fs, dialog, global-shortcut), Vite
**Storage**: pliki `.md` w folderze wybranym przez użytkownika (Tauri fs na komputerze, File System Access API w przeglądarce); ustawienia urządzenia w pliku danych aplikacji / localStorage
**Testing**: Vitest (rdzeń, `tests/`), Playwright e2e (`e2e/`: desktop-chrome, iphone-chrome, iphone-safari w CI), svelte-check
**Target Platform**: macOS, Windows (Tauri), iOS/Android i przeglądarka (aplikacja webowa, GitHub Pages)
**Project Type**: aplikacja desktop + web (jedna)
**Performance Goals**: operacje rdzenia < 50 ms na liście 1 000 zadań; przeciąganie 60 kl./s
**Constraints**: offline (pliki lokalne), brak sieci w aplikacji, „Ogranicz ruch”
**Scale/Scope**: jeden użytkownik, dziesiątki list, tysiące zadań

## Constitution Check

| Zasada | Jak plan ją spełnia |
| --- | --- |
| I. Markdown źródłem prawdy | Nowe dane (`index.md`, `show_completed`, `deleted`) są w plikach; nieznane klucze i pola zachowywane |
| II. Brak cichej utraty danych | Kosz zostaje w plikach; czyszczenie tylko po 30 dniach i tylko po udanym odczycie; usunięta lista zostaje do czasu wyczyszczenia |
| III. Prostota | Usunięcie kodu dat, przypomnień, powtórzeń i list inteligentnych; brak ukrytych ID |
| IV. Jeden interfejs | Każda zmiana w komponentach wspólnych Mac/iPhone; motyw przez tokeny |
| V. Spec-driven | Ten plan i `tasks.md`; analiza zgodności po wdrożeniu |
| VI. Testy | Testy jednostkowe dla formatu (index, kosz, frontmatter), e2e dla każdej historii |
| VII. Prywatność | Bez zmian: dostęp tylko do folderu, brak sieci |

Wynik: PASS, bez wyjątków.

## Project Structure

### Documentation (this feature)

```text
specs/001-mvp/
├── spec.md
├── plan.md
├── data-model.md
├── contracts/ui-states.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── core/        # format Markdown: document.ts, task.ts, meta.ts, merge.ts, dates.ts (minimum)
├── app/         # stan aplikacji: store.svelte.ts, model.ts, groups.ts, dnd, reorder
├── ui/          # komponenty Svelte + styles.css (tokeny)
├── vault/       # dostęp do folderu: desktop (Tauri), browser, demo
└── platform/    # kv, os, skrót globalny
tests/           # Vitest
e2e/             # Playwright
src-tauri/       # powłoka Tauri
```

**Structure Decision**: jeden projekt; rdzeń formatu w `src/core` bez zależności od UI.

## Design decisions

- **Kosz w miejscu**: zamiast osobnego `trash.md` (spec 0.2) – zadanie zostaje w pliku z `[-]` i `❌`. Powód: brak operacji na dwóch plikach, więc nic nie zginie przy przerwanym zapisie lub synchronizacji. Przywrócenie = zmiana statusu w tym samym miejscu.
- **Usunięta lista**: frontmatter `deleted: data` zamiast przenoszenia zadań do Inboxu; dzięki temu przywrócenie odtwarza listę z sekcjami.
- **`index.md`**: lista linków Markdown (czytelna w Obsidianie); jedyne źródło kolejności list. Dotychczasowa kolejność z ustawień urządzenia jest migrowana do `index.md` przy pierwszej zmianie kolejności.
- **Motyw**: atrybut `data-theme` na `<html>`; tokeny ciemne w `@media (prefers-color-scheme: dark)` dla „Jak system” oraz dla `[data-theme=dark]`.
- **Markdown w opisie**: mały własny renderer (pogrubienie, kursywa, kod, linki, listy, akapity) z escapowaniem HTML; bez zewnętrznych bibliotek i bez wykonywania HTML.
- **⌘N w przeglądarce**: przeglądarka rezerwuje ⌘N/⌘⇧N, więc w wersji webowej dodatkowo działa N.

## Complexity Tracking

Brak naruszeń konstytucji.
