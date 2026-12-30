# Bezpieczeństwo

## Model zagrożeń

Aplikacja czyta i zapisuje pliki Markdown w folderze wskazanym przez użytkownika. W trybie folderu nie ma serwera, kont ani tokenów. Tryb konta (w budowie, `specs/011-account`, `specs/014-security`) opisuje osobna część niżej. Treść plików może pochodzić od kogoś innego (wspólny folder, pobrana notatka), więc traktujemy ją jak obce dane. Najważniejsze ryzyka: wykonanie kodu z treści zadania, dostęp do plików spoza folderu, utrata danych przy równoczesnej pracy w innej aplikacji, podmieniona zależność.

## Zabezpieczenia

| Obszar | Rozwiązanie |
| --- | --- |
| Treść z plików | Svelte wypisuje ją jako tekst. Jedyny wyjątek to podgląd opisu (`src/core/markdown.ts`): najpierw zamienia cały HTML na tekst, potem dodaje tylko stałą listę znaczników. Linki tylko `http(s)` i `mailto`. Sprawdza to test losowy (`tests/security.test.ts`). |
| CSP | `default-src 'self'`, skrypty tylko z własnych plików, `object-src`, `base-uri` i `form-action` wyłączone. Style w atrybutach są dozwolone (`'unsafe-inline'`), bo używa ich Svelte. |
| Sieć | Brak połączeń z serwerami; `connect-src` dopuszcza tylko własny adres i kanał aplikacji na komputer. Strona nie wysyła nagłówka Referer. |
| Pliki, przeglądarka | Dostęp tylko do folderu wskazanego w oknie przeglądarki. Zapamiętany dostęp znika razem z wpisem w „Ostatnio otwierane”. |
| Pliki, aplikacja na komputer | Dostęp tylko do folderu wybranego w oknie systemowym. Uprawnienia Tauri ograniczone do używanych poleceń (`src-tauri/capabilities/`). |
| Dane lokalne | Tylko ustawienia i lista ostatnich folderów. Service worker przechowuje wyłącznie pliki aplikacji. |
| Integralność danych | Przed zapisem i skasowaniem pliku aplikacja porównuje go z ostatnio wczytanym. Gdy zmienił się z zewnątrz, łączy obie wersje, a skasowania nie wykonuje. Brak dostępu do folderu to błąd, nie pusty folder. |
| Zależności i publikacja | Wersje zapisane w plikach blokad, akcje GitHuba przypięte do SHA, zadania CI z najmniejszymi uprawnieniami. Przegląd: `npm audit`, `cargo audit`. |

## Tryb konta

Działa tylko w wersji zbudowanej z adresem serwera. Model zagrożeń: [specs/014-security/threat-model.md](specs/014-security/threat-model.md).

| Obszar | Rozwiązanie |
| --- | --- |
| Logowanie | Bez haseł: klucz dostępu albo kod z e-maila i drugi składnik. Limity prób, Turnstile na stronie logowania. |
| Sesja | Ciasteczko `__Host-`, `HttpOnly`, `SameSite=Strict`, a każde żądanie podpisuje klucz urządzenia, którego nie da się odczytać z przeglądarki. |
| Osobne adresy | Strona główna, logowanie, aplikacja i API; każdy ma własne CSP. |
| Dane | Jedna baza na konto, treść szyfrowana kluczem konta. |

## Znane ograniczenia

- Strona działa pod adresem `maxbmx.github.io`, wspólnym dla wszystkich stron GitHub Pages tego konta. Każda z nich może technicznie odczytać ustawienia aplikacji i zapamiętany dostęp do folderu, dlatego na tym koncie nie należy publikować obcego kodu.
- Aplikacja na komputer zapisuje plik bezpośrednio, więc awaria systemu w trakcie zapisu może go uszkodzić. Przeglądarka zapisuje przez plik tymczasowy.
- `cargo audit` zgłasza cztery nieutrzymywane biblioteki, bez znanych podatności: `bincode`, `zvariant`, `zvariant_derive` i `zbus_names`. Pochodzą z Tauri i nie mają jeszcze następców.
- Kopie zapasowe zapewnia iCloud, Obsidian Sync albo Time Machine, nie aplikacja.

## Zgłaszanie problemów

Prywatnie, przez GitHub: Security → Report a vulnerability. Nie w publicznym zgłoszeniu.
