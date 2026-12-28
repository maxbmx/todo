# 001 – Zasady wspólne

**Status**: Obowiązuje · Dotyczy wszystkich obszarów

Aplikacja do zadań zapisywanych w plikach Markdown (format Obsidian Tasks) w folderze jak w Obsidianie. Jedna baza kodu: Mac, Windows, iPhone (dziś tylko tryb pokazowy, zob. Założenia) i przeglądarka.

## Decyzje właściciela produktu (2026-12-23)

- Technologia: Tauri 2 + Svelte; wersja natywna poza zakresem.
- Wygląd: własny system projektowy; Apple HIG to punkt odniesienia, nie obowiązek (2026-12-25).
- Synchronizacja: robi ją iCloud Drive albo Obsidian Sync; aplikacja łączy zmiany w pliku (three-way merge), bez ukrytych ID.
- Zapis od razu, bez Zapisz/Anuluj; pomyłkę cofa ⌘Z.
- Daty, powtórzenia i przypomnienia z Obsidiana zostają w plikach nietknięte; interfejs ich nie pokazuje.

## Wymagania

- **GEN-01** Wygląd tylko z tokenów (`design/tokens.md`) i według `design/states.md` oraz `design/consistency.md`. Żadnych efektów wizualnych (cień, poświata, gradient, rozmycie, animacja, nowy wygląd elementu) spoza specyfikacji; nowy efekt tylko po ustaleniu z właścicielem produktu i zapisaniu go najpierw w specyfikacji.
- **GEN-02** Jasny i ciemny motyw; oba z tych samych tokenów; „Ogranicz ruch” zeruje czasy animacji.
- **GEN-03** Ten sam element wygląda i działa tak samo wszędzie (Mac i iPhone, lista i tablica): menu i okienka zamyka stuknięcie / kliknięcie obok i Esc, jeden wygląd edycji w miejscu, jeden wygląd przycisków (`design/components.md`).
- **GEN-04** Skróty Mac: ⌘N, ⌘⇧N, ⌘K, ⌘Z, ⌘⇧Z, ⌘\, ⌘,, ↑ ↓ ← → (GEN-13), ⇧↑ ⇧↓ (TASK-15), ⌘↑ ⌘↓, Spacja, Enter, Delete / Backspace, Esc, ? (lista skrótów). Zamiennie: / i ⌘F = ⌘K, ⌘Y = ⌘⇧Z; w przeglądarce, która rezerwuje ⌘N, także N. Na Windows zamiast ⌘ jest Ctrl. Globalny skrót: TASK-18.
- **GEN-05** Błędy zapisu są widoczne: pasek „Spróbuj ponownie” nad listą i ⚠ przy zadaniach pliku (S-11). Niedostępny folder nigdy nie jest traktowany jak pusty: komunikat i wybór folderu, żadnych domyślnych list ani pustych plików.
- **GEN-06** Dotyk (iOS Safari, aplikacja na ekranie początkowym) według `design/platforms.md`: pola ≥ 16 px, każdy przycisk ma obszar stuknięcia ≥ 44 × 44 px, nic nie wychodzi poza ekran, przyciski na siebie nie nachodzą.
- **GEN-07** Zmiany plików z zewnątrz pojawiają się w aplikacji, a zmiany obu stron w tym samym pliku są łączone zadanie po zadaniu. Kolizje odczytu i zapisu: GEN-16.
- **GEN-08** Odczyt i zapis pliku bez edycji nie zmienia ani jednego bajtu; nieznane pola, klucze frontmattera i znaki końca linii zostają.
- **GEN-09** Operacja na liście 1 000 zadań trwa < 50 ms (reakcja na klik i start przeciągania bez widocznego opóźnienia).
- **GEN-10** Odporność: dowolna seria gestów (stuknięcia, przesunięcia, przeciąganie, edycja) nie powoduje błędów strony ani zawieszonych stanów.
- **GEN-11** Wczytywanie folderu (start, „Otwórz inny folder”) pokazuje szkielet ekranu, który zaraz się pojawi: Mac – pasek boczny i 5 wierszy listy, iPhone – ekran „Listy” z 5 wierszami. Szkielet jest statyczny, pojawia się dopiero po `dur-anim` (krótkie wczytanie nie miga) i ma `role="status"` „Wczytywanie…”.
- **GEN-12** W widoku listy (także w koszu i wyszukiwaniu) treść ma najwyżej `list-w` (720 px), od lewej, a nagłówek (nazwa i przyciski) zajmuje całą szerokość; reszta okna zostaje pusta i działa jak puste miejsce listy (dwuklik, upuszczenie). Tablica i jej nagłówek zajmują całą szerokość.
- **GEN-13** Strzałki na Macu: gdy żadne zadanie nie jest zaznaczone (np. po kliknięciu listy), ↑ ↓ przechodzą po pozycjach paska bocznego – Inbox, listy, „Ostatnio usunięte” – bez zawijania. Enter albo → zaznacza pierwsze zadanie, kliknięcie zadania – kliknięte; wtedy ↑ ↓ chodzą po zadaniach, a z Shift zaznaczają kilka (TASK-15). Esc albo ← czyści zaznaczenie i wraca do list.
- **GEN-14** Nowe zadanie i podzadanie pojawia się w `dur-anim`, a usunięte, przeniesione i ukryte po wykonaniu gaśnie; sąsiednie zadania, nagłówki sekcji i przyciski „Dodaj…” dojeżdżają na nowe miejsca. Tylko po akcji w aplikacji: bez ruchu przy starcie, zmianie listy i widoku, wyszukiwaniu, ⌘Z i zmianie pliku z zewnątrz. Animowane są tylko `transform` i `opacity`; „Ogranicz ruch” = natychmiast.
- **GEN-15** Obca treść w plikach nie jest wykonywana: podgląd opisu wytwarza tylko stałą listę znaczników i linki `http(s)` / `mailto`, a złośliwie długi tekst nie zawiesza aplikacji (SECURITY.md).
- **GEN-16** Kolizje z inną aplikacją (Obsidian, iCloud) nie gubią zmian: zmiana zrobiona w trakcie odczytu folderu zostaje, plik zmieniony lub utworzony z zewnątrz jest łączony, a nie nadpisywany ani kasowany. Folder, który nagle jest pusty albo niedostępny, to błąd odczytu; listy zostają na ekranie.
- **GEN-17** Logo aplikacji ma jedno źródło: `app-icon.svg`. `node scripts/icons.mjs` robi z niego wszystkie ikony, bez zmian w rysunku. Rogi zaokrąglone: karta przeglądarki i ekran startowy (SVG, z PNG w zapasie), aplikacja na Maca i Windows. Pełny kwadrat: iPhone i ikona `maskable`, bo tam rogi przycina system; w `maskable` znak jest o 6% mniejszy, żeby okrąg mieścił się w kole, do którego Android przycina ikonę.

