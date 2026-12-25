# Testy – Przeciąganie

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| DND-01 | `e2e/dnd.spec.ts`: DND-01: przeciąganie karty między kolumnami<br>`e2e/dnd.spec.ts`: DND-01 iPhone: lista: przytrzymanie i przeciągnięcie zmienia kolejność zadań<br>`e2e/dnd.spec.ts`: DND-01 iPhone: lista: palcem przytrzymanie podnosi zadanie, potem przeciąganie<br>`e2e/lists.spec.ts`: LIST-06 DND-01 SEC-05 iPhone: tablica: przełączenie, dodanie w kolumnie, przeciągnięcie karty<br>`e2e/nesting.spec.ts`: DND-11 DND-01: karta z prawej kolumny puszczona niedokładnie zostaje zadaniem; podzadanie trafia pod zadanie w innej kolumnie |
| DND-02 | `e2e/dnd.spec.ts`: DND-02 SEC-04: tablica: kolumnę przenosi się za nagłówek<br>`e2e/dnd.spec.ts`: DND-02 SEC-05 regresja: przeciąganie sekcji nie rusza zadań bez sekcji (w trakcie i po upuszczeniu)<br>`e2e/sections.spec.ts`: SEC-06 DND-02 regresja: Inbox, tablica: dodanie zadania nie przestawia sekcji, pustą da się przenieść<br>`tests/arrange.test.ts`: DND-02 arrangeBy – kolejność w trakcie przeciągania (regresja) |
| DND-03 | `e2e/lists.spec.ts`: LIST-03 DND-03 LIST-07: lista: zmiana nazwy w miejscu i kolejność przeciąganiem |
| DND-04 | `e2e/dnd.spec.ts`: DND-04 iPhone: regresja: lista: upuszczenie pod ostatnim zadaniem przenosi na koniec |
| DND-05 | `e2e/dnd.spec.ts`: DND-05 iPhone: regresja: lista: przeciąganie palcem przetrwa pointercancel (jak w iOS Safari) |
| DND-06 | `e2e/dnd.spec.ts`: DND-06 TASK-10 iPhone: dźwięki: oderwanie i odłożenie przy sortowaniu, dźwięk wykonania<br>`tests/sound.test.ts`: DND-06 TASK-10 dźwięki |
| DND-07 | `tests/motion.test.ts`: DND-07 GEN-14 regresja: czas ruchu z CSS niezależnie od zapisu |
| DND-08 | `e2e/dnd.spec.ts`: DND-08: Esc w trakcie przeciągania przywraca kolejność<br>`e2e/dnd.spec.ts`: DND-09 DND-08 regresja: uniesionej sekcji nic nie przycina, Esc przywraca (<br>`e2e/dnd.spec.ts`: DND-08 regresja: Esc w trakcie przeciągania listy przywraca kolejność i nie otwiera listy<br>`e2e/multi.spec.ts`: DND-13 DND-08: Esc nic nie zmienia, zadanie spoza grupy jedzie samo |
| DND-10 | `e2e/dnd.spec.ts`: DND-10: tablica: upuszczenie karty na kosz usuwa, Cofnij przywraca na miejsce, Esc nic nie zmienia<br>`e2e/dnd.spec.ts`: DND-10: karta podniesiona i puszczona w miejscu, w którym pojawia się kosz, zostaje<br>`e2e/dnd.spec.ts`: DND-10: karta nad koszem nie przewija widoku; kosza nie ma na liście ani przy przeciąganiu sekcji<br>`e2e/multi.spec.ts`: DND-13 DND-10: tablica – do pustej kolumny i na kosz<br>`e2e/review.spec.ts`: DND-10 UNDO-01 regresja: skróty nie działają w trakcie przeciągania<br>`e2e/subtasks.spec.ts`: DND-11 DND-10: tablica: podzadanie upuszczone na kosz |
| DND-11 | `e2e/nesting.spec.ts`: DND-11 DND-13: kilka zaznaczonych staje się podzadaniami razem<br>`e2e/nesting.spec.ts`: DND-11: podzadanie na listę w pasku bocznym staje się tam zadaniem<br>`e2e/nesting.spec.ts`: DND-11 DND-01: karta z prawej kolumny puszczona niedokładnie zostaje zadaniem; podzadanie trafia pod zadanie w innej kolumnie<br>`e2e/subtasks.spec.ts`: DND-11: podzadanie zmienia kolejność w swoim zadaniu, zadanie jedzie z podzadaniami (<br>`e2e/subtasks.spec.ts`: DND-11 DND-10: tablica: podzadanie upuszczone na kosz<br>`tests/nesting.test.ts`: DND-11 zadanie staje się podzadaniem |
| DND-12 | `e2e/dnd.spec.ts`: DND-12 SEC-07: Mac: sekcja upuszczona na listę w pasku bocznym przenosi się cała ( |
| DND-13 | `e2e/multi.spec.ts`: DND-13: przeciągnięcie jednego z zaznaczonych przenosi wszystkie do sekcji<br>`e2e/multi.spec.ts`: DND-13: na inną listę w pasku bocznym – oba pliki w jednym ⌘Z<br>`e2e/multi.spec.ts`: DND-13 DND-10: tablica – do pustej kolumny i na kosz<br>`e2e/multi.spec.ts`: DND-13 DND-08: Esc nic nie zmienia, zadanie spoza grupy jedzie samo<br>`e2e/multi.spec.ts`: DND-13 regresja: nieudany zapis na inną listę nie gubi zadań<br>`e2e/nesting.spec.ts`: DND-11 DND-13: kilka zaznaczonych staje się podzadaniami razem<br>`tests/multi.test.ts`: DND-13 przenoszenie kilku zadań |
| DND-09 | `e2e/dnd.spec.ts`: DND-09 DND-08 regresja: uniesionej sekcji nic nie przycina, Esc przywraca (<br>`e2e/dnd.spec.ts`: DND-09: przeciągane zadanie, sekcja, kolumna i lista są lekko przezroczyste |
<!-- coverage:end -->

## Bez testu automatycznego

- DND-07: animacja – sprawdzana na zrzutach i nagraniach; test sprawdza tylko wynik upuszczenia.
