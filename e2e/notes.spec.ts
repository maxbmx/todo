import { expect, test } from "@playwright/test";
import { isPhone, start, openList } from "./helpers";

/* Wymagania: specs/008-notes/spec.md (008 – notatki). Nazwa testu zaczyna się od ID wymagań. */

test("NOTE-01 NOTE-02: notatka: plik bez pól wyboru otwiera się jako notatka, edycja w miejscu zapisuje od razu", async ({ page }) => {
  await start(page);
  await openList(page, /Pomysły/);
  await expect(page.getByRole("heading", { name: "Pomysły" })).toBeVisible();
  await expect(page.locator(".task")).toHaveCount(0);
  const body = page.getByRole("button", { name: /Treść notatki/ });
  await expect(body.locator("strong")).toHaveText("wycieczka");
  await body.click();
  const area = page.getByRole("textbox", { name: "Treść notatki" });
  await area.press("End");
  await area.pressSequentially("\nNowa linia");
  await area.blur();
  await expect(page.getByRole("button", { name: /Treść notatki/ })).toContainText("Nowa linia");
  if (!isPhone(page)) await expect(page.getByRole("button", { name: "Dodaj nowe zadanie" })).toHaveCount(0);
  else await expect(page.getByRole("button", { name: "Nowe zadanie", exact: true })).toHaveCount(0);
});
