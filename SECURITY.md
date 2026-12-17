# Bezpieczeństwo

## Model zagrożeń

Aplikacja przechowuje token dostępu do repozytorium z zadaniami i wyświetla treść plików, które mogą pochodzić od innych osób (np. wspólne repozytorium). Najważniejsze ryzyka: wyciek tokenu, wykonanie złośliwego kodu z treści zadań (XSS), wysłanie danych pod niezamierzony adres, utrata danych przy synchronizacji.

## Zabezpieczenia

| Obszar | Rozwiązanie |
| --- | --- |
| Token | Zapisany tylko na urządzeniu (piaskownica aplikacji / pamięć przeglądarki dla tej domeny). Wysyłany wyłącznie do skonfigurowanego serwera w nagłówku `Authorization`, nigdy w adresie URL. Zalecany token o minimalnych uprawnieniach: jedno repozytorium, tylko zawartość. |
| Logowanie GitHub | Device Flow aplikacji GitHub App: token tylko do repozytoriów z zainstalowaną aplikacją i tylko z uprawnieniem *Contents*. Pośrednik dla wersji webowej (`worker/oauth-proxy.js`) przekazuje wyłącznie dwa zapytania logowania, tylko dla jednego `client_id` i tylko z adresu aplikacji; niczego nie zapisuje. |
| Przeniesienie na inne urządzenie | Ustawienia z tokenem szyfrowane PIN-em (PBKDF2-SHA256, 600 000 iteracji, AES-GCM), ważne 15 minut. Dane są we fragmencie adresu (`#`), więc nie trafiają na żaden serwer; PIN widać tylko na ekranie źródłowym. Kod QR generowany lokalnie. |
| Adresy serwerów | Wymagane `https://` (wyjątek: `localhost` do testów). |
| XSS | Treść zadań renderowana jako tekst (Svelte escapuje). Linki tylko `http(s)`, otwierane z `rel="noopener noreferrer"`. Brak `innerHTML` dla danych użytkownika (jedyne `{@html}` to stałe ikony SVG z kodu). |
| CSP | `default-src 'self'`, `script-src 'self'` (bez skryptów inline), `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`; połączenia tylko przez `https:`. |
| Referer | `no-referrer` – adres aplikacji nie wycieka do otwieranych linków. |
| Aplikacja natywna | Uprawnienia Tauri ograniczone do potrzebnych poleceń; dostęp do dysku tylko do folderu wybranego przez użytkownika w oknie dialogowym; HTTP tylko `https://` (+ localhost). |
| Integralność danych | Zapis z kontrolą wersji (sha/blob/commit) – brak nadpisania cudzych zmian; scalanie diff3 nigdy nie usuwa linii z żadnej ze stron; nieznane elementy pliku są zachowywane. |
| Odporność | Uszkodzone dane lokalne nie blokują startu; błędy sieci i limity serwera są ponawiane. |
| Zależności | Niewielka liczba bibliotek (Svelte, node-diff3 – MIT, wtyczki Tauri). `npm audit` w ramach przeglądów. |

## Świadome kompromisy

- W wersji webowej token leży w `localStorage` domeny aplikacji. Ochroną jest brak XSS i CSP. W aplikacji natywnej planowane jest przeniesienie tokenu do Pęku kluczy / Menedżera poświadczeń.
- 6-cyfrowy PIN chroni kod QR przed przypadkowym podejrzeniem, nie przed długim atakiem offline na skopiowany kod – dlatego kod wygasa po 15 minutach i nie powinien być nigdzie publikowany.
- Repozytorium aplikacji jest publiczne (GitHub Pages). Kod nie zawiera sekretów ani danych osobowych; zadania znajdują się w osobnym, prywatnym repozytorium użytkownika.

## Zgłaszanie problemów

Problemy bezpieczeństwa zgłaszaj prywatnie właścicielowi repozytorium (GitHub → Security → Report a vulnerability), nie w publicznym zgłoszeniu.
