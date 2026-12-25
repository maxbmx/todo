import { expect, test, type Page } from "@playwright/test";
import { board, external, file, files, isPhone, openList, redo, start, task, undo } from "./helpers";

/* DND-11: zmiana poziomu przeciąganiem – co (zadanie, podzadanie, zadanie z podzadaniami, grupa) × dokąd. */

const PRACA = "# Praca\n\n- [ ] Alfa\n    opis alfy\n    - [ ] Alfa-1\n    - [ ] Alfa-2\n- [ ] Beta\n- [ ] Gamma\n\n## W toku\n\n- [ ] Delta\n    - [ ] Delta-1\n- [ ] Omega\n";
const row = (page: Page, title: string) => page.locator(".task:not(.leaving)", { has: page.locator(".title", { hasText: new RegExp(`^${title}$`) }) });
const box = async (page: Page, title: string) => (await row(page, title).boundingBox())!;
/** Drzewo na ekranie: „Alfa>Alfa-1”. */
const tree = (page: Page) =>
  page.locator("main .task:not(.leaving)").evaluateAll((els) => {
    const out: string[] = [];
    for (const e of els) {
      const t = e.querySelector(".title")?.textContent ?? "";
      if (e.hasAttribute("data-sub")) out[out.length - 1] += `>${t}`;
      else out.push(t);
    }
    return out;
  });
/** Podnosi zadanie, prowadzi w pionie do wysokości `y`, potem w bok o `dx`. Nie puszcza. */
async function carry(page: Page, title: string, y: () => Promise<number>, dx: number) {
  const b = await box(page, title);
  const x = b.x + 80;
  const from = b.y + Math.min(14, b.height / 2);
  await page.mouse.move(x, from);
  await page.mouse.down();
  if (isPhone(page)) await page.waitForTimeout(450);
  await page.mouse.move(x, from + 10, { steps: 3 });
  await page.waitForTimeout(250); // sąsiedzi się rozsunęli
  await page.mouse.move(x, await y(), { steps: 8 });
  await page.waitForTimeout(250);
  await page.mouse.move(x + dx, await y(), { steps: 8 });
  await page.waitForTimeout(250);
}
const low = (page: Page, title: string) => async () => { const b = await box(page, title); return b.y + b.height - 3; };
const drop = async (page: Page) => { await page.mouse.up(); await expect(page.locator(".ghost")).toHaveCount(0); };

