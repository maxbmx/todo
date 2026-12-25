import { expect, test, type Page } from "@playwright/test";
import { external, isPhone, editTask, file, taskAction, undo, start, openList, open, task, swipe, phoneOnly, home } from "./helpers";

/* Wymagania: specs/006-trash-undo/spec.md (006 – kosz i cofanie). Nazwa testu zaczyna się od ID wymagań. */

test("UNDO-07: w Ostatnio usuniętych wiersz bez nazwy listy", async ({ page }) => {
  const errors = await start(page);
  await openList(page, /^Dom/);
  await taskAction(page, "Kupić ręcznik papierowy", "Usuń zadanie");
  if (isPhone(page)) await home(page);
  await page.getByRole("button", { name: /Ostatnio usunięte/ }).first().click();
  await expect(task(page, "Kupić ręcznik papierowy")).toBeVisible();
  await expect(task(page, "Kupić ręcznik papierowy").locator(".meta")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("UNDO-01: usuwanie od razu, bez okna, i przycisk Cofnij", async ({ page }) => {
  await start(page);
  await openList(page, /Dom/);
  await taskAction(page, "Wymienić żarówkę w garderobie", "Usuń zadanie");
  await expect(page.locator(".task", { hasText: "Wymienić żarówkę w garderobie" })).toHaveCount(0);
  await page.getByRole("status").getByRole("button", { name: "Cofnij" }).click();
  await expect(page.locator(".task", { hasText: "Wymienić żarówkę w garderobie" })).toBeVisible();
});

test("UNDO-01 UNDO-02 UNDO-03: usunięte zadanie trafia do Ostatnio usuniętych; przywracanie i opróżnianie", async ({ page }) => {
  await start(page);
  await openList(page, /Dom/);
  await taskAction(page, "Wymienić żarówkę w garderobie", "Usuń zadanie");
  await openList(page, /^Ostatnio usunięte/);
  await expect(page.locator(".task", { hasText: "Wymienić żarówkę w garderobie" })).toBeVisible();
  await taskAction(page, "Wymienić żarówkę w garderobie", "Przywróć");
  // wraca na swoje miejsce: lista Dom
  await openList(page, /^Dom/);
  await expect(page.locator(".task", { hasText: "Wymienić żarówkę w garderobie" })).toBeVisible();
  await taskAction(page, "Wymienić żarówkę w garderobie", "Usuń zadanie");
  await openList(page, /^Ostatnio usunięte/);
  await page.getByRole("button", { name: "Opróżnij" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń wszystko" }).click();
  await expect(page.locator(".task")).toHaveCount(0);
});

test("UNDO-05: usunięcie listy przenosi jej zadania do Ostatnio usuniętych", async ({ page }) => {
  await start(page);
  await openList(page, /Dom/);
  await page.getByRole("button", { name: "Więcej", exact: true }).first().click();
  await page.getByRole("menuitem", { name: "Usuń listę…" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Ostatnio usuniętych");
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń listę" }).click();
  await openList(page, /^Ostatnio usunięte/);
  await expect(page.locator(".task", { hasText: "Wymienić żarówkę w garderobie" })).toBeVisible();
});

test("UNDO-05 UNDO-02: usunięcie listy i przywrócenie jej zadania przywraca listę", async ({ page }) => {
  await start(page);
  await openList(page, /^Hobby/);
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  await page.getByRole("menuitem", { name: "Usuń listę…" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń listę" }).click();
  if (isPhone(page) && (await page.getByRole("button", { name: "Listy" }).isVisible())) await page.getByRole("button", { name: "Listy" }).click();
  await expect(page.getByRole("button", { name: /^Hobby/ })).toHaveCount(0);
  await openList(page, /^Ostatnio usunięte/);
  await taskAction(page, "Przegląd roweru przed sezonem", "Przywróć");
  await openList(page, /^Hobby/);
  await expect(page.locator(".task", { hasText: "Przegląd roweru przed sezonem" })).toBeVisible();
});

test("UNDO-04 regresja: komunikat mówi, co się stało i z którym zadaniem; długi tytuł skrócony", async ({ page }) => {
  await start(page);
  const long = "Bardzo długi tytuł zadania, który na pewno nie zmieści się w krótkim komunikacie na dole okna";
  await external(page, "dom.md", `---\nicon: home\n---\n# Dom\n\n- [ ] Remont\n    - [ ] Farba\n    - [ ] Pędzel\n- [ ] Mleko\n- [ ] ${long}\n`);
  await openList(page, /^Dom/);
  const says = (text: string) => expect(page.getByRole("status").locator("span")).toHaveText(text);
  await task(page, "Mleko").locator(".check").click();
  await says("Wykonano zadanie „Mleko”");
  await task(page, "Farba").locator(".check").click();
  await says("Wykonano podzadanie „Farba”");
  await task(page, "Remont").first().locator(".check").first().click();
  await says("Wykonano zadanie „Remont” i podzadania (1)");
  await taskAction(page, "Bardzo długi", "Usuń zadanie");
  await says("Usunięto zadanie „Bardzo długi tytuł zadania, który na pe…”");
  const b = (await page.getByRole("status").boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  if (isPhone(page)) await home(page);
  await openList(page, /^Ostatnio usunięte/);
  await taskAction(page, "Bardzo długi", "Przywróć");
  await says("Przywrócono zadanie „Bardzo długi tytuł zadania, który na pe…” do listy „Dom”");
});

const row = (page: Page, text: string) => page.locator(".task.sel", { hasText: text });

for (const key of ["Backspace", "Delete"]) {
  test("UNDO-01 GEN-04: klawisz usuwa zaznaczone zadanie od razu, zaznacza następne, ⌘Z przywraca plik (" + key + ")", async ({ page }) => {
    test.skip(isPhone(page), "klawiatura");
    await start(page);
    await openList(page, /^Dom/);
    const before = await file(page, "dom.md");
    await task(page, "Posprzątać kuchnię").click();
    await page.keyboard.press(key);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(task(page, "Posprzątać kuchnię")).toHaveCount(0);
    await expect(row(page, "Kupić ręcznik")).toHaveCount(1);
    await expect(page.getByRole("status")).toContainText("Usunięto zadanie „Posprzątać kuchnię”");
    await undo(page);
    await expect(task(page, "Posprzątać kuchnię")).toBeVisible();
    expect(await file(page, "dom.md")).toBe(before);
  });
}

test("UNDO-01: przytrzymany Backspace usuwa jedno zadanie; w polu tekstowym nie usuwa żadnego", async ({ page }) => {
  test.skip(isPhone(page), "klawiatura");
  await start(page);
  await openList(page, /^Dom/);
  await task(page, "Posprzątać kuchnię").click();
  await page.keyboard.down("Backspace");
  for (let i = 0; i < 5; i++) await page.keyboard.down("Backspace"); // powtórzenia przytrzymanego klawisza
  await page.keyboard.up("Backspace");
  await expect(page.locator(".task")).toHaveCount(2);
  await editTask(page, "Kupić ręcznik");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Escape");
  await page.getByRole("textbox", { name: "Nazwa listy" }).press("End");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Escape");
  await expect(page.locator(".task")).toHaveCount(2);
  await expect(task(page, "Kupić ręcznik papierowy")).toBeVisible();
});

test("UNDO-01 regresja: Backspace nie usuwa zadania, którego już nie widać", async ({ page }) => {
  test.skip(isPhone(page), "klawiatura");
  await page.clock.install();
  await start(page);
  await openList(page, /^Dom/);
  await task(page, "Posprzątać kuchnię").click();
  await page.keyboard.press("Space");
  await page.clock.runFor(5000);
  await expect(task(page, "Posprzątać kuchnię")).toHaveCount(0);
  await page.keyboard.press("Backspace");
  await page.clock.runFor(300);
  expect(await file(page, "dom.md")).toContain("- [x] Posprzątać kuchnię");
  await expect(page.locator(".task")).toHaveCount(2);
});

test("UNDO-01 UNDO-03: usuwanie na zawsze pyta, Enter zatwierdza, Esc anuluje", async ({ page }) => {
  await start(page);
  await openList(page, /^Dom/);
  await taskAction(page, "Posprzątać kuchnię", "Usuń zadanie");
  if (isPhone(page)) await home(page);
  await openList(page, /^Ostatnio usunięte/);
  await taskAction(page, "Posprzątać kuchnię", "Usuń na zawsze…");
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(task(page, "Posprzątać kuchnię")).toBeVisible();
  await taskAction(page, "Posprzątać kuchnię", "Usuń na zawsze…");
  await page.keyboard.press("Enter");
  await expect(task(page, "Posprzątać kuchnię")).toHaveCount(0);
  expect(await file(page, "dom.md")).not.toContain("Posprzątać");
});

test.describe("iPhone", () => {
  phoneOnly();

  test("UNDO-04 iPhone: regresja: „Cofnij” po odhaczeniu nie cofa późniejszego przeciągnięcia (komunikat znika po nowej zmianie)", async ({ page }) => {
    await open(page, /Praca/);
    await task(page, "Strategia na 2027").locator(".check").click();
    await expect(page.getByRole("status")).toContainText("Wykonano zadanie");
    // przeciągnięcie wykonanego zadania do innej sekcji to nowa zmiana
    const src = (await task(page, "Strategia na 2027").boundingBox())!;
    const dst = (await task(page, "Telefon do zespołu").boundingBox())!;
    await page.mouse.move(src.x + 80, src.y + src.height / 2);
    await page.mouse.down();
    await page.mouse.move(src.x + 80, dst.y + dst.height - 4, { steps: 12 });
    await page.mouse.up();
    await expect(page.getByRole("button", { name: "Cofnij" })).toHaveCount(0);
    // ⌘Z cofa ostatnią zmianę (przeniesienie), zadanie zostaje wykonane
  });

  test("UNDO-04 iPhone: regresja: „Cofnij” w komunikacie przywraca zadanie jako niewykonane w tym samym miejscu", async ({ page }) => {
    await open(page, /Praca/);
    const before = await page.locator(".task .title").allTextContents();
    await task(page, "Strategia na 2027").locator(".check").click();
    await page.getByRole("button", { name: "Cofnij" }).click();
    await expect(task(page, "Strategia na 2027").locator(".check.done")).toHaveCount(0);
    await page.waitForTimeout(4500);
    await expect(page.locator(".task .title")).toHaveText(before);
  });

  test("UNDO-04 iPhone: regresja: dwa komunikaty po sobie – „Cofnij” cofa tylko ostatnią zmianę", async ({ page }) => {
    await open(page, /Dom/);
    await swipe(page, "Posprzątać kuchnię", -150);
    await page.getByRole("button", { name: "Usuń", exact: true }).click();
    await expect(task(page, "Posprzątać kuchnię")).toHaveCount(0);
    await task(page, "Kupić ręcznik papierowy").locator(".check").click();
    await expect(page.getByRole("status")).toContainText("Wykonano zadanie");
    await page.getByRole("button", { name: "Cofnij" }).click();
    await expect(task(page, "Kupić ręcznik papierowy").locator(".check.done")).toHaveCount(0);
    await expect(task(page, "Posprzątać kuchnię")).toHaveCount(0); // usunięcie zostaje
  });
});
