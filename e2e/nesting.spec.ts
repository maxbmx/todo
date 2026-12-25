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
type At = "góra" | "środek" | "dół";
/** Miejsce na wierszu: krawędź albo środek; dx liczone od lewej strony wiersza. */
const spot = async (page: Page, title: string, at: At, dx = 90) => {
  const b = await box(page, title);
  return { x: b.x + dx, y: at === "góra" ? b.y + 2 : at === "dół" ? b.y + b.height - 2 : b.y + b.height / 2 };
};
/** Podnosi zadanie i prowadzi nad cel. Nie puszcza. */
async function carry(page: Page, title: string, to: string, at: At, dx?: number) {
  await page.waitForTimeout(350); // koniec ruchu po poprzedniej zmianie
  await row(page, title).scrollIntoViewIfNeeded();
  const b = await box(page, title);
  const x = b.x + 80;
  const from = b.y + Math.min(14, b.height / 2);
  const goal = await spot(page, to, at, dx);
  await page.mouse.move(x, from);
  await page.mouse.down();
  if (isPhone(page)) await page.waitForTimeout(450);
  await page.mouse.move(x, from + 10, { steps: 3 });
  await page.mouse.move(goal.x, goal.y, { steps: 10 });
}
const frame = (page: Page) => page.locator(".mark.frame");
const line = (page: Page) => page.locator(".mark.line");
const drop = async (page: Page) => { await page.mouse.up(); await expect(page.locator(".ghost")).toHaveCount(0); };

