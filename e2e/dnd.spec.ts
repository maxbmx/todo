import { expect, test } from "@playwright/test";
import { isPhone, start, openList, open, task, phoneOnly } from "./helpers";

/* Wymagania: specs/005-drag-and-drop/spec.md (005 – przeciąganie). Nazwa testu zaczyna się od ID wymagań. */

test("DND-08: Esc w trakcie przeciągania przywraca kolejność", async ({ page }) => {
  const errors = await start(page);
  await openList(page, /^Dom/);
  const titles = () => page.locator(".task .title").allInnerTexts();
  const before = await titles();
  const a = (await page.locator(".task", { hasText: before[0]! }).boundingBox())!;
  const c = (await page.locator(".task", { hasText: before[2]! }).boundingBox())!;
  await page.mouse.move(a.x + a.width - 40, a.y + a.height / 2);
  await page.mouse.down();
  if (isPhone(page)) await page.waitForTimeout(500);
  await page.mouse.move(a.x + a.width - 40, c.y + c.height - 2, { steps: 12 });
  await expect(page.locator(".ghost, [data-ghost]").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator(".ghost, [data-ghost]")).toHaveCount(0);
  expect(await titles()).toEqual(before);
  expect(errors).toEqual([]);
});

test("DND-01: przeciąganie karty między kolumnami", async ({ page }) => {
  test.skip(isPhone(page), "na telefonie przeciąganie palcem testujemy ręcznie");
  await start(page);
  await openList(page, /^Praca/);
  await page.getByRole("button", { name: "Tablica" }).click();
  const card = page.locator(".col", { hasText: "Sprzedaż" }).locator(".task", { hasText: "Oferta dla klienta" });
  const target = page.locator(".col", { hasText: "W toku" }).locator(".task", { hasText: "Telefon do zespołu" });
  const a = (await card.boundingBox())!;
  const b = (await target.boundingBox())!;
  await page.mouse.move(a.x + 40, a.y + 12);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(a.x + 40 + ((b.x - a.x) * i) / 10, a.y + 12 + ((b.y + 4 - a.y) * i) / 10);
  await expect(page.locator(".ghost")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator(".col", { hasText: "W toku" }).locator(".task").first()).toContainText("Oferta dla klienta");
  await page.keyboard.press("Control+z");
  await expect(page.locator(".col", { hasText: "Sprzedaż" }).locator(".task", { hasText: "Oferta dla klienta" })).toBeVisible();
});

test("DND-02 SEC-04: tablica: kolumnę przenosi się za nagłówek", async ({ page }) => {
  test.skip(isPhone(page), "na telefonie: przytrzymanie, testujemy ręcznie");
  await start(page);
  await openList(page, /^Praca/);
  await page.getByRole("button", { name: "Tablica" }).click();
  const names = async () => page.locator(".col[data-sec]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sec")));
  const start1 = await names();
  const a = (await page.locator(".col[data-sec]").nth(0).locator("h2").boundingBox())!;
  const b = (await page.locator(".col[data-sec]").nth(1).boundingBox())!;
  await page.mouse.move(a.x + 20, a.y + a.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(a.x + 20 + ((b.x + b.width * 0.8 - a.x - 20) * i) / 12, a.y + a.height / 2);
  await page.mouse.up();
  await expect.poll(names).toEqual([start1[1], start1[0], ...start1.slice(2)]);
  await page.keyboard.press("Control+z");
  await expect.poll(names).toEqual(start1);
});

test("DND-02 SEC-05 regresja: przeciąganie sekcji nie rusza zadań bez sekcji (w trakcie i po upuszczeniu)", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  const heads = page.locator(".group h2.sec");
  const from = (await heads.nth(1).boundingBox())!; // W toku
  const to = (await heads.nth(0).boundingBox())!; // Sprzedaż
  const first = () => page.locator(".task .title").first();
  await page.mouse.move(from.x + from.width - 60, from.y + from.height / 2);
  await page.mouse.down();
  if (isPhone(page)) await page.waitForTimeout(500);
  await page.mouse.move(from.x + from.width - 60, to.y - 4, { steps: 12 });
  await expect(first()).toHaveText("Strategia na 2027");
  await page.mouse.up();
  await expect(first()).toHaveText("Strategia na 2027");
  await expect(page.locator(".group h2 input").first()).toHaveValue("W toku");
  await page.reload();
});

