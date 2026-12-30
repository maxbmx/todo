# Serwer Todo

Konto z synchronizacją (`specs/010-sync/`, `specs/014-security/`). Cloudflare Workers, jeden obiekt z SQLite na konto; reguły łączenia zmian są w `src/core/`.

Bez kompletu sekretów i wysyłki e-maili serwer odpowiada 503 na każde żądanie.

```sh
npm ci            # także w katalogu głównym: serwer używa src/core/
npm run check
npm test          # w środowisku Workers, bez konta Cloudflare
```

## Pierwsze uruchomienie (właściciel, raz)

Bazy, adresy, DNS, certyfikaty, Turnstile i wysyłkę e-maili zakłada `scripts/deploy.mjs` po każdej zmianie na `main`, gdy przejdą testy.

1. **Cloudflare → Email → Email Routing → Destination addresses**: dodaj i potwierdź swój adres. W planie Free serwer wysyła tylko na potwierdzone adresy; przed zaproszeniem innych osób potrzebny jest Workers Paid.
2. **Cloudflare → R2**: włącz usługę (kopie zapasowe).
3. **Cloudflare → My Profile → API Tokens → Create Custom Token**, tylko dla jednego konta i domeny `sleziak.com`:

   | Zakres | Uprawnienie |
   | --- | --- |
   | Account | Workers: Admin (w starszym widoku: Workers Scripts: Edit) |
   | Account | D1: Edit |
   | Account | Workers R2 Storage: Edit |
   | Account | Turnstile: Edit |
   | Account | Email Sending: Edit |
   | Account | Account Settings: Read |
   | Zone | Zone: Read |
   | Zone | Workers Routes: Edit |

4. **Klucz główny**: w Terminalu `openssl rand -base64 32`. Zapisz go w menedżerze haseł. Bez niego nie da się odczytać ani bazy, ani kopii.
5. **GitHub → Settings → Environments → New environment `production`**: „Deployment branches” tylko `main`, a w „Environment secrets”: `CLOUDFLARE_API_TOKEN`, `MASTER_KEY`, `OWNER_EMAIL` (adres z punktu 1).
6. **GitHub → Actions → Testy → ostatnie uruchomienie → Re-run all jobs**.

Tokenu ani klucza nie wkleja się w czacie, w zgłoszeniach ani w plikach.

## Obsługa

- **Alarmy** przychodzą na `OWNER_EMAIL`: nieudana kopia, nieudana próba odtworzenia, rozbieżność danych.
- **Dopuszczenie osoby przed betą**: w panelu D1, baza `todo`: `INSERT INTO allowed VALUES ('adres@example.com')`.
- **Odtworzenie konta z kopii**: w tej samej bazie `INSERT INTO restores (user, day) SELECT id, '2027-01-15' FROM users WHERE email = 'adres@example.com'`. Wykona się w ciągu godziny; wynik jest w kolumnie `result`. Urządzenia dosyłają zmiany z ostatnich 7 dni, których w kopii nie ma.
- **Wymiana klucza głównego**: w `MASTER_KEY` wpisz `nowy,stary` i wdróż. Konto przechodzi na nowy klucz przy pierwszym użyciu. Starego jeszcze nie usuwaj: konta, które śpią, nadal go potrzebują (T036).
- **Wycofanie wersji**: samo, gdy po wdrożeniu któryś adres nie odpowiada; ręcznie `npx wrangler rollback`.
