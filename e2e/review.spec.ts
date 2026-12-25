import { expect, test } from "@playwright/test";
import { external, failWrites, file, files, isPhone, lift, board, moveTask, openList, start, task, taskAction, undo } from "./helpers";

/* Regresje z code review z 2026-12-25 (specs/001-general/regressions.md). */

test("GEN-05 TASK-07 regresja: po nieudanym zapisie celu następna zmiana nie usuwa zadania ze źródła na dysku", async ({ page }) => {
  await start(page);
  await openList(page, /^Dom/);
  await failWrites(page, "inbox");
  await moveTask(page, "Posprzątać kuchnię", "Inbox");
  await expect(page.locator(".saveerr")).toBeVisible();
  await task(page, "Kupić ręcznik").locator(".check").click();
  await page.waitForTimeout(200);
  expect(Object.values(await files(page)).join("\n")).toContain("Posprzątać kuchnię");
  await failWrites(page, false);
  await page.getByRole("button", { name: /^(Spróbuj ponownie|Ponów)$/ }).first().click();
  await expect(page.locator(".saveerr")).toHaveCount(0);
  expect(await file(page, "inbox.md")).toContain("Posprzątać kuchnię");
  expect(await file(page, "dom.md")).toMatch(/- \[x\] Kupić ręcznik/);
});

test("UNDO-04 regresja: komunikat o przywróceniu cofa przywrócenie, nie następną zmianę (wolny zapis)", async ({ page }) => {
  await start(page);
  await openList(page, /^Dom/);
  await taskAction(page, "Posprzątać kuchnię", "Usuń zadanie");
  // wolny dysk: każdy zapis trwa 300 ms
  await page.evaluate(() => {
    const d = (window as unknown as { __demo: { write(p: string, c: string): Promise<void> } }).__demo;
    const real = d.write.bind(d);
    d.write = async (p, c) => { await new Promise((r) => setTimeout(r, 300)); return real(p, c); };
  });
  await undo(page);
  await expect(page.getByRole("button", { name: "Cofnij" })).toHaveCount(0, { timeout: 200 }); // ⌘Z od razu zamyka komunikat
  await expect(task(page, "Posprzątać kuchnię")).toBeVisible();
});

test("DND-10 UNDO-01 regresja: skróty nie działają w trakcie przeciągania", async ({ page }) => {
  test.skip(isPhone(page), "klawiatura");
  await start(page);
  await openList(page, /^Praca/);
  await board(page);
  const before = await files(page);
  await task(page, "Umowa – poprawki").click();
  const c = (await task(page, "Umowa – poprawki").boundingBox())!;
  await lift(page, { x: c.x + 100, y: c.y + 14 }, { x: c.x + 100, y: c.y + 60 });
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect(await files(page)).toEqual(before);
});

test("TASK-11 GEN-04 regresja: Enter i Spacja na przycisku z fokusem i w menu nie ruszają zaznaczonego zadania", async ({ page }) => {
  test.skip(isPhone(page), "klawiatura");
  await start(page);
  await openList(page, /^Praca/);
  const before = await files(page);
  await task(page, "Umowa – poprawki").click();
  await page.getByRole("button", { name: "Więcej: Umowa – poprawki" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await task(page, "Umowa – poprawki").click();
  await page.getByRole("button", { name: "Więcej: W toku" }).focus();
  await page.keyboard.press("Space");
  await page.getByRole("menuitem", { name: "Przenieś do listy…" }).click();
  await page.keyboard.press("Space");
  await expect(page.getByRole("menuitem", { name: "Dom" })).toBeVisible();
  expect(await files(page)).toEqual(before);
});

test("TASK-11 GEN-07 regresja: zadanie znika z pliku przy otwartym menu – klawiatura dalej działa", async ({ page }) => {
  test.skip(isPhone(page), "klawiatura");
  await start(page);
  await openList(page, /^Dom/);
  await task(page, "Posprzątać kuchnię").click({ button: "right" });
  await expect(page.getByRole("menu")).toBeVisible();
  await external(page, "dom.md", (await file(page, "dom.md")).replace("- [ ] Posprzątać kuchnię\n", ""));
  await expect(page.getByRole("menu")).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".side .active")).toContainText("Praca");
});

test("TASK-14 regresja: zmiana tytułu zaraz po odhaczeniu, ponowne otwarcie otwiera też podzadania", async ({ page }) => {
  await start(page);
  await external(page, "dom.md", "---\nicon: home\n---\n# Dom\n\n- [ ] Remont\n    - [ ] Farba\n");
  await openList(page, /^Dom/);
  await task(page, "Remont").locator(".check").first().click();
  await task(page, "Remont").locator(".title").first()[isPhone(page) ? "click" : "dblclick"]();
  await page.getByRole("textbox", { name: "Tytuł zadania" }).fill("Remont łazienki");
  await page.locator("main").click({ position: { x: 300, y: 480 } });
  await expect(page.locator("[data-sub]")).toHaveCount(1);
  await task(page, "Remont łazienki").locator(".check").first().click();
  await expect.poll(() => file(page, "dom.md")).toBe("---\nicon: home\n---\n# Dom\n\n- [ ] Remont łazienki\n    - [ ] Farba\n");
});
