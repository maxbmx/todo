# UI — Układ aplikacji

## 1. Cel widoku
Jeden szkielet dla wszystkich ekranów: na Macu wszystko widać naraz (listy, zadania, szczegóły), na iPhonie jeden ekran na raz, jak w aplikacjach systemowych.

## 2. Layout
- **Mac / Windows / przeglądarka (okno > 700 px)**: trzy kolumny w poziomie (`.desk`, flex):
  - pasek boczny 240 px,
  - lista zadań – reszta szerokości,
  - panel szczegółów 330 px (tylko gdy zadanie jest otwarte).
- **Okno 701–1000 px**: panel szczegółów wysuwa się nad listę (pozycja absolutna, `shadow-pop`), lista nie zwęża się.
- **iPhone (≤ 700 px)**: jedna kolumna (`.phone`), nawigacja stosem: „Listy” → lista → arkusz szczegółów.
- Wysokość: 100% okna; przewija się kolumna, nie cała strona (Mac). Na iPhonie przewija się strona, paski górny i dolny zostają.
- Bezpieczne obszary iPhone'a: `env(safe-area-inset-top/bottom)` w paskach, pływającym przycisku i komunikacie.

## 3. Hierarchia komponentów
- App
  - Welcome (bez folderu)
  - Mac: Sidebar · MainView · Detail
  - iPhone: PhoneHome **albo** MainView · Detail (arkusz)
  - SearchModal (⌘K, Mac)
  - Settings (okno)
  - Overlays: potwierdzenie, komunikat z „Cofnij”, skróty klawiszowe, kopia przeciąganego elementu
  - Pasek błędu (`.err`, u góry na środku)

## 4. Wygląd
- Tło treści `bg`; pasek boczny i ekran „Listy” `side`; arkusz i ustawienia `bg-2`.
- Granica paska bocznego: linia 0,5 px `side-line` (bez cienia).
- Granica panelu szczegółów: linia 0,5 px `sep`.

## 5. Interakcje
- ⌘\ chowa / pokazuje pasek boczny (SET-03); schowany wysuwa się po najechaniu na lewą krawędź.
- Esc zamyka to, co jest na wierzchu: okno, menu, edycję, przeciąganie, szczegóły.
- „Wstecz” na iPhonie: przycisk „‹ Listy” w lewym górnym rogu.

## 6. Stany widoku
- **Bez folderu** – ekran startowy ([welcome.md](./welcome.md)).
- **Wczytywanie** – tło `bg` bez treści (brak szkieletu, zob. rozbieżności w README).
- **Błąd** – pasek u góry z opisem; przy błędzie zapisu pasek nad listą „Spróbuj ponownie” (GEN-05).
- **Domyślny** – ostatnio otwarta lista (na iPhonie ekran „Listy”).

## 7. Animacje
- Wysunięcie panelu i paska bocznego: bez animacji położenia (pojawia się od razu).
- „Ogranicz ruch”: wszystkie animacje i przejścia wyłączone (`animation: none`, czasy 0).

## 8. Responsywność
- Punkty przełamania: **700 px** (Mac ↔ iPhone) i **1000 px** (panel obok ↔ panel nad listą).
- O sposobie obsługi decyduje wskaźnik: `(hover: hover)` – efekty najechania; `(pointer: coarse)` – pola ≥ 16 px, większe przełączniki.

## 9. Dostępność
- Język strony `pl`; nagłówek h1 na każdym ekranie (na ekranie „Listy” ukryty wizualnie).
- Kolejność fokusu: pasek boczny → lista → panel.

## 10. Kryteria akceptacji
- [x] Brak przewijania poziomego przy 320 px (pomiar; `e2e/screens.spec.ts`).
- [x] Zmiana szerokości okna przełącza układ bez przeładowania.
- [x] Obsługa bez myszy na Macu (GEN-04, `e2e/general.spec.ts`).
- [ ] Stan wczytywania – brak, do ustalenia.
