# Model danych i format plików

Folder z listami (domyślnie `todo/` w vaultcie) zawiera wyłącznie pliki Markdown. Aplikacja czyta tylko ten folder, bez podfolderów.

| Plik | Rola |
| --- | --- |
| `inbox.md` | Inbox – lista systemowa, zawsze pierwsza |
| `index.md` | Kolejność list (opcjonalny, zarezerwowana nazwa) |
| `*.md` | Jedna lista = jeden plik; pliki bez pól wyboru i bez oznaczenia listy aplikacja pomija (LIST-08) |

## Lista

```markdown
---
color: "#ff9500"
icon: home
view: board
show_completed: true
---
# Dom

- [ ] Zadanie bez sekcji
    Opis w **Markdown**, wcięty pod zadaniem.

## Zakupy

- [x] Kupić żarówkę ✅ 2026-12-23
- [-] Usunięte zadanie ❌ 2026-12-20
```

- Frontmatter (wszystkie klucze opcjonalne; nieznane klucze zostają bez zmian):
  - `color` – jeden z 8 kolorów palety (hex),
  - `icon` – jedna z 8 ikon: `list`, `home`, `briefcase`, `cart`, `book`, `star`, `heart`, `flag`,
  - `view: board` – tablica; `view: list` – oznacza listę bez zadań, założoną poza aplikacją (LIST-08); brak = lista,
  - `show_completed: true` – pokazuj wykonane (brak = ukryte),
  - `deleted: YYYY-MM-DD` – lista usunięta (w koszu); plik zostaje, lista znika z paska bocznego.
- `# Nazwa` – nazwa listy; brak = nazwa pliku.
- `## Sekcja` – sekcje w kolejności pliku (SEC-06), także puste; zadania przed pierwszą sekcją są „Bez sekcji”.
- Starsze wartości (`icon` spoza zestawu, emoji, inne kolory) są wyświetlane jako najbliższy odpowiednik z palety, a plik zostaje bez zmian, dopóki użytkownik nie wybierze nowej wartości.

## Paleta (8 kolorów)

| Nazwa | Hex |
| --- | --- |
| Szary | #8e8e93 |
| Czerwony | #ff3b30 |
| Pomarańczowy | #ff9500 |
| Żółty | #ffcc00 |
| Zielony | #34c759 |
| Turkusowy | #30b0c7 |
| Niebieski | #007aff |
| Fioletowy | #af52de |

## Zadanie

- `- [ ]` niewykonane, `- [x]` wykonane (`✅ data` dopisywane przy odhaczeniu), `- [-]` usunięte (`❌ data` – data usunięcia).
- Opis: linie wcięte pod zadaniem, do pustej linii, podzadania albo linii o mniejszym wcięciu. Niezamknięty blok kodu w opisie to zwykły tekst: nie ukrywa zadań ani sekcji pod spodem. Pusta linia w zamkniętym bloku kodu należy do opisu; inne puste linie wpisane w aplikacji są pomijane, bo odcięłyby resztę opisu i podzadania.
- Pola Obsidian Tasks (daty `📅 ⏳ 🛫`, `🔁`, `⏰`, tagi `#…`, priorytety) są odczytywane jako część zadania i zapisywane bez zmian; interfejs ich nie pokazuje ani nie edytuje.
- Odhaczenie zadania z `🔁` w MVP tylko oznacza je jako wykonane (bez tworzenia kolejnego wystąpienia).

### Podzadania

```markdown
- [ ] Remont
    Opis zadania
    - [ ] Kupić farbę
        Opis podzadania
        - [ ] Głębszy poziom – zostaje w pliku, nie ma go w interfejsie
    - [x] Zabezpieczyć podłogę ✅ 2026-12-23
```

- Podzadanie to pole wyboru wcięte pod zadaniem (tabulator albo spacje), w bloku zadania – do pierwszej pustej linii lub linii bez wcięcia.
- Nowe podzadanie trafia na koniec bloku, z wcięciem jak u istniejących podzadań zadania, inaczej jak w reszcie pliku, inaczej 4 spacje.
- Opis zadania stoi przed podzadaniami.
- Przeniesiony blok zachowuje wcięcia względem swojej pierwszej linii.

## Kosz

- Usunięcie: zadanie dostaje status `-` i `❌ <dzisiaj>` w tym samym pliku i sekcji.
- Przywrócenie: status wraca do `- [ ]` (albo `- [x]`, jeśli przed usunięciem było wykonane – zapisane jako `✅`), w tym samym miejscu.
- Usunięte zadanie zabiera podzadania (ich status się nie zmienia); usunięte pojedyncze podzadanie zostaje pod zadaniem jako `- [-] … ❌`.
- Usunięcie listy: frontmatter `deleted: <dzisiaj>`, wszystkie zadania dostają `-` / `❌`. Przywrócenie dowolnego zadania z tej listy usuwa `deleted` (lista wraca z nazwą, ikoną, kolorem i sekcjami).
- Czyszczenie przy wczytaniu folderu: zadania z `❌` starszym niż 30 dni są usuwane z pliku; usunięta lista starsza niż 30 dni, w której nie zostało nic poza usuniętymi zadaniami, jest usuwana jako plik. Czyszczenie nie trafia do historii ⌘Z.
- „Opróżnij” usuwa od razu wszystkie usunięte zadania i usunięte listy (z potwierdzeniem).

## Indeks list

```markdown
# Listy

- [Dom](dom.md)
- [Praca](praca.md)
- [Hobby](hobby.md)
```

- Kolejność linków = kolejność list w pasku bocznym. Inbox nie jest w indeksie.
- Linki do nieistniejących plików są pomijane; listy spoza indeksu trafiają na koniec alfabetycznie (polska kolejność).
- Zapisywany przy zmianie kolejności przeciąganiem i przy tworzeniu domyślnych list.

## Ustawienia urządzenia (poza folderem)

Wybrany folder, ostatnio otwierane foldery, motyw (system / jasny / ciemny), dźwięki, wibracje oraz schowanie i szerokość paska bocznego są zapisane lokalnie na urządzeniu.
