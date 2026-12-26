# UI — Tablica

## 1. Cel widoku
Ta sama lista pokazana jako kolumny: sekcje to kolumny, zadania to karty. Do planowania etapów (np. Do zrobienia / W toku / Gotowe).

## 2. Layout
- Kolumny w poziomie, przewijane w bok; przyciąganie do kolumny przy przewijaniu.
- Mac: kolumna 272 px, odstęp 16 px; iPhone: kolumna 290 px, pasek od krawędzi do krawędzi ekranu (margines −16 px, padding 16 px).
- Pierwsza kolumna „Bez sekcji” (gdy są zadania bez sekcji albo lista nie ma sekcji), potem sekcje, na końcu przycisk „+ Nowa sekcja” (Mac 44 px wysokości; iPhone 160 × 52 px).

## 3. Hierarchia komponentów
- Board
  - Column ×n
    - ColumnHeader – nazwa (dwuklik = edycja), liczba zadań, menu ⋯ (SEC-08)
    - Card (TaskRow w wariancie karty) ×n
    - InlineAdd (karta)
    - AddButton „+ Dodaj zadanie”
  - NewSectionButton

## 4. Wygląd
- Kolumna: tło `side`, zaokrąglenie `radius-l`, padding 8 px, odstęp kart 8 px. „Bez sekcji”: bez tła, nazwa `text-muted`.
- Nagłówek kolumny: 18/24 px semibold (Mac i iPhone), długa nazwa ucięta wielokropkiem; liczba zadań `muted`, regular, 14 px (iPhone 17 px).
- Podzadania wewnątrz karty, wcięte do początku tytułu (TASK-14).
- Opis na karcie jak w wierszu (TASK-12), ⋯ po najechaniu / zaznaczeniu (TASK-11).
- Karta: tło `card`, zaokrąglenie `radius-m`, padding 10 × 12 px (iPhone 12 px), `shadow-card`.
- „+ Dodaj zadanie”: `accent`, 13 px (iPhone 15 px), wysokość 32 px (iPhone 40 px).

## 5. Interakcje
- Dodawanie, edycja i odhaczanie kart – jak w liście ([task-list.md](./task-list.md)).
- Przeciąganie kart między kolumnami i kolumn za nagłówek (DND-01, DND-02); kolumny „Bez sekcji” nie da się przestawić.
- Na dotyku lewe 44 px karty to obszar stuknięcia kółka; przeciąganie zaczyna się przytrzymaniem w pozostałej części karty.
- Nowa sekcja: kolumna od razu z polem nazwy (SEC-01).

## 6. Stany widoku
- **Pusta tablica** – sama kolumna „Bez sekcji” z „+ Dodaj zadanie” i „+ Nowa sekcja”.
- **Domyślny** – kolumny z kartami.
- **W trakcie przeciągania karty** – na dole okna pole „Usuń” z koszem (DND-10).
- **W trakcie przeciągania** – przyciąganie przy przewijaniu wyłączone; cel ma ramkę 2 px `accent`.

## 7. Animacje
- Dodanie i zniknięcie karty: GEN-14.
- Przeciągana kolumna: kopia nagłówka z `shadow-lift`, pionowa linia między kolumnami (DND-02).
- Karty i kolumny stoją w trakcie przeciągania; wjazd po upuszczeniu: `dur-anim`, `ease` (DND-07).

## 8. Responsywność
- iPhone: przewijanie poziome palcem, przyciąganie „mandatory” do marginesu 16 px (tam, gdzie zaczyna się tytuł listy); koniec tablicy do prawego marginesu, z całym „+ Nowa sekcja”. W „Bez sekcji” do marginesu równają się karty, bo kolumna nie ma tła.

## 9. Dostępność
- Karty fokusowalne jak wiersze listy; nazwy kolumn to nagłówki h2.

## 10. Kryteria akceptacji
- [x] Przełączenie Lista ↔ Tablica nie zmienia danych (LIST-06).
- [x] Przeciąganie kolumny nie rusza „Bez sekcji” (DND-02).
- [x] Na iPhonie widać krawędź następnej kolumny (sygnał przewijania).
