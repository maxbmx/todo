# Todo

Szybka aplikacja do zadań zapisanych w zwykłych plikach Markdown. Jeden kod działa na iPhonie (w przeglądarce lub jako aplikacja), na Macu i na Windows. Pliki leżą w Twoim repozytorium Git albo w folderze na dysku, więc te same zadania widzisz w Obsidianie, edytorze tekstu i u asystenta AI.

**Wersja webowa:** https://maxbmx.github.io/todo/

## Najważniejsze cechy

- **Twoje pliki, Twój format**: zadania w formacie [Obsidian Tasks](https://publish.obsidian.md/tasks/), jeden plik `.md` = jedna lista, nagłówki `##` = sekcje.
- **Działa offline**: każda zmiana zapisuje się najpierw na urządzeniu, synchronizacja odbywa się w tle.
- **Bez utraty danych**: zmiany z kilku urządzeń są łączone (diff3 rozpoznający zadania); gdy to samo zadanie zmieniono różnie, zostają obie wersje.
- **Wiele źródeł**: GitHub, GitLab (także własny serwer), Gitea / Forgejo / Codeberg, Bitbucket, folder na dysku (Mac/Windows).
- **Widoki**: Inbox, Dziś, Nadchodzące, Kiedykolwiek, Zrobione, listy z sekcjami, tablica (kolumny = sekcje), wyszukiwanie.
- **Klawiatura**: pełna obsługa bez myszy, pomoc pod `?`.
- **Gesty**: przesuń w prawo = wykonane, w lewo = usuń (z potwierdzeniem i cofnięciem), stuknij dwa razy w puste miejsce = nowe zadanie, przytrzymaj i przeciągnij = zmiana kolejności.
- **Interfejs** według Apple Human Interface Guidelines: systemowa typografia, tryb ciemny, cele dotyku 44 pt, subtelne animacje (wyłączane przy „Ogranicz ruch”).

## Instalacja

### iPhone / iPad (bez Maca)

1. Otwórz https://maxbmx.github.io/todo/ w **Safari**.
2. Udostępnij → **Dodaj do ekranu początkowego**.
3. Uruchom Todo z ikony i skonfiguruj źródło (poniżej).

Wersja webowa działa offline. Przypomnienia o godzinie przychodzą, gdy aplikacja jest otwarta.

### Mac i Windows

Instalatory buduje GitHub Actions (zakładka **Actions → Build → Run workflow**, a potem **Releases**). Aplikacja z Maca nie jest podpisana: przy pierwszym uruchomieniu wybierz w Finderze prawy klik → Otwórz.

### iPhone jako aplikacja natywna

Wymaga Maca z Xcode (`npm run tauri ios build`) i konta Apple Developer (TestFlight). Wersja natywna planuje powiadomienia w systemie, więc działają także przy zamkniętej aplikacji.

## Pierwsze uruchomienie

Kreator prowadzi przez 3 kroki, bez wpisywania nazw:

1. **Gdzie są pliki** – GitHub, GitLab, Gitea / Forgejo / Codeberg, Bitbucket albo folder na dysku (Mac/Windows).
2. **Dostęp** – „Zaloguj przez GitHub” (kod do zatwierdzenia na github.com) albo wklejenie tokenu według instrukcji na ekranie.
3. **Repozytorium i folder** – wybór z listy; folder z zadaniami (np. `todo`) jest podpowiadany, można też utworzyć nowy.

Kolejne urządzenia: **Ustawienia → Połącz kolejne urządzenie** pokazuje kod QR i PIN. Na nowym urządzeniu wybierz „Mam kod z innego urządzenia”, zeskanuj kod i wpisz PIN. Dane w kodzie są zaszyfrowane PIN-em i ważne 15 minut.

Gałąź i folder można zmienić w **Ustawienia → Zaawansowane**.

### Tokeny (gdy nie używasz logowania)

| Usługa | Token |
| --- | --- |
| GitHub | fine-grained, tylko to repozytorium, *Contents: Read and write* |
| GitLab | Personal/Project Access Token, zakres `api` |
| Gitea / Forgejo / Codeberg | token aplikacji, *repository: Read and Write* |
| Bitbucket | token dostępu repozytorium (*Repositories: Write*) albo token API konta z e-mailem |

> W przeglądarce własny serwer Gitea/GitLab musi zezwalać na zapytania z innej domeny (CORS). Aplikacja na Mac/Windows łączy się natywnie i tego nie wymaga.

### Włączenie „Zaloguj przez GitHub” (jednorazowo, dla właściciela aplikacji)

Logowanie używa aplikacji GitHub App – token daje dostęp tylko do repozytoriów, na których ją zainstalujesz.

1. GitHub → Settings → Developer settings → **GitHub Apps → New GitHub App**:
   - *GitHub App name*: np. `Todo – Twoje imię`, *Homepage URL*: adres aplikacji,
   - **Enable Device Flow**: zaznacz; *Webhook → Active*: odznacz,
   - *Repository permissions → Contents*: **Read and write** (Metadata: Read – automatycznie),
   - *Where can this app be installed*: Only on this account → **Create**.
2. Na stronie aplikacji: **Optional features → User-to-server token expiration → Opt-out** (bez wygasania tokenów).
3. **Install App** → Only select repositories → repozytorium z zadaniami.
4. Skopiuj **Client ID** i ustaw w repozytorium aplikacji: Settings → Secrets and variables → Actions → **Variables** → `TODO_GITHUB_CLIENT_ID`.
5. Tylko wersja webowa: GitHub nie pozwala logować się bezpośrednio z przeglądarki, więc potrzebny jest mały pośrednik. Utwórz darmowe konto Cloudflare, w folderze `worker/` uzupełnij `CLIENT_ID` w `wrangler.toml` i uruchom `npx wrangler deploy`. Adres workera (np. `https://todo-oauth-proxy.twoje-konto.workers.dev`) ustaw jako zmienną `TODO_OAUTH_PROXY`.
6. Actions → Web (GitHub Pages) → Run workflow. Aplikacja natywna (Mac/Windows/iOS) loguje się bez pośrednika.

Bez tych kroków kreator działa z tokenem.

## Format plików

```markdown
# Praca

- [ ] Zadanie bez sekcji

## Sprzedaż
- [ ] Oferta dla klienta ⏫ 📅 2026-12-20
- [ ] Telefon ⏰ 09:30 ⏳ 2026-12-18
  - [ ] Podzadanie
- [x] Umowa wysłana ✅ 2026-12-16
```

| Zapis | Znaczenie |
| --- | --- |
| `- [ ]` / `- [x]` / `- [-]` / `- [/]` | do zrobienia / zrobione / anulowane / w toku |
| `⏳ RRRR-MM-DD` | kiedy się tym zająć |
| `📅 RRRR-MM-DD` | termin |
| `🛫 RRRR-MM-DD` | nie pokazuj przed |
| `⏰ GG:MM` | przypomnienie w dniu `⏳` (lub `📅`) |
| `🔺 ⏫ 🔼 🔽 ⏬` | priorytet |
| `🔁 every week` | powtarzanie (`every [N] day/week/month/year`, `every weekday`) |
| `## Nazwa` | sekcja listy (kolumna na tablicy) |

Aplikacja zachowuje to, czego nie zmienia: znaczniki list (`*`, `+`, `1.`), nieznane statusy, identyfikatory bloków (`^abc`), końce linii (CRLF/LF), notatki i inne linie pliku. Zadania w blokach kodu są pomijane.

## Szybkie dodawanie

`Zadzwonić do klienta jutro 9:30 !2 +praca`

| Wpis | Wynik |
| --- | --- |
| `dziś`, `jutro`, `pojutrze`, `pn`…`nd`, `piątek`, `20.12`, `2026-12-20` | kiedy (`⏳`) |
| `do piątku`, `do jutra`, `do 20.12` | termin (`📅`) |
| `9:30`, `o 9` | przypomnienie (bez daty: dziś albo jutro) |
| `!1` `!2` `!3` `!4` | priorytet: pilny, wysoki, średni, niski |
| `codziennie`, `w dni robocze`, `co tydzień`, `co 2 tygodnie`, `co miesiąc`, `co rok` | powtarzanie |
| `+nazwa` | lista `nazwa.md` (tworzona, jeśli nie istnieje) |

## Skróty klawiszowe (Mac/Windows)

Pełna lista w aplikacji: **?** (Shift + /).

| Skrót | Akcja |
| --- | --- |
| `⌘⇧Space` / `Ctrl+Shift+Space` | szybkie dodawanie z dowolnego miejsca systemu (aplikacja) |
| `N`, `⌘N`, podwójne kliknięcie | nowe zadanie |
| `↑` `↓` (`K` `J`), `Home`, `End` | wybór zadania |
| `Enter`, `E` | edycja |
| `Spacja`, `X`, `⌘K` | wykonane / przywróć |
| `Delete`, `⌫` | usuń (z potwierdzeniem) |
| `⌘↑` `⌘↓` | przesuń zadanie wyżej / niżej |
| `T`, `⇧T`, `S` | na dziś / na jutro / bez daty |
| `1`–`4`, `0` | priorytet pilny…niski / brak |
| `/`, `⌘F` | szukaj |
| `⌘Z` | cofnij usunięcie |
| `⌘1`…`⌘5` | Inbox, Dziś, Nadchodzące, Kiedykolwiek, Zrobione |
| `⌘,` | ustawienia |
| `Esc` | odznacz / zamknij |

Na Windows zamiast `⌘` używaj `Ctrl`. W polu nowego zadania strzałka `↓` przy pustym polu przechodzi do listy. Wklejenie kilku linii tworzy kilka zadań.

Podwójne kliknięcie w nazwę listy lub sekcji zmienia nazwę. Pusta nazwa sekcji usuwa sekcję (zadania zostają).

## Jak działa synchronizacja

```
urządzenie                                   źródło (Git / folder)
┌────────────────────────────┐               ┌─────────────────────┐
│ interfejs                  │   co 60 s,    │ todo/inbox.md       │
│ kopia lokalna plików       │ ◄──────────►  │ todo/praca.md …     │
│ (zmiany zapisane od razu)  │   po zmianie, │                     │
│ kolejka niewysłanych zmian │   po powrocie │                     │
└────────────────────────────┘   do aplikacji└─────────────────────┘
```

1. Lista plików folderu (GitHub: przez ETag – odpowiedź „bez zmian” nie zużywa limitu).
2. Plik bez lokalnych zmian → pobierz nowszą wersję.
3. Plik ze zmianami → scal z wersją zdalną względem ostatniej wspólnej wersji i zapisz jednym commitem `todo: <plik>`.
4. Zapis z kontrolą wersji: gdy ktoś zmienił plik w międzyczasie, synchronizacja ponawia scalanie.
5. Brak sieci, limit zapytań, błąd serwera → zmiany czekają i wysyłają się później.

## Rozwój

Wymagania: Node 22+, Rust (dla aplikacji natywnych).

```bash
npm install
npm run dev            # wersja webowa na http://localhost:1420
npm test               # testy jednostkowe (Vitest)
npm run check          # TypeScript + Svelte
npm run e2e            # testy aplikacji w przeglądarkach (Playwright)
npm run tauri dev      # aplikacja desktopowa
npm run tauri build    # instalator dla bieżącego systemu
npm run tauri ios dev  # iPhone (na Macu z Xcode)
```

Testy aplikacji uruchamiają się na GitHubie przy każdej zmianie: Safari (WebKit) na iPhonie, Chrome na desktopie i telefonie.

### Struktura

```
src/core/       format zadań, sekcje, daty, powtarzanie, widoki, szybkie dodawanie, scalanie
src/sync/       silnik synchronizacji offline-first i źródła (providers/)
src/platform/   magazyn lokalny, powiadomienia, skrót globalny, wykrywanie platformy
src/ui/         komponenty Svelte, gesty, style (tokeny Apple HIG)
src-tauri/      powłoka natywna (Mac, Windows, iOS) i uprawnienia
tests/          testy jednostkowe
e2e/            testy aplikacji z atrapą serwera
```

## Bezpieczeństwo

Zobacz [SECURITY.md](SECURITY.md).

## Ograniczenia

- Przypomnienia w wersji webowej i na Mac/Windows przychodzą, gdy aplikacja działa (na Mac/Windows także zminimalizowana). Na iPhonie w aplikacji natywnej są planowane w systemie.
- Bitbucket nie udostępnia wersji pojedynczych plików, więc aplikacja porównuje treść; przy wielu dużych plikach synchronizacja jest wolniejsza niż w innych usługach.
- Folder na dysku jest dostępny w aplikacji na Mac/Windows (przeglądarka nie ma stałego dostępu do plików).
- Obsługiwany podzbiór reguł powtarzania: `every [N] day/week/month/year`, `every weekday`. Inne reguły zostają w pliku bez zmian.
