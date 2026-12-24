# Feature Specification: Todo MVP – zadania w plikach Markdown

**Feature Branch**: `001-mvp` (praca bezpośrednio na `main`)
**Created**: 2026-12-23
**Status**: Accepted
**Input**: Specyfikacja „ToDo Markdown – specyfikacja MVP 0.2” oraz decyzje właściciela produktu z 2026-12-23 (sekcja Clarifications).

## Clarifications

### Session 2026-12-23

- Q: Technologia? → A: Zostaje Tauri 2 + Svelte (Mac, Windows, iPhone, przeglądarka z jednego kodu). Wersja natywna nie jest częścią MVP.
- Q: Synchronizacja? → A: Folder jak w Obsidianie; synchronizację robi iCloud Drive albo Obsidian Sync. Aplikacja łączy zmiany w pliku (three-way merge) i nie dodaje ukrytych ID.
- Q: Kosz? → A: Usunięte zadanie zostaje w swoim pliku jako anulowane (`- [-] … ❌ data`). Przywrócenie wraca do tej samej listy i sekcji. Po 30 dniach usunięte zadania są czyszczone.
- Q: Zapis w szczegółach? → A: Od razu, bez Zapisz/Anuluj; pomyłkę cofa ⌘Z.
- Q: Opis zadania? → A: Markdown: sformatowany podgląd, klik przełącza na edycję tekstu.
- Q: Skróty na Macu? → A: ⌘N, ⌘⇧N, ⌘K, ⌘Z, ⌘⇧Z.
- Q: Ustawienia? → A: Folder z listami + motyw (jasny / ciemny / jak system). Widok ustawia się osobno dla każdej listy.
- Q: Ikony i kolory list? → A: 8 ikon i 8 kolorów.
- Q: Przenoszenie bez przeciągania? → A: „Przenieś do…” w szczegółach zadania; kolejność ⌘↑ / ⌘↓.
- Q: Kolejność list i „Pokaż wykonane”? → A: W plikach: kolejność w `index.md`, „Pokaż wykonane” we frontmatter listy.
- Q: Kod dat, powtórzeń i przypomnień? → A: Usunąć z kodu; daty w plikach zostają nietknięte.

## User Scenarios & Testing *(mandatory)*

### User Story 1 – Szybkie dodanie zadania (Priority: P1)

Użytkownik otwiera aplikację (także pustą) i od razu dopisuje zadanie do Inboxu albo aktywnej listy.

**Why this priority**: Bez tego aplikacja nie ma sensu; to najczęstsza czynność.

**Independent Test**: Pusty folder → start → ⌘N → wpisz tytuł → Enter; zadanie jest w `inbox.md`.

**Acceptance Scenarios**:

1. **Given** pusty, dostępny folder, **When** aplikacja startuje, **Then** widać Inbox oraz listy Dom, Praca, Hobby (Dom z trzema zadaniami), a ⌘N otwiera wiersz nowego zadania w Inboxie.
2. **Given** otwarta lista, **When** użytkownik naciska ⌘N, przycisk + albo klika dwa razy w puste miejsce, **Then** na końcu sekcji pojawia się wiersz z przerywanym kółkiem i kursorem; Enter zapisuje i otwiera kolejny, klik obok zapisuje, Esc anuluje.
3. **Given** iPhone, **When** użytkownik stuka niebieski +, **Then** dzieje się to samo co przy ⌘N.

---

### User Story 2 – Odhaczanie i porządkowanie (Priority: P1)

Użytkownik oznacza zadania jako wykonane, zmienia ich kolejność i przenosi je między sekcjami i listami.

**Why this priority**: Codzienna praca z listą.

**Independent Test**: Odhacz zadanie, przeciągnij inne do innej sekcji, przenieś trzecie przez „Przenieś do…”; po ponownym uruchomieniu wszystko jest na miejscu w plikach.

**Acceptance Scenarios**:

1. **Given** ukryte wykonane, **When** zadanie zostaje odhaczone, **Then** zostaje widoczne 4 s, znika w 200 ms, a w pliku ma `- [x]`.
2. **Given** lista albo tablica, **When** zadanie jest przeciągane, **Then** karta jedzie za wskaźnikiem z lekkim obrotem, sąsiedzi się rozsuwają, cel ma niebieską obwódkę; puszczenie zapisuje, Esc przywraca.
3. **Given** szczegóły zadania, **When** użytkownik wybiera „Przenieś do…” i listę oraz sekcję, **Then** zadanie (z opisem i statusem) trafia na koniec tej sekcji.
4. **Given** zaznaczone zadanie, **When** ⌘↑ / ⌘↓, **Then** zadanie przesuwa się w obrębie sekcji.
5. **Given** iPhone, **When** przesunięcie w prawo / w lewo, **Then** odsłania „Wykonane” (dla wykonanego „Przywróć”) / „Usuń”; pełne przesunięcie od razu wykonuje akcję.

