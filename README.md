# Todo

Szybkie listy zadań w zwykłych plikach Markdown, w Twoim vaulcie – tak jak w Obsidianie. Mac, Windows i iPhone.

Wskazujesz folder z notatkami (np. vault Obsidiana w iCloud Drive), a aplikacja zapisuje zadania prosto w plikach `.md` w jego podfolderze. Te same pliki otwierasz w Obsidianie albo dowolnym edytorze. Synchronizację między urządzeniami robi iCloud Drive (albo Obsidian Sync) – aplikacja nie potrzebuje żadnego serwera, konta ani tokenu.

## Najważniejsze cechy

- **Vault jak w Obsidianie:** „Otwórz folder vaulta…”, potem wybór folderu z listami (domyślnie `todo`). Każdy plik `.md` to jedna lista.
- **Proste MVP:** zadania z tytułem i notatkami, listy, sekcje i tablica. Bez dat, przypomnień i list inteligentnych – pola dat z Obsidiana zostają w plikach nietknięte, aplikacja ich nie pokazuje.
- **Pasek boczny:** Szukaj, Inbox, Twoje listy i Ostatnio usunięte. Na Macu/Windows chowa się przyciskiem w lewym górnym rogu albo `⌘\`; schowany wysuwa się po najechaniu na ten przycisk.
- **Wyszukiwanie:** na Macu/Windows okno na środku (`⌘K` albo `/`): strzałki wybierają wynik, Enter otwiera zadanie na jego liście, Esc zamyka. Na iPhonie pole „Szukaj” na ekranie list. Wyszukiwanie pomija wielkość liter i polskie znaki („sprawdzic” znajdzie „Sprawdzić”).
- **Nowe zadanie w miejscu:** przycisk +, klawisz N albo dwuklik w puste miejsce dodaje wiersz z przerywanym kółkiem. Enter zapisuje i daje kolejny wiersz, kliknięcie obok zapisuje, Esc anuluje.
- **Listy z kolorem i systemową ikoną**, jako lista albo tablica (kanban). Nowa lista powstaje w miejscu (jak nowe zadanie), nazwę zmienia się w miejscu (dwuklik w pasku bocznym, na iPhonie przytrzymanie), kolor i ikonę – dwuklikiem w ikonę listy (na iPhonie stuknięciem w ikonę w nagłówku). Kolor, ikona i widok zapisują się w nagłówku pliku.
- **Przeciąganie jak w Trello:** karta jedzie za kursorem, w miejscu upuszczenia widać jej przygaszoną kopię, pozostałe karty płynnie robią miejsce, docelowa kolumna ma niebieską obwódkę, liczniki zmieniają się w trakcie, a przy krawędzi widok sam się przewija. Tak samo przenosi się sekcje (kolumny tablicy, nagłówki sekcji) i listy w pasku bocznym. Na iPhonie element podnosi przytrzymanie.
- **Ostatnio usunięte:** usunięte zadanie (także z usuniętej listy) trafia do Inboxu jako anulowane (`- [-] … ❌ data`); można je przywrócić albo usunąć na zawsze, a całość opróżnić.
- **Wykonane zadanie** zostaje na liście 4 s, potem znika (gdy wykonane są ukryte).
- **Stany zadania** według jednej specyfikacji: najechanie, zaznaczenie (to samo tło w wierszu i na karcie), edycja w miejscu, przeciąganie z lekkim obrotem karty, cel upuszczenia z niebieską obwódką, fokus klawiatury i znak ⚠, gdy zmiana nie zapisała się w pliku. Kolory, grubości i czasy pochodzą z jednej tabeli tokenów (`src/ui/styles.css`).
- **Jasny i ciemny motyw** według ustawienia systemu.
- **Nowy folder** bez żadnej listy dostaje na start trzy listy: Dom, Praca i Hobby.
- **Tablica (kanban):** przeciąganie kart między kolumnami i w obrębie kolumny, dodawanie na dole kolumny, dwuklik na nazwie kolumny zmienia ją w miejscu. Zadanie upuszczone na listę w pasku bocznym przenosi się do niej.
- **Edycja w miejscu:** dwuklik na tytule zadania, kliknięcie w nazwę listy lub sekcji.
- **Cofanie wszystkiego:** ⌘Z / Ctrl+Z cofa kolejne zmiany (do 100 kroków), ⇧⌘Z ponawia. Usuwanie zawsze z potwierdzeniem i przyciskiem „Cofnij”.
- **Gesty na telefonie:** jak w iOS – przesunięcie w prawo odsłania „Wykonane” (dla wykonanego „Przywróć”), w lewo „Usuń”; pełne przesunięcie od razu wykonuje akcję. Przytrzymanie (400 ms) podnosi zadanie do przeciągania. Stuknij dwa razy w puste miejsce = nowe zadanie.
- **Zmiany z zewnątrz:** gdy zmienisz plik w Obsidianie albo przyjdzie zmiana z iCloud, aplikacja od razu ją pokazuje. Jeśli plik zmienił się w trakcie zapisu, obie wersje są łączone (nic nie ginie).

## Instalacja

### Mac i Windows

Pobierz instalator z zakładki **Releases** (Mac: `.dmg`, Windows: `.msi` lub `.exe`) i przy pierwszym uruchomieniu wybierz folder vaulta.

### Przeglądarka (Chrome, Edge)

Wersja webowa działa w Chrome i Edge na komputerze (mają dostęp do folderów na dysku). Safari i przeglądarki na iPhonie tego nie pozwalają – tam można tylko obejrzeć przykładowy vault.

### iPhone

Aplikacja na iPhone'a (natywna, z wyborem folderu z iCloud Drive) jest w przygotowaniu. Do jej instalacji potrzebne jest konto Apple Developer.

## Pierwsze uruchomienie

1. **Otwórz folder vaulta…** – wskaż folder z notatkami, np. `iCloud Drive › Obsidian › second-brain`.
2. **Folder z listami** – wybierz `todo` (podpowiedź) albo inny. Gdy go nie ma, aplikacja go utworzy przy pierwszym zadaniu.
3. Gotowe. Inny folder z listami wskażesz później w **Ustawienia → Folder z listami → Otwórz inny folder** (wybrany folder to od razu folder z listami).

Bez własnego vaulta: **Wypróbuj na przykładowym vaulcie** (nic nie jest zapisywane).

## Format plików

### Struktura folderów

Aplikacja zapisuje tylko w jednym folderze vaulta (domyślnie `todo/`, zmienisz w **Ustawienia → Vault**). Reszty vaulta i folderu `.obsidian/` nie rusza.

```
vault/                         ← folder wybrany w aplikacji, np. vault Obsidiana
├── .obsidian/                 ← ustawienia Obsidiana (bez zmian)
├── …                          ← pozostałe notatki (bez zmian)
└── todo/                      ← folder z listami
    ├── inbox.md               ← Inbox
    ├── dom.md                 ← lista „Dom”
    └── praca.md               ← lista „Praca”
