import { expect, test, type Page } from "@playwright/test";

/* Testy na przykładowym vaulcie (?demo): to samo na Macu/Windows (desktop-chrome) i iPhonie (iphone-*). */

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1000) <= 700;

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

test("dodawanie zadania, odhaczanie i cofanie", async ({ page }) => {
  const errors = await start(page);
  await openList(page, /^Inbox/);
  await page.getByRole("button", { name: "Nowe zadanie", exact: true }).first().click();
  const title = page.getByRole("textbox", { name: "Tytuł zadania" });
  await title.fill("Kupić mleko");
  await page.getByRole("textbox", { name: "Tagi" }).fill("zakupy");
  if (isPhone(page)) await page.getByRole("button", { name: "Dodaj", exact: true }).click();
  else await title.press("Enter");
  await expect(page.locator(".task", { hasText: "Kupić mleko" })).toBeVisible();
  if (!isPhone(page)) await page.keyboard.press("Escape");
  const row = page.locator(".task", { hasText: "Kupić mleko" });
  await row.getByRole("button", { name: "Oznacz jako wykonane" }).click();
  await expect(row).toHaveCount(0, { timeout: 3000 });
  await page.keyboard.press(process.platform === "darwin" ? "Meta+z" : "Control+z");
  if (!isPhone(page)) await expect(page.locator(".task", { hasText: "Kupić mleko" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("szczegóły: zmiana tytułu i daty z kalendarza przenosi zadanie do Nadchodzących", async ({ page }) => {
  await start(page);
  await openList(page, /^Inbox/);
  await page.getByText("Sprawdzić narzędzia do zadań").click();
  const ttl = page.getByRole("textbox", { name: "Tytuł", exact: true });
  await ttl.fill("Sprawdzić narzędzia open source");
  await page.getByRole("button", { name: "Następny tydzień" }).click();
  await page.getByRole("button", { name: "12:00" }).click();
  await page.getByRole("button", { name: "Gotowe" }).click();
  await openList(page, /^Nadchodzące/);
  await expect(page.locator(".task", { hasText: "Sprawdzić narzędzia open source" })).toBeVisible();
  await expect(page.locator(".task", { hasText: "Sprawdzić narzędzia open source" })).toContainText("12:00");
});

test("usuwanie z potwierdzeniem i przycisk Cofnij", async ({ page }) => {
  await start(page);
  await openList(page, /Dom/);
  await page.getByText("Ankieta dla architektki").click();
  await page.getByRole("button", { name: "Usuń zadanie" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń zadanie" }).click();
  await expect(page.locator(".task", { hasText: "Ankieta dla architektki" })).toHaveCount(0);
  await page.getByRole("status").getByRole("button", { name: "Cofnij" }).click();
  await expect(page.locator(".task", { hasText: "Ankieta dla architektki" })).toBeVisible();
});

test("nowa lista z szablonu tworzy tablicę z sekcjami i dodawanie w kolumnie", async ({ page }) => {
  await start(page);
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Nowa lista" }).click();
  } else await page.getByRole("button", { name: "Nowa lista" }).click();
  await page.getByRole("button", { name: "Szablony" }).click();
  await page.getByRole("button", { name: /Projekt/ }).click();
  await expect(page.getByRole("textbox", { name: "Nazwa listy" })).toHaveValue("Projekt");
  await page.getByRole("button", { name: "OK" }).click();
  for (const col of ["Do zrobienia", "W toku", "Gotowe"]) await expect(page.locator(".col", { hasText: col })).toBeVisible();
  const col = page.locator(".col", { hasText: "W toku" });
  await col.getByRole("button", { name: "+ Dodaj zadanie" }).click();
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
  await expect(page.getByRole("textbox", { name: "Tytuł zadania" })).toBeFocused();
});

test("ustawienia: ukrywanie list i dane vaulta", async ({ page }) => {
  await start(page);
  if (isPhone(page)) await page.getByRole("button", { name: "Ustawienia" }).click();
  else await page.getByRole("button", { name: "Ustawienia" }).click();
  await expect(page.getByText("Przykładowy vault")).toBeVisible();
  await page.getByRole("switch", { name: /Kiedykolwiek/ }).click();
  await page.getByRole("button", { name: "Gotowe" }).click();
  await expect(page.getByRole("button", { name: /^Kiedykolwiek/ })).toHaveCount(0);
});

test("dziś: zaległe na czerwono, nadchodzące po dniach", async ({ page }) => {
  await start(page);
  await openList(page, /^Dziś/);
  await expect(page.getByRole("heading", { name: "Zaległe" })).toBeVisible();
  await expect(page.locator(".task", { hasText: "Umowa – poprawki" })).toBeVisible();
  await openList(page, /^Nadchodzące/);
  await expect(page.locator("h2.day").first()).toContainText("Jutro");
});
