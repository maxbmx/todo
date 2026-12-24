import { expect, test, type Page } from "@playwright/test";

/* Wspólne funkcje testów e2e (przykładowy vault: ?demo). */

export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1000) <= 700;

/** Otwiera aplikację w trybie pokazowym; zwraca listę błędów strony. */
export async function start(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("./?demo");
  await expect(page.locator(".app")).toBeVisible();
  return errors;
}

/** Otwiera listę: na Macu w pasku bocznym, na telefonie z ekranu „Listy”. */
export async function openList(page: Page, name: RegExp) {
  if (isPhone(page) && (await page.getByRole("button", { name: "Listy" }).isVisible())) await page.getByRole("button", { name: "Listy" }).click();
  await page.getByRole("button", { name }).first().click();
}

/** Otwiera szczegóły zadania: na Macu klik, na telefonie stuknięcie (edycja w miejscu) i ⓘ „Szczegóły”. */
export async function openTask(page: Page, text: string) {
  await page.locator(".task", { hasText: text }).first().locator(".title, .edit-input").first().click();
  const info = page.getByRole("button", { name: "Szczegóły", exact: true });
  if (isPhone(page) && (await info.count())) await info.click();
}

/** Testy tylko na telefon: wywołać w `test.describe("iPhone", …)`. Otwiera aplikację i na końcu sprawdza, że strona nie zgłosiła błędów. */
export function phoneOnly() {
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
}

/** Ekran „Listy” na telefonie. */
export const home = async (page: Page) => {
  const b = page.getByRole("button", { name: "Listy" });
  if (await b.isVisible()) await b.click();
  await expect(page.getByRole("heading", { name: "Listy" })).toBeVisible();
};
export const rowOf = (page: Page, name: RegExp | string) => page.locator(".home .row, .home [data-lrow] .nav", { hasText: name });
export const open = async (page: Page, name: RegExp) => {
  await home(page);
  await rowOf(page, name).first().click();
};
export const task = (page: Page, text: string) => page.locator(".task", { hasText: text });

/** Przesunięcie wiersza zadania (dx > 0 w prawo). */
export async function swipe(page: Page, text: string, dx: number) {
  const box = (await task(page, text).boundingBox())!;
  const y = box.y + box.height / 2;
  const x0 = dx < 0 ? box.x + box.width - 30 : box.x + 60;
  await page.mouse.move(x0, y);
  await page.mouse.down();
  await page.mouse.move(x0 + dx, y, { steps: 10 });
  await page.mouse.up();
}
