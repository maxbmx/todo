# 003 – Listy

**Status**: Obowiązuje · Format: [../001-general/data-model.md](../001-general/data-model.md)

## Scenariusze

1. **Listy (P2)** – utwórz listę, nadaj ikonę i kolor, przełącz na tablicę i z powrotem, zmień kolejność list; na drugim urządzeniu (ten sam folder) wszystko wygląda tak samo.

## Wymagania

- **LIST-01** Inbox (`inbox.md`) jest zawsze pierwszy; nie da się go usunąć, przestawić ani zmienić mu nazwy.
- **LIST-02** Pusty, dostępny folder dostaje listy Dom (ikona dom), Praca (teczka) i Hobby (gwiazdka); Dom z zadaniami „Posprzątać kuchnię”, „Kupić ręcznik papierowy”, „Wymienić żarówkę w garderobie”.
- **LIST-03** Lista: tworzenie (⌘⇧N, „Nowa lista”, dwuklik / dwa stuknięcia w puste miejsce paska bocznego lub ekranu „Listy”; pole nazwy w miejscu, Enter tworzy plik), zmiana nazwy w miejscu (pasek boczny – dwuklik, ekran „Listy” – przytrzymanie `dur-hold` i puszczenie bez ruchu, nagłówek – zwykłe pole), usuwanie z potwierdzeniem (lista trafia do kosza, UNDO-05).
- **LIST-04** Ikona z 8 i kolor z 8 (`icon`, `color` we frontmatterze); starsze wartości pokazywane jako najbliższy odpowiednik, plik bez zmian do nowego wyboru.
- **LIST-05** „Pokaż wykonane zadania” per lista (`show_completed: true`); zostaje po zmianie listy i ponownym otwarciu.
- **LIST-06** Widok Lista / Tablica per lista (`view: board`); przełączenie nie zmienia danych.
- **LIST-07** Kolejność list w `index.md` (linki do plików); brak indeksu = kolejność alfabetyczna; brakujące pliki pomijane, nowe listy na końcu alfabetycznie. Zmiana kolejności przeciąganiem (DND-03).
- **LIST-08** Plik `.md` bez żadnego pola wyboru i bez oznaczenia listy we frontmatterze (`color`, `icon`, `view`, `show_completed`, `deleted`) nie jest listą: aplikacja go nie pokazuje, nie przeszukuje i nie zmienia, a nowa lista o tej samej nazwie dostaje w nazwie pliku numer. Pierwsze zadanie dopisane w pliku robi z niego listę. Gdy zmiana w aplikacji usuwa ostatnie pole wyboru z listy bez oznaczenia, w tym samym kroku ⌘Z dostaje `view: list`, żeby nie zniknęła. Inbox jest zawsze listą.
- **LIST-09** Pusta lista ma tekst: „Nie masz jeszcze zadań. Kliknij dwa razy w puste miejsce, aby dodać nowe zadanie.”, a gdy wszystkie jej zadania są wykonane i ukryte – „Wszystkie zadania wykonane. Kliknij dwa razy…”. Na iPhonie „Stuknij dwa razy…”.
- **LIST-10** iPhone, ekran „Listy”: u góry tytuł „Listy” i po prawej „Ustawienia”. Niżej białe karty: Szukaj i Inbox, własne listy, Ostatnio usunięte (gdy coś w nich jest); w karcie wiersze oddziela cienka linia. Pusta karta się nie pojawia. Na dole pasek „Nowa lista”, nad nim pływający +.

## Przypadki brzegowe

- `index.md` wskazuje nieistniejący plik albo nie zna nowej listy → brakujące pozycje pomijane, nowe na końcu.
