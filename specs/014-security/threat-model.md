# Model zagrożeń usługi

Dotyczy trybu z kontem. Tryb bez konta opisuje [SECURITY.md](../../SECURITY.md).

## Co chronimy

1. Treść zadań: mogą zawierać dane firmowe i prywatne.
2. Integralność zadań: nic nie ginie i nikt obcy niczego nie zmienia.
3. Konta, sesje, tokeny i klucze.
4. Dostępność.

## Granice zaufania

```text
obca treść (pliki, zadania, polecenia ukryte w opisie)
   ↓
aplikacja ── sesja + podpis urządzenia ──▶ API ──▶ baza konta (osobna)
agent AI ── token z zakresem ────────────▶ API
Mac ── token z pęku kluczy ──────────────▶ API
logowanie (osobny adres, Turnstile) ─────▶ baza kont
```

## Zagrożenia

| Kto lub co | Atak | Ochrona | Co zostaje |
| --- | --- | --- | --- |
| Inny użytkownik | Dostęp do cudzego konta przez zmianę identyfikatora | SAFE-01 | Błąd w samym sprawdzaniu sesji; test penetracyjny (SAFE-14) |
| Złodziej skrzynki e-mail | Logowanie kodem | ACC-03, ACC-14, ACC-18 | Odzyskanie po 72 h, jeśli właściciel nie zareaguje (ACC-07) |
| Złodziej ciasteczka | Użycie sesji na innym komputerze | SAFE-05 | Program działający na komputerze ofiary może używać sesji na miejscu |
| Fałszywa strona | Wyłudzenie kodu i drugiego składnika | Passkey nie działa na obcym adresie (ACC-02) | Kod e-mail i kod z aplikacji da się wyłudzić; zachęcamy do passkeya |
| Autor obcej notatki | Skrypt w treści zadania | GEN-15, SAFE-03 | – |
| Autor obcej notatki | Polecenie dla agenta ukryte w opisie | AGT-03, AGT-07, AGT-08 | Agent może posłuchać; skutki da się cofnąć (AGT-06) |
| Złodziej odblokowanego telefonu | Podgląd zadań, blokowanie odzyskania konta | ACC-08, ACC-13, ACC-07 | Widzi zadania do zdalnego wylogowania |
| Złośliwy serwer lub błąd serwera | Zapis pliku poza folderem na Macu | SYNC-32: sprawdza też urządzenie | – |
| Boty | Zgadywanie kodów, masowe konta, koszty wysyłki | SAFE-06, SAFE-07, SYNC-12 | – |
| Wyciek bazy lub kopii | Odczyt treści | SAFE-02 | Wyciek razem z kluczem głównym |
| Przejęcie konta właściciela | Podmiana kodu, odczyt danych | SAFE-18, SAFE-10 | Pełny dostęp do działającego serwera omija szyfrowanie |
| Podmieniona biblioteka | Złośliwy kod w aplikacji lub serwerze | SAFE-10, SAFE-03 | Nieznana podatność w przypiętej wersji |
| Błąd synchronizacji | Utrata lub duplikat zadań | SYNC-06, SYNC-11, SYNC-21, SAFE-09, SAFE-19 | Strata do ostatniej kopii przy awarii bazy i historii naraz |
| Dostawca | Awaria lub zamknięcie konta | Praca offline, kopie, pliki na Macu | Brak synchronizacji do czasu naprawy |

## Świadomie przyjęte ryzyko

Serwer może odczytać treść zadań, bo łączy zmiany i obsługuje agentów. Właściciel produktu wybrał to zamiast szyfrowania end-to-end (2026-12-27). Strona i polityka prywatności mówią o tym wprost.
