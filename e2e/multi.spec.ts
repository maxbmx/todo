import { expect, test, type Page } from "@playwright/test";
import { board, external, failWrites, file, files, isPhone, lift, openList, redo, start, task, undo } from "./helpers";

/* Zaznaczanie wielu zadań (tylko komputer): TASK-15, TASK-16, DND-13. */

const PRACA = "# Praca\n\n- [ ] Jeden\n- [ ] Dwa\n  opis\n    - [ ] Dwa-a\n- [ ] Trzy\n\n## W toku\n\n- [ ] Cztery\n- [ ] Pięć\n\n## Pusta\n";
const picked = (page: Page) => page.locator(".task.sel .title").allInnerTexts();
const titles = (page: Page) => page.locator(".task:not(.leaving) .title").allInnerTexts();
const click = (page: Page, text: string, ...modifiers: ("Shift" | "ControlOrMeta" | "Control" | "Meta")[]) => task(page, text).first().locator(".title").click({ modifiers });
const mid = async (page: Page, text: string) => {
  const b = (await task(page, text).first().locator(".title").boundingBox())!;
  return { x: b.x + 10, y: b.y + b.height / 2 };
};
const toast = (page: Page) => page.locator(".toast");

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  test.skip(isPhone(page), "tylko Mac i Windows");
  errors = await start(page);
  await external(page, "praca.md", PRACA);
  await openList(page, /^Praca/);
  await expect(task(page, "Pięć")).toBeVisible();
});
test.afterEach(() => expect(errors).toEqual([]));

for (const view of ["lista", "tablica"]) {
  test(`TASK-15: Shift i kliknięcie zaznacza zakres przez sekcje (${view})`, async ({ page }) => {
    if (view === "tablica") await board(page);
    await click(page, "Trzy");
    await click(page, "Pięć", "Shift");
    expect(await picked(page)).toEqual(["Trzy", "Cztery", "Pięć"]);
    await click(page, "Jeden", "Shift"); // zmiana kierunku: początek zakresu zostaje
    expect(await picked(page)).toEqual(["Jeden", "Dwa", "Trzy"]);
    expect(await page.evaluate(() => String(getSelection()))).toBe("");
    await click(page, "Cztery");
    expect(await picked(page)).toEqual(["Cztery"]);
  });
}

test("TASK-15: ⌘ / Ctrl i kliknięcie dodaje i odejmuje jedno zadanie", async ({ page }) => {
  const mac = await page.evaluate(() => /Mac/.test(navigator.platform));
  const key = mac ? "Meta" : "Control";
  await click(page, "Jeden");
  await click(page, "Cztery", key);
  await click(page, "Trzy", key);
  expect(await picked(page)).toEqual(["Jeden", "Trzy", "Cztery"]);
  await click(page, "Trzy", key);
  await click(page, "Jeden", key);
  expect(await picked(page)).toEqual(["Cztery"]);
  await page.keyboard.press("Space"); // dotyczy zaznaczonego, nie ostatnio klikniętego (odjętego)
  await expect(toast(page)).toContainText("Wykonano zadanie „Cztery”");
  await undo(page);
  await click(page, "Cztery");
  await click(page, "Cztery", key);
  expect(await picked(page)).toEqual([]);
  await page.locator(".task", { hasText: "Dwa-a" }).locator(".title").last().click({ modifiers: [key] }); // podzadanie: samo
  expect(await picked(page)).toEqual(["Dwa-a"]);
});

test("TASK-15 GEN-04 GEN-13: Shift i strzałki, zwykła strzałka, Esc i zmiana listy", async ({ page }) => {
  await click(page, "Jeden");
  for (let i = 0; i < 3; i++) await page.keyboard.press("Shift+ArrowDown");
  expect(await picked(page)).toEqual(["Jeden", "Dwa", "Trzy", "Cztery"]);
  await page.keyboard.press("Shift+ArrowUp");
  expect(await picked(page)).toEqual(["Jeden", "Dwa", "Trzy"]);
  await page.keyboard.press("ArrowDown");
  expect(await picked(page)).toEqual(["Cztery"]);
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Shift+ArrowDown"); // za ostatnim nic się nie dzieje
  expect(await picked(page)).toEqual(["Cztery", "Pięć"]);
  await page.keyboard.press("Escape");
  expect(await picked(page)).toEqual([]);
  await click(page, "Jeden");
  await click(page, "Trzy", "Shift");
  await openList(page, /^Dom/);
  await openList(page, /^Praca/);
  expect(await picked(page)).toEqual([]);
});

