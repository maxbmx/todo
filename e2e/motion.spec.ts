import { expect, test, type Page } from "@playwright/test";
import { external, file, isPhone, openList, start, task, taskAction } from "./helpers";

/* Wymagania: specs/001-general/spec.md (GEN-14 – ruch przy dodaniu i zniknięciu zadania). */

/** Liczy animacje uruchomione z kodu (Element.animate) od tej chwili: [właściwości pierwszej klatki, czas]. */
const spy = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __anim: string[] };
    w.__anim = [];
    const real = Element.prototype.animate;
    Element.prototype.animate = function (k: Keyframe[], o: KeyframeAnimationOptions) {
      w.__anim.push(`${Object.keys(k[0] ?? {}).join()}:${o.duration}:${String(o.easing).replace(/0\./g, ".")}`);
      return real.call(this, k, o);
    };
  });
const ran = (page: Page) => page.evaluate(() => (window as unknown as { __anim: string[] }).__anim);
const add = (page: Page) => page.getByRole("button", { name: isPhone(page) ? "Nowe zadanie" : "Dodaj nowe zadanie", exact: true }).click();
const EASE = "cubic-bezier(.2, .8, .2, 1)";

test("GEN-14: dodane zadanie pojawia się, usunięte gaśnie, sąsiednie dojeżdżają; po ruchu wszystko na miejscu", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  await spy(page);
  await add(page);
  await page.keyboard.type("Nowe");
  await page.keyboard.press("Enter");
  await expect(task(page, "Nowe")).toBeVisible();
  await expect.poll(() => ran(page)).toContain(`opacity:200:${EASE}`);
  expect(await ran(page)).toContain(`transform:200:${EASE}`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await spy(page);
  await taskAction(page, "Oferta dla klienta", "Usuń zadanie");
  await expect(task(page, "Oferta dla klienta")).toHaveCount(0); // kopia, która gaśnie, nie jest już zadaniem
  await expect.poll(() => ran(page)).toContain(`transform:200:${EASE}`);
  await expect(page.locator("[data-leaving]")).toHaveCount(0);
  const tops = await page.locator("main .task").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
  expect([...tops].sort((a, b) => a - b)).toEqual(tops);
  expect(await page.locator("main .task").evaluateAll((els) => els.every((e) => getComputedStyle(e).opacity === "1"))).toBe(true);
});

test("GEN-14: bez ruchu przy zmianie listy i zmianie pliku z zewnątrz", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  await spy(page);
  await openList(page, /^Dom/);
  await external(page, "dom.md", (await file(page, "dom.md")) + "- [ ] Z zewnątrz\n");
  await expect(task(page, "Z zewnątrz")).toBeVisible();
  expect(await ran(page)).toEqual([]);
});

test("GEN-14: „Ogranicz ruch”: dodanie i usunięcie natychmiast", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page);
  await openList(page, /^Dom/);
  await spy(page);
  await taskAction(page, "Kupić ręcznik", "Usuń zadanie");
  await expect(task(page, "Kupić ręcznik")).toHaveCount(0);
  expect(await ran(page)).toEqual([]);
});

test("GEN-14 TASK-02: szybkie dodanie pięciu zadań nie gubi znaków ani fokusu", async ({ page }) => {
  await start(page);
  await openList(page, /^Dom/);
  await add(page);
  for (let i = 1; i <= 5; i++) {
    await page.keyboard.type(`Szybkie ${i}`);
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("textbox", { name: "Tytuł nowego zadania" })).toBeFocused();
  await expect(page.locator(".task .title", { hasText: "Szybkie" })).toHaveText([1, 2, 3, 4, 5].map((i) => `Szybkie ${i}`));
  expect((await file(page, "dom.md")).match(/Szybkie \d/g)).toHaveLength(5);
});
