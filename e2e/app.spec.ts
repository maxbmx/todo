import { expect, test, type Page } from "@playwright/test";

/* Testy na przykładowym vaulcie (?demo): to samo na Macu/Windows (desktop-chrome) i iPhonie (iphone-*). */

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1000) <= 700;

/** Otwiera szczegóły zadania: na Macu klik, na telefonie stuknięcie (edycja w miejscu) i ⓘ „Szczegóły”. */
async function openTask(page: Page, text: string) {
  await page.locator(".task", { hasText: text }).first().locator(".title, .edit-input").first().click();
  const info = page.getByRole("button", { name: "Szczegóły", exact: true });
  if (isPhone(page) && (await info.count())) await info.click();
}

async function start(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("./?demo");
  await expect(page.locator(".app")).toBeVisible();
  return errors;
}

async function openList(page: Page, name: RegExp) {
  if (isPhone(page) && (await page.getByRole("button", { name: "Listy" }).isVisible())) await page.getByRole("button", { name: "Listy" }).click();
  await page.getByRole("button", { name }).first().click();
}

test("ekran startowy prosi o folder vaulta i pozwala wypróbować", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Todo" })).toBeVisible();
  await expect(page.getByText(/folder z notatkami/)).toBeVisible();
  await page.getByRole("button", { name: "Wypróbuj na przykładowym vaulcie" }).click();
  await expect(page.locator(".app")).toBeVisible();
});

