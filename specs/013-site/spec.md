# 013 – Strona główna i języki

**Status**: Zatwierdzone do wdrożenia (2026-12-28), jeszcze niewdrożone · Rusza po etapie 2, obok etapu 3

## Decyzje właściciela produktu (2026-12-27 i 2026-12-28)

- Astro, kilka podstron, ten sam styl co aplikacja, polski i angielski od początku.
- Nazwa produktu na razie robocza: Todo.

## Wymagania

- **SITE-01** (planowane, etap 3) Strona jest statyczna, zbudowana w Astro, pod innym adresem niż aplikacja i logowanie (SAFE-04). JavaScript tylko w demo, menu, przełączniku motywu i formularzu; bez niego treść jest w całości czytelna.
- **SITE-02** (planowane, etap 3) Na start: Główna, Bezpieczeństwo i prywatność, Pomoc.
- **SITE-03** (planowane, etap 4) Na betę: Funkcje, Dla agentów AI, Todo i Obsidian, Cennik, Kontakt, Pobierz, Nowości, Status, Regulamin, Polityka prywatności.
- **SITE-04** (planowane, etap 3) Sekcje strony głównej, w kolejności: hasło z widokiem aplikacji i „Wypróbuj bez konta”; działające demo; ta sama lista w Todo i w Markdown; trzy kroki; urządzenia i offline; agenci AI; bezpieczeństwo; porównanie bez konta i z kontem; rekomendacje; pytania; zakończenie.
- **SITE-05** (planowane, etap 3) Rekomendacje są tylko prawdziwe, za zgodą autora. Dopóki ich nie ma, sekcji nie widać.
- **SITE-06** (planowane, etap 3) Kolory, skala, zaokrąglenia i motywy pochodzą z tych samych tokenów co aplikacja; test pilnuje zgodności. Tokeny strony są osobną grupą (tabela niżej).
- **SITE-07** (planowane, etap 3) Obowiązuje GEN-01: bez gradientów, poświat i animacji przy przewijaniu. Makietę i komponenty zatwierdza właściciel przed kodem.
- **SITE-08** (planowane, etap 3) Strona i aplikacja są po polsku i angielsku. Wszystkie teksty są w plikach językowych; brakujące tłumaczenie to błąd testu.
- **SITE-09** (planowane, etap 3) Strona: polski pod `/`, angielski pod `/en/`, z wzajemnymi oznaczeniami wersji dla wyszukiwarek. Aplikacja: język jak w systemie, z możliwością zmiany w Ustawieniach.
- **SITE-10** (planowane, etap 3) WCAG 2.2 AA: kontrast, klawiatura, widoczny fokus, nagłówki, „Ogranicz ruch”; sprawdzane automatycznie na każdej podstronie w obu motywach.
- **SITE-11** (planowane, etap 3) Największy element strony głównej na telefonie z LTE jest widoczny do 1,5 s.
- **SITE-12** (planowane, etap 3) Bez śledzenia, zewnętrznych skryptów i czcionek. Dzięki temu strona nie potrzebuje okna zgody na pliki cookie.

## Tokeny strony – propozycja do akceptacji

| Token | Wartość | Po co |
| --- | --- | --- |
| Duże nagłówki | 40 i 56 px | Największy tekst aplikacji ma 32 px |
| Odstęp między sekcjami | 80 px na telefonie, 120 px na komputerze | Rytm długiej strony |
| Szerokość treści | 1120 px | Aplikacja ma tylko `list-w` (720 px) |
| Kolor linku, jasny motyw | #0066cc | `accent` na białym ma kontrast około 4,0:1, a mały tekst wymaga 4,5:1 |

## Komponenty – propozycja do akceptacji

| Grupa | Komponenty |
| --- | --- |
| Układ | nagłówek z menu, stopka, sekcja, przełącznik języka i motywu |
| Treść | hasło z widokiem aplikacji, wiersz funkcji, trzy kroki, plik i lista obok siebie, porównanie, rekomendacja, pytania i odpowiedzi |
| Działanie | duży przycisk główny i drugorzędny, link ze strzałką, formularz kontaktowy, zapis na listę oczekujących |
| Pomoc | menu boczne, artykuł, blok kodu, uwaga, wpis w Nowościach |
| Cennik | karta planu, tabela funkcji |
