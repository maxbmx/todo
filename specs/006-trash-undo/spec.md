# 006 – Kosz i cofanie

**Status**: Obowiązuje · Format kosza: [data-model.md](../001-general/data-model.md#kosz)

## Wymagania

- **UNDO-01** Usunięcie zadania (menu ⋯, Backspace / Delete, przesunięcie, kosz na tablicy) działa od razu, bez pytania: zadanie zostaje w swoim pliku jako `- [-] … ❌ data` i trafia do „Ostatnio usuniętych”; komunikat pozwala cofnąć. Klawisz działa tylko na zaznaczonym zadaniu, które widać; przytrzymany usuwa najwyżej jedno. Zaznacza się następne zadanie, a przy ostatnim poprzednie. Potwierdzenia (Enter zatwierdza, Esc anuluje) wymaga „Usuń na zawsze”, „Opróżnij” i „Usuń listę”.
- **UNDO-02** „Przywróć” wraca zadanie na jego listę i do jego sekcji, z tym samym tytułem, opisem i statusem.
- **UNDO-03** „Opróżnij” z potwierdzeniem usuwa od razu wszystkie usunięte zadania i listy; na iPhonie w górnym pasku, na Macu w nagłówku.
- **UNDO-04** Komunikat mówi, co się stało i z czym: „Wykonano / Usunięto / Przywrócono / Przeniesiono zadanie „<tytuł>””, z listą docelową i liczbą podzadań odhaczonych razem; tytuł dłuższy niż 40 znaków jest skracany. Zmiana kilku zadań naraz podaje ich liczbę: „Wykonano 3 zadania”, „Przeniesiono 5 zadań do „Praca › W toku””. Komunikat z „Cofnij” opisuje jedną zmianę i cofa tylko ją: każda nowa zmiana zamyka poprzedni komunikat; komunikat bez zmiany do cofnięcia nie ma „Cofnij”. ⌘Z / ⌘⇧Z działają na całej historii. Na iPhonie komunikat jest obok pływającego +, nigdy pod nim.
- **UNDO-05** Usunięta lista zostaje jako plik z `deleted: <data>`; przywrócenie dowolnego jej zadania przywraca listę (nazwa, ikona, kolor, sekcje).
- **UNDO-06** Przy wczytaniu folderu zadania usunięte ponad 30 dni temu są trwale usuwane z pliku; czyszczenie nie trafia do historii ⌘Z.
- **UNDO-07** W „Ostatnio usuniętych” wiersz pokazuje sam tytuł, bez nazwy listy (listy mogło już nie być w plikach); nazwę listy pokazują tylko wyniki wyszukiwania.