---

### User Story 3 – Listy, sekcje i tablica (Priority: P2)

Użytkownik tworzy listy, nadaje im ikonę i kolor, dzieli na sekcje i ogląda jako listę albo tablicę.

**Independent Test**: Utwórz listę, nadaj ikonę i kolor, dodaj dwie sekcje, przełącz na tablicę i z powrotem, zmień kolejność list; na drugim urządzeniu (ten sam folder) wszystko wygląda tak samo.

**Acceptance Scenarios**:

1. **Given** pasek boczny, **When** „Nowa lista” albo ⌘⇧N, **Then** pojawia się pole nazwy w miejscu; Enter tworzy plik listy.
2. **Given** lista, **When** zmiana ikony lub koloru, **Then** wybór jest z 8 ikon i 8 kolorów, zapis we frontmatter (`icon`, `color`).
3. **Given** listy, **When** przeciągnięcie listy w pasku bocznym, **Then** kolejność zapisuje się w `index.md` i jest taka sama po ponownym otwarciu i na innym urządzeniu.
4. **Given** lista, **When** „Pokaż wykonane zadania”, **Then** ustawienie zapisuje się we frontmatter listy (`show_completed: true`) i zostaje po zmianie listy i ponownym otwarciu.
5. **Given** lista, **When** przełączenie Lista ↔ Tablica, **Then** dane się nie zmieniają, a widok zapisuje się we frontmatter (`view: board`).

---

### User Story 4 – Opis zadania w Markdown (Priority: P2)

**Independent Test**: Wpisz w opis `**ważne**`, listę i link; podgląd pokazuje formatowanie, link otwiera się poza aplikacją.

**Acceptance Scenarios**:

1. **Given** szczegóły, **When** opis zawiera Markdown, **Then** widać sformatowany podgląd (pogrubienie, kursywa, listy, linki, kod); HTML nie jest wykonywany.
2. **Given** podgląd, **When** klik w opis (poza linkiem), **Then** przełącza się na edycję tekstu źródłowego; zmiany zapisują się od razu.

---

### User Story 5 – Wyszukiwanie (Priority: P2)

**Acceptance Scenarios**:

1. **Given** Mac, **When** ⌘K lub „Szukaj” w pasku bocznym, **Then** na środku otwiera się okno z polem wyszukiwania; strzałki wybierają wynik, Enter otwiera zadanie na jego liście (także wykonane), Esc zamyka.
2. **Given** dowolny tekst, **When** wyszukiwanie, **Then** pomija wielkość liter i polskie znaki, obejmuje tytuły, opisy i nazwy list, ale nie kosz.

---

### User Story 6 – Kosz i cofanie (Priority: P2)

**Acceptance Scenarios**:

1. **Given** zadanie, **When** „Usuń zadanie” (czerwony przycisk) i potwierdzenie, **Then** trafia do „Ostatnio usuniętych”, a toast pozwala cofnąć.
2. **Given** zadanie w koszu, **When** „Przywróć”, **Then** wraca na swoją listę i do swojej sekcji, z tym samym tytułem, opisem i statusem.
3. **Given** usunięta lista, **When** przywrócenie jej zadania, **Then** lista wraca (z nazwą, ikoną, kolorem i sekcją zadania).
4. **Given** zadanie usunięte ponad 30 dni temu, **When** aplikacja wczytuje folder, **Then** zadanie jest trwale usunięte z pliku.
5. **Given** dowolna zmiana, **When** ⌘Z / ⌘⇧Z, **Then** zmiana jest cofana / ponawiana.

---

### User Story 7 – Ustawienia i wygląd (Priority: P3)

**Acceptance Scenarios**:

1. **Given** Ustawienia, **When** wybór motywu Jasny / Ciemny / Jak system, **Then** wygląd zmienia się od razu i zostaje po ponownym uruchomieniu.
2. **Given** Ustawienia, **When** „Otwórz inny folder”, **Then** widać ostatnio otwierane foldery i przycisk wyboru folderu.
3. **Given** Mac, **When** ⌘\ albo przycisk w rogu, **Then** pasek boczny chowa się; schowany wysuwa się po najechaniu i nie znika w trakcie przeciągania ani edycji.

