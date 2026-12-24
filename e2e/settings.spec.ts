import { expect, test } from "@playwright/test";
import { isPhone, start, phoneOnly } from "./helpers";

/* Wymagania: specs/009-settings/spec.md (009 – ustawienia). Nazwa testu zaczyna się od ID wymagań. */

test("SET-01: ekran startowy prosi o folder vaulta i pozwala wypróbować", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Todo" })).toBeVisible();
  await expect(page.getByText(/folder z notatkami/)).toBeVisible();
  await page.getByRole("button", { name: "Wypróbuj na przykładowym vaulcie" }).click();
  await expect(page.locator(".app")).toBeVisible();
});

test("SET-01: ustawienia: folder z listami, bez powiadomień i list inteligentnych", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "Ustawienia" }).click();
  await expect(page.getByText("Folder z listami")).toBeVisible();
  await expect(page.getByText("Pomoc")).toHaveCount(0);
  await expect(page.getByText("Powiadomienia")).toHaveCount(0);
  await expect(page.getByRole("switch")).toHaveCount(0);
  await page.getByRole("button", { name: "Gotowe" }).click();
});

test("SET-03: Mac: pasek boczny chowa się przyciskiem i ⌘\\, wysuwa po najechaniu", async ({ page }) => {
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

test("SET-02 GEN-02: ciemny motyw: tło i karta z tokenów", async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: "dark" });
  const page = await ctx.newPage();
  await start(page);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(28, 28, 30)");
  await ctx.close();
});

test("SET-02: motyw z Ustawień: Ciemny zostaje po przeładowaniu", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "Ustawienia" }).first().click();
  await page.getByRole("radio", { name: "Ciemny" }).click();
  await page.getByRole("button", { name: "Gotowe" }).click();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(28, 28, 30)");
  await page.reload();
  await expect(page.locator(".app")).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(28, 28, 30)");
});

test.describe("iPhone", () => {
  phoneOnly();

  test("SET-01 iPhone: ustawienia: tylko folder z listami", async ({ page }) => {
    await page.getByRole("button", { name: "Ustawienia" }).click();
    await expect(page.getByText("Folder z listami")).toBeVisible();
    await expect(page.getByRole("switch")).toHaveCount(0);
    await page.getByRole("button", { name: "Gotowe" }).click();
  });
});
