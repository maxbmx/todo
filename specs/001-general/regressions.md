# Rejestr błędów (regresja)

Każdy zgłoszony błąd dostaje test odtwarzający dokładnie zgłoszony scenariusz, napisany przed poprawką (musi nie przechodzić na starym kodzie). Do tego kombinacje akcji, które ten błąd ujawnił. Nazwa testu zawiera „regresja:”.

| Data | Zgłoszony błąd | Wymaganie | Test |
| --- | --- | --- | --- |
| 2026-12-24 | Sortowanie sekcji przenosiło zadania bez sekcji na koniec | DND-02, SEC-05 | `e2e/dnd.spec.ts` „DND-02 SEC-05 regresja: przeciąganie sekcji nie rusza zadań bez sekcji…”, `tests/arrange.test.ts` |
| 2026-12-24 | „Cofnij” po odhaczeniu cofało późniejsze przeciągnięcie i zostawiało zadanie wykonane | UNDO-04 | `e2e/trash-undo.spec.ts` – trzy testy „UNDO-04 iPhone: regresja: …” |
| 2026-12-24 | Przeciąganie palcem przerywane w Safari (`pointercancel`) | DND-05 | `e2e/dnd.spec.ts` „DND-05 iPhone: regresja: …pointercancel…” |
| 2026-12-24 | Upuszczenie pod ostatnim zadaniem nic nie robiło | DND-04 | `e2e/dnd.spec.ts` „DND-04 iPhone: regresja: …” |
| 2026-12-24 | Stuknięcie w inne zadanie w trakcie edycji nic nie robiło | TASK-05 | `e2e/tasks.spec.ts` „TASK-05 iPhone: regresja: …” |
| 2026-12-24 | Kilka wierszy z odsłoniętymi akcjami, wiersz w pół przesunięcia | TASK-09, GEN-10 | `e2e/tasks.spec.ts` „TASK-09 iPhone: regresja: …”, `e2e/general.spec.ts` „GEN-10 …” |
| 2026-12-24 | Menu nie zamykało się po stuknięciu obok | GEN-03 | `e2e/general.spec.ts` „GEN-03 iPhone: regresja: …” |
| 2026-12-24 | iOS powiększał stronę przy polach < 16 px | GEN-06 | `e2e/general.spec.ts` „GEN-06 iPhone: regresja: …” |
| 2026-12-24 | Pływający + nie stawiał kursora w polu nowego zadania (iOS) | TASK-02 | sprawdzane w Safari (CI) przez „TASK-02 iPhone: nowe zadanie w miejscu…” |

Kombinacje sprawdzane zawsze po zmianie historii / komunikatów / przeciągania: akcja z komunikatem → inna akcja → „Cofnij”; przeciągnięcie wykonanego zadania; przeciągnięcie przy otwartej edycji, menu albo szczegółach; ⌘Z / ⇧⌘Z po każdej z nich.
