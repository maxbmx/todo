# Opis interfejsu – widoki

Każdy widok ma ten sam układ opisu (szablon: [_template.md](./_template.md)): cel, layout, hierarchia komponentów, wygląd, interakcje, stany, animacje, responsywność, dostępność, kryteria akceptacji. Liczby pochodzą z kodu i z pomiaru działającej aplikacji (Mac 1280 × 800, iPhone 390 × 844 i 320 px szerokości). Kolory i czasy to tokeny z [../tokens.md](../tokens.md); wymagania mają ID z obszarów 002–009.

| Widok | Plik | Gdzie w kodzie |
| --- | --- | --- |
| Układ aplikacji (szkielet, punkty przełamania) | [app.md](./app.md) | `src/ui/App.svelte` |
| Lista zadań | [task-list.md](./task-list.md) | `MainView.svelte`, `Groups.svelte`, `TaskRow.svelte`, `InlineAdd.svelte` |
| Tablica | [board.md](./board.md) | `Board.svelte` |
| Nawigacja list: pasek boczny (Mac) i ekran „Listy” (iPhone) | [lists-nav.md](./lists-nav.md) | `Sidebar.svelte`, `PhoneHome.svelte`, `ListRow.svelte`, `NewListRow.svelte` |
| Szczegóły zadania: panel (Mac) i arkusz (iPhone) | [task-details.md](./task-details.md) | `Detail.svelte` |
| Wyszukiwanie | [search.md](./search.md) | `SearchModal.svelte`, `MainView.svelte` |
| Ostatnio usunięte | [trash.md](./trash.md) | `MainView.svelte`, `Groups.svelte` |
| Notatka | [note.md](./note.md) | `NoteView.svelte` |
| Ustawienia | [settings.md](./settings.md) | `Settings.svelte` |
| Ekran startowy | [welcome.md](./welcome.md) | `Welcome.svelte` |
| Okna, menu i komunikaty | [overlays.md](./overlays.md) | `Overlays.svelte`, `LookPicker.svelte`, menu w `MainView.svelte` / `Groups.svelte` |

## Wspólne dla wszystkich widoków

- Typografia systemowa: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif`.
- Tekst podstawowy: Mac 14 px, iPhone 17 px (jak tekst „Body” w iOS).
- Cienie tylko dla elementów unoszących się nad treścią (menu, okno, arkusz, przeciągany element); kontenery treści bez cieni i ramek.
- Linie oddzielające 0,5 px w kolorze `sep`.
- Stany zadania S-01–S-11: [../states.md](../states.md); decyzje spójności: [../consistency.md](../consistency.md).

## Ustalenia z 2026-12-25

Wcześniejsze rozbieżności zostały rozstrzygnięte i wdrożone ([../consistency.md](../consistency.md#rejestr-ustaleń-z-właścicielem-produktu)):

1. Obszar stuknięcia na dotyku ≥ 44 × 44 px (`hit`), bez zmiany wyglądu przycisków.
2. Jeden czas ruchu `dur-anim` (200 ms) i jedna krzywa `ease` dla wszystkich przejść, okien i arkusza.
3. Szerokość: bez ograniczenia – nagłówek i treść na całą szerokość, w liście i na tablicy (GEN-12).
4. Cztery zaokrąglenia: `radius-s` 6, `radius-m` 10, `radius-l` 14 px i `radius-full` (pigułka).
5. Stan wczytywania: szkielet ekranu (GEN-11, [app.md](./app.md#6-stany-widoku)).

Apple HIG jest punktem odniesienia, nie obowiązkiem.
