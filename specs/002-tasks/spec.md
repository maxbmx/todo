# 002 – Zadania

**Status**: Obowiązuje · Format zadania: [../001-general/data-model.md](../001-general/data-model.md) · Stany: [../001-general/design/states.md](../001-general/design/states.md)

## Scenariusze

1. **Szybkie dodanie (P1)** – pusty folder → ⌘N → tytuł → Enter; zadanie jest w `inbox.md`. Na otwartej liście ⌘N, + albo dwuklik w puste miejsce dodaje na końcu sekcji; Enter zapisuje i otwiera kolejny wiersz, klik obok zapisuje, Esc anuluje. Na iPhonie to samo robi pływający +.
2. **Odhaczanie (P1)** – przy ukrytych wykonanych odhaczone zadanie zostaje widoczne 4 s, znika w 200 ms, w pliku ma `- [x]`.
3. **Edycja (P1)** – Mac: dwuklik w tytuł; iPhone: stuknięcie edytuje tytuł i notatki w miejscu, ⓘ otwiera szczegóły.
4. **Opis w Markdown (P2)** – `**ważne**`, lista i link w opisie: podgląd z formatowaniem, link otwiera się poza aplikacją.

## Wymagania

- **TASK-01** Zadanie ma tytuł (jedna linia), opis w Markdown (wcięte linie pod zadaniem) i status wykonane / niewykonane. Interfejs nie pokazuje dat, przypomnień, tagów, priorytetów ani list inteligentnych; te pola zostają w pliku bez zmian.
- **TASK-02** Nowe zadanie dodaje się w miejscu (S-06): +, ⌘N (w przeglądarce też N), dwuklik / dwa stuknięcia w puste miejsce, „Dodaj zadanie” w sekcji i kolumnie, + na ekranie „Listy” (do Inboxu). Pusty wiersz i Esc nic nie zapisują.
- **TASK-03** Odhaczenie: kółko, Spacja, akcja „Wykonane”. Przy ukrytych wykonanych zadanie zostaje `dur-done` od ostatniego odhaczenia, potem znika w `dur-anim`. Otwarcie zadania (także ⌘Z) kasuje odliczanie.
- **TASK-04** Zadanie ma stany S-01–S-11 według [states.md](../001-general/design/states.md), tak samo w wierszu i na karcie.
- **TASK-05** Edycja w miejscu: Mac – dwuklik w tytuł lub Enter; iPhone – stuknięcie (tytuł zawija się, pole „Notatki” pod nim, ⓘ po prawej). Kursor na końcu tytułu. Stuknięcie w inne zadanie zapisuje bieżące i edytuje następne; wiersz pod palcem się nie przesuwa. Wklejony tekst wieloliniowy staje się jedną linią.
- **TASK-06** Szczegóły zadania (panel na Macu, arkusz na iPhonie): tytuł (rośnie z tekstem), opis, miejsce (Lista › Sekcja), „Przenieś do…”, „Oznacz jako wykonane”, czerwony „Usuń zadanie”. Zapis od razu.
- **TASK-07** „Przenieś do…” wybiera listę i sekcję; zadanie (z opisem i statusem) trafia na koniec tej sekcji. ⌘↑ / ⌘↓ przesuwa zaznaczone zadanie w obrębie sekcji.
- **TASK-08** Opis w Markdown: podgląd (pogrubienie, kursywa, listy, linki, kod), HTML nie jest wykonywany, linki tylko http(s) i mailto; klik w opis (poza linkiem) przełącza na edycję tekstu.
- **TASK-09** iPhone: przesunięcie w prawo odsłania „Wykonane” (dla wykonanego „Przywróć”), w lewo „Usuń”; pełne przesunięcie wykonuje akcję od razu. Odsłonięty jest najwyżej jeden wiersz; stuknięcie obok chowa akcje; wiersz nigdy nie zostaje w pół drogi.
- **TASK-10** Odhaczenie zadania gra krótki dwutonowy dźwięk ([consistency.md](../001-general/design/consistency.md)).

## Przypadki brzegowe

- Zadanie z datą, tagiem lub powtarzaniem z Obsidiana → pola zostają w pliku, w interfejsie ich nie widać; odhaczenie `🔁` tylko oznacza wykonane.
- Długi tytuł w edycji w miejscu zawija się.
