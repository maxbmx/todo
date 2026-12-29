# Rozstrzygnięcia i próby

## Rozstrzygnięcia

| Pytanie | Decyzja | Powód | Odrzucone |
| --- | --- | --- | --- |
| Co wysyła aplikacja | Czynności na numerach zadań | Łączenie po treści (`src/core/merge.ts`) robi duplikaty; zob. niżej | Całe pliki; CRDT, bo plik zmieniony w Obsidianie i tak trzeba porównywać |
| Gdzie są numery | Tylko na serwerze i w pamięci urządzeń | Pliki zostają czyste | Znacznik `^id` przy każdym zadaniu: widoczny w edytorach |
| Hosting | Cloudflare: Workers, Durable Objects z SQLite, D1 | Brak serwera do utrzymania, osobna baza na konto, zmiany konta po kolei | Kontener na VPS: aktualizacje i kopie po naszej stronie |
| Logowanie | Własne; SimpleWebAuthn i otpauth, reszta w `server/src/auth.ts` | Decyzja właściciela produktu | Zewnętrzna usługa logowania; Better Auth (drugi składnik wymusza tylko po haśle, a haseł nie ma, sprawdzone 2026-12-29) |
| iPhone | Najpierw strona na ekranie początkowym, aplikacja w Tauri przed betą | Ten sam kod, szybki start | Tylko strona: Safari nie gwarantuje trwałości danych |

### Próba łączenia po treści (2026-12-28)

Obecne `mergeText` zastosowane do zmian z dwóch urządzeń:

| Zmiany | Wynik | Zgłoszony konflikt |
| --- | --- | --- |
| Tytuł na jednym, odhaczenie na drugim | dwa zadania | nie |
| Przeniesienie do innej listy, odhaczenie w starej | dwa zadania | nie |
| Przeniesienie do dwóch różnych list | dwa zadania | nie |
| Tytuł i odhaczenie, oba z tym samym `^id` | dwa zadania | nie |

Ostatni wiersz pokazuje, że łączenie nie używa dziś identyfikatora bloku. SYNC-20 tego wymaga.

### Próby zepsucia obecnego rdzenia (2026-12-28)

| Próba | Wynik | Wniosek |
| --- | --- | --- |
| Edytor zapisuje starszą wersję z jedną poprawką | Cofnięte odhaczenie i zniknięte zadanie z telefonu; przy porównaniu z poprzednią wspólną wersją wynik jest dobry | SYNC-35 |
| Plik wyzerowany do 0 bajtów | Wszystkie zadania listy znikają | SYNC-21 |
| Usunięcie przy zegarze ustawionym na 2020 r. | Zadanie usunięte dziś jest od razu czyszczone na innym urządzeniu | SYNC-17 |
| X pod Y i równocześnie Y pod X | Oba zadania zostają wcięte bez zadania nadrzędnego | Tabela „Równoczesne zmiany” |
| Plik ze znacznikami konfliktu gita | Zadanie z konfliktu widać dwa razy | SYNC-37 |
| Lista o nazwie „CON” | Plik `con.md`, którego Windows nie utworzy | SYNC-32 |
| 5000 zadań (170 KB) | Odczyt 13 ms, połączenie 20 ms | Mieści się w celach |
| 20 000 identycznych zadań, 25 000 przestawionych linii, linia 352 KB | Najwyżej 120 ms | Złośliwy plik nie zawiesza rdzenia |
| Historia jako pełne kopie, lista 20 KB, 100 zmian na dobę | 176 MB w 90 dni | SYNC-11 i SYNC-12: przerzedzanie, historia poza limitem |

## Próby na Macu przed etapem 2

Wymagają prawdziwego Maca z iCloud Drive, na kopii folderu, nie na prawdziwych listach. Wynik wpisujemy tutaj.

### Próba A: praca z zamkniętym oknem

1. Próbna wersja aplikacji zamyka okno do paska menu i co 30 s dopisuje godzinę do dziennika: osobno z interfejsu (JavaScript) i z części w Ruście.
2. Mac pracuje przez noc: godzina z włączonym ekranem, potem uśpienie, rano wybudzenie.
3. Sprawdzamy największą przerwę w obu dziennikach poza czasem uśpienia i czas do pierwszego wpisu po wybudzeniu.

**Decyzja:** przerwa interfejsu do 60 s oznacza, że synchronizacja zostaje w TypeScripcie. Dłuższa: połączenie i obserwowanie folderu przechodzą do Rusta.

**Wynik:** jeszcze nie wykonano.

### Próba B: plik niepobrany z iCloud

1. W kopii folderu usuwamy treść jednego pliku z dysku (w Finderze „Usuń pobrane” albo `brctl evict <plik>`).
2. Zapisujemy, co zwracają: lista plików, rozmiar, odczyt treści i obserwowanie folderu, z siecią i bez niej.
3. Zmieniamy ten sam plik naraz w Obsidianie na iPhonie i w edytorze na Macu bez sieci. Zapisujemy nazwę i treść kopii konfliktowej.
4. Trzymamy plik otwarty w Obsidianie z niezapisaną poprawką i zmieniamy go z zewnątrz. Zapisujemy, co i po jakim czasie Obsidian zapisał (SYNC-35).

**Decyzja:** wynik mówi, po czym rozpoznać plik niepobrany (SYNC-22), kopię konfliktową (SYNC-24) i czy 3 s z SYNC-35 wystarczą.

**Wynik:** jeszcze nie wykonano.
