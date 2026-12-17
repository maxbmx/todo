# Bezpieczeństwo

## Model zagrożeń

Aplikacja czyta i zapisuje pliki Markdown w folderze wskazanym przez użytkownika (vault). Nie łączy się z żadnym serwerem, nie ma kont ani tokenów. Najważniejsze ryzyka: dostęp do plików spoza vaulta, wykonanie złośliwego kodu z treści zadań (XSS), utrata danych przy jednoczesnej zmianie pliku w innej aplikacji.

## Zabezpieczenia

| Obszar | Rozwiązanie |
| --- | --- |
| Dostęp do plików | Aplikacja natywna (Tauri) ma dostęp tylko do folderu wybranego w systemowym oknie dialogowym; uprawnienie jest zapamiętywane (persisted scope). Wersja webowa – tylko do folderu wskazanego w oknie przeglądarki (File System Access API). |
| Sieć | Brak połączeń sieciowych. CSP: `connect-src 'self'` (+ kanał IPC Tauri). Wtyczka HTTP usunięta z aplikacji natywnej. |
| Dane w aplikacji | Lokalnie zapisywane są tylko ustawienia (folder z listami, godzina skrótu, ukryte listy, ostatnie vaulty). Treść zadań zostaje w plikach vaulta. |
| XSS | Treść zadań renderowana jako tekst (Svelte escapuje). Brak `innerHTML` dla danych użytkownika. |
| CSP | `default-src 'self'`, `script-src 'self'` (bez skryptów inline), `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`. |
| Referer | `no-referrer`. |
| Uprawnienia Tauri | Tylko potrzebne polecenia: odczyt/zapis/obserwowanie plików, okno wyboru folderu, powiadomienia, skrót globalny. |
| Integralność danych | Przed zapisem aplikacja porównuje plik na dysku z ostatnio wczytanym; gdy zmienił się z zewnątrz (Obsidian, iCloud), łączy obie wersje (diff3, nic nie jest usuwane). Zapisy idą po kolei. Nieznane elementy pliku są zachowywane. Każdą zmianę można cofnąć (⌘Z). |
| Odporność | Uszkodzone ustawienia lokalne nie blokują startu; brak dostępu do folderu pokazuje komunikat i prośbę o ponowny wybór. |
| Zależności | Niewielka liczba bibliotek (Svelte, node-diff3 – MIT, wtyczki Tauri). `npm audit` w ramach przeglądów. |

## Świadome kompromisy

- Usunięcie listy usuwa jej plik z vaulta (można cofnąć ⌘Z w tej samej sesji). Kopie zapasowe zapewnia iCloud/Obsidian Sync/Time Machine.
- Repozytorium aplikacji jest publiczne (GitHub Pages). Kod nie zawiera sekretów ani danych osobowych.

## Zgłaszanie problemów

Problemy bezpieczeństwa zgłaszaj prywatnie właścicielowi repozytorium (GitHub → Security → Report a vulnerability), nie w publicznym zgłoszeniu.