test.describe("iPhone", () => {
  phoneOnly();

  test("DND-01 iPhone: lista: przytrzymanie i przeciągnięcie zmienia kolejność zadań", async ({ page }) => {
    await open(page, /Dom/);
    const src = (await task(page, "Wymienić żarówkę").boundingBox())!;
    const dst = (await task(page, "Posprzątać kuchnię").boundingBox())!;
    await page.mouse.move(src.x + 80, src.y + src.height / 2);
    await page.mouse.down();
    // myszą ruch w pionie przeciąga od razu (palcem – po przytrzymaniu, test niżej)
    await page.mouse.move(src.x + 80, dst.y + 4, { steps: 12 });
    await page.mouse.up();
    await expect(page.locator(".task .title").first()).toHaveText("Wymienić żarówkę w garderobie");
    await expect(page.getByRole("textbox", { name: "Notatki" })).toHaveCount(0);
  });

  test("DND-01 iPhone: lista: palcem przytrzymanie podnosi zadanie, potem przeciąganie", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "zdarzenia dotyku przez CDP");
    await open(page, /Dom/);
    const s = await page.context().newCDPSession(page);
    const src = (await task(page, "Wymienić żarówkę").boundingBox())!;
    const dst = (await task(page, "Posprzątać kuchnię").boundingBox())!;
    const x = src.x + 120;
    const y0 = src.y + src.height / 2;
    const touch = (type: string, y = 0) => s.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    await touch("touchStart", y0);
    await page.waitForTimeout(550);
    for (let i = 1; i <= 12; i++) await touch("touchMove", y0 + ((dst.y + 4 - y0) * i) / 12);
    await touch("touchEnd");
    await expect(page.locator(".task .title").first()).toHaveText("Wymienić żarówkę w garderobie");
  });

  test("DND-04 iPhone: regresja: lista: upuszczenie pod ostatnim zadaniem przenosi na koniec", async ({ page }) => {
    await open(page, /Dom/);
    const src = (await task(page, "Posprzątać kuchnię").boundingBox())!;
    await page.mouse.move(src.x + 80, src.y + src.height / 2);
    await page.mouse.down();
    await page.mouse.move(src.x + 80, src.y + 400, { steps: 12 });
    await page.mouse.up();
    await expect(page.locator(".task .title").last()).toHaveText("Posprzątać kuchnię");
  });

  test("DND-05 iPhone: regresja: lista: przeciąganie palcem przetrwa pointercancel (jak w iOS Safari)", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "zdarzenia dotyku przez CDP");
    await open(page, /Dom/);
    const s = await page.context().newCDPSession(page);
    const src = (await task(page, "Wymienić żarówkę").boundingBox())!;
    const dst = (await task(page, "Posprzątać kuchnię").boundingBox())!;
    const x = src.x + 120;
    const y0 = src.y + src.height / 2;
    const touch = (type: string, y = 0) => s.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    await touch("touchStart", y0);
    await page.waitForTimeout(550);
    await touch("touchMove", y0 - 10);
    await page.evaluate(() => window.dispatchEvent(new PointerEvent("pointercancel", { pointerType: "touch" })));
    for (let i = 1; i <= 12; i++) await touch("touchMove", y0 + ((dst.y + 4 - y0) * i) / 12);
    await touch("touchEnd");
    await expect(page.locator(".task .title").first()).toHaveText("Wymienić żarówkę w garderobie");
    await expect(page.locator(".under")).toHaveCount(0);
  });

  test("DND-06 TASK-10 iPhone: dźwięki: oderwanie i odłożenie przy sortowaniu, dźwięk wykonania", async ({ page }) => {
    await open(page, /Dom/);
    const sounds = () => page.evaluate(() => (globalThis as unknown as { __sounds?: string[] }).__sounds ?? []);
    await task(page, "Kupić ręcznik papierowy").locator(".check").click();
    await expect.poll(sounds).toContain("done");
    const src = (await task(page, "Wymienić żarówkę").boundingBox())!;
    const dst = (await task(page, "Posprzątać kuchnię").boundingBox())!;
    await page.mouse.move(src.x + 80, src.y + src.height / 2);
    await page.mouse.down();
    await page.mouse.move(src.x + 80, dst.y + 4, { steps: 10 });
    await page.mouse.up();
    await expect.poll(sounds).toEqual(expect.arrayContaining(["done", "lift", "drop"]));
  });
});