test("dodawanie zadania w miejscu, odhaczanie i cofanie", async ({ page }) => {
  const errors = await start(page);
  await openList(page, /^Inbox/);
  await page.getByRole("button", { name: /^(Nowe zadanie|Dodaj nowe zadanie)$/ }).first().click();
  const title = page.getByRole("textbox", { name: "Tytuł nowego zadania" });
  await expect(title).toBeFocused();
  await title.fill("Kupić mleko");
  await title.press("Enter");
  await expect(page.locator(".task", { hasText: "Kupić mleko" })).toBeVisible();
  // po Enter od razu kolejny wiersz; Esc zamyka
  await expect(title).toBeFocused();
  await title.press("Escape");
  await expect(title).toHaveCount(0);
  const row = page.locator(".task", { hasText: "Kupić mleko" });
  await row.getByRole("button", { name: "Oznacz jako wykonane" }).click();
  // Wykonane zostaje jeszcze 10 s (potem powoli znika), żeby było widać, co się stało.
  await expect(row.locator(".check.done")).toBeVisible();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+z" : "Control+z");
  await expect(row.locator(".check.done")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("aplikacja nie pokazuje dat ani list inteligentnych (MVP)", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  await expect(page.locator(".task", { hasText: "Telefon do zespołu" })).not.toContainText("9:00");
  await expect(page.getByText("Wczoraj")).toHaveCount(0);
  for (const n of ["Dziś", "Nadchodzące", "Kiedykolwiek", "Zrobione"]) await expect(page.getByRole("button", { name: new RegExp(`^${n}`) })).toHaveCount(0);
});

test("szczegóły: tytuł, notatki i miejsce zadania", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  await openTask(page, "Oferta dla klienta");
  const ttl = page.getByRole("textbox", { name: "Tytuł", exact: true });
  await ttl.fill("Oferta dla klienta – wersja 2");
  // opis z treścią pokazuje podgląd Markdown; klik przełącza na edycję
  await page.getByRole("button", { name: "Notatki (kliknij, aby edytować)" }).click();
  await page.getByRole("textbox", { name: "Notatki" }).fill("Do piątku");
  await expect(page.getByRole("complementary", { name: "Szczegóły zadania" })).toContainText("Praca › Sprzedaż");
  await page.getByRole("button", { name: /^(Gotowe|Zamknij)$/ }).click();
  await expect(page.locator(".task", { hasText: "Oferta dla klienta – wersja 2" })).toContainText("Do piątku");
});

test("usuwanie z potwierdzeniem i przycisk Cofnij", async ({ page }) => {
  await start(page);
  await openList(page, /Dom/);
  await openTask(page, "Wymienić żarówkę w garderobie");
  await page.getByRole("button", { name: "Usuń zadanie" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń zadanie" }).click();
  await expect(page.locator(".task", { hasText: "Wymienić żarówkę w garderobie" })).toHaveCount(0);
  await page.getByRole("status").getByRole("button", { name: "Cofnij" }).click();
  await expect(page.locator(".task", { hasText: "Wymienić żarówkę w garderobie" })).toBeVisible();
});

test("usunięte zadanie trafia do Ostatnio usuniętych; przywracanie i opróżnianie", async ({ page }) => {
  await start(page);
  await openList(page, /Dom/);
  await openTask(page, "Wymienić żarówkę w garderobie");
  await page.getByRole("button", { name: "Usuń zadanie" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń zadanie" }).click();
  await openList(page, /^Ostatnio usunięte/);
  await expect(page.locator(".task", { hasText: "Wymienić żarówkę w garderobie" })).toBeVisible();
  await openTask(page, "Wymienić żarówkę w garderobie");
  await page.getByRole("button", { name: "Przywróć", exact: true }).click();
  // wraca na swoje miejsce: lista Dom
  await openList(page, /^Dom/);
  await expect(page.locator(".task", { hasText: "Wymienić żarówkę w garderobie" })).toBeVisible();
  await openTask(page, "Wymienić żarówkę w garderobie");
  await page.getByRole("button", { name: "Usuń zadanie" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń zadanie" }).click();
  await openList(page, /^Ostatnio usunięte/);
  await page.getByRole("button", { name: "Opróżnij" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń wszystko" }).click();
  await expect(page.locator(".task")).toHaveCount(0);
});

test("usunięcie listy przenosi jej zadania do Ostatnio usuniętych", async ({ page }) => {
  await start(page);
  await openList(page, /Dom/);
  await page.getByRole("button", { name: "Więcej", exact: true }).first().click();
  await page.getByRole("menuitem", { name: "Usuń listę…" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Ostatnio usuniętych");
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń listę" }).click();
  await openList(page, /^Ostatnio usunięte/);
  await expect(page.locator(".task", { hasText: "Wymienić żarówkę w garderobie" })).toBeVisible();
});

test("nowa lista w miejscu, tablica, nowa sekcja i dodawanie w kolumnie", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "Nowa lista" }).click();
  await page.getByRole("textbox", { name: "Nazwa nowej listy" }).fill("Projekt");
  await page.getByRole("textbox", { name: "Nazwa nowej listy" }).press("Enter");
  await expect(page.getByRole("textbox", { name: "Nazwa listy" })).toHaveValue("Projekt");
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Więcej", exact: true }).click();
    await page.getByRole("menuitem", { name: "Pokaż jako tablicę" }).click();
  } else await page.getByRole("button", { name: "Tablica" }).click();
  await page.getByRole("button", { name: "Więcej", exact: true }).first().click();
  await page.getByRole("menuitem", { name: "Dodaj nową sekcję" }).click();
  await page.getByRole("textbox", { name: "Nazwa sekcji" }).fill("W toku");
  await page.getByRole("textbox", { name: "Nazwa sekcji" }).press("Enter");
  const col = page.locator(".col", { hasText: "W toku" });
  await expect(col).toBeVisible();
  await col.getByRole("button", { name: "Dodaj zadanie" }).click();
  await col.getByRole("textbox", { name: "Tytuł nowego zadania" }).fill("Pierwsza karta");
  await col.getByRole("textbox", { name: "Tytuł nowego zadania" }).press("Enter");
  await expect(col.locator(".task", { hasText: "Pierwsza karta" })).toBeVisible();
});

test("przeciąganie karty między kolumnami", async ({ page }) => {
  test.skip(isPhone(page), "na telefonie przeciąganie palcem testujemy ręcznie");
  await start(page);
  await openList(page, /^Praca/);
  await page.getByRole("button", { name: "Tablica" }).click();
  const card = page.locator(".col", { hasText: "Sprzedaż" }).locator(".task", { hasText: "Oferta dla klienta" });
  const target = page.locator(".col", { hasText: "W toku" }).locator(".task", { hasText: "Telefon do zespołu" });
  const a = (await card.boundingBox())!;
  const b = (await target.boundingBox())!;
  await page.mouse.move(a.x + 40, a.y + 12);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(a.x + 40 + ((b.x - a.x) * i) / 10, a.y + 12 + ((b.y + 4 - a.y) * i) / 10);
  await expect(page.locator(".ghost")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator(".col", { hasText: "W toku" }).locator(".task").first()).toContainText("Oferta dla klienta");
  await page.keyboard.press("Control+z");
  await expect(page.locator(".col", { hasText: "Sprzedaż" }).locator(".task", { hasText: "Oferta dla klienta" })).toBeVisible();
});

test("dwuklik zmienia tytuł w miejscu", async ({ page }) => {
  test.skip(isPhone(page), "dwuklik myszą");
  await start(page);
  await openList(page, /^Praca/);
  await page.getByText("Strategia na 2027").dblclick();
  const input = page.locator(".task input[aria-label='Tytuł zadania']");
  await expect(input).toBeFocused();
  await input.fill("Strategia na 2028");
  await input.press("Enter");
  await expect(page.locator(".task", { hasText: "Strategia na 2028" })).toBeVisible();
});

test("klawiatura: strzałki, spacja, ? i N", async ({ page }) => {
  test.skip(isPhone(page), "klawiatura sprzętowa");
  await start(page);
  await openList(page, /^Praca/);
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".task.sel")).toContainText("Strategia na 2027");
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Skróty klawiszowe" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("n");
  await expect(page.getByRole("textbox", { name: "Tytuł nowego zadania" })).toBeFocused();
});

test("ustawienia: folder z listami, bez powiadomień i list inteligentnych", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "Ustawienia" }).click();
  await expect(page.getByText("Folder z listami")).toBeVisible();
  await expect(page.getByText("Pomoc")).toHaveCount(0);
  await expect(page.getByText("Powiadomienia")).toHaveCount(0);
  await expect(page.getByRole("switch")).toHaveCount(0);
  await page.getByRole("button", { name: "Gotowe" }).click();
});

test("lista: zmiana nazwy w miejscu i kolejność przeciąganiem", async ({ page }) => {
  test.skip(isPhone(page), "na telefonie: przytrzymanie, testujemy ręcznie");
  await start(page);
  const rows = () => page.locator("[data-lrow]").allInnerTexts();
  const before = (await rows()).map((t) => t.split("\n")[0]?.trim());
  await page.locator("[data-lrow]").first().getByText(before[0] ?? "").dblclick();
  const input = page.getByRole("textbox", { name: "Nowa nazwa listy" });
  await expect(input).toBeFocused();
  await input.fill("Dom i ogród");
  await input.press("Enter");
  await expect(page.locator("[data-lrow]").first()).toContainText("Dom i ogród");
  const a = (await page.locator("[data-lrow]").nth(0).boundingBox())!;
  const b = (await page.locator("[data-lrow]").nth(1).boundingBox())!;
  await page.mouse.move(a.x + 60, a.y + a.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(a.x + 60, a.y + a.height / 2 + ((b.y + b.height - 2 - a.y - a.height / 2) * i) / 10);
  await page.mouse.up();
  await expect(page.locator("[data-lrow]").nth(1)).toContainText("Dom i ogród");
});

test("tablica: kolumnę przenosi się za nagłówek", async ({ page }) => {
  test.skip(isPhone(page), "na telefonie: przytrzymanie, testujemy ręcznie");
  await start(page);
  await openList(page, /^Praca/);
  await page.getByRole("button", { name: "Tablica" }).click();
  const names = async () => page.locator(".col[data-sec]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sec")));
  const start1 = await names();
  const a = (await page.locator(".col[data-sec]").nth(0).locator("h2").boundingBox())!;
  const b = (await page.locator(".col[data-sec]").nth(1).boundingBox())!;
  await page.mouse.move(a.x + 20, a.y + a.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(a.x + 20 + ((b.x + b.width * 0.8 - a.x - 20) * i) / 12, a.y + a.height / 2);
  await page.mouse.up();
  await expect.poll(names).toEqual([start1[1], start1[0], ...start1.slice(2)]);
  await page.keyboard.press("Control+z");
  await expect.poll(names).toEqual(start1);
});


test("Mac: wyszukiwanie w oknie ⌘K – strzałki, Enter otwiera zadanie, Esc zamyka", async ({ page }) => {
  test.skip(isPhone(page), "okno wyszukiwania jest na Macu/Windows");
  const errors = await start(page);
  await page.locator(".side .nav", { hasText: "Szukaj" }).click();
  const q = page.getByRole("textbox", { name: "Szukaj zadań" });
  await expect(q).toBeFocused();
  await expect(page.getByText("Wpisz, czego szukasz.")).toBeVisible();
  await q.press("Escape");
  await expect(q).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await expect(q).toBeFocused();
  await q.fill("sprawdzic");
  const dlg = page.getByRole("dialog", { name: "Szukaj" });
  await expect(dlg.locator(".hit")).toHaveCount(1);
  await q.fill("zzzz");
  await expect(dlg.getByText("Brak wyników.")).toBeVisible();
  await q.fill("a");
  const hits = dlg.locator(".hit");
  const n = await hits.count();
  expect(n).toBeGreaterThan(1);
  await q.press("ArrowDown");
  await expect(hits.nth(1)).toHaveClass(/on/);
  const title = (await hits.nth(1).locator(".t").textContent())?.trim() ?? "";
  await q.press("Enter");
  await expect(dlg).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Tytuł" })).toHaveValue(title);
  // „/” też otwiera wyszukiwanie
  await page.locator("main").click({ position: { x: 300, y: 500 } });
  await page.keyboard.press("/");
  await expect(q).toBeFocused();
  await page.keyboard.press("Control+k");
  await expect(q).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Mac: pasek boczny chowa się przyciskiem i ⌘\\, wysuwa po najechaniu", async ({ page }) => {
  test.skip(isPhone(page), "pasek boczny jest na Macu/Windows");
  await start(page);
  const side = page.locator("nav.side");
  await page.getByRole("button", { name: "Ukryj pasek boczny" }).click();
  await expect(side).toHaveCount(0);
  await page.mouse.move(800, 500);
  await page.getByRole("button", { name: "Pokaż pasek boczny" }).hover();
  await expect(side).toBeVisible();
  await side.hover();
  await page.mouse.move(800, 500);
  await expect(side).toHaveCount(0);
  await page.keyboard.press("Control+Backslash");
  await expect(side).toBeVisible();
  await expect(page.getByRole("button", { name: "Ukryj pasek boczny" })).toBeVisible();
});

test("stany zadania: zaznaczenie tłem, czerwony przycisk usuwania, wykonane znika po 4 s", async ({ page }) => {
  await start(page);
  await openList(page, /^Dom/);
  const row = page.locator(".task", { hasText: "Kupić ręcznik papierowy" });
  await openTask(page, "Kupić ręcznik papierowy");
  if (!isPhone(page)) await expect(row).toHaveClass(/sel/);
  const del = page.getByRole("button", { name: "Usuń zadanie" });
  const bg = await del.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe("rgb(255, 59, 48)");
  await page.getByRole("button", { name: isPhone(page) ? "Gotowe" : "Zamknij" }).click();
  await row.getByRole("button", { name: "Oznacz jako wykonane" }).click();
  await expect(row.locator(".check.done")).toBeVisible();
  await expect(row).toHaveCount(0, { timeout: 6000 });
});

test("ciemny motyw: tło i karta z tokenów", async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: "dark" });
  const page = await ctx.newPage();
  await start(page);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(28, 28, 30)");
  await ctx.close();
});

