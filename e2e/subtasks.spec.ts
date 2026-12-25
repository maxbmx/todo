import { expect, test, type Page } from "@playwright/test";
import { board, editTask, external, file, files, home, isPhone, lift, openList, start, task, taskAction, undo } from "./helpers";

/* Wymagania: specs/002-tasks/spec.md (TASK-13, TASK-14) i specs/005-drag-and-drop/spec.md (DND-11) – podzadania. */

const FILE = `---
color: "#ff9500"
---
# Dom

- [ ] Remont
    Opis remontu
    - [ ] Kupić farbę
        Biała, matowa
    - [ ] Zabezpieczyć podłogę
        - [ ] Folia
    - [ ] Pomalować
- [ ] Zakupy
    - [ ] Kupić farbę
- [ ] Porządki
`;
const subs = (page: Page, parent = "Remont") => page.locator(".block", { has: page.locator(":scope > .wrap .title", { hasText: parent }) }).locator(".subs .title");
const seed = async (page: Page, view: string) => {
  if (isPhone(page)) await page.setViewportSize({ width: 393, height: 852 }); // cała tablica nad koszem
  await start(page);
  await external(page, "dom.md", FILE);
  await openList(page, /^Dom/);
  if (view === "tablica") await board(page);
  await expect(subs(page)).toHaveText(["Kupić farbę", "Zabezpieczyć podłogę", "Pomalować"]);
  return files(page);
};

