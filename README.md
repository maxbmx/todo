# Todo

Szybkie listy zadań w zwykłych plikach Markdown, w Twoim vaulcie – tak jak w Obsidianie. Mac, Windows i iPhone.

Wskazujesz folder z notatkami (np. vault Obsidiana w iCloud Drive), a aplikacja zapisuje zadania prosto w plikach `.md` w jego podfolderze. Te same pliki otwierasz w Obsidianie albo dowolnym edytorze. Synchronizację między urządzeniami robi iCloud Drive (albo Obsidian Sync) – aplikacja nie potrzebuje żadnego serwera, konta ani tokenu.

## Najważniejsze cechy

- **Vault jak w Obsidianie:** „Otwórz folder vaulta…”, potem wybór folderu z listami (domyślnie `todo`). Każdy plik `.md` to jedna lista.
- **Proste MVP:** zadania z tytułem, notatkami i podzadaniami, listy, sekcje i tablica. Bez dat, przypomnień i list inteligentnych – pola dat z Obsidiana zostają w plikach nietknięte, aplikacja ich nie pokazuje.
- **Pasek boczny:** Szukaj, Inbox, Twoje listy i Ostatnio usunięte. Na Macu/Windows chowa się przyciskiem w lewym górnym rogu albo `⌘\`; schowany wysuwa się po najechaniu na ten przycisk.
- **Wyszukiwanie:** na Macu/Windows okno na środku (`⌘K` albo `/`): strzałki wybierają wynik, Enter otwiera listę i zaznacza zadanie, Esc zamyka. Na iPhonie pole „Szukaj” na ekranie list. Wyszukiwanie pomija wielkość liter i polskie znaki („sprawdzic” znajdzie „Sprawdzić”).
- **Nowe zadanie w miejscu:** ⌘N, przycisk + albo dwuklik w puste miejsce dodaje wiersz z przerywanym kółkiem (w przeglądarce także sam klawisz N). Enter zapisuje i daje kolejny wiersz, kliknięcie obok zapisuje, Esc anuluje.
- **Listy z kolorem i ikoną** (8 kolorów, 8 ikon), jako lista albo tablica (kanban). Nowa lista: „Nowa lista” albo ⇧⌘N, nazwę wpisuje się w miejscu. Kolejność list (przeciąganie) zapisuje się w `index.md`, „Pokaż wykonane” – w nagłówku pliku listy, więc oba są takie same na każdym urządzeniu.
- **Przeciąganie:** karta jedzie za kursorem z lekkim obrotem, a niebieska linia pokazuje, gdzie trafi. Upuszczona na środek innego zadania (niebieska ramka) staje się jego podzadaniem. Listy, sekcje i kolumny też przestawia się przeciąganiem, z taką samą linią. Upuszczenie karty na kosz na dole tablicy usuwa zadanie. Bez przeciągania: „Przenieś do…” w menu ⋯ zadania i ⌘↑ / ⌘↓.
- **Ostatnio usunięte:** usunięte zadanie zostaje w swoim pliku jako anulowane (`- [-] … ❌ data`) i wraca na to samo miejsce po „Przywróć”. Usunięta lista dostaje w nagłówku `deleted: data` i wraca razem z przywróconym zadaniem. Po 30 dniach usunięte zadania są czyszczone; „Opróżnij” usuwa je od razu.
- **Wykonane zadanie** zostaje na liście 4 s, potem znika (gdy wykonane są ukryte).
- **Stany zadania** według jednej specyfikacji: najechanie, zaznaczenie (to samo tło w wierszu i na karcie), edycja w miejscu, przeciąganie z lekkim obrotem karty, cel upuszczenia z niebieską obwódką, fokus klawiatury i znak ⚠, gdy zmiana nie zapisała się w pliku. Kolory, grubości i czasy pochodzą z jednej tabeli tokenów (`src/ui/styles.css`).
- **Jasny i ciemny motyw:** jak system albo wybrany w Ustawieniach.
- **Opis zadania w Markdown:** pod tytułem sformatowany podgląd do 3 linii (pogrubienie, listy, linki); całość edytuje się w miejscu (dwuklik, na iPhonie stuknięcie). Linki otwierają się w przeglądarce, HTML nie jest wykonywany.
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
    ├── index.md               ← kolejność list (linki do plików)
    ├── dom.md                 ← lista „Dom”
    └── praca.md               ← lista „Praca”
```

Jeden plik `.md` = jedna lista. Nazwa pliku to tylko identyfikator, a nazwę listy bierze się z nagłówka `# …`.

### Budowa pliku listy