```

Jeden plik `.md` = jedna lista. Nazwa pliku to tylko identyfikator, a nazwę listy bierze się z nagłówka `# …`.

### Budowa pliku listy

```
praca.md
├── ---                        ← nagłówek YAML: wygląd listy
│   ├── color: "#007aff"       ← kolor listy
│   ├── icon: list             ← ikona: list, home, briefcase, cart, plane, target, book, heart, star, gift, bulb, flag
│   └── view: board            ← tablica (bez tego klucza: zwykła lista)
│   ---
├── # Praca                    ← nazwa listy
├── - [ ] …                    ← zadania bez sekcji (pierwsza kolumna tablicy „Bez sekcji”)
├── ## Sprzedaż                ← sekcja = kolumna tablicy
│   ├── - [ ] Zadanie 📅 …     ← zadanie z polami Obsidian Tasks
│   │     Notatka              ← wcięte linie = notatki zadania
│   └── - [x] Zrobione ✅ …
└── ## W toku
    └── …
```

Kolejność zadań i sekcji w pliku to kolejność w aplikacji: przeciągnięcie zadania przenosi jego linię (razem z notatkami), a przeciągnięcie sekcji – cały jej blok. Kolejność list w pasku bocznym zapamiętują ustawienia aplikacji (pliki zostają bez zmian).

Usunięte zadania lądują w `inbox.md` jako anulowane, np. `- [-] Stare zadanie ❌ 2026-12-23` – w Obsidianie widać je jako anulowane, w aplikacji w „Ostatnio usuniętych”.

### Przykład

