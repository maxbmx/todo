import { expect, test } from "@playwright/test";
import { open, task, phoneOnly } from "./helpers";

/* Wymagania: specs/004-sections/spec.md (004 – sekcje). Nazwa testu zaczyna się od ID wymagań. */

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