### Edge Cases

- Folder niedostępny przy starcie → komunikat i wybór folderu; żadnych domyślnych list ani pustych plików.
- Plik zmieniony w Obsidianie w trakcie edycji → łączenie zmian (three-way merge); nic nie znika.
- Zapis się nie udał → pasek „Spróbuj ponownie” nad listą i ⚠ przy zadaniach tego pliku.
- Zadanie z datą, tagiem lub powtarzaniem z Obsidiana → te pola zostają w pliku bez zmian, w interfejsie ich nie widać.
- `index.md` wskazuje nieistniejący plik albo nie zna nowej listy → brakujące pozycje są pomijane, nowe listy trafiają na koniec alfabetycznie.
- Przeglądarka rezerwuje ⌘N / ⌘⇧N → w wersji webowej działa też sam klawisz N.
- iPhone: przytrzymanie zadania i przesunięcie palca w bok przed upływem `dur-hold` → to przesunięcie (Wykonane / Usuń), nie przeciąganie; po upływie – przeciąganie.
- iPhone: Safari przerywa zdarzenia wskaźnika po przytrzymaniu (`pointercancel`) → przeciąganie prowadzi dalej dotyk, kończy je podniesienie palca.
- iPhone: stuknięcie w inne zadanie w trakcie edycji w miejscu → bieżące zapisuje się dopiero po kliknięciu, żeby wiersz pod palcem nie przesunął się.
- Długi tytuł w edycji w miejscu → zawija się; wklejony tekst wieloliniowy zapisuje się jako jedna linia.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** Inbox (`inbox.md`) jest zawsze na górze, nie da się go usunąć ani przestawić.
- **FR-002** Pusty, dostępny folder dostaje listy Dom (dom), Praca (teczka) i Hobby (gwiazdka); Dom z zadaniami „Posprzątać kuchnię”, „Kupić ręcznik papierowy”, „Wymienić żarówkę w garderobie”.
- **FR-003** Zadanie: tytuł (jedna linia), opis w Markdown (wcięte linie pod zadaniem), status wykonane / niewykonane. Brak dat, przypomnień, tagów, priorytetów i list inteligentnych w interfejsie.
- **FR-004** Nowe zadanie dodawane w miejscu (wiersz z przerywanym kółkiem): +, ⌘N (w przeglądarce także N), dwuklik w puste miejsce, „Dodaj zadanie” w sekcji i kolumnie.
- **FR-005** Wykonane zadanie przy ukrytych wykonanych zostaje 4 s, potem znika w 200 ms.
- **FR-006** „Pokaż wykonane” per lista, zapisane we frontmatter `show_completed`.
- **FR-007** Kolejność list w `index.md` (linki do plików); brak indeksu = kolejność alfabetyczna.
- **FR-008** Listy: tworzenie (⌘⇧N, „Nowa lista”), zmiana nazwy w miejscu, ikona z 8 i kolor z 8, usuwanie z potwierdzeniem, zmiana kolejności przeciąganiem.
- **FR-009** Sekcje (`##`): dodawanie, zmiana nazwy w miejscu, usuwanie, zmiana kolejności; na tablicy sekcje to kolumny, zadania bez sekcji w kolumnie „Bez sekcji”.
- **FR-010** Widok lista / tablica per lista (`view: board`).
- **FR-011** Przeciąganie zadań, sekcji i list według kontraktu stanów (`contracts/ui-states.md`), wszędzie tak samo:

  | Co | Gdzie | Mac | iPhone |
  | --- | --- | --- | --- |
  | Zadanie | lista (w sekcji, do innej sekcji), tablica (w kolumnie, do innej kolumny), na listę w pasku bocznym | ruch o 6 px | przytrzymanie `dur-hold`; ruch w bok przed nim to akcje przesunięcia |
  | Sekcja | nagłówek kolumny na tablicy | ruch o 6 px | przytrzymanie `dur-hold` |
  | Lista | pasek boczny / ekran „Listy” | ruch o 6 px | przytrzymanie `dur-hold` |

  Po upuszczeniu zadanie płynnie wjeżdża na nowe miejsce, a przesunięte sąsiednie zadania dojeżdżają w `dur-anim`. Zadań w „Ostatnio usuniętych” nie przeciąga się.