```markdown
---
color: "#007aff"
icon: list
view: board
---
# Praca

- [ ] Zadanie bez sekcji

## Sprzedaż
- [ ] Oferta dla klienta #klient 📅 2026-12-20
  Wersja z dwoma wariantami cenowymi
- [ ] Telefon ⏰ 09:30 ⏳ 2026-12-18
  - [ ] Podzadanie
- [x] Umowa wysłana ✅ 2026-12-16
```

| Zapis | Znaczenie |
| --- | --- |
| `- [ ]` / `- [x]` / `- [-]` / `- [/]` | do zrobienia / zrobione / anulowane (Ostatnio usunięte) / w toku |
| `❌ RRRR-MM-DD` | kiedy zadanie usunięto (anulowano) |
| `⏳ RRRR-MM-DD` | kiedy się tym zająć |
| `📅 RRRR-MM-DD` | termin |
| `🛫 RRRR-MM-DD` | nie pokazuj przed |
| `⏰ GG:MM` | przypomnienie w dniu `⏳` (lub `📅`) |
| `🔺 ⏫ 🔼 🔽 ⏬` | priorytet z Obsidiana – aplikacja go nie pokazuje, ale zostawia w pliku |
| `🔁 every week` | powtarzanie (`every [N] day/week/month/year`, `every weekday`) |
| `## Nazwa` | sekcja listy (kolumna na tablicy) |
| `#tag` | tag (w aplikacji pokazywany osobno) |
| wcięte linie pod zadaniem | notatki zadania |
| `color`, `icon`, `view` w nagłówku YAML | kolor i ikona listy, `view: board` = tablica |

Aplikacja zachowuje to, czego nie zmienia: znaczniki list (`*`, `+`, `1.`), nieznane statusy, identyfikatory bloków (`^abc`), końce linii (CRLF/LF), notatki i inne linie pliku. Zadania w blokach kodu są pomijane.

## Skróty klawiszowe (Mac/Windows)

| Skrót | Działanie |
| --- | --- |
| `N` | nowe zadanie |
| `⌘K`, `/` | szukaj |
| `⌘\` | pokaż / ukryj pasek boczny |
| `↑` `↓` | poprzednie / następne zadanie |
| `Enter` | edytuj tytuł w szczegółach |
| `Spacja`, `⌘K` | wykonane |
| `Delete` | usuń (z potwierdzeniem) |
| `⌘↑`, `⌘↓` | przesuń zaznaczone zadanie wyżej / niżej w sekcji |
| `⌘Z`, `⇧⌘Z` | cofnij, ponów |
| `⌘,` | ustawienia |
| `?` | lista skrótów |
| `⌘⇧Spacja` | szybkie dodawanie do Inboxu z dowolnego miejsca (globalnie) |

Na Windows zamiast `⌘` jest `Ctrl`.

## Rozwój

Wymagania: Node 22+, Rust (dla aplikacji natywnych).

```bash
npm install
npm run dev            # wersja webowa na http://localhost:1420 (dodaj ?demo, żeby od razu otworzyć przykładowy vault)
npm test               # testy jednostkowe (Vitest)
npm run check          # TypeScript + Svelte
npm run e2e            # testy aplikacji w przeglądarkach (Playwright)
npm run tauri dev      # aplikacja desktopowa
npm run tauri build    # instalator dla bieżącego systemu
```

Testy aplikacji uruchamiają się na GitHubie przy każdej zmianie: Safari (WebKit) na iPhonie, Chrome na desktopie i telefonie.

### Struktura

```
src/core/       format zadań (Obsidian Tasks), sekcje, nagłówek listy, daty, powtarzanie, scalanie
src/vault/      dostęp do folderu vaulta: komputer (Tauri), przeglądarka (File System Access), przykładowy
src/app/        stan aplikacji, historia cofania, widoki, przeciąganie
src/platform/   magazyn ustawień, powiadomienia, skrót globalny, wykrywanie platformy
src/ui/         komponenty Svelte i style (tokeny Apple HIG, te same na Macu i iPhonie)
src-tauri/      powłoka natywna i uprawnienia
tests/          testy jednostkowe
e2e/            testy aplikacji (przykładowy vault)
```

## Bezpieczeństwo

Zobacz [SECURITY.md](SECURITY.md).

## Ograniczenia

- Wersja webowa potrzebuje Chrome lub Edge; Safari nie daje stronom dostępu do folderów.
- Obsługiwany podzbiór reguł powtarzania: `every [N] day/week/month/year`, `every weekday`. Inne reguły zostają w pliku bez zmian.
