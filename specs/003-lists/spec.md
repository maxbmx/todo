# 003 – Listy

**Status**: Obowiązuje · Format: [../001-general/data-model.md](../001-general/data-model.md)

## Scenariusze

1. **Listy (P2)** – utwórz listę, nadaj ikonę i kolor, przełącz na tablicę i z powrotem, zmień kolejność list; na drugim urządzeniu (ten sam folder) wszystko wygląda tak samo.

## Wymagania

- **LIST-01** Inbox (`inbox.md`) jest zawsze pierwszy; nie da się go usunąć, przestawić ani zmienić mu nazwy.
- **LIST-02** Pusty, dostępny folder dostaje listy Dom (ikona dom), Praca (teczka) i Hobby (gwiazdka); Dom z zadaniami „Posprzątać kuchnię”, „Kupić ręcznik papierowy”, „Wymienić żarówkę w garderobie”.
- **LIST-03** Lista: tworzenie (⌘⇧N, „Nowa lista”, pole nazwy w miejscu, Enter tworzy plik), zmiana nazwy w miejscu (pasek boczny – dwuklik, nagłówek – zwykłe pole), usuwanie z potwierdzeniem (lista trafia do kosza, UNDO-05).
- **LIST-04** Ikona z 8 i kolor z 8 (`icon`, `color` we frontmatterze); starsze wartości pokazywane jako najbliższy odpowiednik, plik bez zmian do nowego wyboru.
- **LIST-05** „Pokaż wykonane zadania” per lista (`show_completed: true`); zostaje po zmianie listy i ponownym otwarciu.
- **LIST-06** Widok Lista / Tablica per lista (`view: board`); przełączenie nie zmienia danych.
- **LIST-07** Kolejność list w `index.md` (linki do plików); brak indeksu = kolejność alfabetyczna; brakujące pliki pomijane, nowe listy na końcu alfabetycznie. Zmiana kolejności przeciąganiem (DND-03).

## Przypadki brzegowe

- `index.md` wskazuje nieistniejący plik albo nie zna nowej listy → brakujące pozycje pomijane, nowe na końcu.
