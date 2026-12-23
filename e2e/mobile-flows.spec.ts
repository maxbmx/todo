import { expect, test, type Page } from "@playwright/test";

/* Wszystkie główne czynności wykonywane palcem na telefonie (przykładowy vault). */

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1000) <= 700;

test.beforeEach(async ({ page }) => {
  test.skip(!isPhone(page), "tylko telefon");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  (page as unknown as { errors: string[] }).errors = errors;
  await page.goto("./?demo");
  await expect(page.locator(".app")).toBeVisible();
});

test.afterEach(async ({ page }) => {
  expect((page as unknown as { errors: string[] }).errors ?? []).toEqual([]);
});

const home = async (page: Page) => {
  const b = page.getByRole("button", { name: "Listy" });
  if (await b.isVisible()) await b.click();
  await expect(page.getByRole("heading", { name: "Listy" })).toBeVisible();
};
const rowOf = (page: Page, name: RegExp | string) => page.locator(".home .row, .home [data-lrow] .nav", { hasText: name });
const open = async (page: Page, name: RegExp) => {
  await home(page);
  await rowOf(page, name).first().click();
};
/** Listy inteligentne (Dziś, Nadchodzące, Zrobione…) są domyślnie ukryte – włącza je się w Ustawieniach. */
const showSmart = async (page: Page, ...names: string[]) => {
  await home(page);
  await page.getByRole("button", { name: "Ustawienia" }).click();
  for (const n of names) await page.getByRole("switch", { name: n }).click();
  await page.getByRole("button", { name: "Gotowe" }).click();
};
const task = (page: Page, text: string) => page.locator(".task", { hasText: text });

async function swipe(page: Page, text: string, dx: number) {
  const box = (await task(page, text).boundingBox())!;
  const y = box.y + box.height / 2;
  const x0 = dx < 0 ? box.x + box.width - 30 : box.x + 60;
  await page.mouse.move(x0, y);
  await page.mouse.down();
  await page.mouse.move(x0 + dx, y, { steps: 10 });
  await page.mouse.up();
}

test("nowe zadanie z datą i godziną", async ({ page }) => {
  await open(page, /Dom/);
  await page.getByRole("button", { name: "Nowe zadanie", exact: true }).click();
  await page.getByRole("textbox", { name: "Tytuł zadania" }).fill("Kupić farbę");
  await page.getByRole("textbox", { name: "Notatki" }).fill("Biała matowa");
  await page.getByRole("textbox", { name: "Tagi" }).fill("budowa");
  await page.getByRole("button", { name: /Data i godzina/ }).click();
  await page.locator(".pop").getByRole("button", { name: "Jutro", exact: true }).click();
  await page.locator(".pop").getByRole("button", { name: "9:00", exact: true }).click();
  await page.locator(".pop").getByRole("button", { name: "Gotowe" }).click();
  await expect(page.getByRole("button", { name: /Jutro.*9:00/ })).toBeVisible();
  await page.getByRole("button", { name: "Dodaj", exact: true }).click();
  const t = task(page, "Kupić farbę");
  await expect(t).toBeVisible();
  await expect(t).toContainText("Biała matowa");
  await expect(t).toContainText("Jutro · 9:00 · #budowa");
  await expect(page.locator(".sheet")).toHaveCount(0);
});

test("szybkie dodawanie z ekranu list trafia do Inboxu", async ({ page }) => {
  await page.getByRole("button", { name: "Nowe zadanie w Inbox" }).click();
  await page.getByRole("textbox", { name: "Tytuł zadania" }).fill("Zadzwonić do banku");
  await page.getByRole("button", { name: "Dodaj", exact: true }).click();
  await open(page, /Inbox/);
  await expect(task(page, "Zadzwonić do banku")).toBeVisible();
});

test("Anuluj i stuknięcie w tło zamykają nowe zadanie bez zapisu", async ({ page }) => {
  await open(page, /Inbox/);
  await page.getByRole("button", { name: "Nowe zadanie", exact: true }).click();
  await page.getByRole("textbox", { name: "Tytuł zadania" }).fill("Nie zapisuj");
  await page.getByRole("button", { name: "Anuluj" }).click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(task(page, "Nie zapisuj")).toHaveCount(0);
  await page.getByRole("button", { name: "Nowe zadanie", exact: true }).click();
  await page.mouse.click(200, 60);
  await expect(page.locator(".sheet")).toHaveCount(0);
});

test("przesunięcie w prawo odhacza, Cofnij przywraca", async ({ page }) => {
  await open(page, /Inbox/);
  await swipe(page, "Sprawdzić narzędzia", 150);
  // wykonane zostaje jeszcze 10 s, potem powoli znika
  await expect(task(page, "Sprawdzić narzędzia").locator(".check.done")).toBeVisible();
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(task(page, "Sprawdzić narzędzia").locator(".check.done")).toHaveCount(0);
});

test("przesunięcie w lewo i Usuń, z potwierdzeniem i cofnięciem", async ({ page }) => {
  await open(page, /Inbox/);
  await swipe(page, "Sprawdzić narzędzia", -150);
  await page.getByRole("button", { name: "Usuń", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: /Usuń/ }).click();
  await expect(task(page, "Sprawdzić narzędzia")).toHaveCount(0);
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(task(page, "Sprawdzić narzędzia")).toBeVisible();
});

