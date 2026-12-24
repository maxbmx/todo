# UI — Notatka

## 1. Cel widoku
Podgląd i szybka edycja pliku Markdown bez zadań, bez wychodzenia z aplikacji (NOTE-01, NOTE-02).

## 2. Layout
- Jak lista zadań: ten sam nagłówek (tytuł z `# …` albo nazwa pliku), pod nim treść na całą szerokość kolumny.

## 3. Hierarchia komponentów
- MainView (notatka)
  - Header: ikona dokumentu, tytuł (bez edycji)
  - NoteView: podgląd Markdown **albo** pole tekstowe

## 4. Wygląd
- Treść 14 px (iPhone 17 px), interlinia 1,5, `text`; min. 200 px wysokości.
- Akapity i listy: odstęp 8 px; link `accent`; kod 12 px monospace na tle `fill`.
- Pole edycji: ten sam krój i położenie tekstu co podgląd, bez ramki.

## 5. Interakcje
- Klik / stuknięcie w treść (poza linkiem) – edycja; klik obok – podgląd.
- Zapis od razu; frontmatter i tytuł zostają w pliku nietknięte.

## 6. Stany widoku
- **Pusta notatka** – tekst `text-muted` „Pusta notatka”.
- **Podgląd** / **Edycja**.

## 7. Animacje
- Brak.

## 8. Responsywność
- Pole edycji rośnie z tekstem (bez przewijania wewnątrz).

## 9. Dostępność
- Podgląd: etykieta „Treść notatki (kliknij, aby edytować)”; pole edycji: „Treść notatki”.

## 10. Kryteria akceptacji
- [x] Plik bez zadań pokazuje się jako notatka (NOTE-01).
- [x] Edycja zapisuje tylko treść (NOTE-02).
