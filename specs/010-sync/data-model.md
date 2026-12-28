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
| `ops` | czynności wykonywane razem |
| `undo` | zmiana jest cofnięciem; `base` to wersja z cofanej zmiany (SYNC-16) |

| Czynność | Dane |
| --- | --- |
| `task.add` | numer, miejsce, linia zadania, opis |
| `task.edit` | numer, zmienione pola, linia przed i po. Pola zmieniają się niezależnie: tytuł, status z datami, reszta (termin, priorytet itd.) |
| `task.notes` | numer, opis przed i po |
| `task.move` | numer, miejsce |
| `task.purge` | numer; tylko z „Ostatnio usuniętych” i przy cofnięciu dodania |
| `section.add`, `section.title`, `section.move`, `section.remove` | sekcja, lista, sąsiednie sekcje, nazwa przed i po |
| `list.add`, `list.path`, `list.title`, `list.meta`, `list.remove` | lista, dane czynności |
| `list.order` | treść `index.md` przed i po |
| `text` | linie, które nie są zadaniami ani sekcjami (odstępy, zwykły tekst): plik przed i po, z numerami przy zadaniach |

- **Miejsce** to lista, sekcja, zadanie nadrzędne oraz numery sąsiednich zadań, a nie numer linii. Gdy sąsiadów już nie ma, zadanie trafia na koniec sekcji.
- Tytuł to zawsze jedna linia. Konto usuwa z czynności końce linii, wcina opis i zamyka w nim otwarty blok kodu, więc czynność nie doda innych zadań, sekcji ani nagłówków (AGT-12).
- Podzadania mają jeden poziom: zadanie z podzadaniami przeniesione pod inne trafia tam razem z nimi, jedno pod drugim.
- Czynność na zadaniu, które ktoś usunął na stałe, przywraca je, jeśli zmienia treść, status albo dodaje podzadanie. Inaczej jest pomijana.
- Konto zna same nazwy plików, bez folderu. Folder dodaje aplikacja przy zapisie (SYNC-32).
- Ten sam kod z `src/core/` działa na serwerze i na urządzeniu (GEN-08): `change.ts` (czynności), `align.ts` (numery), `apply.ts` (wykonanie), `sync.ts` (konto i kolejka), `undo.ts`, `filename.ts`.

### Kto wygrywa

Każde pole zadania, sekcji i listy pamięta wersję, chwilę, urządzenie i numer ostatniej zmiany. Zmiana, której autor znał obecną wartość (wersja nie większa niż `base`), po prostu ją zastępuje. W przeciwnym razie wygrywa zrobiona później, z wyjątkami z tabeli „Równoczesne zmiany”. Zastąpiona wartość trafia do historii (SYNC-11).

- Lista usunięta na jednym urządzeniu, w której drugie zostawiło żywe zadanie, wraca: inaczej zadanie byłoby niewidoczne.
- Cofnięcie sprawdza też wartość: zmienia pole tylko wtedy, gdy nadal ma ono wartość z cofanej zmiany.
- Cofnięcie ma chwilę cofanej zmiany, a nie naciśnięcia ⌘Z, więc nie wygrywa z cudzą zmianą, która dotarła później. Zadanie przywrócone po usunięciu na stałe wraca z tym, co zmienili w nim inni.
- Po odtworzeniu z kopii zmiana może dotrzeć przed inną, na którą się powołuje. Czeka na nią do 10 minut, a potem jest wykonywana z tym, co jest.
- Po zmianie epoki urządzenie numeruje kolejkę od ostatniej zmiany, którą serwer pamięta. Dzięki temu kopia starsza niż 7 dni nie zostawia luki, przez którą urządzenie przestałoby synchronizować.
- Wersje po odtworzeniu są większe od wszystkich poprzednich, więc numery wersji się nie powtarzają.

## Skąd aplikacja ma czynności

Stan aplikacji to dziś treści plików, a jedna akcja użytkownika zamienia jedne treści na drugie. To zostaje. Warstwa synchronizacji porównuje pliki przed akcją i po niej i zamienia różnicę na czynności. Przy jednej akcji jest ona jednoznaczna: zmieniona linia w tym samym miejscu to zmiana tytułu, linia, która zniknęła w jednym miejscu i pojawiła się w innym, to przeniesienie. Czego nie da się opisać czynnością na zadaniu, sekcji lub liście, opisuje `text`, więc wynik jest zawsze identyczny co do bajtu. Sprawdza to test na akcjach nagranych ze wszystkich testów e2e (`tests/fixtures/actions.json`).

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
