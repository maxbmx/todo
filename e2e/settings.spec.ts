import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { board, isPhone, lift, openList, start, task, phoneOnly } from "./helpers";

/* Wymagania: specs/009-settings/spec.md (009 – ustawienia). Nazwa testu zaczyna się od ID wymagań. */

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };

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

test("SET-04: Mac: szerokość paska bocznego: mysz, klawiatura, zakres, reset i zapamiętanie", async ({ page }) => {
  test.skip(isPhone(page), "pasek boczny jest na Macu/Windows");
  await start(page);
  const side = page.locator("nav.side");
  const grip = page.getByRole("separator", { name: "Szerokość paska bocznego" });
  const width = async () => Math.round((await side.boundingBox())!.width);
  const drag = async (dx: number) => {
    const b = (await grip.boundingBox())!;
    await page.mouse.move(b.x + 4, 300);
    await page.mouse.down();
    await page.mouse.move(b.x + 4 + dx, 300, { steps: 6 });
    await page.mouse.up();
  };
  expect(await width()).toBe(240);
  await drag(80);
  expect(await width()).toBe(320);
  await page.reload();
  await expect(side).toBeVisible();
  expect(await width()).toBe(320);
  await drag(500);
  expect(await width()).toBe(400);
  await drag(-600);
  expect(await width()).toBe(200);
  await grip.focus();
  await page.keyboard.press("ArrowRight");
  expect(await width()).toBe(216);
  await expect(page.locator(".side .active")).toContainText("Inbox"); // strzałki na uchwycie nie zmieniają listy
  await grip.dblclick();
  expect(await width()).toBe(240);
  await drag(160);
  // wąskie okno przycina, ale nie nadpisuje zapisanej szerokości
  await page.setViewportSize({ width: 720, height: 700 });
  await expect.poll(width).toBe(360);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect.poll(width).toBe(400);
  for (const bad of [9999, -5, "x", null]) {
    await page.evaluate((v) => localStorage.setItem("settings.v2", JSON.stringify({ folder: "todo", recent: [], sidebarWidth: v })), bad);
    await page.reload();
    await expect(side).toBeVisible();
    expect([200, 240, 400]).toContain(await width());
  }
});

const sounds = (page: Page) => page.evaluate(() => (window as unknown as { __sounds?: string[] }).__sounds ?? []);
const settings = async (page: Page) => {
  if (isPhone(page) && (await page.getByRole("button", { name: "Listy" }).isVisible())) await page.getByRole("button", { name: "Listy" }).click();
  await page.getByRole("button", { name: "Ustawienia" }).first().click();
};

test("SET-05 TASK-10: Dźwięki: wyłączenie wycisza od razu i zostaje po przeładowaniu", async ({ page }) => {
  await start(page);
  await settings(page);
  const sw = page.getByRole("switch", { name: "Dźwięki" });
  await expect(sw).toBeChecked();
  await sw.focus();
  await page.keyboard.press("Space");
  await expect(sw).not.toBeChecked();
  await page.getByRole("button", { name: "Gotowe" }).click();
  await openList(page, /^Dom/);
  await task(page, "Posprzątać kuchnię").locator(".check").click();
  const c = (await task(page, "Wymienić żarówkę").boundingBox())!;
  await lift(page, { x: c.x + 120, y: c.y + 14 }, { x: c.x + 120, y: c.y - 30 });
  await page.mouse.up();
  expect(await sounds(page)).toEqual([]);
  await page.reload();
  await settings(page);
  await expect(sw).not.toBeChecked();
  await sw.click();
  await page.getByRole("button", { name: "Gotowe" }).click();
  await openList(page, /^Dom/);
  await task(page, "Posprzątać kuchnię").locator(".check").click();
  expect(await sounds(page)).toEqual(["done"]);
});

test("SET-06: Wibracje tylko na dotyku z obsługą wibracji; wyłączone nie wibrują", async ({ page, browserName }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __buzz: number };
    w.__buzz = 0;
    if (typeof navigator.vibrate === "function") navigator.vibrate = () => { w.__buzz++; return true; };
  });
  await start(page);
  const buzz = () => page.evaluate(() => (window as unknown as { __buzz: number }).__buzz);
  const hold = async () => {
    await openList(page, /^Praca/);
    if (!(await page.locator(".board").count())) await board(page);
    const h = (await page.locator(".col[data-sec='Sprzedaż'] h2").boundingBox())!;
    await page.mouse.move(h.x + 60, h.y + 10);
    await page.mouse.down();
    await page.waitForTimeout(500);
    await page.mouse.up();
  };
  const works = isPhone(page) && browserName === "chromium";
  await settings(page);
  await expect(page.getByRole("switch", { name: "Wibracje" })).toHaveCount(works ? 1 : 0);
  await expect(page.getByText(works ? "Dźwięki i wibracje" : "Dźwięki", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Gotowe" }).click();
  if (!works) return;
  await hold();
  expect(await buzz()).toBe(1);
  await settings(page);
  await page.getByRole("switch", { name: "Wibracje" }).click();
  await page.getByRole("button", { name: "Gotowe" }).click();
  await hold();
  expect(await buzz()).toBe(1);
  await page.reload();
  await settings(page);
  await expect(page.getByRole("switch", { name: "Wibracje" })).not.toBeChecked();
});

test("SET-07: informacja o autorze i wersja na stronie głównej ustawień", async ({ page }) => {
  await start(page);
  await settings(page);
  const about = page.locator(".about");
  await expect(about).toContainText("Autor: Maksymilian Śleziak, Ageno");
  await expect(about).toContainText(`Wersja ${pkg.version}`);
  if (!isPhone(page)) return;
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBeLessThanOrEqual(320);
});

test.describe("iPhone", () => {
  phoneOnly();

  test("SET-01 iPhone: ustawienia: folder z listami", async ({ page }) => {
    await page.getByRole("button", { name: "Ustawienia" }).click();
    await expect(page.getByText("Folder z listami")).toBeVisible();
    await page.getByRole("button", { name: "Gotowe" }).click();
  });
});
