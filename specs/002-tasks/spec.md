# 002 – Zadania

**Status**: Obowiązuje · Format zadania: [../001-general/data-model.md](../001-general/data-model.md) · Stany: [../001-general/design/states.md](../001-general/design/states.md)

## Scenariusze

1. **Szybkie dodanie (P1)** – pusty folder → ⌘N → tytuł → Enter; zadanie jest w `inbox.md`. Na otwartej liście ⌘N, + albo dwuklik w puste miejsce dodaje na końcu sekcji; Enter zapisuje i otwiera kolejny wiersz, klik obok zapisuje, Esc anuluje. Na iPhonie to samo robi pływający +.
2. **Odhaczanie (P1)** – przy ukrytych wykonanych odhaczone zadanie zostaje widoczne 4 s, znika w 200 ms, w pliku ma `- [x]`.
3. **Edycja (P1)** – Mac: dwuklik; iPhone: stuknięcie. Tytuł i notatki edytuje się w miejscu.
4. **Opis w Markdown (P2)** – `**ważne**`, lista i link w opisie: podgląd z formatowaniem, link otwiera się poza aplikacją.

## Wymagania

- **TASK-01** Zadanie ma tytuł (jedna linia), opis w Markdown (wcięte linie pod zadaniem) i status wykonane / niewykonane. Interfejs nie pokazuje dat, przypomnień, tagów, priorytetów ani list inteligentnych; te pola zostają w pliku bez zmian.
- **TASK-02** Nowe zadanie dodaje się w miejscu (S-06): +, ⌘N (w przeglądarce też N), dwuklik / dwa stuknięcia w puste miejsce, „Dodaj zadanie” w sekcji i kolumnie, + na ekranie „Listy” (do Inboxu). Pusty wiersz i Esc nic nie zapisują.
- **TASK-03** Odhaczenie: kółko, Spacja, akcja „Wykonane”. Przy ukrytych wykonanych zadanie zostaje `dur-done` od ostatniego odhaczenia, potem znika w `dur-anim`. Otwarcie zadania (także ⌘Z) kasuje odliczanie.
- **TASK-04** Zadanie ma stany S-01–S-11 według [states.md](../001-general/design/states.md), tak samo w wierszu i na karcie.
- **TASK-05** Edycja w miejscu: Mac – dwuklik w zadanie albo Enter na zaznaczonym; iPhone – stuknięcie. Tytuł zawija się, pod nim pole „Notatki”; kursor na końcu tytułu. Edytowane zadanie ma tło `bg-edit` i delikatny cień `shadow-edit`, inne niż zaznaczone, a tytuł i opis mają kolor `text-edit` (kontrast co najmniej 15:1 w obu motywach). Zapisuje klik / stuknięcie obok, Enter w tytule (Mac; na iPhonie przechodzi do notatek) i ⌘Enter w notatkach; Esc porzuca zmiany. Stuknięcie w inne zadanie zapisuje bieżące i edytuje następne; wiersz pod palcem się nie przesuwa. Wklejony tekst wieloliniowy w tytule staje się jedną linią.
- **TASK-06** (wycofane 2026-12-25) Panel i arkusz szczegółów. Zastępują je edycja w miejscu (TASK-05), opis w wierszu (TASK-12) i menu ⋯ (TASK-11).
- **TASK-07** „Przenieś do…” w menu ⋯ pokazuje listy i ich sekcje (bez obecnego miejsca); zadanie (z opisem i statusem) trafia na koniec wybranej sekcji. ⌘↑ / ⌘↓ przesuwa zaznaczone zadanie w obrębie sekcji.
- **TASK-08** Opis w Markdown: pogrubienie, kursywa, listy, linki, kod; HTML nie jest wykonywany; linki tylko http(s) i mailto, otwierają się poza aplikacją i nie zaznaczają ani nie edytują zadania.
- **TASK-09** iPhone: przesunięcie w prawo odsłania „Wykonane” (dla wykonanego „Przywróć”), w lewo „Usuń”; pełne przesunięcie wykonuje akcję od razu. Odsłonięty jest najwyżej jeden wiersz; stuknięcie obok chowa akcje; puszczenie palca także poza wierszem kończy przesunięcie, więc wiersz nigdy nie zostaje w pół drogi.
- **TASK-10** Odhaczenie zadania gra krótki dwutonowy dźwięk, jeśli dźwięki są włączone (SET-05; [consistency.md](../001-general/design/consistency.md)).
- **TASK-11** Menu ⋯ zadania, to samo na liście i na tablicy: „Dodaj podzadanie”, „Przenieś do…”, „Usuń zadanie”; podzadanie ma „Przenieś do…” i „Usuń podzadanie” (TASK-14); w koszu „Przywróć” i „Usuń na zawsze…”. Mac: ⋯ widać po najechaniu, przy fokusie i zaznaczeniu, a prawy przycisk myszy otwiera to samo menu przy kursorze. iPhone: ⋯ po prawej w trakcie edycji (najpierw zapisuje zmiany), w koszu zawsze; stuknięcie zadania w koszu otwiera menu. Miejsce na ⋯ jest zarezerwowane, tekst nie skacze.
- **TASK-12** Opis pod tytułem, na liście i na karcie: sformatowany, najwyżej 3 linie, linki klikalne; cały tekst w edycji.
- **TASK-13** Podzadanie to wcięte pole wyboru pod zadaniem, po jego opisie ([data-model.md](../001-general/data-model.md#podzadania)); jeden poziom. Głębsze poziomy z Obsidiana zostają w pliku i jadą z zadaniem, ale interfejs ich nie pokazuje. Przeniesienie zadania zachowuje całe drzewo.
- **TASK-14** Podzadania są pod zadaniem, wcięte do początku jego tytułu, na liście i na karcie (wewnątrz tej samej karty), ze stanami S-01–S-11 jak zadania.
  - **Dodanie**: pierwsze przez „Dodaj podzadanie” w menu ⋯, kolejne przez „+ Dodaj podzadanie” pod ostatnim; Enter dodaje następne, Esc anuluje. Zadanie zamienia się w podzadanie przeciąganiem (DND-11).
  - **Menu ⋯ podzadania**: „Przenieś do…” (staje się zwykłym zadaniem) i „Usuń podzadanie” (trafia do kosza, wraca pod swoje zadanie).
  - **Odhaczanie**: zadanie odhacza swoje otwarte podzadania w jednym kroku ⌘Z, a ponowne otwarcie w ciągu `dur-done` otwiera je z powrotem. Odhaczenie ostatniego podzadania nie zamyka zadania.
  - **Liczniki**: TASK-17. **Poza zakresem**: zwijanie i drugi poziom.
- **TASK-15** Mac i Windows: na liście i na tablicy można zaznaczyć kilka zadań głównych. Shift i kliknięcie zaznacza wszystko od początku zakresu do klikniętego zadania w kolejności na ekranie, także przez sekcje i kolumny; ⌘ (Mac) / Ctrl (Windows) i kliknięcie dodaje albo odejmuje jedno; Shift i ↑ ↓ zmieniają zakres o jedno. Kliknięcie bez klawisza i ↑ ↓ wracają do jednego, Esc, ← i zmiana listy albo widoku czyszczą zaznaczenie. Zadanie, które znika z widoku, wypada z zaznaczenia. Podzadania należą do swoich zadań i nie zaznacza się ich w grupie. Przy kilku zaznaczonych Backspace, Enter i ⌘↑ ⌘↓ nic nie robią, a ⋯ i prawy przycisk zostawiają zaznaczone jedno zadanie i dotyczą tylko jego. Nie dotyczy kosza, wyszukiwania ani iPhone’a.
- **TASK-16** Kółko albo Spacja na jednym z kilku zaznaczonych zadań zamyka wszystkie zaznaczone otwarte, z podzadaniami; na wykonanym – otwiera wszystkie zaznaczone wykonane. Kółko zadania spoza zaznaczenia dotyczy tylko jego. Zamknięte razem znikają razem. Jeden krok ⌘Z i jeden komunikat (UNDO-04).
- **TASK-17** Licznik otwartych zadań przy liście, Inboxie i kolumnie tablicy liczy zadania i ich podzadania. Podzadań wykonanego zadania nie liczy, bo są schowane razem z nim. Na tablicy zmienia się już w trakcie przeciągania.
- **TASK-18** Aplikacja na Maca i Windows: globalny skrót ⌘⇧Spacja (Ctrl+Shift+Spacja) działa też, gdy aplikacja jest w tle: pokazuje okno i otwiera nowe zadanie w Inboxie. Gdy skrót jest zajęty przez inny program, aplikacja działa bez niego.

## Przypadki brzegowe

- Zadanie z datą, tagiem lub powtarzaniem z Obsidiana → pola zostają w pliku, w interfejsie ich nie widać; odhaczenie `🔁` tylko oznacza wykonane.
- Długi tytuł w edycji w miejscu zawija się.
