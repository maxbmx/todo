import { expect, test } from "@playwright/test";
import { isPhone, start, openList, open, task, phoneOnly } from "./helpers";

/* Wymagania: specs/001-general/spec.md (001 – zasady wspólne). Nazwa testu zaczyna się od ID wymagań. */

test("GEN-04: klawiatura: strzałki, spacja, ? i N", async ({ page }) => {
  test.skip(isPhone(page), "klawiatura sprzętowa");
  await start(page);
  await openList(page, /^Praca/);
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".task.sel")).toContainText("Strategia na 2027");
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Skróty klawiszowe" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("n");
  await expect(page.getByRole("textbox", { name: "Tytuł nowego zadania" })).toBeFocused();
});

test.describe("iPhone", () => {
  phoneOnly();

  test("GEN-03 iPhone: regresja: menu sekcji i kolor listy zamyka stuknięcie obok", async ({ page }) => {
    await open(page, /Praca/);
    await page.getByRole("button", { name: "Więcej: Sprzedaż" }).click();
    await expect(page.getByRole("menuitem", { name: "Usuń sekcję" })).toBeVisible();
    await page.mouse.click(200, 760);
    await expect(page.getByRole("menuitem", { name: "Usuń sekcję" })).toHaveCount(0);
    await page.getByRole("button", { name: "Zmień kolor i ikonę" }).click();
    await expect(page.getByRole("dialog", { name: "Kolor i ikona listy" })).toBeVisible();
    await page.mouse.click(200, 760);
    await expect(page.getByRole("dialog", { name: "Kolor i ikona listy" })).toHaveCount(0);
  });

  test("GEN-06 iPhone: regresja: pola tekstowe na telefonie mają co najmniej 16 px (bez powiększania w iOS)", async ({ page }) => {
    await open(page, /Praca/);
    await task(page, "Oferta").locator(".title").click();
    const sizes = await page.locator("input, textarea").evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent).map((e) => parseFloat(getComputedStyle(e).fontSize)));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
  });

  test("GEN-10 iPhone: 300 losowych gestów bez błędów i bez zawieszonych stanów (niefunkcjonalny)", async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const vp = page.viewportSize()!;
    for (let i = 0; i < 300; i++) {
      const x = Math.floor(rnd() * vp.width), y = Math.floor(rnd() * vp.height), r = rnd();
      if (r < 0.6) await page.mouse.click(x, y);
      else if (r < 0.7) await page.mouse.dblclick(x, y);
      else if (r < 0.85) { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + (rnd() - 0.5) * 300, y + (rnd() - 0.5) * 300, { steps: 5 }); await page.mouse.up(); }
      else await page.keyboard.press(["Escape", "Enter", "a", "Backspace"][Math.floor(rnd() * 4)]!);
    }
    await page.waitForTimeout(800);
    expect(errors).toEqual([]);
    const stuck = await page.evaluate(() => ({
      dragged: document.querySelectorAll("[data-dragged=true]").length,
      slots: document.querySelectorAll("[data-slot], .slot").length,
      half: [...document.querySelectorAll<HTMLElement>(".task")].filter((t) => /translateX\((?!-?88px)/.test(t.style.transform)).length,
    }));
    expect(stuck).toEqual({ dragged: 0, slots: 0, half: 0 });
  });
});
