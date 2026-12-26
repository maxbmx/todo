# 009 – Ustawienia

**Status**: Obowiązuje · Ustawienia urządzenia nie trafiają do folderu ([data-model.md](../001-general/data-model.md))

## Wymagania

- **SET-01** Folder z listami: start bez folderu prosi o wybór (albo tryb pokazowy); przeglądarka bez dostępu do folderów (Safari, także na iPhonie, i Firefox) mówi o tym na ekranie startowym i ma tylko tryb pokazowy; w Ustawieniach „Otwórz inny folder” z listą ostatnio otwieranych. Ustawienia nie zawierają powiadomień ani list inteligentnych.
- **SET-02** Motyw: Jak system / Jasny / Ciemny; zmiana od razu, zapis na urządzeniu, zostaje po ponownym uruchomieniu.
- **SET-03** Mac: ⌘\ albo przycisk w rogu chowa pasek boczny; schowany wysuwa się po najechaniu na ten przycisk i nie znika w trakcie przeciągania ani edycji.
- **SET-04** Mac: szerokość paska bocznego zmienia się uchwytem na jego prawej krawędzi: 200–400 px, domyślnie 240, a na listę zostaje co najmniej 360 px. Dwuklik w uchwyt przywraca domyślną, ← → na uchwycie z fokusem zmieniają o 16 px. Zapis na urządzeniu po puszczeniu; wąskie okno przycina szerokość bez zmiany zapisanej, a zła zapisana wartość daje domyślną.
- **SET-05** Przełącznik „Dźwięki”, domyślnie włączony; działa od razu i zostaje na urządzeniu. Wyłączony: nic nie gra i nie powstaje `AudioContext`.
- **SET-06** Przełącznik „Wibracje” (krótka wibracja przy podniesieniu elementu palcem), domyślnie włączony. Widać go tylko tam, gdzie wibracje działają: jest `navigator.vibrate`, a głównym wskaźnikiem jest palec – w praktyce Android. Na iPhonie (Safari nie ma tej funkcji), Macu i Windows go nie ma, a sekcja nazywa się „Dźwięki”.
- **SET-07** Na dole strony głównej Ustawień: „Autor: Maksymilian Śleziak, Ageno” i „Wersja” z `package.json`. Bez linków i logo.
