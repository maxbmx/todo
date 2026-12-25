import { expect, test } from "@playwright/test";
import { isPhone, start, phoneOnly } from "./helpers";

/* Wymagania: specs/007-search/spec.md (007 – wyszukiwanie). Nazwa testu zaczyna się od ID wymagań. */

test("SRCH-01: Mac: wyszukiwanie w oknie ⌘K – strzałki, Enter otwiera zadanie, Esc zamyka", async ({ page }) => {
  test.skip(isPhone(page), "okno wyszukiwania jest na Macu/Windows");
  const errors = await start(page);
  await page.locator(".side .nav", { hasText: "Szukaj" }).click();
  const q = page.getByRole("textbox", { name: "Szukaj zadań" });
  await expect(q).toBeFocused();
  await expect(page.getByText("Wpisz fragment tytułu, opisu lub nazwy listy.")).toBeVisible();
  await q.press("Escape");
  await expect(q).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await expect(q).toBeFocused();
  await q.fill("sprawdzic");
  const dlg = page.getByRole("dialog", { name: "Szukaj" });
  await expect(dlg.locator(".hit")).toHaveCount(1);
  await q.fill("zzzz");
  await expect(dlg.getByText("Brak wyników.")).toBeVisible();
  await q.fill("a");
  const hits = dlg.locator(".hit");
  const n = await hits.count();
  expect(n).toBeGreaterThan(1);
  await q.press("ArrowDown");
  await expect(hits.nth(1)).toHaveClass(/on/);
  const title = (await hits.nth(1).locator(".t").textContent())?.trim() ?? "";
  await q.press("Enter");
  await expect(dlg).toHaveCount(0);
  await expect(page.locator(".task.sel")).toContainText(title);
  // „/” też otwiera wyszukiwanie
  await page.locator("main").click({ position: { x: 300, y: 500 } });
  await page.keyboard.press("/");
  await expect(q).toBeFocused();
  await page.keyboard.press("Control+k");
  await expect(q).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("SRCH-02: podpowiedź i wyszukiwanie po tytule, opisie i nazwie listy, bez zwykłych plików", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: /^Szukaj/ }).first().click();
  const hint = page.getByText("Wpisz fragment tytułu, opisu lub nazwy listy.");
  await expect(hint).toBeVisible();
  const input = page.getByRole("textbox", { name: "Szukaj zadań" });
  const hit = (t: string) => page.locator(".hit, .task", { hasText: t });
  for (const [q, want] of [["zarowke", "Wymienić żarówkę w garderobie"], ["wariantami", "Oferta dla klienta"], ["hobby", "Przegląd roweru"]] as const) {
    await input.fill(q);
    await expect(hit(want)).toBeVisible();
    await expect(hint).toHaveCount(0);
  }
  await input.fill("przepisów");
  await expect(page.getByText("Brak wyników.")).toBeVisible();
});

test.describe("iPhone", () => {
  phoneOnly();

  test("SRCH-01 iPhone: wyszukiwanie i otwarcie wyniku", async ({ page }) => {
    await page.getByRole("button", { name: "Szukaj", exact: true }).click();
    await page.getByRole("textbox", { name: "Szukaj zadań" }).fill("zarowke");
    await expect(page.locator(".task")).toHaveCount(1);
    await page.locator(".task .title").click();
    // otwiera listę zadania i podświetla je do pierwszego stuknięcia
    await expect(page.getByRole("textbox", { name: "Nazwa listy" })).toHaveValue("Dom");
    await expect(page.locator(".task.sel")).toContainText("Wymienić żarówkę");
    await page.mouse.click(200, 700);
    await expect(page.locator(".task.sel")).toHaveCount(0);
  });
});
