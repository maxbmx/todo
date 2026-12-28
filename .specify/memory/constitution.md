# Todo – konstytucja projektu

Zasady, które obowiązują każdą zmianę w tym repozytorium, niezależnie od tego, kto ją robi: człowiek czy agent AI.

## Zasady

### I. Markdown jest źródłem prawdy

Dane użytkownika to zwykłe pliki `.md` w wybranym folderze (np. folder `todo` w vaultcie Obsidiana).
Bez konta zadania są tylko w tym folderze. Z kontem te same pliki są też na serwerze Todo i w pamięci zalogowanych urządzeń; użytkownik może je w każdej chwili pobrać. Serwer może trzymać obok plików dane pomocnicze (wersje, numery zadań), ale treść zadania zawsze da się odczytać z samego pliku.
Pliki są czytelne i edytowalne w każdym edytorze.
Aplikacja zachowuje fragmenty, których nie rozumie (frontmatter, daty, tagi, komentarze), i nie nadpisuje pliku, którego nie odczytała.

### II. Brak cichej utraty danych

Niedostępny folder nie jest pustym folderem. Błąd zapisu jest widoczny (pasek z „Spróbuj ponownie”, znak ⚠ przy zadaniu), a zmiany czekają w aplikacji.
Usuwanie trafia najpierw do „Ostatnio usuniętych” i wymaga potwierdzenia przy operacjach nieodwracalnych.

### III. Prostota (MVP)

Zadanie ma tytuł, opis w Markdown, status i podzadania jednego poziomu (decyzja właściciela produktu, 2026-12-25). Bez dat, przypomnień, priorytetów, tagów i list inteligentnych w interfejsie.
Każda nowa funkcja wymaga wpisu w specyfikacji i uzasadnienia; „przy okazji” nie dodajemy niczego.

### IV. Jeden interfejs, wiele platform

Jedna baza kodu (Tauri 2 + Svelte 5) dla Maca, Windows, iPhone'a i przeglądarki.
Każda zmiana obowiązuje na komputerze i na iPhonie; różnice wynikają tylko ze sposobu obsługi (mysz, klawiatura, dotyk).
Wygląd i zachowanie według własnego systemu projektowego (`specs/001-general/design/`). Apple Human Interface Guidelines są punktem odniesienia, nie obowiązkiem: gdzie się od nich odchodzimy, decyzja jest zapisana w specyfikacji. Wszystkie kolory, grubości, zaokrąglenia i czasy pochodzą z tokenów (`src/ui/styles.css`), w jasnym i ciemnym motywie.

### V. Spec-driven

Kolejność pracy: specyfikacja → plan → zadania → wdrożenie → analiza zgodności.
Dokumenty żyją w `specs/<NNN-obszar>/` (mapa: `specs/README.md`); wymagania mają stałe ID, a testy noszą ID wymagań, które sprawdzają. Kod, który przeczy specyfikacji, jest błędem, albo specyfikację trzeba najpierw zmienić.
Kroki Spec Kit są dostępne jako umiejętności agenta w `.agents/skills/` (format niezależny od narzędzia).

### VI. Testy przed wydaniem

Każda zmiana zachowania ma test: jednostkowy (Vitest, `tests/`) dla rdzenia, e2e (Playwright, `e2e/`) dla interfejsu na Macu i iPhonie.
Na `main` trafia tylko kod, dla którego przechodzą `npm test`, `npx svelte-check` i e2e. CI uruchamia testy także w Safari na iPhonie.

### VII. Prywatność i bezpieczeństwo

Aplikacja ma dostęp tylko do wybranego folderu. Bez konta nie wysyła treści zadań do żadnej usługi. Z kontem wysyła je wyłącznie na serwer Todo, a narzędziom, które użytkownik sam podłączył, serwer daje tylko to, na co użytkownik pozwolił.
Konto jest zawsze opcjonalne: tryb bez konta działa w pełni i bez połączeń z siecią.
W repozytorium nie ma sekretów, danych prywatnych ani nazw aplikacji użytych jako wzorce.

### VIII. Zgodność ze stylami, bez wyjątków

Interfejs korzysta wyłącznie z założonych stylów: kontraktu stanów i tokenów. Wyjątek (własny kolor, cień, odstęp, animacja albo inny wygląd tego samego elementu w innym miejscu) wolno wprowadzić tylko na wyraźne polecenie właściciela produktu i wtedy zapisuje się go w specyfikacji. Zgodność ze stylami jest częścią Definition of Done (`AGENTS.md`).

## Ograniczenia techniczne

- Rdzeń (`src/core/`) bez zależności od interfejsu; parser i łączenie zmian mają testy jednostkowe.
- HTML w opisach nie jest wykonywany; linki otwierają się poza aplikacją; brak pobierania zdalnych zasobów.
- Usługa działa bez stałej obsługi: kopie zapasowe, próby ich odtworzenia, wycofanie nieudanego wdrożenia i alarmy są automatyczne (`specs/014-security/spec.md`).
- Ruch respektuje „Ogranicz ruch” systemu.

## Zarządzanie

Konstytucja ma pierwszeństwo przed innymi dokumentami. Zmiana zasady wymaga zgody właściciela produktu, nowej wersji i daty poniżej.

**Wersja**: 2.0.0 | **Przyjęta**: 2026-12-23 | **Ostatnia zmiana**: 2026-12-28 (zasady I i VII: opcjonalne konto z serwerem)
