# UI — Ekran startowy

## 1. Cel widoku
Wskazanie folderu z listami przy pierwszym uruchomieniu albo wypróbowanie aplikacji na przykładowych danych.

## 2. Layout
- Treść na środku ekranu, maks. 420 px szerokości, odstęp 14 px między elementami; padding 24 px + bezpieczne obszary.

## 3. Hierarchia komponentów
- Welcome
  - AppIcon – `public/icon.svg`, 72 × 72 px, zaokrąglenie `radius-l` (GEN-17)
  - Title „Todo”
  - Lead – opis
  - PrimaryButton „Otwórz folder vaulta…”
  - Recent – „Ostatnio otwierane” ×n
  - Warning – przeglądarka bez dostępu do folderów
  - „Zaloguj się” – tylko w wersji z kontem; na iPhonie w Safari najpierw prośba o dodanie do ekranu początkowego (SYNC-14, [account.md](./account.md))
  - SecondaryButton „Wypróbuj na przykładowym vaulcie”
  - Krok 2 „Folder z listami”: wybór folderu w vaulcie albo „Cały vault”

## 4. Wygląd
- Tytuł 28 px bold; opis 14 px interlinia 1,45, `muted`.
- Przyciski 44 px, 15 px; główny `accent`.
- Ostatnio otwierane: wiersze 48 px, linia 0,5 px u góry.
- Ostrzeżenie: tło `warning` 14%, `radius-m`, 13 px.

## 5. Interakcje
- „Otwórz folder vaulta…” – systemowy wybór folderu; potem krok 2.
- Klik w ostatnio otwierany – otwiera od razu.

## 6. Stany widoku
- **Pierwsze uruchomienie**, **z ostatnio otwieranymi**, **przeglądarka bez dostępu do folderów** (przycisk wyłączony, ostrzeżenie), **krok 2**.
- **Folder niedostępny** – komunikat, nigdy pusta lista (GEN-05).

## 7. Animacje
- Brak.

## 8. Responsywność
- Przy 320 px treść na całą szerokość minus marginesy.

## 9. Dostępność
- h1 na obu krokach; przyciski z tekstem.

## 10. Kryteria akceptacji
- [x] Start bez folderu prosi o wybór (SET-01).
- [x] Brak przewijania poziomego przy 320 px.