- **FR-012** „Przenieś do…” w szczegółach: wybór listy i sekcji; ⌘↑ / ⌘↓ zmienia kolejność zaznaczonego zadania.
- **FR-013** iPhone: stuknięcie w zadanie edytuje je w miejscu (tytuł i notatki pod nim, jak w Przypomnieniach); ⓘ otwiera szczegóły. Szczegóły zadania: tytuł, opis (podgląd Markdown / edycja), miejsce (Lista › Sekcja), „Przenieś do…”, „Oznacz jako wykonane”, czerwony „Usuń zadanie”. Zapis od razu.
- **FR-014** Kosz: usunięte zadanie zostaje w swoim pliku jako `- [-] … ❌ data`; przywrócenie w tym samym miejscu; usunięta lista zostaje jako plik oznaczony `deleted: <data>` i wraca przy przywróceniu zadania; czyszczenie po 30 dniach; „Opróżnij” z potwierdzeniem.
- **FR-015** Wyszukiwanie: okno ⌘K (Mac) / pole „Szukaj” (iPhone), bez wielkości liter i polskich znaków, tytuły, opisy, nazwy list; bez kosza.
- **FR-016** Skróty Mac: ⌘N, ⌘⇧N, ⌘K, ⌘Z, ⌘⇧Z, ⌘\, ⌘,, ↑ ↓, ⌘↑ ⌘↓, Spacja, Enter, Delete, Esc, ?.
- **FR-017** Ustawienia: folder z listami (z ostatnio otwieranymi) i motyw (system / jasny / ciemny, zapisany na urządzeniu).
- **FR-018** Stany zadania, kursory i tokeny według `contracts/ui-states.md`; jasny i ciemny motyw. Żadnych efektów wizualnych (cień, poświata, gradient, animacja) spoza kontraktu – nowy efekt tylko po ustaleniu z właścicielem produktu i zapisaniu go w kontrakcie.
- **FR-019** Błędy zapisu widoczne (pasek, ⚠, „Spróbuj ponownie”); niedostępny folder nigdy nie jest traktowany jako pusty.
- **FR-021** Notatki: plik `.md` w folderze bez żadnego pola wyboru i bez oznaczenia listy we frontmatterze (`color`, `icon`, `view`, `show_completed`, `deleted`) otwiera się jako notatka, nie lista – w pasku bocznym / na ekranie „Listy” pod listami, z ikoną dokumentu. Widok notatki: tytuł (`# …` albo nazwa pliku) i treść w Markdown; kliknięcie / stuknięcie – edycja w miejscu, zapis od razu, frontmatter i tytuł zostają w pliku. Pierwsze zadanie w pliku robi z niego listę; wyczyszczona notatka zostaje notatką. Inbox nigdy nie jest notatką.
- **FR-020** Zmiany plików z zewnątrz pojawiają się w aplikacji; zmiany równoczesne są łączone.

### Key Entities

- **Lista** – plik `.md`: frontmatter (`color`, `icon`, `view`, `show_completed`, `deleted`), `# Nazwa`, sekcje `##`, zadania.
- **Zadanie** – linia `- [ ]` / `- [x]` / `- [-]` z opisem w wciętych liniach; pola Obsidian Tasks zachowywane.
- **Indeks** – `index.md`: lista linków do plików list w kolejności.
- Szczegóły formatu: [data-model.md](./data-model.md).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** Od uruchomienia do zapisanego pierwszego zadania: ≤ 3 interakcje (⌘N, tytuł, Enter).
- **SC-002** Odczyt i zapis pliku bez edycji nie zmienia ani jednego bajtu (test round-trip).
- **SC-003** 0 utraconych zadań w testach: łączenie zmian, kosz, przywracanie, przeniesienie, błąd zapisu.
- **SC-004** Wszystkie scenariusze akceptacyjne mają test e2e na Macu (Chrome) i iPhonie (Chrome i Safari w CI).
- **SC-005** Reakcja na klik i start przeciągania bez widocznego opóźnienia na liście 1 000 zadań (test wydajności rdzenia < 50 ms na operację).

## Assumptions

- Synchronizacja między urządzeniami należy do iCloud Drive / Obsidian Sync; aplikacja nie ma własnego serwera.
- Na iPhonie aplikacja działa jako aplikacja webowa na ekranie początkowym (bez płatnego konta Apple Developer); natywna instalacja przez Tauri wymaga konta i jest poza MVP.
- Wersja natywna (Swift/SwiftUI) i ukryte ID zadań są poza MVP.