test("stuknięcie w odsłonięty wiersz chowa Usuń, nie otwiera szczegółów", async ({ page }) => {
  await open(page, /Inbox/);
  await swipe(page, "Sprawdzić narzędzia", -150);
  await task(page, "Sprawdzić narzędzia").locator(".title").click();
  await expect(page.getByRole("button", { name: "Usuń", exact: true })).toBeHidden();
  await expect(page.locator(".sheet")).toHaveCount(0);
});

test("szczegóły: tytuł, notatki, tagi, przeniesienie do innej listy", async ({ page }) => {
  await open(page, /Inbox/);
  await task(page, "Sprawdzić narzędzia").locator(".title").click();
  const sheet = page.getByRole("complementary", { name: "Szczegóły zadania" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("textbox", { name: "Tytuł" }).fill("Sprawdzić narzędzia AI");
  await sheet.getByRole("textbox", { name: "Notatki" }).fill("Porównać trzy");
  await sheet.getByRole("textbox", { name: "Tagi" }).fill("ai");
  await sheet.getByRole("textbox", { name: "Tagi" }).blur();
  await sheet.getByRole("button", { name: "Dom", exact: true }).click();
  await expect(sheet.getByRole("button", { name: "Dom", exact: true })).toHaveClass(/on/);
  await sheet.getByRole("button", { name: "Gotowe" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(task(page, "Sprawdzić narzędzia AI")).toHaveCount(0);
  await open(page, /Dom/);
  const t = task(page, "Sprawdzić narzędzia AI");
  await expect(t).toBeVisible();
  await expect(t).toContainText("Porównać trzy");
  await expect(t).toContainText("#ai");
});

test("szczegóły: data z kalendarza przenosi do Nadchodzących", async ({ page }) => {
  await showSmart(page, "Nadchodzące");
  await open(page, /Inbox/);
  await task(page, "Sprawdzić narzędzia").locator(".title").click();
  const sheet = page.getByRole("complementary", { name: "Szczegóły zadania" });
  await sheet.getByRole("button", { name: "Następny miesiąc" }).click();
  await sheet.getByRole("button", { name: /^\S+ 15 / }).click();
  await sheet.getByRole("button", { name: "18:00", exact: true }).click();
  await sheet.getByRole("button", { name: "Gotowe" }).click();
  await expect(task(page, "Sprawdzić narzędzia")).toContainText("18:00");
  await open(page, /Nadchodzące/);
  await expect(task(page, "Sprawdzić narzędzia")).toBeVisible();
});

test("szczegóły: oznacz jako wykonane i usuń", async ({ page }) => {
  await open(page, /Inbox/);
  await task(page, "Sprawdzić narzędzia").locator(".title").click();
  const sheet = page.getByRole("complementary", { name: "Szczegóły zadania" });
  await sheet.getByRole("button", { name: "Oznacz jako wykonane" }).click();
  await expect(sheet.getByRole("button", { name: "Przywróć jako niewykonane" })).toBeVisible();
  await sheet.getByRole("button", { name: "Usuń zadanie" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Usuń/ }).click();
  await expect(sheet).toHaveCount(0);
});

test("odhaczenie kółkiem", async ({ page }) => {
  await open(page, /Inbox/);
  await task(page, "Sprawdzić narzędzia").getByRole("button", { name: "Oznacz jako wykonane" }).click();
  await expect(task(page, "Sprawdzić narzędzia").locator(".check.done")).toBeVisible();
  await showSmart(page, "Zrobione");
  await open(page, /Zrobione/);
  await expect(task(page, "Sprawdzić narzędzia")).toBeVisible();
});

test("dwa stuknięcia w puste miejsce otwierają nowe zadanie", async ({ page }) => {
  await open(page, /Inbox/);
  await page.locator("main").dblclick({ position: { x: 200, y: 600 } });
  await expect(page.getByRole("textbox", { name: "Tytuł zadania" })).toBeVisible();
});

test("sekcje: nowa, zmiana nazwy, usunięcie", async ({ page }) => {
  await open(page, /Dom/);
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  await page.getByRole("menuitem", { name: "Dodaj nową sekcję" }).click();
  const name = page.getByRole("textbox", { name: "Nazwa sekcji" }).last();
  await expect(name).toBeFocused();
  await name.fill("Ogród");
  await name.press("Enter");
  await expect(page.getByRole("textbox", { name: "Nazwa sekcji" }).last()).toHaveValue("Ogród");
  await page.getByRole("button", { name: "Więcej: Ogród" }).click();
  await page.getByRole("menuitem", { name: "Dodaj zadanie" }).click();
  await page.getByRole("textbox", { name: "Tytuł zadania" }).fill("Skosić trawę");
  await page.getByRole("button", { name: "Dodaj", exact: true }).click();
  await expect(page.locator(".group").last().locator(".task", { hasText: "Skosić trawę" })).toBeVisible();
  await page.getByRole("button", { name: "Więcej: Ogród" }).click();
  await page.getByRole("menuitem", { name: "Usuń sekcję" }).click();
  await expect(page.getByRole("textbox", { name: "Nazwa sekcji" })).toHaveCount(0);
  await expect(task(page, "Skosić trawę")).toBeVisible();
});

test("tablica: przełączenie, dodanie w kolumnie, przeciągnięcie karty", async ({ page }) => {
  await open(page, /Praca/);
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  await page.getByRole("menuitem", { name: "Pokaż jako tablicę" }).click();
  await expect(page.locator(".board")).toBeVisible();
  const col = page.locator(".col", { hasText: "W toku" });
  await col.getByRole("button", { name: /Dodaj zadanie/ }).click();
  const ta = col.getByRole("textbox");
  await ta.fill("Nowa karta");
  await ta.press("Enter");
  await expect(col.locator(".task", { hasText: "Nowa karta" })).toBeVisible();
  await page.keyboard.press("Escape");
  // przeciągnij kartę w lewo: przy krawędzi tablica sama się przewija do kolumny Sprzedaż
  const src = (await col.locator(".task", { hasText: "Nowa karta" }).boundingBox())!;
  await page.mouse.move(src.x + 20, src.y + 10);
  await page.mouse.down();
  await page.mouse.move(src.x + 30, src.y + 20, { steps: 3 });
  await page.mouse.move(8, src.y + 20, { steps: 10 });
  const sales = page.locator(".col", { hasText: "Sprzedaż" });
  await expect.poll(async () => { const b = await sales.boundingBox(); return !!b && b.x < 30 && b.x + b.width > 60; }, { timeout: 5000 }).toBe(true);
  await page.mouse.move(40, src.y + 30, { steps: 3 });
  await page.mouse.up();
  await expect(page.locator(".col", { hasText: "Sprzedaż" }).locator(".task", { hasText: "Nowa karta" })).toBeVisible();
  // z powrotem na listę
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  await page.getByRole("menuitem", { name: "Pokaż jako listę" }).click();
  await expect(page.locator(".board")).toHaveCount(0);
});

test("nowa lista w miejscu, zmiana nazwy i koloru, usunięcie", async ({ page }) => {
  await page.getByRole("button", { name: "Nowa lista" }).click();
  await page.getByRole("textbox", { name: "Nazwa nowej listy" }).fill("Remont");
  await page.getByRole("textbox", { name: "Nazwa nowej listy" }).press("Enter");
  const title = page.getByRole("textbox", { name: "Nazwa listy" });
  await expect(title).toHaveValue("Remont");
  await title.fill("Remont łazienki");
  await title.press("Enter");
  // stuknięcie w ikonę listy w nagłówku: kolor i ikona
  await page.getByRole("button", { name: "Zmień kolor i ikonę" }).click();
  await page.getByRole("dialog", { name: "Kolor i ikona listy" }).getByRole("button", { name: "Kolor #ff9500" }).click();
  await page.getByRole("dialog", { name: "Kolor i ikona listy" }).getByRole("button", { name: "Dom", exact: true }).click();
  await page.mouse.click(5, 5);
  await expect(page.getByRole("dialog", { name: "Kolor i ikona listy" })).toHaveCount(0);
  await home(page);
  await expect(rowOf(page, "Remont łazienki")).toBeVisible();
  await open(page, /Remont łazienki/);
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  await page.getByRole("menuitem", { name: /Usuń listę/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Usuń/ }).click();
  await expect(page.getByRole("heading", { name: "Listy" })).toBeVisible();
  await expect(rowOf(page, "Remont")).toHaveCount(0);
});

test("wyszukiwanie i otwarcie wyniku", async ({ page }) => {
  await page.getByRole("textbox", { name: "Szukaj" }).click();
  await page.getByRole("textbox", { name: "Szukaj zadań" }).fill("płytki");
  await expect(page.locator(".task")).toHaveCount(1);
  await page.locator(".task .title").first().click();
  await expect(page.getByRole("complementary", { name: "Szczegóły zadania" })).toBeVisible();
});

test("ustawienia: włączenie listy inteligentnej", async ({ page }) => {
  await page.getByRole("button", { name: "Ustawienia" }).click();
  await page.getByRole("switch", { name: "Kiedykolwiek" }).click();
  await page.getByRole("button", { name: "Gotowe" }).click();
  await expect(page.locator(".home .row", { hasText: "Kiedykolwiek" })).toBeVisible();
});

test("pokaż wykonane w liście", async ({ page }) => {
  await open(page, /Praca/);
  await expect(task(page, "Nowa umowa wysłana")).toHaveCount(0);
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  await page.getByRole("menuitem", { name: /Pokaż wykonane/ }).click();
  await expect(task(page, "Nowa umowa wysłana")).toBeVisible();
});

test("zmiana nazwy listy w nagłówku", async ({ page }) => {
  await open(page, /Dom/);
  const t = page.getByRole("textbox", { name: "Nazwa listy" });
  await t.fill("Dom i ogród");
  await t.press("Enter");
  await home(page);
  await expect(rowOf(page, "Dom i ogród")).toBeVisible();
});