for (const view of ["lista", "tablica"]) {
  test("TASK-14 TASK-13: podzadania: dodanie z menu i przyciskiem, Enter dodaje kolejne, Esc anuluje (" + view + ")", async ({ page }) => {
    await seed(page, view);
    const before = await file(page, "dom.md");
    await expect(task(page, "Folia")).toHaveCount(0); // głębszy poziom zostaje w pliku
    await taskAction(page, "Porządki", "Dodaj podzadanie");
    const field = page.getByRole("textbox", { name: "Tytuł nowego podzadania" });
    await expect(field).toBeFocused();
    await field.fill("Strych");
    await field.press("Enter");
    await expect(field).toBeFocused();
    await field.fill("Piwnica");
    await field.press("Enter");
    await field.fill("Porzucone");
    await field.press("Escape");
    await expect(subs(page, "Porządki")).toHaveText(["Strych", "Piwnica"]);
    await subs(page).first().locator("xpath=ancestor::*[contains(@class,'subs')]").getByRole("button", { name: "Dodaj podzadanie" }).click();
    await field.fill("Posprzątać");
    await field.press("Enter");
    await field.press("Escape");
    await expect(subs(page)).toHaveText(["Kupić farbę", "Zabezpieczyć podłogę", "Pomalować", "Posprzątać"]);
    expect(await file(page, "dom.md")).toBe(before.replace("    - [ ] Pomalować\n", "    - [ ] Pomalować\n    - [ ] Posprzątać\n") + "    - [ ] Strych\n    - [ ] Piwnica\n");
    for (let i = 0; i < 3; i++) await undo(page);
    expect(await file(page, "dom.md")).toBe(before);
    // podzadanie zaczyna się tam, gdzie tytuł zadania, i nic nie wychodzi poza ekran
    const title = (await task(page, "Remont").locator(".title").first().boundingBox())!;
    const circle = (await page.locator("[data-sub] .check").first().boundingBox())!;
    expect(Math.abs(circle.x - title.x)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("TASK-14 TASK-03: odhaczenie zadania odhacza podzadania, ⌘Z i ponowne otwarcie przywracają; podzadanie nie zamyka zadania (" + view + ")", async ({ page }) => {
    const all = await seed(page, view);
    const check = (t: string) => task(page, t).first().locator(".check").first();
    await check("Remont").click();
    expect((await file(page, "dom.md")).match(/- \[x\]/g)).toHaveLength(4); // zadanie i 3 podzadania, „Folia” bez zmian
    await undo(page);
    expect(await files(page)).toEqual(all);
    await check("Remont").click();
    await check("Remont").click();
    expect(await files(page)).toEqual(all);
    for (const s of ["Zabezpieczyć", "Pomalować"]) await check(s).click();
    await page.locator("[data-sub] .check").first().click();
    const text = await file(page, "dom.md");
    expect(text).toContain("- [ ] Remont");
    expect(text.match(/- \[x\]/g)).toHaveLength(3);
    await expect(page.locator("[data-sub]", { hasText: "Pomalować" })).toHaveCount(0, { timeout: 7000 }); // wykonane znika jak zadanie
    await expect(task(page, "Remont").first()).toBeVisible();
  });

  test("TASK-14 UNDO-01 UNDO-02: usunięcie i przywrócenie podzadania i zadania z podzadaniami (" + view + ")", async ({ page }) => {
    const all = await seed(page, view);
    await taskAction(page, "Pomalować", "Usuń podzadanie");
    await expect(subs(page)).toHaveText(["Kupić farbę", "Zabezpieczyć podłogę"]);
    if (isPhone(page)) await home(page);
    await openList(page, /^Ostatnio usunięte/);
    await expect(page.locator(".task")).toHaveCount(1);
    await taskAction(page, "Pomalować", "Przywróć");
    expect(await files(page)).toEqual(all);
    await openList(page, /^Dom/);
    await expect(subs(page)).toHaveCount(3);
    await taskAction(page, "Remont", "Usuń zadanie");
    await expect(page.locator("[data-sub]")).toHaveCount(1); // nie zostają osierocone podzadania
    if (isPhone(page)) await home(page);
    await openList(page, /^Ostatnio usunięte/);
    await expect(page.locator(".task")).toHaveCount(1);
    await taskAction(page, "Remont", "Przywróć");
    expect(await files(page)).toEqual(all);
  });

  test("DND-11: podzadanie zmienia kolejność tylko w swoim zadaniu, zadanie jedzie z podzadaniami (" + view + ")", async ({ page }) => {
    await seed(page, view);
    const grab = async (row: ReturnType<Page["locator"]>) => { const b = (await row.boundingBox())!; return { x: b.x + 120, y: b.y + b.height / 2 }; };
    const a = await grab(page.locator("[data-sub]", { hasText: "Pomalować" }));
    const b = await grab(page.locator("[data-sub]").first());
    await lift(page, a, { x: a.x, y: b.y - 12 });
    await expect(page.locator(".subs .slot")).toHaveCount(1);
    await page.mouse.up();
    await expect(subs(page)).toHaveText(["Pomalować", "Kupić farbę", "Zabezpieczyć podłogę"]);
    expect(await file(page, "dom.md")).toContain("    - [ ] Zabezpieczyć podłogę\n        - [ ] Folia\n- [ ] Zakupy");
    // upuszczone poza swoim zadaniem wraca na miejsce
    const saved = await files(page);
    const c = await grab(page.locator("[data-sub]", { hasText: "Pomalować" }));
    const far = (await task(page, "Porządki").boundingBox())!;
    await lift(page, c, { x: c.x, y: far.y + far.height + 40 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    expect(await files(page)).toEqual(saved);
    // całe zadanie pod ostatnie: z opisem, podzadaniami i głębszym poziomem
    const p = (await task(page, "Remont").first().boundingBox())!;
    await lift(page, { x: p.x + 120, y: p.y + 14 }, { x: p.x + 120, y: far.y + far.height + 6 });
    await page.mouse.up();
    await expect.poll(async () => (await file(page, "dom.md")).match(/^- \[ \] .*/gm)).toEqual(["- [ ] Zakupy", "- [ ] Porządki", "- [ ] Remont"]);
    expect((await file(page, "dom.md")).split("- [ ] Remont\n")[1]).toBe("    Opis remontu\n    - [ ] Pomalować\n    - [ ] Kupić farbę\n        Biała, matowa\n    - [ ] Zabezpieczyć podłogę\n        - [ ] Folia\n");
  });
}

test("DND-11 DND-10: tablica: podzadanie upuszczone na kosz", async ({ page }) => {
  const all = await seed(page, "tablica");
  const b = (await page.locator("[data-sub]", { hasText: "Pomalować" }).boundingBox())!;
  await lift(page, { x: b.x + 100, y: b.y + 12 }, { x: b.x + 100, y: b.y + 40 });
  await page.waitForTimeout(250);
  const bin = (await page.locator("[data-trash]").boundingBox())!;
  await page.mouse.move(bin.x + bin.width / 2, bin.y + 20, { steps: 6 });
  await page.mouse.up();
  await expect(subs(page)).toHaveText(["Kupić farbę", "Zabezpieczyć podłogę"]);
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(subs(page)).toHaveCount(3);
  expect(await files(page)).toEqual(all);
});

test("TASK-07 TASK-13 regresja: przeniesienie do innej listy zachowuje drzewo; podzadanie staje się zadaniem", async ({ page }) => {
  await seed(page, "lista");
  await taskAction(page, "Remont", "Przenieś do…");
  await page.getByRole("menuitem", { name: "Hobby", exact: true }).click();
  expect(await file(page, "hobby.md")).toContain(FILE.slice(FILE.indexOf("- [ ] Remont"), FILE.indexOf("- [ ] Zakupy")));
  await taskAction(page, "Kupić farbę", "Przenieś do…");
  await page.getByRole("menuitem", { name: "Dom", exact: true }).click();
  expect(await file(page, "dom.md")).toContain("- [ ] Zakupy\n- [ ] Porządki\n- [ ] Kupić farbę\n");
});

test("TASK-14 SRCH-02 GEN-13: wyszukanie podzadania i strzałki po zadaniu i podzadaniach", async ({ page }) => {
  await seed(page, "lista");
  await editTask(page, "Zabezpieczyć podłogę");
  await page.getByRole("textbox", { name: "Notatki" }).fill("Taśma malarska");
  if (isPhone(page)) {
    await page.locator("main").click({ position: { x: 200, y: 560 } });
    await page.getByRole("button", { name: "Listy" }).click();
  } else await page.keyboard.press("Control+Enter");
  await page.getByRole("button", { name: /^Szukaj/ }).first().click();
  await page.getByRole("textbox", { name: "Szukaj zadań" }).fill("tasma");
  await page.locator(isPhone(page) ? ".task .title" : ".hit").click();
  await expect(page.locator(".task.sel")).toContainText("Zabezpieczyć podłogę");
  await expect(page.locator(".task.sel")).toHaveAttribute("data-sub", /Remont/);
  if (isPhone(page)) return;
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".task.sel")).toContainText("Pomalować");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".task.sel")).toContainText("Zakupy");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Control+ArrowUp"); // przesuwa podzadanie w górę
  await expect(subs(page)).toHaveText(["Kupić farbę", "Pomalować", "Zabezpieczyć podłogę"]);
});
