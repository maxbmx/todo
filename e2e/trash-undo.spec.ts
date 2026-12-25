import { expect, test } from "@playwright/test";
import { isPhone, openTask, start, openList, open, task, swipe, phoneOnly, home } from "./helpers";

/* Wymagania: specs/006-trash-undo/spec.md (006 – kosz i cofanie). Nazwa testu zaczyna się od ID wymagań. */

test("UNDO-07: w Ostatnio usuniętych wiersz bez nazwy listy", async ({ page }) => {
  const errors = await start(page);
  await openList(page, /^Dom/);
  await openTask(page, "Kupić ręcznik papierowy");
  await page.getByRole("button", { name: "Usuń zadanie" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń zadanie" }).click();
  if (isPhone(page)) await home(page);
  await page.getByRole("button", { name: /Ostatnio usunięte/ }).first().click();
  await expect(task(page, "Kupić ręcznik papierowy")).toBeVisible();
  await expect(task(page, "Kupić ręcznik papierowy").locator(".meta")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("UNDO-01: usuwanie z potwierdzeniem i przycisk Cofnij", async ({ page }) => {
  await start(page);
  await openList(page, /Dom/);
  await openTask(page, "Wymienić żarówkę w garderobie");
  await page.getByRole("button", { name: "Usuń zadanie" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń zadanie" }).click();
  await expect(page.locator(".task", { hasText: "Wymienić żarówkę w garderobie" })).toHaveCount(0);
  await page.getByRole("status").getByRole("button", { name: "Cofnij" }).click();
  await expect(page.locator(".task", { hasText: "Wymienić żarówkę w garderobie" })).toBeVisible();
});

test("UNDO-01 UNDO-02 UNDO-03: usunięte zadanie trafia do Ostatnio usuniętych; przywracanie i opróżnianie", async ({ page }) => {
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

test("UNDO-05: usunięcie listy przenosi jej zadania do Ostatnio usuniętych", async ({ page }) => {
  await start(page);
  await openList(page, /Dom/);
  await page.getByRole("button", { name: "Więcej", exact: true }).first().click();
  await page.getByRole("menuitem", { name: "Usuń listę…" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Ostatnio usuniętych");
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń listę" }).click();
  await openList(page, /^Ostatnio usunięte/);
  await expect(page.locator(".task", { hasText: "Wymienić żarówkę w garderobie" })).toBeVisible();
});

test("UNDO-05 UNDO-02: usunięcie listy i przywrócenie jej zadania przywraca listę", async ({ page }) => {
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

test.describe("iPhone", () => {
  phoneOnly();

  test("UNDO-04 iPhone: regresja: „Cofnij” po odhaczeniu nie cofa późniejszego przeciągnięcia (komunikat znika po nowej zmianie)", async ({ page }) => {
    await open(page, /Praca/);
    await task(page, "Strategia na 2027").locator(".check").click();
    await expect(page.getByRole("status")).toContainText("Wykonane");
    // przeciągnięcie wykonanego zadania do innej sekcji to nowa zmiana
    const src = (await task(page, "Strategia na 2027").boundingBox())!;
    const dst = (await task(page, "Telefon do zespołu").boundingBox())!;
    await page.mouse.move(src.x + 80, src.y + src.height / 2);
    await page.mouse.down();
    await page.mouse.move(src.x + 80, dst.y + dst.height - 4, { steps: 12 });
    await page.mouse.up();
    await expect(page.getByRole("button", { name: "Cofnij" })).toHaveCount(0);
    // ⌘Z cofa ostatnią zmianę (przeniesienie), zadanie zostaje wykonane
  });

  test("UNDO-04 iPhone: regresja: „Cofnij” w komunikacie przywraca zadanie jako niewykonane w tym samym miejscu", async ({ page }) => {
    await open(page, /Praca/);
    const before = await page.locator(".task .title").allTextContents();
    await task(page, "Strategia na 2027").locator(".check").click();
    await page.getByRole("button", { name: "Cofnij" }).click();
    await expect(task(page, "Strategia na 2027").locator(".check.done")).toHaveCount(0);
    await page.waitForTimeout(4500);
    await expect(page.locator(".task .title")).toHaveText(before);
  });

  test("UNDO-04 iPhone: regresja: dwa komunikaty po sobie – „Cofnij” cofa tylko ostatnią zmianę", async ({ page }) => {
    await open(page, /Dom/);
    await swipe(page, "Posprzątać kuchnię", -150);
    await page.getByRole("button", { name: "Usuń", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: /Usuń/ }).click();
    await expect(task(page, "Posprzątać kuchnię")).toHaveCount(0);
    await task(page, "Kupić ręcznik papierowy").locator(".check").click();
    await expect(page.getByRole("status")).toContainText("Wykonane");
    await page.getByRole("button", { name: "Cofnij" }).click();
    await expect(task(page, "Kupić ręcznik papierowy").locator(".check.done")).toHaveCount(0);
    await expect(task(page, "Posprzątać kuchnię")).toHaveCount(0); // usunięcie zostaje
  });
});