for (const view of ["lista", "tablica"]) {
  test.describe(view, () => {
    test.beforeEach(async ({ page }) => {
      if (isPhone(page)) await page.setViewportSize({ width: view === "tablica" ? 690 : 393, height: 852 }); // wszystko na ekranie, bez przewijania przy krawędzi
      await start(page);
      await external(page, "praca.md", PRACA);
      await openList(page, /^Praca/);
      if (view === "tablica") await board(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Alfa-2", "Beta", "Gamma", "Delta>Delta-1", "Omega"]);
    });

    test(`DND-11 regresja: nagranie: „Telefon” upuszczony na zadanie z podzadaniem i bez niego (${view})`, async ({ page }) => {
      const before = await file(page, "praca.md");
      await carry(page, "Gamma", "Beta", "środek");
      await expect(frame(page)).toHaveCount(1);
      await expect(line(page)).toHaveCount(0);
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Alfa-2", "Beta>Gamma", "Delta>Delta-1", "Omega"]);
      await expect(page.locator(".toast")).toContainText("Przeniesiono zadanie „Gamma” pod zadanie „Beta”");
      const after = await file(page, "praca.md");
      expect(after).toBe(before.replace("- [ ] Gamma", "    - [ ] Gamma"));
      await undo(page);
      expect(await file(page, "praca.md")).toBe(before);
      await redo(page);
      expect(await file(page, "praca.md")).toBe(after);
      await undo(page);
      await carry(page, "Omega", "Delta", "środek", 60); // zadanie, które ma już podzadania; bez ruchu w prawo
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Alfa-2", "Beta", "Gamma", "Delta>Delta-1>Omega"]);
    });

    test(`DND-11 regresja: z góry na dół i z dołu do góry, lista stoi w miejscu (${view})`, async ({ page }) => {
      const rects = () => page.locator("main .task .title").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }));
      const still = await rects();
      await carry(page, "Alfa", "Gamma", "dół");
      expect(await rects()).toEqual(still);
      for (const [t, at] of [["Beta", "środek"], ["Delta-1", "góra"], ["Omega", "dół"], ["Beta", "góra"]] as const) {
        const p = await spot(page, t, at);
        await page.mouse.move(p.x, p.y, { steps: 5 });
        expect(await rects()).toEqual(still);
      }
      await page.keyboard.press("Escape");
      await page.mouse.up();
      await expect(page.locator(".mark")).toHaveCount(0);
      await carry(page, "Beta", "Gamma", "dół");
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Alfa-2", "Gamma", "Beta", "Delta>Delta-1", "Omega"]);
      await carry(page, "Beta", "Alfa", "góra");
      await expect(line(page)).toHaveCount(1);
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Beta", "Alfa>Alfa-1>Alfa-2", "Gamma", "Delta>Delta-1", "Omega"]);
    });

    test(`DND-11 regresja: między podzadania i pod ostatnie: z prawej podzadanie, z lewej zadanie (${view})`, async ({ page }) => {
      const before = await file(page, "praca.md");
      await carry(page, "Gamma", "Alfa-2", "góra");
      const l = (await line(page).boundingBox())!;
      const a = await box(page, "Alfa");
      expect(l.x).toBeGreaterThan(a.x + 25); // wcięta
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Gamma>Alfa-2", "Beta", "Delta>Delta-1", "Omega"]);
      await undo(page);
      await carry(page, "Omega", "Alfa-2", "dół");
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Alfa-2>Omega", "Beta", "Gamma", "Delta>Delta-1"]);
      await undo(page);
      await carry(page, "Omega", "Alfa-2", "dół", 4);
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Alfa-2", "Omega", "Beta", "Gamma", "Delta>Delta-1"]);
      await undo(page);
      expect(await file(page, "praca.md")).toBe(before);
    });

    test(`DND-11 regresja: podzadanie pod inne zadanie i jako zwykłe zadanie (${view})`, async ({ page }) => {
      const before = await file(page, "praca.md");
      await carry(page, "Alfa-1", "Beta", "środek");
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-2", "Beta>Alfa-1", "Gamma", "Delta>Delta-1", "Omega"]);
      await expect(page.locator(".toast")).toContainText("Przeniesiono podzadanie „Alfa-1” pod zadanie „Beta”");
      await undo(page);
      await carry(page, "Alfa-1", "Beta", "dół");
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-2", "Beta", "Alfa-1", "Gamma", "Delta>Delta-1", "Omega"]);
      await undo(page);
      expect(await file(page, "praca.md")).toBe(before);
    });

    test(`DND-11: zadanie z podzadaniami: podzadania zostają widoczne pod nowym zadaniem (${view})`, async ({ page }) => {
      await carry(page, "Alfa", "Beta", "środek");
      await drop(page);
      await expect.poll(() => tree(page)).toEqual(["Beta>Alfa>Alfa-1>Alfa-2", "Gamma", "Delta>Delta-1", "Omega"]);
      expect(await file(page, "praca.md")).toContain("- [ ] Beta\n    - [ ] Alfa\n        opis alfy\n    - [ ] Alfa-1\n    - [ ] Alfa-2\n");
    });

    test(`DND-11: nad sobą i pod wykonanym zadaniem (${view})`, async ({ page }) => {
      const before = await file(page, "praca.md");
      await carry(page, "Alfa", "Alfa-2", "środek"); // nad własnym podzadaniem
      await expect(page.locator(".mark")).toHaveCount(0);
      await drop(page);
      expect(await file(page, "praca.md")).toBe(before);
      await row(page, "Beta").locator(".check").click();
      await carry(page, "Gamma", "Beta", "środek");
      await expect(frame(page)).toHaveCount(0);
      await expect(line(page)).toHaveCount(1);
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
    await carry(page, "Beta", "Omega", "środek");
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

  test("DND-11 DND-01: tablica: między kolumnami na krawędź, na środek i do pustej kolumny", async ({ page }) => {
    await external(page, "praca.md", PRACA + "\n## Pusta\n");
    await board(page);
    await carry(page, "Omega", "Gamma", "dół", 200);
    await drop(page);
    await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-1>Alfa-2", "Beta", "Gamma", "Omega", "Delta>Delta-1"]);
    await carry(page, "Alfa-1", "Delta", "środek", 200);
    await drop(page);
    await expect.poll(() => tree(page)).toEqual(["Alfa>Alfa-2", "Beta", "Gamma", "Omega", "Delta>Delta-1>Alfa-1"]);
    const c = (await page.locator(".col", { hasText: "Pusta" }).boundingBox())!;
    await carry(page, "Beta", "Beta", "środek");
    await page.mouse.move(c.x + 100, c.y + 50, { steps: 10 });
    await expect(frame(page)).toHaveCount(1);
    await drop(page);
    await expect(page.locator(".col", { hasText: "Pusta" }).locator(".task")).toHaveText([/Beta/]);
  });
});