test("TASK-15 TASK-11: Backspace, Enter i ⌘↓ przy kilku nic nie robią, prawy przycisk zostawia jedno", async ({ page }) => {
  const before = await files(page);
  await click(page, "Jeden");
  await click(page, "Trzy", "Shift");
  for (const k of ["Backspace", "Delete", "Enter", "Control+ArrowDown"]) await page.keyboard.press(k);
  await expect(page.getByRole("textbox", { name: "Tytuł zadania" })).toHaveCount(0);
  expect(await files(page)).toEqual(before);
  expect(await picked(page)).toEqual(["Jeden", "Dwa", "Trzy"]);
  await task(page, "Trzy").locator(".title").click({ button: "right" });
  await expect(page.getByRole("menu")).toBeVisible();
  expect(await picked(page)).toEqual(["Trzy"]);
  await page.getByRole("menuitem", { name: "Usuń zadanie" }).click();
  await expect.poll(() => titles(page)).toEqual(["Jeden", "Dwa", "Dwa-a", "Cztery", "Pięć"]);
});

for (const how of ["kółko", "Spacja"]) {
  test(`TASK-16 UNDO-04: ${how} zamyka wszystkie zaznaczone, ⌘Z cofa co do bajtu`, async ({ page }) => {
    await click(page, "Dwa");
    await click(page, "Cztery", "Shift");
    if (how === "kółko") await task(page, "Trzy").locator(".check").click();
    else await page.keyboard.press("Space");
    await expect(toast(page)).toContainText("Wykonano 3 zadania i podzadania (1)");
    const done = await file(page, "praca.md");
    expect(done.match(/^\s*- \[x\] (\S+)/gm)?.map((l) => l.trim().slice(6))).toEqual(["Dwa", "Dwa-a", "Trzy", "Cztery"]);
    await expect.poll(() => titles(page), { timeout: 8000 }).toEqual(["Jeden", "Pięć"]);
    expect(await picked(page)).toEqual([]);
    await undo(page);
    expect(await file(page, "praca.md")).toBe(PRACA);
    await redo(page);
    expect(await file(page, "praca.md")).toBe(done);
  });
}

test("TASK-16: kółko na wykonanym otwiera zaznaczone wykonane, kółko spoza grupy dotyczy jednego", async ({ page }) => {
  await click(page, "Dwa");
  await click(page, "Trzy", "Shift");
  await task(page, "Trzy").locator(".check").click();
  await expect(toast(page)).toContainText("Wykonano 2 zadania");
  await task(page, "Trzy").locator(".check").click();
  await expect.poll(() => file(page, "praca.md")).toBe(PRACA);
  await task(page, "Pięć").locator(".check").click();
  await expect(toast(page)).toContainText("Wykonano zadanie „Pięć”");
  expect((await file(page, "praca.md")).match(/\[x\]/g)).toHaveLength(1);
  await page.waitForTimeout(5200); // odliczanie pierwszego zamknięcia nie może ukryć otwartych zadań
  expect(await titles(page)).toEqual(["Jeden", "Dwa", "Dwa-a", "Trzy", "Cztery"]);
});

test("DND-13: przeciągnięcie jednego z zaznaczonych przenosi wszystkie do sekcji", async ({ page }) => {
  await click(page, "Jeden");
  await click(page, "Trzy", "Shift");
  await click(page, "Dwa", (await page.evaluate(() => /Mac/.test(navigator.platform))) ? "Meta" : "Control");
  const to = await mid(page, "Pięć");
  await lift(page, await mid(page, "Trzy"), { x: to.x, y: to.y });
  await expect(page.locator(".ghost")).toContainText("Trzy");
  await expect(page.locator(".ghost .count")).toHaveText("2");
  await expect(page.locator(".ghost .sheet")).toHaveCount(2); // karta z tytułem i jedna pod nią
  await expect(page.locator('[data-dragged="true"]')).toHaveCount(2);
  await expect(page.locator(".block.dragged").first()).toHaveCSS("opacity", "0.4"); // zostają na swoich miejscach
  await expect(task(page, "Dwa").first()).toBeVisible();
  expect(await file(page, "praca.md")).toBe(PRACA);
  const five = (await task(page, "Pięć").boundingBox())!;
  await page.mouse.move(to.x, five.y + 3, { steps: 3 });
  await page.mouse.up();
  await expect(toast(page)).toContainText("Przeniesiono 2 zadania do „Praca › W toku”");
  expect(await file(page, "praca.md")).toBe("# Praca\n\n- [ ] Dwa\n  opis\n    - [ ] Dwa-a\n\n## W toku\n\n- [ ] Cztery\n- [ ] Jeden\n- [ ] Trzy\n- [ ] Pięć\n\n## Pusta\n");
  await expect.poll(() => titles(page)).toEqual(["Dwa", "Dwa-a", "Cztery", "Jeden", "Trzy", "Pięć"]);
  await expect(page.locator(".ghost")).toHaveCount(0);
  await undo(page);
  expect(await file(page, "praca.md")).toBe(PRACA);
});

