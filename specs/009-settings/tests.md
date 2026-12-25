# Testy – Ustawienia

Tabela poniżej jest generowana z nazw testów (`node scripts/coverage.mjs --write`); `npm run verify` sprawdza, że jest aktualna.

<!-- coverage:start -->
| Wymaganie | Testy |
| --- | --- |
| SET-01 | `e2e/settings.spec.ts`: SET-01: ekran startowy prosi o folder vaulta i pozwala wypróbować<br>`e2e/settings.spec.ts`: SET-01: ustawienia: folder z listami, bez powiadomień i list inteligentnych<br>`e2e/settings.spec.ts`: SET-01 iPhone: ustawienia: folder z listami |
| SET-02 | `e2e/settings.spec.ts`: SET-02 GEN-02: ciemny motyw: tło i karta z tokenów<br>`e2e/settings.spec.ts`: SET-02: motyw z Ustawień: Ciemny zostaje po przeładowaniu |
| SET-03 | `e2e/settings.spec.ts`: SET-03: Mac: pasek boczny chowa się przyciskiem i ⌘\, wysuwa po najechaniu |
| SET-04 | `e2e/settings.spec.ts`: SET-04: Mac: szerokość paska bocznego: mysz, klawiatura, zakres, reset i zapamiętanie |
| SET-05 | `e2e/settings.spec.ts`: SET-05 TASK-10: Dźwięki: wyłączenie wycisza od razu i zostaje po przeładowaniu |
| SET-06 | `e2e/settings.spec.ts`: SET-06: Wibracje tylko na dotyku z obsługą wibracji; wyłączone nie wibrują |
| SET-07 | `e2e/settings.spec.ts`: SET-07: informacja o autorze i wersja na stronie głównej ustawień<br>`tests/version.test.ts`: SET-07 wersja |
<!-- coverage:end -->

## Bez testu automatycznego
 Brak.
