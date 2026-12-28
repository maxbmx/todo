# Dane i protokół synchronizacji

Format plików się nie zmienia ([data-model.md](../001-general/data-model.md)). Ten dokument opisuje to, co serwer i urządzenia trzymają obok nich.

## Baza konta

Każde konto ma osobną bazę. Zmiany jednego konta są wykonywane po kolei.

| Tabela | Zawartość |
| --- | --- |
| `files` | ścieżka, treść, numer wersji konta, w której plik się zmienił, znacznik usunięcia |
| `tasks`, `sections`, `lists` | numery zadań, sekcji i list, plik, element nadrzędny, miejsce w pliku |
| `versions` | poprzednie treści plików, przerzedzane z czasem (SYNC-11) |
| `changes` | numer zmiany, urządzenie lub agent, wersja konta, czas; dziennik (AGT-06), 90 dni |
| `devices` | numer kolejny ostatniej przyjętej zmiany z każdego urządzenia i agenta; nie wygasa (SYNC-30) |
| `folder` | które urządzenie łączy folder (SYNC-18) |

- **Epoka konta** zmienia się po odtworzeniu z kopii. Urządzenie z inną epoką wykonuje SYNC-29.
- **Wersja konta** to jedna rosnąca liczba. Zmiana kilku plików dostaje jedną wersję (SYNC-07).
- Tabelę `tasks` da się odtworzyć z plików. Utrata numerów nie oznacza utraty zadań.
- Numer zadania i numer zmiany to losowe wartości 128-bitowe, więc urządzenie może je nadać offline.

## Zmiana

| Pole | Znaczenie |
| --- | --- |
| `protocol` | wersja protokołu (SYNC-10) |
| `id`, `seq` | numer zmiany i jej kolejny numer na tym urządzeniu |
| `at` | czas zmiany według urządzenia i zmierzona różnica zegarów (SYNC-06) |
| `epoch` | epoka konta znana urządzeniu |
| `base` | ostatnia wersja konta znana urządzeniu |
| `operations` | czynności wykonywane razem |

| Czynność | Dane |
| --- | --- |
| `task.add` | numer, lista, sekcja, zadanie nadrzędne, miejsce, blok Markdown |
| `task.title`, `task.notes` | numer, nowa treść |
| `task.status` | numer, status, data |
| `task.move` | numer, lista, sekcja, zadanie nadrzędne, miejsce |
| `task.purge` | numer; tylko z „Ostatnio usuniętych” |
| `section.add`, `section.rename`, `section.move`, `section.remove` | lista, sekcja, dane czynności |
| `list.add`, `list.meta`, `list.remove`, `list.order` | plik, dane czynności |
| `file.replace` | ścieżka, treść, wspólna wersja; tylko folder na Macu i pliki, które nie są listami |

- Tytuł to zawsze jedna linia. Serwer nie wykonuje czynności, po której plik miałby inne zadania, sekcje lub nagłówki, niż wynika z czynności (AGT-12).
- Podzadania mają jeden poziom: czynność, która by to złamała, jest pomijana.
- **Miejsce** to numer sąsiedniego zadania, a nie numer linii. Gdy sąsiada już nie ma, zadanie trafia na koniec sekcji.
- Czynność na zadaniu, które ktoś usunął na stałe, przywraca je z ostatniej wersji w historii, jeśli zmienia treść lub status. Inaczej jest pomijana.
- Serwer wykonuje czynności funkcjami z `src/core/`, więc plik wygląda tak samo, jak po zmianie w aplikacji (GEN-08).

## Skąd aplikacja ma czynności

Stan aplikacji to dziś treści plików, a jedna akcja użytkownika zamienia jedne treści na drugie. To zostaje. Warstwa synchronizacji porównuje pliki przed akcją i po niej i zamienia różnicę na czynności. Przy jednej akcji jest ona jednoznaczna: zmieniona linia w tym samym miejscu to zmiana tytułu, linia, która zniknęła w jednym miejscu i pojawiła się w innym, to przeniesienie. Gdy różnica nie jest jednoznaczna, warstwa używa akcji zgłoszonej przez interfejs.

## Rozmowa z serwerem

1. Urządzenie łączy się i podaje konto, epokę i ostatnią znaną wersję.
2. Wysyła kolejkę. Na każdą zmianę dostaje: przyjęta (nowa wersja), już znana albo odrzucona z powodem.
3. Dostaje pliki i numery zadań zmienione od swojej wersji.
4. Dopóki jest otwarte, dostaje kolejne wersje na bieżąco. Bez stałego połączenia pyta co 30 s i po powrocie do aplikacji.

Niewysłane zmiany są nakładane na nowe pliki z serwera, zanim zobaczy je użytkownik.

## Na urządzeniu

| Co | Gdzie |
| --- | --- |
| Osobno dla każdego konta: pliki, numery, epoka i wersja, kolejka, zmiany potwierdzone w ostatnich 7 dniach | pamięć trwała przeglądarki (IndexedDB); na cudzym urządzeniu tylko pamięć karty |
| Obecna i poprzednia wspólna wersja każdego pliku z folderu (SYNC-35) | dane aplikacji na Macu, poza folderem użytkownika |

Pliki i kolejka zapisują się w jednej transakcji, więc po awarii nie ma zmiany widocznej na ekranie, której brakuje w kolejce.