## Kryteria sukcesu

- Od uruchomienia do zapisanego pierwszego zadania: ≤ 3 interakcje (⌘N, tytuł, Enter).
- 0 utraconych zadań w testach: łączenie zmian, kosz, przywracanie, przeniesienie, błąd zapisu.
- Każdy scenariusz akceptacyjny ma test e2e na Macu (Chrome) i iPhonie (Chrome; Safari w CI).

## Założenia

- Synchronizacja między urządzeniami należy do iCloud Drive / Obsidian Sync; aplikacja nie ma dziś serwera ani dostępu do sieci. Opcjonalne konto z serwerem jest zaplanowane w [010-sync](../010-sync/spec.md); tryb bez konta zostaje bez zmian.
- iPhone: Safari nie daje stronom dostępu do folderów, więc na iPhonie (także z ekranu początkowego) działa dziś tylko tryb pokazowy, bez zapisu do plików (SET-01). Wymagania dla iPhone'a opisują interfejs, który obowiązuje już teraz; sposób dostępu do plików nie jest jeszcze wybrany.
- Mac i Windows: przeglądarka z dostępem do folderów (Chrome, Edge) albo aplikacja; gotowe instalatory powstaną na końcu.

## Dokumenty obszaru

- [data-model.md](./data-model.md) – format plików.
- [design/](./design/) – tokeny, komponenty, stany, spójność, platformy.
- [design/ui/](./design/ui/README.md) – opis interfejsu widok po widoku.
- [testing.md](./testing.md), [regressions.md](./regressions.md), [tests.md](./tests.md).
