# Plan: konto, synchronizacja i folder na Macu

**Data**: 2026-12-28 · **Specyfikacja**: [spec.md](./spec.md), [011-account](../011-account/spec.md), [014-security](../014-security/spec.md) · **Zakres**: etapy 0–2

## Podsumowanie

Nowy tryb obok „komputer”, „przeglądarka” i „demo”: konto. Aplikacja pracuje na kopii w urządzeniu i wysyła czynności na serwer, który zapisuje te same pliki `.md`. Na Macu osobna warstwa łączy folder z kontem.

## Technologia

| Część | Wybór |
| --- | --- |
| Serwer | TypeScript, Cloudflare Workers; jeden Durable Object z SQLite na konto; WebSocket z hibernacją |
| Konta i sesje | D1; SimpleWebAuthn (klucze dostępu) i otpauth (kody z aplikacji) |
| Kopie zapasowe | R2, zaszyfrowane |
| Wspólny kod | `src/core/` używany przez aplikację i serwer, bez zależności od interfejsu |
| Pamięć urządzenia | IndexedDB; na Macu dane aplikacji Tauri |
| Testy serwera | Vitest w środowisku Workers, lokalnie i w CI, bez konta Cloudflare |

Wersje bibliotek zapisujemy w pliku blokad przy instalacji. Przed użyciem sprawdzamy ich aktualną dokumentację.

## Zgodność z konstytucją 2.0.0

| Zasada | Jak jest spełniona |
| --- | --- |
| I. Markdown | Serwer trzyma pliki bajt w bajt; numery zadań są obok i da się je odtworzyć |
| II. Brak utraty danych | Najpierw zapis trwały, potem wysyłka; historia 90 dni; SYNC-21 do SYNC-24 |
| III. Prostota | Bez udostępniania, CRDT i szyfrowania end-to-end w tym zakresie |
| IV. Jeden interfejs | Te same ekrany; dochodzą logowanie, stan synchronizacji i ustawienia konta |
| VI. Testy | Test losowy synchronizacji, testy serwera, e2e na dwóch urządzeniach naraz |
| VII. Prywatność | Bez konta zero połączeń, sprawdzane testem |
| VIII. Style | Nowe ekrany najpierw w `specs/001-general/design/ui/`, za zgodą właściciela |

## Układ repozytorium

```text
src/core/        obecny rdzeń + czynności i porównanie plików (bez interfejsu i sieci)
src/sync/        kolejka, kopia lokalna, rozmowa z serwerem, łączenie folderu
src/vault/       obecne tryby + tryb konta
server/          Worker, baza konta, logowanie, testy serwera
site/            strona główna (013-site, po etapie 2)
```

## Kolejność i bramki

| Etap | Wynik | Bramka |
| --- | --- | --- |
| 0 | Zatwierdzona specyfikacja, model zagrożeń, wyniki prób A i B | Wyniki wpisane w [research.md](./research.md) |
| 1a | Czynności i test losowy w `src/core/`, bez serwera i interfejsu | 10 000 przebiegów bez straty i duplikatu |
| 1b | Serwer, logowanie, tryb konta w przeglądarce, tylko lista testowa | Scenariusze 1–3 i 6, wymagania etapu 1 z testami |
| 2 | Folder na Macu, import prawdziwych list | Scenariusze 4, 5 i 7, tydzień bez duplikatów i strat |

Etap 1a jest pierwszy, bo od niego zależy reszta, a sprawdzić go można w całości na komputerze.

## Największe ryzyka

- **Zamiana akcji na czynności.** Aplikacja ma dużo rodzajów zmian (przeciąganie, wiele zadań naraz, sekcje, cofanie). Test: każda akcja z istniejących testów daje czynności, które na serwerze tworzą plik identyczny co do bajtu.
- **⌘Z przy zmianach z innych urządzeń.** Dziś cofanie przywraca całe pliki. Z kontem musi wysłać czynności odwrotne (SYNC-16).
- **Uśpiony Mac i niepobrane pliki iCloud.** Próby A i B przed etapem 2.
- **Praca w tle w Tauri.** Zależnie od próby A część synchronizacji przechodzi do Rusta.

## Po wdrożeniu

`plan.md` i `tasks.md` usuwamy (AGENTS.md). README i SECURITY.md zmieniają się w tej samej zmianie, w której użytkownik dostaje tryb konta.
