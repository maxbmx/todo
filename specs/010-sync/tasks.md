# Zadania: etapy 0–2

**Źródło**: [plan.md](./plan.md) · `[P]` = można robić równolegle · Każde zadanie kończy się testami z ID wymagań i zdjęciem oznaczenia „planowane” z wdrożonych wymagań.

## Etap 0 – podstawy

- [x] T001 Konstytucja 2.0.0: opcjonalne konto z serwerem
- [x] T002 Specyfikacje 010–014 i oznaczenie „planowane” w `scripts/coverage-lib.mjs`
- [x] T003 Model zagrożeń: `specs/014-security/threat-model.md`
- [x] T004 Właściciel zatwierdził specyfikacje i wartości (lista na końcu)
- [ ] T005 [P] Próba A na Macu: próbna wersja, noc pracy, wynik w `specs/010-sync/research.md`
- [ ] T006 [P] Próba B na Macu: niepobrany plik i kopia konfliktowa iCloud, wynik w `specs/010-sync/research.md`
- [x] T007 Domena `todo.sleziak.com` (ACC-19, adresy według SAFE-04) i konto Cloudflare z 2FA (właściciel, potwierdzone 2026-12-29). Klucz sprzętowy (SAFE-18) sprawdzamy przed pierwszym prawdziwym kontem
- [x] T008 Licencja repozytorium: FSL-1.1-MIT (`LICENSE.md`, właściciel, 2026-12-29)

## Etap 1a – czynności w rdzeniu

- [x] T010 Czynności i wykonywanie ich na plikach w `src/core/` (data-model.md)
- [x] T011 Nadawanie i odtwarzanie numerów zadań z treści pliku (SYNC-05, SYNC-31)
- [x] T012 Zamiana „przed akcją / po akcji” na czynności; sprawdzona na wszystkich akcjach z obecnych testów
- [x] T013 Tabela „Równoczesne zmiany” jako testy, każdy wiersz w obu kolejnościach (SYNC-06)
- [x] T014 Cofanie przez czynności odwrotne (SYNC-16)
- [x] T015 Test losowy: 3 urządzenia, zerwania, ponowienia, złe zegary, odtworzenie z kopii, 10 000 przebiegów (SYNC-04, SYNC-07, SYNC-08, SYNC-29, SYNC-30)
- [x] T016 Nazwy plików i odporność na złośliwe pliki (SYNC-32, SAFE-22)

**Bramka 1a:** T015 przechodzi. Bez tego nie powstaje serwer.

## Etap 1b – serwer i konto w przeglądarce

- [ ] T020 (zostaje osobne środowisko testowe na Cloudflare) Szkielet `server/`: środowiska testowe i produkcyjne, testy w CI, przypięte wersje (SAFE-10)
- [x] T021 Baza konta: pliki, numery, wersje, zmiany, historia (SYNC-02, SYNC-07, SYNC-11)
- [x] T022 Sprawdzanie kształtu czynności przed `accept` i protokół: kolejka, ponowienia, wersja protokołu, powiadomienia (SYNC-04, SYNC-08 do SYNC-10)
- [x] T023 Limity i ochrona przed nadużyciami, także liczby zadań w pliku i czynności w jednej zmianie: w zmianie najwyżej 10 000 czynności, w żądaniu 50 zmian i 8 MB (zrobione); urządzenie samo zatrzymuje zmianę ponad limit (SYNC-12, SAFE-07, SAFE-20, SAFE-21, ACC-20)
- [x] T024 [P] Logowanie: kod e-mail, passkey, 2FA, kody i czas odzyskiwania, ponowne potwierdzenie, powiadomienia (ACC-01 do ACC-07, ACC-13, ACC-14, ACC-18, ACC-19, SAFE-06)
- [x] T025 [P] Sesja przypięta do urządzenia, lista urządzeń, wygasanie i wylogowanie (SAFE-05, ACC-08 do ACC-11, ACC-21)
- [x] T026 Izolacja kont, szyfrowanie treści, dane w UE, dziennik zdarzeń (SAFE-01, SAFE-02, SAFE-08, SAFE-17)
- [x] T027 Projekt ekranów: logowanie, stan synchronizacji, ustawienia konta – do akceptacji przed kodem (GEN-01, SYNC-13)
- [x] T028 Tryb konta: kopia lokalna i kolejka w jednej transakcji, zero połączeń bez konta, kosz czyszczony przez serwer (SYNC-01, SYNC-03, SYNC-14, SYNC-15, SYNC-17, SYNC-27, SYNC-28, SYNC-33, SYNC-34)
- [ ] T029 Teksty nowych ekranów od razu w pliku językowym (SITE-08)
- [ ] T030 (zrobione poza alarmami spoza Cloudflare i wdrożeniem na część ruchu) Kopie zapasowe, próba odtworzenia, alarmy, wycofanie wdrożenia, sumy kontrolne (SAFE-09, SAFE-11, SAFE-12, SAFE-19)
- [ ] T031 (zrobione poza próbami ręcznymi i zmianą wersji aplikacji) e2e: dwa urządzenia naraz, scenariusze 1–3 i 6, próby z `specs/010-sync/edge-cases.md`
- [x] T032 Test obciążeniowy konta z 5000 zadań w 100 listach (SYNC-09, SAFE-15)
- [x] T033 README, SECURITY.md i `specs/001-general/design/platforms.md` opisują tryb konta
- [ ] T034 (zostaje tabela ASVS) Osobne adresy, CSP, tabela ASVS (SAFE-03, SAFE-04, SAFE-13)
- [ ] T035 Pierwsze wdrożenie: token, klucz główny i adres właściciela w GitHubie (`server/README.md`), próba na prawdziwym iPhonie
- [ ] T036 Wysyłanie wersji sprzed konfliktu z długo nieużywanego urządzenia (SYNC-11), wymiana klucza głównego dla kont, które śpią (SAFE-02)

**Bramka 1b:** wymagania etapu 1 mają testy. Właściciel używa konta tylko z listą testową.

## Etap 2 – folder na Macu

- [ ] T040 Logowanie aplikacji przez przeglądarkę systemową, token w pęku kluczy (ACC-12)
- [ ] T041 Praca z zamkniętym oknem, pasek menu, start z systemem (SYNC-19), według wyniku próby A
- [ ] T042 Porównanie pliku z ostatnią wspólną wersją i przypisanie do zadań (SYNC-20, SYNC-25, SYNC-35, SYNC-36)
- [ ] T043 Zabezpieczenia folderu i iCloud (SYNC-18, SYNC-21, SYNC-22, SYNC-24, SYNC-37, SYNC-38), według wyniku próby B
- [ ] T044 Pierwsze połączenie z podglądem i kopią, eksport ZIP (SYNC-23, SYNC-26)
- [ ] T045 Podpisana aplikacja na Maca i podpisane aktualizacje (SAFE-10)
- [ ] T046 Próba na kopii prawdziwego folderu, potem import prawdziwych list

**Bramka 2:** scenariusze 4, 5 i 7 i tydzień używania bez duplikatów i strat.

## Wartości zatwierdzone przez właściciela (2026-12-28)

| Wartość | Decyzja | Wymaganie |
| --- | --- | --- |
| Historia wersji | 90 dni | SYNC-11 |
| Limity konta | 1 MB na plik, 1000 plików, 10 MB łącznie, bez historii | SYNC-12 |
| Zaufane urządzenie bez używania | wylogowanie po 90 dniach | ACC-09 |
| Cudze urządzenie | wylogowanie po 12 godzinach | ACC-10 |
| Odzyskanie konta bez składników | po 72 godzinach | ACC-07 |