test("⌘N dodaje zadanie na liście, ⌘⇧N tworzy nową listę", async ({ page }) => {
  test.skip(isPhone(page), "skróty klawiszowe na Macu/Windows");
  await start(page);
  await openList(page, /^Dom/);
  await page.locator("main").click({ position: { x: 400, y: 400 } });
  await page.keyboard.press("Control+n");
  const input = page.getByRole("textbox", { name: "Tytuł nowego zadania" });
  await expect(input).toBeFocused();
  await input.fill("Zadanie ze skrótu");
  await input.press("Enter");
  await input.press("Escape");
  await expect(page.locator(".task", { hasText: "Zadanie ze skrótu" })).toBeVisible();
  await page.keyboard.press("Control+Shift+N");
  const name = page.getByRole("textbox", { name: "Nazwa nowej listy" });
  await expect(name).toBeFocused();
  await name.fill("Zakupy świąteczne");
  await name.press("Enter");
  await expect(page.getByRole("heading", { name: "Zakupy świąteczne" }).or(page.getByRole("textbox", { name: "Nazwa listy" }))).toBeVisible();
});

test("Przenieś do… przenosi zadanie z opisem do innej listy i sekcji", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  await openTask(page, "Raport tygodniowy");
  await page.getByRole("combobox", { name: "Przenieś do…" }).selectOption({ label: "Dom" });
  await expect(page.getByRole("complementary", { name: "Szczegóły zadania" })).toContainText("Dom");
  await page.getByRole("button", { name: /^(Gotowe|Zamknij)$/ }).click();
  await openList(page, /^Dom/);
  await expect(page.locator(".task", { hasText: "Raport tygodniowy" })).toContainText("Co tydzień w piątek");
});