```
praca.md
├── ---                        ← nagłówek YAML: wygląd listy
│   ├── color: "#007aff"       ← kolor listy
│   ├── icon: list             ← ikona: list, home, briefcase, cart, book, star, heart, flag
│   ├── view: board            ← tablica (bez tego klucza: zwykła lista)
│   ├── show_completed: true   ← pokazuj wykonane
│   └── deleted: 2026-12-23    ← lista w „Ostatnio usuniętych”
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

Usunięte zadania zostają w swoim pliku jako anulowane, np. `- [-] Stare zadanie ❌ 2026-12-23` – w Obsidianie widać je jako anulowane, w aplikacji w „Ostatnio usuniętych”. Po 30 dniach aplikacja je usuwa z pliku.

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
| `📅 ⏳ 🛫 ⏰ 🔁`, priorytety | pola Obsidian Tasks – aplikacja (MVP) ich nie pokazuje, ale zostawia w pliku bez zmian |
| `## Nazwa` | sekcja listy (kolumna na tablicy) |
| `#tag` | tag – zostaje w pliku, w aplikacji niewidoczny |
| wcięte linie pod zadaniem | notatki zadania |
| `color`, `icon`, `view`, `show_completed`, `deleted` w nagłówku YAML | wygląd listy, tablica, pokazywanie wykonanych, lista w koszu |
| `index.md` | kolejność list: `- [Dom](dom.md)` w kolejnych liniach |

Aplikacja zachowuje to, czego nie zmienia: znaczniki list (`*`, `+`, `1.`), nieznane statusy, identyfikatory bloków (`^abc`), końce linii (CRLF/LF), notatki i inne linie pliku. Zadania w blokach kodu są pomijane.

## Skróty klawiszowe (Mac/Windows)

| Skrót | Działanie |
| --- | --- |
| `⌘N` | nowe zadanie (w przeglądarce także `N`) |
| `⇧⌘N` | nowa lista |
| `⌘K`, `/` | szukaj |
| `⌘\` | pokaż / ukryj pasek boczny |
| `↑` `↓` | poprzednie / następne zadanie; bez zaznaczenia: poprzednia / następna lista |
| `Esc` / `←` | wyjdź z zadań do list |
| `Enter` | edytuj zaznaczone zadanie; bez zaznaczenia: wejdź do zadań (też `→`) |
| `Spacja` | wykonane |
| `Delete` / `⌫` | usuń (można cofnąć) |
| `⇧` i klik, `⇧↑` `⇧↓` | zaznacz kilka zadań po kolei |
| `⌘` / `Ctrl` i klik | dodaj zadanie do zaznaczonych albo odejmij; kółko zamyka wszystkie zaznaczone, przeciągnięcie przenosi wszystkie |
| przeciągnij na środek zadania / na krawędź | zrób podzadanie tego zadania / wstaw między zadania |
| `⌘↑`, `⌘↓` | przesuń zaznaczone zadanie wyżej / niżej w sekcji |
| `⌘Z`, `⇧⌘Z` | cofnij, ponów |
| `⌘,` | ustawienia |
| `?` | lista skrótów |
| `⌘⇧Spacja` | szybkie dodawanie do Inboxu z dowolnego miejsca (globalnie) |

Na Windows zamiast `⌘` jest `Ctrl`.

## Specyfikacja (Spec Kit)

Projekt jest prowadzony według specyfikacji (GitHub Spec Kit): zasady w `.specify/memory/constitution.md`, specyfikacja podzielona na obszary w `specs/` (mapa: `specs/README.md`; tokeny wyglądu: `specs/001-general/design/tokens.md`). Instrukcje dla agentów AI są w `AGENTS.md`, a kroki Spec Kit jako umiejętności w `.agents/skills/`.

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
src/core/       format zadań (Obsidian Tasks), sekcje, nagłówek listy, indeks list, kosz, podgląd Markdown, scalanie
src/vault/      dostęp do folderu vaulta: komputer (Tauri), przeglądarka (File System Access), przykładowy
src/app/        stan aplikacji, historia cofania, widoki, przeciąganie
src/platform/   magazyn ustawień, skrót globalny, otwieranie linków, wykrywanie platformy
src/ui/         komponenty Svelte i style (tokeny z specs/001-general/design/tokens.md, te same na Macu i iPhonie)
src-tauri/      powłoka natywna i uprawnienia
tests/          testy jednostkowe
e2e/            testy aplikacji (przykładowy vault)
```

## Bezpieczeństwo

Zobacz [SECURITY.md](SECURITY.md).

## Ograniczenia

- Wersja webowa potrzebuje Chrome lub Edge; Safari nie daje stronom dostępu do folderów.
- Pola dat, przypomnień i powtarzania z Obsidiana są zachowywane, ale aplikacja (MVP) ich nie obsługuje; odhaczenie zadania z `🔁` tylko oznacza je jako wykonane.
