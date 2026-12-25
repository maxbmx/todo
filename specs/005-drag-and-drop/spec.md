# 005 – Przeciąganie

**Status**: Obowiązuje · Stany S-07 (uniesione) i S-08 (cel): [states.md](../001-general/design/states.md)

Wszędzie tak samo:

| Co | Gdzie | Mac | iPhone |
| --- | --- | --- | --- |
| Zadanie | lista (w sekcji, do innej sekcji), tablica (w kolumnie, do innej kolumny), na listę w pasku bocznym | ruch o 6 px | przytrzymanie `dur-hold`; ruch w bok przed nim to przesunięcie (TASK-09) |
| Sekcja | nagłówek sekcji na liście i kolumny na tablicy; na listę w pasku bocznym (DND-12) | ruch o 6 px | przytrzymanie `dur-hold` |
| Lista | pasek boczny / ekran „Listy” | ruch o 6 px | przytrzymanie `dur-hold` |

## Wymagania

- **DND-01** Zadanie przeciąga się według tabeli: kopia z `shadow-lift` i obrotem, zadanie zostaje przygaszone na swoim miejscu, a miejsce upuszczenia pokazuje linia albo ramka (DND-11); puszczenie zapisuje. Na liście w telefonie myszą: ruch w pionie od razu przeciąga, w poziomie – przesunięcie. Zadań w „Ostatnio usuniętych” nie przeciąga się.
- **DND-02** Przeciąganie sekcji i list przestawia tylko przeciągany element i te, które robią mu miejsce; zadania bez sekcji (kolumna „Bez sekcji”) i Inbox zostają na miejscach w trakcie i po upuszczeniu.
- **DND-03** Przeciągnięcie listy w pasku bocznym / na ekranie „Listy” zapisuje kolejność w `index.md`.
- **DND-04** Upuszczenie w pustym miejscu listy (pod ostatnim zadaniem, między sekcjami) trafia do najbliższej sekcji; ramka celu rysowana nad wierszami, zawsze pełna.
- **DND-05** Na dotyku (iOS Safari) `pointercancel` po przytrzymaniu nie przerywa przeciągania zadań, sekcji ani list; prowadzi je dotyk, kończy podniesienie palca. Przytrzymanie nie otwiera menu systemowego.
- **DND-06** Cichy dźwięk „oderwania” przy podniesieniu i „odłożenia” przy upuszczeniu (zadanie, sekcja, lista).
- **DND-07** Po upuszczeniu element płynnie wjeżdża na nowe miejsce, przesunięci sąsiedzi dojeżdżają w `dur-anim`; obrót cofa się.
- **DND-08** Esc w trakcie przeciągania zadania, sekcji albo listy przywraca stan sprzed przeciągnięcia, nic nie zapisuje i nie zamyka niczego innego; puszczenie przycisku po Esc nie jest kliknięciem.
- **DND-10** W trakcie przeciągania karty na tablicy na dole okna jest pole „Usuń” z koszem (240 × 56 px, wjeżdża od dołu w `dur-anim`); nad nim ramka `stroke-target` w `danger`, upuszczenie usuwa jak UNDO-01. Działa dopiero, gdy wskaźnik był choć raz poza nim, więc samo przytrzymanie karty przy dolnej krawędzi jej nie usuwa. Ma pierwszeństwo przed kolumną i nad nim nic się nie przewija. Nie ma go na liście ani przy przeciąganiu sekcji; na iPhonie w tym czasie znika pływający +.
- **DND-11** Zadania i podzadania przeciąga się swobodnie w całej liście, na liście i na tablicy, na Macu, Windows i iPhonie. Miejsce zależy tylko od tego, co jest pod wskaźnikiem, nie od ruchu w bok. **Środek zadania**: ramka wokół zadania, upuszczone staje się jego ostatnim podzadaniem. **Krawędź zadania** (górna i dolna ćwiartka wiersza, najwyżej 12 px) i odstęp: linia między zadaniami, upuszczone trafia tam jako zwykłe zadanie. **Między podzadaniami**: wcięta linia, upuszczone trafia tam jako podzadanie. **Pod ostatnim podzadaniem**: na lewo od jego tekstu linia na całą szerokość (zwykłe zadanie za całym blokiem), dalej w prawo linia wcięta (ostatnie podzadanie). **Pusta sekcja**: ramka wokół sekcji. Nad przeciąganym zadaniem nie ma ani linii, ani ramki i puszczenie nic nie zmienia. Lista w trakcie przeciągania stoi w miejscu: żaden wiersz się nie przesuwa. Podzadanie można też upuścić na listę w pasku bocznym (zostaje tam zwykłym zadaniem) i na kosz tablicy. Zadanie zabiera swoje podzadania; gdy samo staje się podzadaniem, trafiają zaraz za nim pod to samo zadanie (jeden poziom, TASK-13). Otwartego zadania nie da się włożyć pod wykonane: jego środek działa wtedy jak krawędź. Kilka zaznaczonych (DND-13) staje się podzadaniami razem. Jedno ⌘Z i komunikat z „Cofnij”.
- **DND-12** Mac: sekcję (nagłówek na liście, kolumnę na tablicy) można upuścić na listę lub Inbox w pasku bocznym – przenosi się cała jak w SEC-07. Nad paskiem widać sam jej nagłówek przy kursorze, a lista pod nim ma ramkę celu (S-08). Upuszczenie na puste miejsce paska albo na własną listę i Esc nic nie zmieniają. Na iPhonie, gdzie paska nie ma, służy do tego menu ⋯ sekcji.
- **DND-13** Mac i Windows: przeciągnięcie jednego z kilku zaznaczonych zadań (TASK-15) przenosi wszystkie, z opisami i podzadaniami, w kolejności z listy: w inne miejsce, do sekcji, kolumny, pod inne zadanie (DND-11), do listy w pasku bocznym albo na kosz tablicy. Trafiają obok siebie w miejsce upuszczenia. W trakcie wszystkie są przygaszone na swoich miejscach, a kopia przy kursorze pokazuje chwycone zadanie i tekst „3 zadania”. Przeciągnięcie zadania spoza zaznaczenia przenosi i zaznacza tylko je. Esc i upuszczenie poza celem nic nie zmieniają. Jeden krok ⌘Z i jeden komunikat (UNDO-04).
- **DND-09** Uniesiony element (zadanie, sekcja, kolumna, lista) jest lekko przezroczysty (`drag-opacity`), więc widać, co jest pod nim, i leży w warstwie nad aplikacją: żaden przewijany pojemnik nie przycina jego rogów, obrotu ani cienia. W układzie trzyma jego miejsce puste pole tego samego rozmiaru.