test("opis w Markdown: pogrubienie i link w podglądzie, HTML nie działa", async ({ page }) => {
  await start(page);
  await openList(page, /^Dom/);
  await openTask(page, "Kupić ręcznik papierowy");
  const notes = page.getByRole("textbox", { name: "Notatki" });
  await notes.fill("**Ważne** <b>x</b> [sklep](https://example.com)");
  await notes.blur();
  const preview = page.getByRole("button", { name: "Notatki (kliknij, aby edytować)" });
  await expect(preview.locator("strong")).toHaveText("Ważne");
  await expect(preview.locator("a")).toHaveAttribute("href", "https://example.com");
  await expect(preview.locator("b")).toHaveCount(0);
});

test("usunięcie listy i przywrócenie jej zadania przywraca listę", async ({ page }) => {
  await start(page);
  await openList(page, /^Hobby/);
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  await page.getByRole("menuitem", { name: "Usuń listę…" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń listę" }).click();
  if (isPhone(page) && (await page.getByRole("button", { name: "Listy" }).isVisible())) await page.getByRole("button", { name: "Listy" }).click();
  await expect(page.getByRole("button", { name: /^Hobby/ })).toHaveCount(0);
  await openList(page, /^Ostatnio usunięte/);
  await openTask(page, "Przegląd roweru przed sezonem");
  await expect(page.getByRole("complementary", { name: "Szczegóły zadania" })).toContainText("z listy Hobby");
  await page.getByRole("button", { name: "Przywróć", exact: true }).click();
  await openList(page, /^Hobby/);
  await expect(page.locator(".task", { hasText: "Przegląd roweru przed sezonem" })).toBeVisible();
});

test("„Pokaż wykonane” zostaje po zmianie listy", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  await page.getByRole("menuitem", { name: /Pokaż wykonane/ }).click();
  await expect(page.locator(".task", { hasText: "Nowa umowa wysłana" })).toBeVisible();
  await openList(page, /^Dom/);
  await openList(page, /^Praca/);
  await expect(page.locator(".task", { hasText: "Nowa umowa wysłana" })).toBeVisible();
});

test("motyw z Ustawień: Ciemny zostaje po przeładowaniu", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "Ustawienia" }).first().click();
  await page.getByRole("radio", { name: "Ciemny" }).click();
  await page.getByRole("button", { name: "Gotowe" }).click();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(28, 28, 30)");
  await page.reload();
  await expect(page.locator(".app")).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(28, 28, 30)");
});

