# Serwer Todo

Konto z synchronizacją (`specs/010-sync/`, `specs/014-security/`). Cloudflare Workers, jeden obiekt z SQLite na konto; reguły łączenia zmian są w `src/core/`.

W budowie (etap 1b): nie ma jeszcze stron logowania ani dostawcy e-maili. Bez kompletu sekretów i wysyłki e-maili serwer odpowiada 503 na każde żądanie.

```sh
npm ci            # także w katalogu głównym: serwer używa src/core/
npm run check
npm test          # w środowisku Workers, bez konta Cloudflare
```
