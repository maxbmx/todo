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

/** Listy inteligentne (Dziś, Nadchodzące…) są domyślnie ukryte – włącza je się w Ustawieniach. */
async function showSmart(page: Page, ...names: string[]) {
  if (isPhone(page) && (await page.getByRole("button", { name: "Listy" }).isVisible())) await page.getByRole("button", { name: "Listy" }).click();
  await page.getByRole("button", { name: "Ustawienia" }).click();
  for (const n of names) await page.getByRole("switch", { name: new RegExp(n) }).click();
  await page.getByRole("button", { name: "Gotowe" }).click();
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
  await page.getByRole("button", { name: /^(Nowe zadanie|Dodaj nowe zadanie)$/ }).first().click();
  const title = page.getByRole("textbox", { name: "Tytuł zadania" });
  await title.fill("Kupić mleko");
  await page.getByRole("textbox", { name: "Tagi" }).fill("zakupy");
  if (isPhone(page)) await page.getByRole("button", { name: "Dodaj", exact: true }).click();
  else await title.press("Enter");
  await expect(page.locator(".task", { hasText: "Kupić mleko" })).toBeVisible();
  if (!isPhone(page)) await page.keyboard.press("Escape");
  const row = page.locator(".task", { hasText: "Kupić mleko" });
  await row.getByRole("button", { name: "Oznacz jako wykonane" }).click();
  // Wykonane zostaje jeszcze 10 s (potem powoli znika), żeby było widać, co się stało.
  await expect(row.locator(".check.done")).toBeVisible();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+z" : "Control+z");
  if (!isPhone(page)) await expect(page.locator(".task", { hasText: "Kupić mleko" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("szczegóły: zmiana tytułu i daty z kalendarza przenosi zadanie do Nadchodzących", async ({ page }) => {
  await start(page);
  await showSmart(page, "Nadchodzące");
  await openList(page, /^Inbox/);
  await page.getByText("Sprawdzić narzędzia do zadań").click();
  const ttl = page.getByRole("textbox", { name: "Tytuł", exact: true });
  await ttl.fill("Sprawdzić narzędzia open source");
  await page.getByRole("button", { name: "Następny tydzień" }).click();
  await page.getByRole("button", { name: "12:00" }).click();
  await page.getByRole("button", { name: /^(Gotowe|Zamknij)$/ }).click();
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

test("usunięte zadanie trafia do Ostatnio usuniętych; przywracanie i opróżnianie", async ({ page }) => {
  await start(page);
  await openList(page, /Dom/);
  await page.getByText("Ankieta dla architektki").click();
  await page.getByRole("button", { name: "Usuń zadanie" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń zadanie" }).click();
  await openList(page, /^Ostatnio usunięte/);
  await expect(page.locator(".task", { hasText: "Ankieta dla architektki" })).toBeVisible();
  await page.getByText("Ankieta dla architektki").click();
  await page.getByRole("button", { name: "Przywróć do Inboxu" }).click();
  await openList(page, /^Inbox/);
  await expect(page.locator(".task", { hasText: "Ankieta dla architektki" })).toBeVisible();
  await page.getByText("Ankieta dla architektki").click();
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
  await expect(page.locator(".task", { hasText: "Ankieta dla architektki" })).toBeVisible();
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
  await expect(page.getByRole("textbox", { name: "Tytuł zadania" })).toBeFocused();
});

test("ustawienia: folder z listami i listy inteligentne", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "Ustawienia" }).click();
  await expect(page.getByText("Folder z listami")).toBeVisible();
  await expect(page.getByText("Pomoc")).toHaveCount(0);
  await page.getByRole("switch", { name: /Kiedykolwiek/ }).click();
  await page.getByRole("button", { name: "Gotowe" }).click();
  await expect(page.getByRole("button", { name: /^Kiedykolwiek/ })).toBeVisible();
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

test("dziś: zaległe na czerwono, nadchodzące po dniach", async ({ page }) => {
  await start(page);
  await showSmart(page, "Dziś", "Nadchodzące");
  await openList(page, /^Dziś/);
  await expect(page.getByRole("heading", { name: "Zaległe" })).toBeVisible();
  await expect(page.locator(".task", { hasText: "Umowa – poprawki" })).toBeVisible();
  await openList(page, /^Nadchodzące/);
  await expect(page.locator("h2.day").first()).toContainText("Jutro");
});
