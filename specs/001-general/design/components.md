# Komponenty

Jeden komponent = jeden wygląd i jedno zachowanie na Macu i iPhonie. Tokeny: [tokens.md](./tokens.md); zachowanie w szczegółach: [consistency.md](./consistency.md).

| Komponent | Plik | Wygląd | Zachowanie |
| --- | --- | --- | --- |
| Wiersz zadania | `src/ui/TaskRow.svelte` | kółko 20 px (iPhone 24 px), tytuł, notatki w jednej linii | stany S-01–S-11 ([states.md](./states.md)) |
| Karta na tablicy | `src/ui/TaskRow.svelte` (`card`) | tło `card`, `shadow-card` | jak wiersz |
| Nowe zadanie | `src/ui/InlineAdd.svelte` | przerywane kółko w `accent` | S-06 |
| Przycisk w pasku | `.btn` w `src/ui/styles.css` | tło `fill`, zaokrąglenie `radius-m`, wciśnięty `fill-2` | na dotyku przygasa pod palcem |
| Przycisk główny | `.btn.primary` | tło `accent`, tekst `on-accent` | wyłączony: przezroczystość 40% |
| Przycisk akcji w szczegółach | `.btn.accent` (`Detail.svelte`) | tekst `accent` | „Oznacz jako wykonane”, „Przywróć…” |
| Przycisk niszczący | `.btn.danger`, `.btn.destroy` | w pasku tekst `red`; w szczegółach tło `danger`, tekst `on-accent` | zawsze z potwierdzeniem |
| Pływający + (iPhone) | `src/ui/MainView.svelte`, `src/ui/PhoneHome.svelte` | koło `accent`, bez cienia, prawy dolny róg | jak ⌘N |
| Przełącznik segmentowy | `.seg` | tło `fill`, wybrany segment `card` + `shadow-card` | jeden wygląd dla widoku, motywu, ikon |
| Menu, okienko koloru i ikony | `src/ui/Groups.svelte`, `src/ui/LookPicker.svelte` | tło `pop`, `shadow-pop` | zamyka stuknięcie obok i Esc |
| Okno (potwierdzenie, ⌘K) | `src/ui/Overlays.svelte`, `src/ui/SearchModal.svelte` | tło `pop`, `shadow-dlg`, pod spodem `scrim` | Esc zamyka |
| Panel szczegółów (Mac) | `src/ui/Detail.svelte` | po prawej; w oknie < 1000 px nad listą z `shadow-pop` | Esc, „Zamknij”, inne zadanie |
| Arkusz szczegółów (iPhone) | `src/ui/Detail.svelte` | od dołu, uchwyt, pod spodem `scrim` | „Gotowe”, stuknięcie w tło, pociągnięcie w dół |
| Komunikat z „Cofnij” | `src/ui/Overlays.svelte` | tło `toast`, tekst `on-accent`, „Cofnij” w `toast-action` | cofa tylko swoją zmianę (UNDO-04) |
| Pole edycji w miejscu | `.edit` | bez ramki i tła, sam kursor | Enter / klik obok zapisuje, Esc anuluje |
| Pasek boczny / ekran „Listy” | `src/ui/Sidebar.svelte`, `src/ui/PhoneHome.svelte` | tło `side`; wybrana lista `bg-active` | ta sama kolejność: Szukaj, Inbox, listy, notatki, Ostatnio usunięte |
| Widok notatki | `src/ui/NoteView.svelte` | podgląd Markdown | stuknięcie = edycja (NOTE-02) |
