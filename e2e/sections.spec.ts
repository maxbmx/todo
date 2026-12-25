import { expect, test, type Page } from "@playwright/test";
import { taskMenu, addSection, board, file, isPhone, lift, open, openList, phoneOnly, sections, start, task } from "./helpers";

/* Wymagania: specs/004-sections/spec.md (004 – sekcje). Nazwa testu zaczyna się od ID wymagań. */

const col = (page: Page, name: string) => page.locator(".col", { has: page.locator(".name", { hasText: name }) });

test("SEC-06 DND-02 regresja: Inbox, tablica: dodanie zadania nie przestawia sekcji, pustą da się przenieść", async ({ page }) => {
  await start(page);
  await openList(page, /^Inbox/);
  await board(page);
  for (const n of ["Alfa", "Beta", "Gama"]) await addSection(page, n);
  await expect.poll(() => sections(page)).toEqual(["Alfa", "Beta", "Gama"]);
  await col(page, "Gama").getByRole("button", { name: "Dodaj zadanie" }).click();
  await page.keyboard.type("Zadanie w Gamie");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(task(page, "Zadanie w Gamie")).toBeVisible();
  expect(await sections(page)).toEqual(["Alfa", "Beta", "Gama"]);
  // pusta Beta przed pustą Alfę
  await col(page, "Alfa").evaluate((e) => e.scrollIntoView({ inline: "start" }));
  await page.waitForTimeout(400);
  const a = (await col(page, "Alfa").boundingBox())!;
  const b = (await col(page, "Beta").locator("h2").boundingBox())!;
  await lift(page, { x: b.x + 20, y: b.y + 8 }, { x: a.x + 10, y: b.y + 8 });
  await page.mouse.up();
  await expect.poll(() => sections(page)).toEqual(["Beta", "Alfa", "Gama"]);
  expect((await file(page, "inbox.md")).match(/^## .*/gm)).toEqual(["## Beta", "## Alfa", "## Gama"]);
  await openList(page, /^Dom/);
  await openList(page, /^Inbox/);
  expect(await sections(page)).toEqual(["Beta", "Alfa", "Gama"]);
});

test("SEC-06 SEC-02 regresja: lista: zmiana nazwy i usunięcie ostatniego zadania nie przestawiają sekcji", async ({ page }) => {
  await start(page);
  await openList(page, /^Hobby/);
  for (const n of ["Pierwsza", "Druga", "Trzecia"]) await addSection(page, n);
  await page.getByRole("button", { name: "Więcej: Druga" }).click();
  await page.getByRole("menuitem", { name: "Dodaj zadanie" }).click();
  await page.keyboard.type("Jedyne");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(task(page, "Jedyne")).toBeVisible();
  const want = ["Pierwsza", "Druga", "Trzecia"];
  for (let i = 0; i < 3; i++) {
    want[i] += " nowa";
    const f = page.locator(".hdr.sec input").nth(i);
    await f.fill(want[i]!);
    await f.press("Enter");
    await expect.poll(() => sections(page)).toEqual(want);
  }
  expect((await file(page, "hobby.md")).match(/^## .*/gm)).toEqual(want.map((n) => `## ${n}`));
});

test("SEC-02 regresja: zaznaczanie tekstu myszą w nazwie nie podnosi sekcji", async ({ page }) => {
  test.skip(isPhone(page), "zaznaczanie myszą");
  await start(page);
  await openList(page, /^Praca/);
  const f = page.locator(".hdr.sec input").first();
  await f.click();
  const b = (await f.boundingBox())!;
  await page.mouse.move(b.x + 2, b.y + 8);
  await page.mouse.down();
  await page.mouse.move(b.x + 50, b.y + 9, { steps: 6 });
  await expect(page.locator(".group.lifted")).toHaveCount(0);
  await page.mouse.up();
  await expect(f).toBeFocused();
  expect(await f.evaluate((e: HTMLInputElement) => e.selectionEnd! - e.selectionStart!)).toBeGreaterThan(2);
});

test("SEC-02 GEN-01: nazwa sekcji 18 px bez kreski w liście i na tablicy, długa nazwa nie wypycha licznika", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  const look = (sel: string) => page.locator(sel).first().evaluate((e) => { const s = getComputedStyle(e); return [s.fontSize, s.lineHeight, s.fontWeight, getComputedStyle(e.closest("h2")!).boxShadow]; });
  expect(await look(".hdr.sec input")).toEqual(["18px", "24px", "600", "none"]);
  await page.locator(".hdr.sec input").first().fill("Bardzo długa nazwa sekcji, która nie mieści się w jednej kolumnie");
  await page.keyboard.press("Enter");
  await board(page);
  const long = page.locator(".col[data-sec^='Bardzo']");
  expect(await look(".col[data-sec] .name")).toEqual(["18px", "24px", "600", "none"]);
  const c = (await long.boundingBox())!;
  const n = (await long.locator(".count").boundingBox())!;
  expect(n.x + n.width).toBeLessThanOrEqual(c.x + c.width);
  const h = (await long.locator("h2").boundingBox())!.height;
  await long.locator(".name").dblclick();
  await expect(page.locator(".col-input")).toHaveCSS("font-size", "18px");
  expect((await long.locator("h2").boundingBox())!.height).toBe(h);
});

test("GEN-03 regresja: menu sekcji i zadania wygląda jak menu listy", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  const look = () => page.getByRole("menuitem").first().evaluate((e) => { const s = getComputedStyle(e); return [s.fontWeight, s.fontSize, s.lineHeight, s.padding, s.color]; });
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  const list = await look();
  expect(list[0]).toBe("400");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await page.getByRole("button", { name: "Więcej: W toku" }).click();
  expect(await look()).toEqual(list);
  await page.keyboard.press("Escape");
  await taskMenu(page, "Umowa – poprawki");
  expect(await look()).toEqual(list);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Więcej: W toku" }).click();
  // klawiatura: strzałki po pozycjach, Esc zamyka i wraca do przycisku
  if (!isPhone(page)) {
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem", { name: "Dodaj zadanie" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem", { name: "Usuń sekcję" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Więcej: W toku" })).toBeFocused();
  }
});

test.describe("iPhone", () => {
  phoneOnly();

  test("SEC-01 SEC-02 SEC-03 iPhone: sekcje: nowa, zmiana nazwy, usunięcie", async ({ page }) => {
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
    await page.getByRole("textbox", { name: "Tytuł nowego zadania" }).fill("Skosić trawę");
    await page.getByRole("textbox", { name: "Tytuł nowego zadania" }).press("Enter");
    await expect(page.locator(".group").last().locator(".task", { hasText: "Skosić trawę" })).toBeVisible();
    await page.getByRole("button", { name: "Więcej: Ogród" }).click();
    await page.getByRole("menuitem", { name: "Usuń sekcję" }).click();
    await expect(page.getByRole("textbox", { name: "Nazwa sekcji" })).toHaveCount(0);
    await expect(task(page, "Skosić trawę")).toBeVisible();
  });
});
