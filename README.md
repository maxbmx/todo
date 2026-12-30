# Todo

Szybkie listy zadań w zwykłych plikach Markdown, w Twoim folderze z notatkami – tak jak w Obsidianie. Bez śledzenia, a konto i serwer nie są potrzebne.

**[Otwórz w przeglądarce](https://maxbmx.github.io/todo/)** · [przykładowe listy](https://maxbmx.github.io/todo/?demo) (nic nie jest zapisywane)

- **Listy, sekcje i tablica (kanban)** z kolorami i ikonami.
- **Zadania z opisem w Markdown i podzadaniami**, edytowane w miejscu.
- **Przeciąganie wszystkiego:** zadań, podzadań, sekcji, kolumn i list, także kilku zadań naraz.
- **Cofanie każdej zmiany** (`⌘Z`) i „Ostatnio usunięte” przez 30 dni.
- **Pliki należą do Ciebie:** format Obsidian Tasks, zmiany z innych aplikacji widać od razu, a równoczesne edycje są łączone.

## Gdzie działa

| Urządzenie | Jak uruchomić |
| --- | --- |
| Mac, Windows, Linux | [strona](https://maxbmx.github.io/todo/) w Chrome lub Edge; można ją zainstalować ikoną w pasku adresu |
| Mac, Windows – aplikacja | instalatory zbudujesz sam, zob. [Rozwój](#rozwój) |
| iPhone, Safari, Firefox | tylko przykładowe listy: te przeglądarki nie dają stronom dostępu do folderów |

**Pierwsze uruchomienie:** wskaż folder z notatkami (np. vault Obsidiana w iCloud Drive), a w nim folder na listy (domyślnie `todo`). Między urządzeniami pliki synchronizuje iCloud Drive albo Obsidian Sync, nie aplikacja.

## Obsługa

| Skrót | Działanie |
| --- | --- |
| `⌘N` / `N`, dwuklik w puste miejsce | nowe zadanie |
| `⌘⇧N` | nowa lista |
| `⌘K` / `/` | szukaj (bez względu na wielkość liter i polskie znaki) |
| `↑` `↓` `←` `→` | poruszanie się po listach i zadaniach |
| `Enter`, dwuklik | edytuj zadanie |
| `Spacja` | wykonane |
| `⌫` | usuń (można cofnąć) |
| `⇧` lub `⌘` i klik, `⇧↑` `⇧↓` | zaznacz kilka zadań |
| `⌘↑` `⌘↓` | przesuń zadanie |
| `⌘Z`, `⌘⇧Z` | cofnij, ponów |
| `⌘\`, `⌘,`, `?` | pasek boczny, ustawienia, wszystkie skróty |
| `⌘⇧Spacja` | szybkie dodanie do Inboxu z dowolnego miejsca (aplikacja na komputer) |

Na Windows i Linuksie zamiast `⌘` jest `Ctrl`.

- **Przeciąganie:** niebieska linia pokazuje, gdzie trafi element. Upuszczenie na środek zadania (niebieska ramka) robi z niego podzadanie, a na listę w pasku bocznym – przenosi.
- **Telefon:** stuknięcie edytuje, przesunięcie w prawo oznacza jako wykonane, w lewo usuwa, przytrzymanie podnosi do przeciągania.

## Format plików

Jeden plik `.md` to jedna lista. Aplikacja zmienia tylko pliki list w wybranym folderze; zwykłych notatek bez pól wyboru nie pokazuje i nie rusza.

```markdown
---
color: "#007aff"
icon: briefcase
view: board
---
# Praca

- [ ] Zadanie bez sekcji

## Sprzedaż

- [ ] Oferta dla klienta #klient 📅 2026-12-20
  Opis zadania: **Markdown**, kilka linii
    - [ ] Podzadanie
- [x] Umowa wysłana ✅ 2026-12-16
- [-] Usunięte zadanie ❌ 2026-12-23
```

| Zapis | Znaczenie |
| --- | --- |
| `# Nazwa`, `## Nazwa` | nazwa listy, sekcja (kolumna tablicy) |
| `- [ ]`, `- [x]`, `- [-]` | do zrobienia, wykonane, w „Ostatnio usuniętych” |
| wcięte linie, wcięte `- [ ]` | opis zadania, podzadania |
| `color`, `icon`, `view`, `show_completed`, `deleted` | wygląd listy, widok, pokazywanie wykonanych, lista w koszu |
| `inbox.md`, `index.md` | Inbox, kolejność list |

Wszystko, czego aplikacja nie obsługuje, zostaje w pliku bez zmian: daty i pola Obsidian Tasks (`📅 ⏳ 🛫 ⏰ 🔁`), tagi, inne statusy, identyfikatory bloków, zwykły tekst i końce linii. Pełny opis: [data-model.md](specs/001-general/data-model.md).

## Rozwój

Svelte 5, TypeScript, Vite, a dla aplikacji na komputer Tauri 2. Potrzebny jest Node 22+, do aplikacji na komputer także Rust.

```sh
npm ci
npm run dev           # http://localhost:1420, z ?demo od razu przykładowe listy
npm run verify        # typy, testy jednostkowe, pokrycie wymagań, testy w przeglądarkach
npm run tauri build   # instalator dla bieżącego systemu
node scripts/icons.mjs  # wszystkie ikony z app-icon.svg
```

| Folder | Zawartość |
| --- | --- |
| `src/core/` | format plików: zadania, sekcje, łączenie zmian, podgląd Markdown |
| `src/vault/` | dostęp do folderu: komputer, przeglądarka, tryb pokazowy |
| `src/app/`, `src/ui/` | stan aplikacji i przeciąganie, komponenty i style |
| `src/platform/`, `src-tauri/` | funkcje systemu, powłoka aplikacji na komputer |
| `server/` | serwer konta z synchronizacją (nieobowiązkowy, przed pierwszym uruchomieniem): [server/README.md](server/README.md) |
| `tests/`, `e2e/`, `e2e-ios/` | testy: jednostkowe, w przeglądarkach, na symulatorze iPhone'a |
| `specs/` | specyfikacja: każde wymaganie ma numer i test |

Każda zmiana zaczyna się od specyfikacji: zasady w [AGENTS.md](AGENTS.md), mapa w [specs/README.md](specs/README.md). Zmiana na `main` uruchamia testy i publikuje stronę.

## Bezpieczeństwo

Bez konta aplikacja nie łączy się z żadnym serwerem i ma dostęp tylko do wskazanego folderu. Szczegóły i zgłaszanie problemów: [SECURITY.md](SECURITY.md).

## Licencja

[FSL-1.1-MIT](LICENSE.md): kod można czytać, zmieniać i używać, także w firmie, ale nie w produkcie lub usłudze konkurującej z Todo. Każda wersja po 2 latach przechodzi na licencję MIT.

Autor: Maksymilian Śleziak, Ageno
