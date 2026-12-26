# UI — Nawigacja list (pasek boczny i ekran „Listy”)

## 1. Cel widoku
Przejście do dowolnej listy, wyszukiwania lub kosza jednym kliknięciem; zakładanie i porządkowanie list.

## 2. Layout
- **Mac – pasek boczny**: `side-w` (240 px, uchwyt na prawej krawędzi zmienia 200–400 px, SET-04), pełna wysokość, padding 40 px u góry (miejsce na przyciski okna), 8 px po bokach.
- **iPhone – ekran „Listy”**: pełny ekran, 16 px po bokach, 160 px na dole; u góry (20 px + bezpieczny obszar) tytuł „Listy” i „Ustawienia”, niżej karty co 16 px; pasek dolny przyklejony do dołu (LIST-10).
- Kolejność (taka sama na obu): Szukaj · Inbox · listy (z `index.md`) · Ostatnio usunięte; odstęp 8 px między grupami (iPhone: osobne karty: Szukaj i Inbox, listy, Ostatnio usunięte).

## 3. Hierarchia komponentów
- Sidebar / PhoneHome
  - SidebarToggle (Mac, lewy górny róg)
  - SearchRow „Szukaj” (Mac: skrót ⌘K)
  - ListRow (Inbox) – ikona, nazwa, liczba zadań
  - ListRow ×n – ikona w kolorze listy, nazwa (dwuklik = zmiana nazwy), liczba
  - NewListRow – pole nazwy nowej listy
  - TrashRow „Ostatnio usunięte”
  - Footer: „Nowa lista”, „Ustawienia”
  - Fab „+” (iPhone – nowe zadanie do Inboxu)

## 4. Wygląd

| Element | Mac | iPhone |
| --- | --- | --- |
| Tło | `side` | `side` |
| Wiersz | min. 28 px, padding 4 × 8 px, zaokrąglenie `radius-m` | 52 px, padding 12 px, 17 px tekst; w karcie (`card`, `radius-m`), między wierszami linia 0,5 px `sep` od nazwy do krawędzi |
| Tytuł | – | 32/40, bold |
| Wybrana lista | tło `bg-active`, semibold | – (każda lista to osobny ekran) |
| Liczba zadań | 12 px, `muted` | 17 px, `muted` |
| Ikona | 20 px | pole 32 px; Szukaj, Inbox i kosz 24 px |
| Stopka | „Nowa lista”, „Ustawienia” 28 px | pasek dolny: „Nowa lista” 40 px; „Ustawienia” u góry, 40 × 40 px na `card` (obszar stuknięcia 44 px) |

- Skrót ⌘K przy „Szukaj” widoczny po najechaniu i przy fokusie, 11 px na tle `fill`.

## 5. Interakcje
- Klik / stuknięcie: otwiera listę (iPhone: przejście na ekran listy).
- ⌘⇧N / „Nowa lista” / dwuklik (dwa stuknięcia) w puste miejsce: pole nazwy na końcu list, Enter tworzy (LIST-03).
- ↑ ↓ bez zaznaczonego zadania zmieniają listę (GEN-13).
- Zmiana nazwy w miejscu (LIST-03): Mac – dwuklik w nazwę, iPhone – przytrzymanie wiersza.
- Przeciąganie list zmienia kolejność (DND-03); upuszczenie zadania na listę przenosi je (DND-01).
- Mac: schowany pasek wysuwa się po najechaniu na przycisk w rogu (SET-03).

## 6. Stany widoku
- **Domyślny** – lista list z liczbami.
- **Nowa lista** – wiersz z polem nazwy i fokusem.
- **Cel upuszczenia** – wiersz z ramką 2 px `accent`.
- **Schowany** (Mac) – sam przycisk w rogu; po najechaniu pasek nad treścią z `shadow-pop`.

## 7. Animacje
- Tło najechania 200 ms; przeciągana kopia wiersza z `shadow-lift`, wiersze stoją, a linia pokazuje nowe miejsce (DND-02).

## 8. Responsywność
- ≤ 700 px: ekran „Listy” zamiast paska.

## 9. Dostępność
- Wiersze to przyciski z nazwą i liczbą; na iPhonie nagłówek h1 „Listy”.
- Przycisk w rogu: etykieta „Pokaż pasek boczny” / „Ukryj pasek boczny”.

## 10. Kryteria akceptacji
- [x] Ta sama kolejność na Macu i iPhonie.
- [x] Inbox pierwszy (LIST-01).
- [x] Brak przewijania poziomego przy 320 px.
- [x] Obszar stuknięcia „Nowa lista” i „Ustawienia” ≥ 44 × 44 px (GEN-06).
