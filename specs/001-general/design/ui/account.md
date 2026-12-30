# UI — Logowanie i konto

Projekt zaakceptowany przez właściciela produktu 2026-12-30 jako wersja na teraz; wygląd będzie jeszcze zmieniany. Logika jest poza komponentami (`src/app/account.svelte.ts`, `src/login/api.ts`), teksty w `src/ui/account-texts.ts`.

## 1. Cel widoku
Zalogowanie bez hasła, zabezpieczenie konta i widoczny stan synchronizacji.

## 2. Layout
- **Logowanie**: treść maks. 420 px na `bg-2`; ekran pierwszy i komunikaty na środku, kolejne kroki od góry.
- **Konto**: grupa u góry Ustawień zamiast folderu; podstrony w tym samym oknie z „Wstecz”.
- **Stan synchronizacji**: Mac – nad „Nowa lista” w pasku bocznym; iPhone – pod tytułem „Listy”.

## 3. Hierarchia komponentów
- Login: E-mail → Kod → Drugi składnik (klucz dostępu, kod z aplikacji, kod odzyskiwania) → aplikacja
  - Pierwsze logowanie: Zabezpiecz konto → Kody odzyskiwania
  - Odzyskaj konto; Cofnąć zmianę adresu?; Zacznij w Todo (logowanie wygasło)
- AccountSettings: Konto → Zabezpieczenia → Potwierdź zmianę / Aplikacja z kodami / Kody odzyskiwania / Adres e-mail; Urządzenia; Wylogować?
- SyncLine

## 4. Wygląd
- Tytuł 28/36 px bold, tekst 15/20 px `muted`, pola i przyciski 48 px, `radius-m`; grupy `card`, `radius-l`, wiersz 60 px z podpisem 14 px.
- Pole kodu 56 px, cyfry 28 px; błąd: ramka i tekst `red`.
- Ostrzeżenie: tło `warning` 14%, `radius-m`.

## 5. Interakcje
- Klucz dostępu nazywamy po polsku i dopisujemy „Face ID, Touch ID albo PIN” (ACC-02).
- „To nie moje urządzenie” na pierwszym ekranie (ACC-10).
- Ważna zmiana prosi o potwierdzenie i po nim wykonuje się sama (ACC-13).
- Wylogowanie z niewysłanymi zmianami: „Wyślij i wyloguj” albo „Wyloguj bez wysyłania” (ACC-11).

## 6. Stany widoku
- **Zsynchronizowano**: nic na liście, w Ustawieniach „Zsynchronizowano przed chwilą”.
- **Czeka** (dłużej niż 3 s): „3 zmiany czekają na wysłanie”.
- **Brak sieci**: „Brak sieci. 1 zmiana na tym urządzeniu”.
- **Błąd**: „Nie wysłano: 1 zmiana”, „Pokaż”; w Ustawieniach powód, „Spróbuj ponownie” i „Odrzuć i przywróć wersję z konta”.
- **Koniec sesji**: „Sesja wygasła”, „Zaloguj się”; zadania zostają na urządzeniu.
- **Wylogowano zdalnie**: ekran startowy z „To urządzenie zostało wylogowane, a zadania z niego usunięte. Są nadal na koncie.”

## 7. Animacje
- Brak.

## 8. Responsywność
- ≤ 700 px: Ustawienia na cały ekran, wiersze 52 px, tekst 17 px.

## 9. Dostępność
- Błędy `role="alert"`, stan synchronizacji `role="status"`, przełącznik `role="switch"`, kod QR z opisem i kluczem do przepisania.

## 10. Kryteria akceptacji
- [x] Pełne logowanie, praca na dwóch urządzeniach i wylogowanie (`e2e-account/account.spec.ts`).
- [x] Jasny i ciemny motyw, komputer i telefon.
- [ ] Próba na prawdziwym iPhonie z ekranu początkowego (SYNC-14).
