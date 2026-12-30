# Rejestr błędów (regresja)

Każdy zgłoszony błąd dostaje test odtwarzający dokładnie zgłoszony scenariusz, napisany przed poprawką (musi nie przechodzić na starym kodzie). Do tego kombinacje akcji, które ten błąd ujawnił. Nazwa testu zawiera „regresja:”.

| Data | Zgłoszony błąd | Wymaganie | Test |
| --- | --- | --- | --- |
| 2026-12-24 | Sortowanie sekcji przenosiło zadania bez sekcji na koniec | DND-02, SEC-05 | `e2e/dnd.spec.ts` „DND-02 SEC-05 regresja: przeciąganie sekcji nie rusza zadań bez sekcji…”, `tests/reorder.test.ts` |
| 2026-12-24 | „Cofnij” po odhaczeniu cofało późniejsze przeciągnięcie i zostawiało zadanie wykonane | UNDO-04 | `e2e/trash-undo.spec.ts` – trzy testy „UNDO-04 iPhone: regresja: …” |
| 2026-12-24 | Przeciąganie palcem przerywane w Safari (`pointercancel`) | DND-05 | `e2e/dnd.spec.ts` „DND-05 iPhone: regresja: …pointercancel…” |
| 2026-12-24 | Upuszczenie pod ostatnim zadaniem nic nie robiło | DND-04 | `e2e/dnd.spec.ts` „DND-04 iPhone: regresja: …” |
| 2026-12-24 | Stuknięcie w inne zadanie w trakcie edycji nic nie robiło | TASK-05 | `e2e/tasks.spec.ts` „TASK-05 iPhone: regresja: …” |
| 2026-12-24 | Kilka wierszy z odsłoniętymi akcjami, wiersz w pół przesunięcia | TASK-09, GEN-10 | `e2e/tasks.spec.ts` „TASK-09 iPhone: regresja: …”, `e2e/general.spec.ts` „GEN-10 …” |
| 2026-12-24 | Menu nie zamykało się po stuknięciu obok | GEN-03 | `e2e/general.spec.ts` „GEN-03 iPhone: regresja: …” |
| 2026-12-24 | iOS powiększał stronę przy polach < 16 px | GEN-06 | `e2e/general.spec.ts` „GEN-06 iPhone: regresja: …” |
| 2026-12-24 | Pływający + nie stawiał kursora w polu nowego zadania (iOS) | TASK-02 | sprawdzane w Safari (CI) przez „TASK-02 iPhone: nowe zadanie w miejscu…” |
| 2026-12-25 | Zadanie odhaczane i otwierane kilka razy znikało za wcześnie (stare odliczanie) | TASK-03 | `e2e/tasks.spec.ts` – trzy testy „TASK-03 regresja: …” |
| 2026-12-25 | Sekcja zmieniała miejsce po dodaniu zadania; pustych sekcji (Inbox) nie dało się ustawić przed pełnymi | SEC-06, DND-02 | `e2e/sections.spec.ts` „SEC-06 … regresja: …” |
| 2026-12-25 | Zmiana nazwy sekcji przy równoczesnym dopisaniu zadania z zewnątrz wyrzucała zadanie z sekcji | SEC-06, GEN-07 | `tests/merge.test.ts` „SEC-06 GEN-07 regresja: …” |
| 2026-12-25 | Zaznaczanie tekstu myszą w nazwie sekcji podnosiło sekcję | SEC-02 | `e2e/sections.spec.ts` „SEC-02 regresja: …” |
| 2026-12-25 | Tablica przycinała uniesioną sekcję (rogi i cień) | DND-09 | `e2e/dnd.spec.ts` „DND-09 DND-08 regresja: …” |
| 2026-12-25 | Esc nie anulował przeciągania sekcji i list | DND-08 | `e2e/dnd.spec.ts` „DND-08 regresja: …” |
| 2026-12-25 | W wersji produkcyjnej animacje z kodu (rozsuwanie, wjazd po upuszczeniu) trwały 0,2 ms zamiast 200 ms (`.2s` czytane jako 0,2) | DND-07, GEN-14 | `tests/motion.test.ts`, `e2e/motion.spec.ts` „GEN-14: …” |
| 2026-12-25 | Przeniesienie zadania do innej listy spłaszczało podzadania i odrywało ich opisy | TASK-07, TASK-13 | `tests/subtasks.test.ts` „regresja: …”, `e2e/subtasks.spec.ts` „TASK-07 TASK-13 regresja: …” |
| 2026-12-25 | Lista bez oznaczenia znikała po usunięciu ostatniego zadania | LIST-08 | `e2e/lists.spec.ts` „LIST-08 regresja: …” |
| 2026-12-25 | Klawisz mógł zadziałać na zaznaczonym zadaniu, którego już nie widać | UNDO-01 | `e2e/trash-undo.spec.ts` „UNDO-01 regresja: …” |
| 2026-12-25 | Pogrubione, większe pozycje w menu sekcji (styl dziedziczony z nagłówka) | GEN-03 | `e2e/sections.spec.ts` „GEN-03 regresja: …” |
| 2026-12-25 | Code review: pusta linia w opisie, blok kodu i różne wcięcia rozrywały zadanie z podzadaniami | TASK-13 | `tests/review.test.ts` „TASK-13 regresja: …” |
| 2026-12-25 | Code review: łączenie zmian gubiło podzadania o tej samej nazwie i zmieniało końce linii CRLF | GEN-07 | `tests/review.test.ts` „GEN-07 regresja: …” |
| 2026-12-25 | Code review: po nieudanym zapisie celu następna zmiana usuwała przeniesione zadanie z dysku | GEN-05, TASK-07 | `e2e/review.spec.ts` „GEN-05 TASK-07 regresja: …” |
| 2026-12-25 | Code review: przy wolnym zapisie „Cofnij” mogło cofnąć inną zmianę niż opisana | UNDO-04 | `e2e/review.spec.ts` „UNDO-04 regresja: …” |
| 2026-12-25 | Code review: skróty działały w trakcie przeciągania, pod menu i na przycisku z fokusem | GEN-04, TASK-11 | `e2e/review.spec.ts` |
| 2026-12-25 | Komunikat „Wykonane” nie mówił, co zostało wykonane | UNDO-04 | `e2e/trash-undo.spec.ts` „UNDO-04 regresja: komunikat mówi…” |
| 2026-12-25 | Przeciąganiem nie dało się zrobić podzadania ani przenieść podzadania do innego zadania; przyczyną była błędna zasada w specyfikacji, którą testy tylko potwierdzały | DND-11 | `e2e/nesting.spec.ts` „DND-11 regresja: …” |
| 2026-12-25 | Enter i Spacja na wierszu z fokusem omijały zaznaczoną grupę (znalezione w testach) | TASK-15 | `e2e/multi.spec.ts` |
| 2026-12-25 | Nowe podzadanie brało wcięcie z „zadania” w bloku kodu (znalezione w testach) | TASK-14 | `tests/nesting.test.ts` |
| 2026-12-25 | Upuszczenie zadania na zadanie z podzadaniami nic nie robiło (podzadanie wymagało ruchu w prawo, a miejsce liczyło się od połowy całego bloku), a wiersze uciekały spod kursora | DND-11 | `e2e/nesting.spec.ts` „DND-11 regresja: nagranie…”, „…lista stoi w miejscu” |
| 2026-12-25 | Licznik kolumny i listy pomijał podzadania („2” przy trzech zadaniach) | TASK-17 | `e2e/subtasks.spec.ts` „TASK-17 regresja: …” |
| 2026-12-25 | iPhone: stuknięcie w tytuł albo notatki w trakcie edycji zabierało fokus i klawiaturę – nad polami leżał niewidoczny obszar stuknięcia wiersza (GEN-06) | TASK-05 | `e2e/tasks.spec.ts` „TASK-05 iPhone: regresja: stuknięcie palcem…”, symulator `e2e-ios/run.mjs` |
| 2026-12-25 | iPhone: na długiej liście pole nowego zadania otwarte przez + było pod klawiaturą do pierwszej litery | TASK-02 | symulator `e2e-ios/run.mjs` „długa lista…” |
| 2026-12-25 | Zmiana zrobiona w trakcie odczytu folderu mogła zniknąć z ekranu, a nowa lista nie zostać zapisana | GEN-16 | `e2e/integrity.spec.ts` |
| 2026-12-25 | Skasowanie albo utworzenie listy nadpisywało plik zmieniony w tym czasie w innej aplikacji | GEN-16 | `e2e/integrity.spec.ts` |
| 2026-12-25 | Lista „Index” zapisywała się w pliku z kolejnością list i znikała | LIST-03 | `e2e/integrity.spec.ts` |
| 2026-12-25 | Kod w adresie w opisie trafiał do atrybutu linku jako znacznik; ikona „constructor” w pliku psuła listę | GEN-15 | `tests/security.test.ts` |
| 2026-12-25 | Nagłówek `##` w bloku kodu był brany za sekcję przy zmianie nazwy, usuwaniu i dodawaniu zadania | SEC-02 | `tests/security.test.ts` |
| 2026-12-25 | Linki nie otwierały się w aplikacji na komputer (brak dozwolonych adresów) | GEN-15 | `tests/security.test.ts` |
| 2026-12-26 | iPhone: kolumny tablicy przyciągały się do krawędzi ekranu zamiast do marginesu | SEC-05 | `e2e/sections.spec.ts` „SEC-05 iPhone: regresja: …” |
| 2026-12-28 | Niezamknięty blok kodu w opisie ukrywał wszystkie zadania i sekcje pod spodem (w pliku zostawały) | TASK-01, TASK-12 | `tests/document.test.ts`, `e2e/tasks.spec.ts` „TASK-01 TASK-12 regresja: …” |
| 2026-12-30 | Drugie wdrożenie serwera kończyło się błędem, bo skrypt zakładał wysyłkę e-maili ponownie | SAFE-10 | `tests/deploy.test.ts` „SAFE-10 regresja: …” |
| 2026-12-30 | Właściciel nie dostawał kodu do logowania, dopóki praca co godzinę nie dopisała go do listy; próby w tym czasie włączały blokadę | ACC-05, SAFE-07 | `server/test/auth.test.ts` „ACC-05 regresja: …” |
| 2026-12-30 | „Todo nie uruchomiło się”, gdy Cloudflare dokleiło do strony skrypt statystyk, a CSP go zablokowało | GEN-10, SAFE-03 | `e2e/general.spec.ts` „GEN-10 regresja: …”, `e2e-account/account.spec.ts` „SAFE-03 regresja: …” |
| 2026-12-30 | Po końcu sesji na cudzym komputerze zadania zostawały na ekranie otwartej karty | ACC-10, SYNC-15 | `e2e-account/account.spec.ts` „ACC-10 regresja: …” |
| 2026-12-30 | Stałe połączenie nie sprawdzało, czy sesja w międzyczasie wygasła | ACC-08 | `server/test/account.test.ts` „ACC-08 stałe połączenie…” |
| 2026-12-30 | Limity prób dało się obejść zmianą adresu IPv6 w jednej sieci | SAFE-07 | `server/test/auth.test.ts` „SAFE-07 limit liczy sieć…” |
| 2026-12-30 | Cofnięcie zmiany adresu e-mail zostawiało klucz dostępu dodany przez złodzieja | ACC-18 | `server/test/auth.test.ts` „ACC-18 cofnięcie…” |

Kombinacje sprawdzane zawsze po zmianie historii / komunikatów / przeciągania: akcja z komunikatem → inna akcja → „Cofnij”; przeciągnięcie wykonanego zadania; przeciągnięcie przy otwartej edycji albo menu; ⌘Z / ⌘⇧Z po każdej z nich.
