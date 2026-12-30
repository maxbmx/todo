# Komponenty

Jeden komponent = jeden wygląd i jedno zachowanie na Macu i iPhonie. Tokeny: [tokens.md](./tokens.md); decyzje: [consistency.md](./consistency.md). Test sprawdza, że lista zawiera każdy plik z `src/ui`.

## Elementy

| Komponent | Plik | Wygląd | Zachowanie i dostępność |
| --- | --- | --- | --- |
| Przycisk w pasku | `.btn` w `src/ui/styles.css` | tło `fill`, zaokrąglenie `radius-m`, wciśnięty `fill-2` | na dotyku przygasa pod palcem |
| Przycisk główny | `.btn.primary` | tło `accent`, tekst `on-accent` | wyłączony: przezroczystość 40% |
| Przycisk niszczący | `.btn.danger` | tekst `red`; w oknie potwierdzenia tło `danger`, tekst `on-accent` | operacje nieodwracalne zawsze z potwierdzeniem |
| Przycisk ikonowy | `.ibtn`, `.ibtn.plain` | 28 × 28 px (nagłówek 32, iPhone 40), `radius-m` | zawsze `aria-label` |
| Pływający + (iPhone) | `src/ui/MainView.svelte`, `src/ui/PhoneHome.svelte` | 56 × 56 px, `accent`, `radius-l`, bez cienia, prawy dolny róg | jak ⌘N |
| Przełącznik segmentowy | `.seg` | tło `fill`, wybrany segment `card` + `shadow-card` | jeden wygląd dla widoku i motywu |
| Przełącznik wł. / wył. | `src/ui/Switch.svelte` | 40 × 24 px, `radius-full`; włączony `accent`, wyłączony `fill-2`, gałka 20 px `on-accent` | `role="switch"`, Spacja / Enter |
| Pole edycji w miejscu | `.edit` | bez ramki i tła, sam kursor | Enter / klik obok zapisuje, Esc anuluje |
| Menu | `src/ui/Menu.svelte` | tło `pop`, `shadow-pop`, `radius-l`, padding 6 px, 14 px (iPhone 17 px), grubość 400 | warstwa nad aplikacją, pod przyciskiem do jego prawej krawędzi albo nad nim; zamyka klik obok, Esc, kółko myszy; ↑ ↓ Home End, Enter; `role="menu"` |
| Pozycja menu | `src/ui/MenuItem.svelte` | 8 × 10 px, `radius-s`; `danger` = tekst `red` | `role="menuitem"` |
| Menu sekcji | `src/ui/SectionMenu.svelte` | ⋯ w nagłówku sekcji i kolumny | „Dodaj zadanie”, „Przenieś do listy…”, „Usuń sekcję” (SEC-07, SEC-08) |
| Trzy kropki | `src/ui/MoreIcon.svelte` | 16 px (nagłówek listy 20 px) | ikona przycisku „Więcej” |
| Ikona | `src/ui/Icon.svelte` | linia 1 px niezależnie od rozmiaru | ozdobna (`aria-hidden`) |
| Znaczek listy | `src/ui/Badge.svelte` | koło w kolorze listy, biała ikona | ozdobny |

## Zadanie

| Komponent | Plik | Wygląd | Zachowanie |
| --- | --- | --- | --- |
| Wiersz zadania | `src/ui/TaskRow.svelte` | kółko 20 px (iPhone 24 px), tytuł, opis | stany S-01–S-11 ([states.md](./states.md)) |
| Karta na tablicy | `src/ui/TaskRow.svelte` (`card`) | tło `card`, `shadow-card` | jak wiersz |
| Podzadania | `src/ui/TaskRow.svelte` (`.subs`) | wcięte do początku tytułu; na karcie wewnątrz tej samej karty; „+ Dodaj podzadanie” w `accent`, 13 px (iPhone 15 px) | te same stany co zadanie (TASK-14) |
| Nowe zadanie, nowe podzadanie | `src/ui/InlineAdd.svelte` | przerywane kółko w `accent` | S-06 |
| Menu zadania | `src/ui/TaskMenu.svelte` | jak każde menu | ⋯ albo prawy przycisk myszy; „Dodaj podzadanie”, „Przenieś do…”, „Usuń zadanie”; w koszu „Przywróć”, „Usuń na zawsze…” (TASK-11) |
| Pole „Usuń” (kosz) | `src/ui/Overlays.svelte` (`.bin`) | tło `pop`, `shadow-pop`, `radius-l`, 240 × 56 px, tekst `red`; nad nim ramka `stroke-target` w `danger` | tylko w trakcie przeciągania karty na tablicy (DND-10) |

