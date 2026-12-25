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

/** Zaczyna edycję w miejscu: na Macu dwuklik, na telefonie stuknięcie. */
export async function editTask(page: Page, text: string) {
  const title = task(page, text).first().locator(".title");
  if (isPhone(page)) await title.click();
  else await title.dblclick();
  await expect(page.getByRole("textbox", { name: "Tytuł zadania" })).toBeFocused();
}
/** Otwiera menu ⋯ zadania: na Macu po najechaniu, na telefonie z edycji w miejscu (w koszu od razu). */
export async function taskMenu(page: Page, text: string) {
  const row = task(page, text).first();
  const more = page.getByRole("button", { name: new RegExp(`^Więcej: .*${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) }).first();
  if (!isPhone(page)) await row.hover();
  else if (!(await more.isVisible())) await row.locator(".title").click();
  await more.click();
  await expect(page.getByRole("menu")).toBeVisible();
}
/** Pozycja z menu zadania. */
export async function taskAction(page: Page, text: string, action: string) {
  await taskMenu(page, text);
  await page.getByRole("menuitem", { name: action, exact: true }).click();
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
export const task = (page: Page, text: string) => page.locator(".task:not(.leaving)", { hasText: text });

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

type Demo = { read(p: string): Promise<string>; list(f: string): Promise<{ path: string }[]>; external(p: string, c: string): void; failWrites: boolean | string };
type DemoWindow = { __demo: Demo };

/** Pliki trybu pokazowego (?demo): treść każdego pliku z folderu todo/. */
export const files = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(async () => {
    const d = (window as unknown as DemoWindow).__demo;
    return Object.fromEntries(await Promise.all((await d.list("todo")).map(async (f) => [f.path.replace("todo/", ""), await d.read(f.path)])));
  });
/** Jeden plik trybu pokazowego; "" gdy go nie ma. */
export const file = async (page: Page, name: string): Promise<string> => (await files(page))[name] ?? "";
/** Zmiana pliku z zewnątrz (jak Obsidian albo iCloud). */
export const external = (page: Page, name: string, content: string): Promise<void> =>
  page.evaluate(([n, c]) => (window as unknown as DemoWindow).__demo.external(`todo/${n}`, c), [name, content] as const);
/** Włącza / wyłącza błąd zapisu (tekst = tylko pliki, których nazwa go zawiera). */
export const failWrites = (page: Page, on: boolean | string): Promise<void> =>
  page.evaluate((v) => void ((window as unknown as DemoWindow).__demo.failWrites = v), on);
/** ⌘Z / ⇧⌘Z – aplikacja przyjmuje też Ctrl, więc działa na każdym systemie testów. */
export const undo = (page: Page) => page.keyboard.press("Control+z");
export const redo = (page: Page) => page.keyboard.press("Control+Shift+z");

/** Przełącza bieżącą listę na tablicę. */
export async function board(page: Page) {
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Więcej", exact: true }).click();
    await page.getByRole("menuitem", { name: "Pokaż jako tablicę" }).click();
  } else await page.getByRole("button", { name: "Tablica" }).click();
  await expect(page.locator(".board")).toBeVisible();
}
/** Dodaje sekcję z menu listy. */
export async function addSection(page: Page, name: string) {
  await page.getByRole("button", { name: "Więcej", exact: true }).first().click();
  await page.getByRole("menuitem", { name: "Dodaj nową sekcję" }).click();
  const field = page.locator(".col-input, .hdr.sec input").last();
  await expect(field).toBeFocused();
  await field.fill(name);
  await field.press("Enter");
}
/** Nazwy sekcji w kolejności na ekranie (lista albo tablica). */
export const sections = (page: Page): Promise<string[]> =>
  page.locator(".hdr.sec input, .col:not(.loose) .name").evaluateAll((els) => els.map((e) => (e instanceof HTMLInputElement ? e.value : (e.textContent ?? ""))));
/** Podnosi element w punkcie (mysz: ruch, telefon: przytrzymanie) i prowadzi do celu; nie puszcza. */
export async function lift(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  if (isPhone(page)) await page.waitForTimeout(450);
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / 12, from.y + ((to.y - from.y) * i) / 12);
    await page.waitForTimeout(16);
  }
}

/** „Przenieś do…” – cel jak w menu: „Lista” albo „Lista › Sekcja”. */
export async function moveTask(page: Page, text: string, target: string) {
  await taskAction(page, text, "Przenieś do…");
  await page.getByRole("menuitem", { name: target, exact: true }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
}
