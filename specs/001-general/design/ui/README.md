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

## Znane rozbieżności (do ustalenia z właścicielem produktu)

Zmiana wyglądu tylko po ustaleniu (GEN-01), więc są tu zapisane, a nie poprawione.

1. **Obszar dotyku na iPhonie < 44 × 44 px**: kółko zadania 24 × 24, przycisk koloru i ikony listy 32 × 32, przyciski „Więcej”, „Ustawienia” i „Nowa lista” 40 px wysokości. Propozycja: powiększyć tylko obszar stuknięcia (niewidoczny margines), bez zmiany wyglądu.
2. **Czasy okien poza tokenami**: przyciemnienie 150 ms, okno 180 ms, arkusz 220 ms (w `styles.css`); reszta aplikacji używa `dur-anim` (200 ms). Propozycja: jeden token `dur-sheet` albo `dur-anim` dla wszystkich.
3. **Lista na szerokim oknie nie ma maksymalnej szerokości**: na monitorze 2560 px wiersz ma ~2 300 px. Propozycja: treść listy maks. 720 px, wyrównana do lewej.
4. **Zaokrąglenia**: 19 różnych wartości ([../tokens.md](../tokens.md#skale-wartości-dozwolone-w-stylach)).
5. **Ładowanie**: brak stanu ładowania; przy dużym folderze ekran jest chwilę pusty (tło `bg`).