## Układ i okna

| Komponent | Plik | Wygląd | Zachowanie |
| --- | --- | --- | --- |
| Aplikacja | `src/ui/App.svelte` | układ Mac / iPhone, próg 700 px | skróty klawiszowe |
| Szkielet wczytywania | `src/ui/Skeleton.svelte` | paski `fill` | GEN-11 |
| Pasek boczny | `src/ui/Sidebar.svelte` | tło `side`; wybrana lista `bg-active` | kolejność: Szukaj, Inbox, listy, Ostatnio usunięte |
| Uchwyt szerokości paska | `src/ui/SideGrip.svelte` | niewidoczny, 8 px, kursor `col-resize` | przeciąganie, ← →, dwuklik przywraca domyślną (SET-04); `role="separator"` |
| Ekran „Listy” (iPhone) | `src/ui/PhoneHome.svelte` | tytuł i ustawienia, karty z wierszami 52 px (LIST-10) | ta sama kolejność |
| Wiersz listy | `src/ui/ListRow.svelte` | znaczek, nazwa, liczba zadań | klik otwiera, dwuklik (ekran „Listy”: przytrzymanie) zmienia nazwę, przeciąganie zmienia kolejność |
| Nowa lista | `src/ui/NewListRow.svelte` | przerywane kółko w `accent` | Enter / klik obok tworzy, Esc anuluje |
| Widok listy | `src/ui/MainView.svelte` | nagłówek 28/36 (iPhone 32/40) na całą szerokość, treść listy najwyżej `list-w`; tablica na całą szerokość | GEN-12 |
| Sekcje na liście | `src/ui/Groups.svelte` | nazwa sekcji 18/24, bez kreski | przeciąganie za nagłówek |
| Tablica | `src/ui/Board.svelte` | kolumny `col-w`, tło `side`, `radius-l`; nazwa sekcji 18/24 | przeciąganie kart i kolumn |
| Kolor i ikona listy | `src/ui/LookPicker.svelte` | 8 kolorów, 8 ikon, `shadow-pop` | zamyka klik obok i Esc |
| Wyszukiwanie (Mac) | `src/ui/SearchModal.svelte` | tło `card`, `shadow-dlg`, pod spodem `scrim` | ↑ ↓ Enter Esc |
| Ustawienia | `src/ui/Settings.svelte` | okno 480 px (iPhone: cały ekran), grupy `card` | Esc, „Gotowe” |
| Ekran startowy | `src/ui/Welcome.svelte` | treść maks. 420 px | wybór folderu |
| Logowanie | `src/ui/Login.svelte` | treść maks. 420 px na `bg-2`, grupy `card`, przyciski 48 px | osobny adres i osobny build; kroki: e-mail, kod, drugi składnik, zabezpieczenie konta |
| Konto w Ustawieniach | `src/ui/AccountSettings.svelte` | grupy `card` jak w Ustawieniach | podstrony: zabezpieczenia, urządzenia, potwierdzenie, wylogowanie (ACC-08, ACC-11, ACC-13) |
| Stan synchronizacji | `src/ui/SyncLine.svelte` | jedna linia, 12 px `muted` (iPhone 15 px), problem `red` z ikoną | niewidoczny, gdy wszystko jest wysłane (SYNC-13); `role="status"` |
| Pole kodu | `src/ui/CodeField.svelte` | 56 px, `card`, cyfry 28 px z odstępem, błąd: ramka `red` | podpowiedź kodu z systemu |
| Kody odzyskiwania | `src/ui/RecoveryCodes.svelte` | `card`, dwie kolumny, pismo o stałej szerokości | „Kopiuj”, „Zapisz plik” |
| Połączenie aplikacji z kodami | `src/ui/TotpSetup.svelte` | kod QR 180 px, zawsze ciemny na jasnym (inaczej część aparatów go nie czyta) | przycisk otwierający aplikację, klucz do przepisania |
| Potwierdzenie, komunikat, skróty, kopia przeciąganego zadania | `src/ui/Overlays.svelte` | okno `shadow-dlg`; komunikat tło `toast`, „Cofnij” w `toast-action` | „Cofnij” cofa tylko swoją zmianę (UNDO-04) |
