# 006 – Kosz i cofanie

**Status**: Obowiązuje · Format kosza: [data-model.md](../001-general/data-model.md#kosz)

## Wymagania

- **UNDO-01** „Usuń zadanie” (czerwony przycisk, akcja przesunięcia, Delete) z potwierdzeniem; zadanie zostaje w swoim pliku jako `- [-] … ❌ data` i trafia do „Ostatnio usuniętych”; komunikat pozwala cofnąć.
- **UNDO-02** „Przywróć” wraca zadanie na jego listę i do jego sekcji, z tym samym tytułem, opisem i statusem.
- **UNDO-03** „Opróżnij” z potwierdzeniem usuwa od razu wszystkie usunięte zadania i listy; na iPhonie w górnym pasku, na Macu w nagłówku.
- **UNDO-04** Komunikat z „Cofnij” opisuje jedną zmianę i cofa tylko ją: każda nowa zmiana zamyka poprzedni komunikat; komunikat bez zmiany do cofnięcia nie ma „Cofnij”. ⌘Z / ⌘⇧Z działają na całej historii. Na iPhonie komunikat jest obok pływającego +, nigdy pod nim.
- **UNDO-05** Usunięta lista zostaje jako plik z `deleted: <data>`; przywrócenie dowolnego jej zadania przywraca listę (nazwa, ikona, kolor, sekcje).
- **UNDO-07** W „Ostatnio usuniętych” wiersz pokazuje sam tytuł, bez nazwy listy (listy mogło już nie być w plikach); nazwę listy pokazują tylko wyniki wyszukiwania.
- **UNDO-06** Przy wczytaniu folderu zadania usunięte ponad 30 dni temu są trwale usuwane z pliku; czyszczenie nie trafia do historii ⌘Z.