test("DND-13: na inną listę w pasku bocznym – oba pliki w jednym ⌘Z", async ({ page }) => {
  const before = await files(page);
  await click(page, "Dwa");
  await click(page, "Cztery", "Shift");
  const row = (await page.locator(".side [data-list$='dom.md']").boundingBox())!;
  await lift(page, await mid(page, "Dwa"), { x: row.x + 40, y: row.y + row.height / 2 });
  await page.mouse.up();
  await expect(toast(page)).toContainText("Przeniesiono 3 zadania do „Dom”");
  const now = await files(page);
  expect(now["praca.md"]).toBe("# Praca\n\n- [ ] Jeden\n\n## W toku\n\n- [ ] Pięć\n\n## Pusta\n");
  expect(now["dom.md"]).toBe(before["dom.md"] + "- [ ] Dwa\n  opis\n    - [ ] Dwa-a\n- [ ] Trzy\n- [ ] Cztery\n");
  await undo(page);
  expect(await files(page)).toEqual(before);
});

test("DND-13 DND-10: tablica – do pustej kolumny i na kosz", async ({ page }) => {
  await board(page);
  const before = await file(page, "praca.md");
  await click(page, "Dwa");
  await click(page, "Trzy", "Shift");
  const col = (await page.locator(".col", { hasText: "Pusta" }).boundingBox())!;
  await lift(page, await mid(page, "Dwa"), { x: col.x + col.width / 2, y: col.y + 60 });
  await expect(page.locator(".col", { hasText: "Pusta" })).toContainText("3"); // 2 zadania i podzadanie (TASK-17)
  await page.mouse.up();
  await expect(page.locator(".col", { hasText: "Pusta" }).locator(".task:not([data-sub])")).toHaveCount(2);
  await undo(page);
  expect(await file(page, "praca.md")).toBe(before);
  await click(page, "Dwa");
  await click(page, "Cztery", "Shift");
  await lift(page, await mid(page, "Dwa"), { x: 640, y: 400 });
  const bin = (await page.locator("[data-trash]").boundingBox())!;
  await page.mouse.move(bin.x + bin.width / 2, bin.y + bin.height / 2, { steps: 8 });
  await page.waitForTimeout(400);
  await page.mouse.move(bin.x + bin.width / 2 + 2, bin.y + bin.height / 2);
  await page.mouse.up();
  await expect(toast(page)).toContainText("Usunięto 3 zadania");
  await expect.poll(() => titles(page)).toEqual(["Jeden", "Pięć"]);
  await undo(page);
  expect(await file(page, "praca.md")).toBe(before);
});

test("DND-13 DND-08: Esc nic nie zmienia, zadanie spoza grupy jedzie samo", async ({ page }) => {
  await click(page, "Jeden");
  await click(page, "Trzy", "Shift");
  await lift(page, await mid(page, "Dwa"), await mid(page, "Pięć"));
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect(await file(page, "praca.md")).toBe(PRACA);
  expect(await picked(page)).toEqual(["Jeden", "Dwa", "Trzy"]);
  const to = (await task(page, "Jeden").boundingBox())!;
  await lift(page, await mid(page, "Pięć"), { x: to.x + 60, y: to.y + 3 });
  await expect(page.locator(".ghost .count, .ghost .sheet")).toHaveCount(0);
  await page.mouse.up();
  await expect.poll(() => titles(page)).toEqual(["Pięć", "Jeden", "Dwa", "Dwa-a", "Trzy", "Cztery"]);
});

test("DND-13 regresja: nieudany zapis na inną listę nie gubi zadań", async ({ page }) => {
  await click(page, "Jeden");
  await click(page, "Trzy", "Shift");
  await failWrites(page, "dom.md");
  const row = (await page.locator(".side [data-list$='dom.md']").boundingBox())!;
  await lift(page, await mid(page, "Jeden"), { x: row.x + 40, y: row.y + row.height / 2 });
  await page.mouse.up();
  await expect(task(page, "Jeden")).toHaveCount(0);
  expect(await file(page, "praca.md")).toBe(PRACA); // plik źródłowy czeka na docelowy
});

for (const view of ["lista", "tablica"]) {
  test(`DND-13: plik kart i liczba przy przeciąganiu kilku zadań (${view})`, async ({ page }) => {
    if (view === "tablica") await board(page);
    await click(page, "Jeden");
    await click(page, "Pięć", "Shift");
    const from = await mid(page, "Trzy");
    await lift(page, from, { x: from.x + 30, y: from.y + 30 });
    await expect(page.locator(".ghost .count")).toHaveText("5"); // bez podzadania
    await expect(page.locator(".ghost .sheet")).toHaveCount(3); // najwyżej trzy karty
    // tytuł leży na karcie, liczba w rogu na ekranie
    const ghost = (await page.locator(".ghost").boundingBox())!;
    const count = (await page.locator(".ghost .count").boundingBox())!;
    expect(Math.abs(count.x - ghost.x)).toBeLessThan(16);
    expect(count.x).toBeGreaterThanOrEqual(0);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(page.locator(".ghost, .sheet")).toHaveCount(0);
    expect((await file(page, "praca.md")).replace(/^---[\s\S]*?---\n/, "")).toBe(PRACA); // tablica dopisuje tylko view
  });
}