for (const view of ["lista", "tablica"]) {
  test.describe(view, () => {
    test.beforeEach(async ({ page }) => {
      await start(page);
      await external(page, "praca.md", PRACA);
      await openList(page, /^Praca/);
      if (view === "tablica") await board(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Alfa-2", "Beta", "Gamma", "Delta>Delta-1", "Omega"]);
    });

    test(`DND-11 regresja: zadanie przesunięte w prawo staje się podzadaniem (${view})`, async ({ page }) => {
      const before = await file(page, "praca.md");
      await carry(page, "Gamma", low(page, "Beta"), 45);
      await expect(page.locator(".block.over")).toHaveCount(1);
      await expect(page.locator(".block.over .subs .slot")).toHaveCount(1);
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Alfa-2", "Beta>Gamma", "Delta>Delta-1", "Omega"]);
      await expect(page.locator(".toast")).toContainText("Przeniesiono zadanie „Gamma” pod zadanie „Beta”");
      const after = await file(page, "praca.md");
      expect(after).toBe(before.replace("- [ ] Gamma", "    - [ ] Gamma"));
      await undo(page);
      expect(await file(page, "praca.md")).toBe(before);
      await redo(page);
      expect(await file(page, "praca.md")).toBe(after);
    });

    test(`DND-11 regresja: podzadanie przechodzi pod inne zadanie (${view})`, async ({ page }) => {
      await carry(page, "Alfa-1", low(page, "Beta"), 0); // prosto w dół – dalej jest podzadaniem
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-2", "Beta>Alfa-1", "Gamma", "Delta>Delta-1", "Omega"]);
      await expect(page.locator(".toast")).toContainText("Przeniesiono podzadanie „Alfa-1” pod zadanie „Beta”");
      // między podzadania: przed istniejące
      await carry(page, "Alfa-1", async () => { const b = await box(page, "Alfa-2"); return b.y + 3; }, 0);
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Alfa-2", "Beta", "Gamma", "Delta>Delta-1", "Omega"]);
    });

    test(`DND-11 regresja: podzadanie przesunięte w lewo staje się zwykłym zadaniem (${view})`, async ({ page }) => {
      const before = await file(page, "praca.md");
      await carry(page, "Alfa-1", low(page, "Beta"), -45);
      await expect(page.locator(".block.over")).toHaveCount(0);
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-2", "Beta", "Alfa-1", "Gamma", "Delta>Delta-1", "Omega"]);
      await undo(page);
      expect(await file(page, "praca.md")).toBe(before);
    });

    test(`DND-11: zadanie z podzadaniami: podzadania zostają widoczne pod nowym zadaniem (${view})`, async ({ page }) => {
      await carry(page, "Alfa", low(page, "Beta"), 45);
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Beta>Alfa>Alfa-1>Alfa-2", "Gamma", "Delta>Delta-1", "Omega"]);
      expect(await file(page, "praca.md")).toContain("- [ ] Beta\n    - [ ] Alfa\n        opis alfy\n    - [ ] Alfa-1\n    - [ ] Alfa-2\n");
    });

    test(`DND-11: ruch w pionie, lekko krzywy i rozmyślenie się nie zmieniają poziomu; Esc nic nie zmienia (${view})`, async ({ page }) => {
      const before = await file(page, "praca.md");
      await carry(page, "Beta", low(page, "Gamma"), 18);
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Alfa-2", "Gamma", "Beta", "Delta>Delta-1", "Omega"]);
      await undo(page);
      await carry(page, "Gamma", low(page, "Beta"), 45);
      await expect(page.locator(".block.over")).toHaveCount(1);
      const b = await box(page, "Beta");
      await page.mouse.move(b.x + 80, b.y + b.height - 3, { steps: 6 });
      await expect(page.locator(".block.over")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await page.mouse.up();
      expect(await file(page, "praca.md")).toBe(before);
    });

    test(`DND-11: otwarte zadanie nie wchodzi pod wykonane (${view})`, async ({ page }) => {
      await row(page, "Beta").locator(".check").click();
      await carry(page, "Gamma", low(page, "Beta"), 45);
      await expect(page.locator(".block.over")).toHaveCount(0);
      await drop(page);
      expect(await file(page, "praca.md")).toContain("\n- [ ] Gamma\n");
    });
  });
}

test.describe("komputer", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(isPhone(page), "tylko Mac i Windows");
    await start(page);
    await external(page, "praca.md", PRACA);
    await openList(page, /^Praca/);
    await expect(row(page, "Omega")).toBeVisible();
  });

  test("DND-11 DND-13: kilka zaznaczonych staje się podzadaniami razem", async ({ page }) => {
    await row(page, "Beta").locator(".title").click();
    await row(page, "Gamma").locator(".title").click({ modifiers: ["Shift"] });
    await carry(page, "Beta", low(page, "Omega"), 45);
    await drop(page);
    await expect(page.locator(".toast")).toContainText("Przeniesiono 2 zadania pod zadanie „Omega”");
    await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Alfa-2", "Delta>Delta-1", "Omega>Beta>Gamma"]);
    await undo(page);
    expect(await file(page, "praca.md")).toBe(PRACA);
  });

  test("DND-11: podzadanie na listę w pasku bocznym staje się tam zadaniem", async ({ page }) => {
    const all = await files(page);
    const a = await box(page, "Alfa-1");
    const s = (await page.locator(".side [data-list$='dom.md']").boundingBox())!;
    await page.mouse.move(a.x + 80, a.y + 14);
    await page.mouse.down();
    await page.mouse.move(s.x + 40, s.y + 10, { steps: 12 });
    await drop(page);
    await expect.poll(() => file(page, "dom.md")).toBe(all["dom.md"] + "- [ ] Alfa-1\n");
    expect(await file(page, "praca.md")).toBe(PRACA.replace("    - [ ] Alfa-1\n", ""));
    await undo(page);
    expect(await files(page)).toEqual(all);
  });

  test("DND-11 DND-01: karta z prawej kolumny puszczona niedokładnie zostaje zadaniem; podzadanie trafia pod zadanie w innej kolumnie", async ({ page }) => {
    await board(page);
    const o = await box(page, "Omega");
    const g = await box(page, "Gamma");
    await page.mouse.move(o.x + 40, o.y + 14);
    await page.mouse.down();
    await page.mouse.move(g.x + g.width - 20, g.y + g.height - 3, { steps: 15 }); // kopia mocno przesunięta w prawo względem kolumny
    await page.waitForTimeout(250);
    await page.mouse.move(g.x + g.width - 24, await low(page, "Gamma")(), { steps: 3 }); // sąsiedzi się rozsunęli
    await page.waitForTimeout(250);
    await expect(page.locator(".block.over")).toHaveCount(0);
    await drop(page);
    await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Alfa-2", "Beta", "Gamma", "Omega", "Delta>Delta-1"]);
    await undo(page);
    const a = await box(page, "Alfa-1");
    const d = await box(page, "Omega");
    await page.mouse.move(a.x + 60, a.y + 10);
    await page.mouse.down();
    await page.mouse.move(d.x + 105, d.y + d.height - 4, { steps: 15 });
    await page.waitForTimeout(250);
    await page.mouse.move(d.x + 106, (await box(page, "Omega")).y + d.height - 4, { steps: 3 });
    await drop(page);
    await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-2", "Beta", "Gamma", "Delta>Delta-1", "Omega>Alfa-1"]);
  });
});
