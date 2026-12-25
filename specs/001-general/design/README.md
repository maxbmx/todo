# System projektowy – od czego zacząć

Jedno wejście do wyglądu i zachowania aplikacji. Kod i te dokumenty mówią to samo; pilnuje tego test `tests/tokens.test.ts`.

| Pytanie | Dokument |
| --- | --- |
| Jaki kolor, odstęp, rozmiar, warstwa, czas? | [tokens.md](./tokens.md) – jedyne źródło wartości |
| Jaki komponent i jak się zachowuje? | [components.md](./components.md) – każdy plik z `src/ui` |
| Jak wygląda zadanie w danym stanie? | [states.md](./states.md) – S-01–S-11, kursory |
| Jak wygląda cały ekran? | [ui/](./ui/README.md) – widok po widoku |
| Czym różni się iPhone od Maca? | [platforms.md](./platforms.md) |
| Co ustaliliśmy i kiedy? | [consistency.md](./consistency.md) – decyzje i rejestr ustaleń |

## Zasady

1. Najpierw istniejący komponent, potem istniejący token. Kopia komponentu to błąd.
2. Ten sam element wygląda i działa tak samo na liście, tablicy, Macu i iPhonie (GEN-03).
3. Bez efektów spoza specyfikacji (GEN-01). Nowy efekt wymaga zgody właściciela produktu i wpisu w rejestrze ustaleń.
4. Styl komponentu nie zależy od miejsca, w którym stoi: menu, okna i komunikaty ustawiają własny krój i leżą na własnej warstwie.

## Jak dodać…

- **token**: wiersz w tabeli `tokens.md` + zmienna w `src/ui/styles.css` (jasny i oba ciemne bloki, jeśli się różni) w jednym commicie; test porówna obie listy.
- **wartość do skali** (tekst, odstęp, zaokrąglenie): dopisz ją w `tokens.md` z powodem w rejestrze ustaleń; inaczej test nie przejdzie.
- **komponent**: plik w `src/ui`, wiersz w `components.md` (wygląd, stany, dostępność), użycie w opisie widoku w `ui/`.
- **widok**: plik w `ui/` według [szablonu](./ui/_template.md) i wiersz w [spisie](./ui/README.md).
- **zmianę wyglądu**: najpierw dokument, potem kod, na końcu zrzuty Mac i iPhone w obu motywach.