test("wybór koloru i ikony: 8 kolorów i 8 ikon", async ({ page }) => {
  await start(page);
  await openList(page, /^Dom/);
  const badge = page.getByRole("button", { name: "Zmień kolor i ikonę" });
  if (isPhone(page)) await badge.click();
  else await badge.dblclick();
  const dlg = page.getByRole("dialog", { name: "Kolor i ikona listy" });
  await expect(dlg.getByRole("button", { name: /^Kolor: / })).toHaveCount(8);
  await expect(dlg.locator(".ic")).toHaveCount(8);
});

test("przeciąganie sekcji nie rusza zadań bez sekcji (w trakcie i po upuszczeniu)", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  const heads = page.locator(".group h2.sec");
  const from = (await heads.nth(1).boundingBox())!; // W toku
  const to = (await heads.nth(0).boundingBox())!; // Sprzedaż
  const first = () => page.locator(".task .title").first();
  await page.mouse.move(from.x + from.width - 60, from.y + from.height / 2);
  await page.mouse.down();
  if (isPhone(page)) await page.waitForTimeout(500);
  await page.mouse.move(from.x + from.width - 60, to.y - 4, { steps: 12 });
  await expect(first()).toHaveText("Strategia na 2027");
  await page.mouse.up();
  await expect(first()).toHaveText("Strategia na 2027");
  await expect(page.locator(".group h2 input").first()).toHaveValue("W toku");
  await page.reload();
});

test("notatka: plik bez pól wyboru otwiera się jako notatka, edycja w miejscu zapisuje od razu", async ({ page }) => {
  await start(page);
  await openList(page, /Pomysły/);
  await expect(page.getByRole("heading", { name: "Pomysły" })).toBeVisible();
  await expect(page.locator(".task")).toHaveCount(0);
  const body = page.getByRole("button", { name: /Treść notatki/ });
  await expect(body.locator("strong")).toHaveText("wycieczka");
  await body.click();
  const area = page.getByRole("textbox", { name: "Treść notatki" });
  await area.press("End");
  await area.pressSequentially("\nNowa linia");
  await area.blur();
  await expect(page.getByRole("button", { name: /Treść notatki/ })).toContainText("Nowa linia");
  if (!isPhone(page)) await expect(page.getByRole("button", { name: "Dodaj nowe zadanie" })).toHaveCount(0);
  else await expect(page.getByRole("button", { name: "Nowe zadanie", exact: true })).toHaveCount(0);
});
