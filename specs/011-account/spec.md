# 011 – Konto i logowanie

**Status**: Zatwierdzone do wdrożenia (2026-12-28), jeszcze niewdrożone · Zabezpieczenia serwera: [014-security](../014-security/spec.md)

## Decyzje właściciela produktu (2026-12-27 i 2026-12-28)

- Logowanie własne, bez zewnętrznej usługi. Tylko sprawdzone algorytmy i biblioteki; dodatkowe warstwy ponad standardem są pożądane, własna kryptografia nie.
- 2FA obowiązkowe dla każdego. Drugi składnik na nowym urządzeniu i przy ważnych zmianach, nie przy każdym otwarciu.
- Na start kod e-mail i passkey; Google i Apple przed betą.

## Wymagania

- **ACC-01** Logowanie kodem e-mail: 6 cyfr, ważny 10 minut, jednorazowy, najwyżej 5 prób. Nowy kod unieważnia poprzedni w tym samym logowaniu; kod działa tylko tam, gdzie o niego poproszono, więc cudze prośby nie psują mojego (ACC-20).
- **ACC-02** Logowanie passkeyem z potwierdzeniem użytkownika (Face ID, Touch ID, PIN) spełnia oba składniki.
- **ACC-03** Po kodzie e-mail na nowym urządzeniu wymagany jest drugi składnik: passkey, kod z aplikacji uwierzytelniającej albo jednorazowy kod odzyskiwania (ACC-06). Konto bez drugiego składnika nie ma dostępu do zadań, dopóki go nie doda.
- **ACC-04** Nie ma haseł ani kodów SMS.
- **ACC-05** Odpowiedź na podany e-mail jest taka sama, gdy konto istnieje, nie istnieje albo nie ma go na liście dopuszczonych. Do bety rejestracja jest zamknięta: tylko adres właściciela i adresy z listy.
- **ACC-06** Przy włączaniu 2FA użytkownik dostaje 10 jednorazowych kodów odzyskiwania. Serwer trzyma tylko ich skróty; nowy zestaw unieważnia stary.
- **ACC-07** Kto stracił wszystkie składniki, odzyskuje konto przez e-mail po 72 godzinach. Zalogowane urządzenia i e-mail dostają powiadomienie od razu i po każdej dobie; każde zalogowane urządzenie może to zatrzymać po potwierdzeniu drugim składnikiem, więc złodziej odblokowanego telefonu nie zablokuje właściciela.
- **ACC-08** Ustawienia pokazują urządzenia i sesje (nazwa, ostatnie użycie, przybliżony kraj). Wylogowanie jednego lub wszystkich działa najpóźniej po minucie, także na otwartym połączeniu. Stałe połączenie trwa najwyżej godzinę i jest wtedy sprawdzane od nowa. Zdalnie wylogowane urządzenie usuwa zadania i niewysłane zmiany: od razu, a gdy jest bez sieci, po połączeniu. Tak samo po odzyskaniu konta i po cofnięciu zmiany adresu.
- **ACC-09** Zaufane urządzenie zostaje zalogowane, dopóki jest używane; po 90 dniach bez używania sesja wygasa. Aplikacja offline otwiera się bez logowania.
- **ACC-10** „To nie moje urządzenie” kończy sesję po zamknięciu karty, najpóźniej po 12 godzinach, i zabiera zadania z ekranu (SYNC-15).
- **ACC-11** Wygaśnięcie sesji nie usuwa kolejki niewysłanych zmian; zdalne wylogowanie usuwa (ACC-08). Ręczne wylogowanie z niewysłanymi zmianami ostrzega, podaje ich liczbę i proponuje najpierw wysłać.
- **ACC-12** (planowane, etap 2) Aplikacja na komputer loguje się przez przeglądarkę systemową, a token trzyma w systemowym magazynie haseł.
- **ACC-13** Ponowne potwierdzenie drugim składnikiem, jeśli ostatnie jest starsze niż 5 minut: zmiana e-maila lub 2FA, nowe kody odzyskiwania, token API, eksport wszystkich danych, usunięcie konta.
- **ACC-14** E-mail o każdym logowaniu na nowym urządzeniu i o każdej zmianie zabezpieczeń, z drogą do wylogowania wszystkich urządzeń.
- **ACC-15** (planowane, etap 4) Usunięcie konta: dostęp znika od razu, dane z bazy do 7 dni, z kopii zapasowych do 35 dni. Przez pierwsze 7 dni można to cofnąć. Pliki w folderze użytkownika zostają nietknięte.
- **ACC-16** (planowane, etap 4) Logowanie Google i Apple; drugi składnik jak w ACC-03. Konta łączą się po e-mailu dopiero po zalogowaniu dotychczasowym sposobem.
- **ACC-17** (planowane, etap 4) Nietypowe logowanie (nowy kraj, nieznane urządzenie) wymaga ponownego potwierdzenia. Nie blokuje konta automatycznie.
- **ACC-18** Utrata skrzynki e-mail: zalogowany passkeyem użytkownik zmienia adres w Ustawieniach; stary adres dostaje powiadomienie i przez 7 dni może zmianę cofnąć. Cofnięcie usuwa też klucze dostępu dodane po tej zmianie. Bez e-maila, passkeya, kodu odzyskiwania i zalogowanego urządzenia konta nie da się odzyskać; aplikacja mówi o tym przy zakładaniu konta. Pomoc techniczna nie odzyskuje kont ręcznie.
- **ACC-19** Passkeye są przypisane do domeny głównej produktu, wspólnej dla logowania i aplikacji: `todo.sleziak.com`, nie całej `sleziak.com`. Domenę wybiera się przed pierwszym prawdziwym kontem, bo jej zmiana unieważnia passkeye.
- **ACC-20** Cudze nieudane próby nie odcinają właściciela: limit kodów e-mail nie blokuje passkeya ani zalogowanych urządzeń.
- **ACC-21** Logowanie przekazuje sesję aplikacji jednorazowym kodem ważnym 60 s i związanym z kluczem urządzenia. Przechwycony adres powrotu nie wystarcza do zalogowania.

## Scenariusze akceptacyjne

1. **Skradziona skrzynka e-mail.** Zakładając, że ktoś czyta moją pocztę, gdy loguje się kodem e-mail na swoim urządzeniu, to bez drugiego składnika nie widzi żadnego zadania, a ja dostaję powiadomienie.
2. **Zgubiony telefon.** Zakładając, że miałem passkey na telefonie, gdy loguję się na nowym kodem e-mail i kodem odzyskiwania, to mam dostęp, a stary telefon mogę wylogować.
3. **Sesja wygasła w podróży.** Zakładając, że mam cztery niewysłane zmiany, gdy sesja wygaśnie i loguję się ponownie, to wszystkie cztery trafiają na serwer.
4. **Dwie osoby, jeden komputer.** Zakładając, że mam dwie niewysłane zmiany i sesja wygasła, gdy na tym komputerze zaloguje się ktoś inny, to nie widzi moich zadań i nic mojego nie trafia na jego konto.

## Poza zakresem

- Konta zespołowe, role i logowanie firmowe (SSO).
