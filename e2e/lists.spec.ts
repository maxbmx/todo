import { expect, test } from "@playwright/test";
import { moveTask, external, file, undo, isPhone, start, openList, home, rowOf, open, task, phoneOnly } from "./helpers";

/* Wymagania: specs/003-lists/spec.md (003 – listy). Nazwa testu zaczyna się od ID wymagań. */

test("LIST-01: Inbox jest pierwszy, bez zmiany nazwy i bez usuwania", async ({ page }) => {
  const errors = await start(page);
  if (isPhone(page) && (await page.getByRole("button", { name: "Listy" }).isVisible())) await page.getByRole("button", { name: "Listy" }).click();
  const names = await page.locator(isPhone(page) ? ".home .row .grow, .home [data-lrow] .nav .grow" : ".side .nav .grow").allInnerTexts();
  expect(names.filter((n) => n.trim() && n.trim() !== "Szukaj")[0]?.trim()).toBe("Inbox");
  await openList(page, /^Inbox/);
  await expect(page.getByRole("textbox", { name: "Nazwa listy" })).toHaveCount(0);
  await page.getByRole("button", { name: "Więcej" }).first().click();
  await expect(page.getByRole("menuitem", { name: /Pokaż wykonane|Ukryj wykonane/ })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /Usuń listę/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("LIST-03 LIST-06 SEC-01: nowa lista w miejscu, tablica, nowa sekcja i dodawanie w kolumnie", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "Nowa lista" }).click();
  await page.getByRole("textbox", { name: "Nazwa nowej listy" }).fill("Projekt");
  await page.getByRole("textbox", { name: "Nazwa nowej listy" }).press("Enter");
  await expect(page.getByRole("textbox", { name: "Nazwa listy" })).toHaveValue("Projekt");
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Więcej", exact: true }).click();
    await page.getByRole("menuitem", { name: "Pokaż jako tablicę" }).click();
  } else await page.getByRole("button", { name: "Tablica" }).click();
  await page.getByRole("button", { name: "Więcej", exact: true }).first().click();
  await page.getByRole("menuitem", { name: "Dodaj nową sekcję" }).click();
  await page.getByRole("textbox", { name: "Nazwa sekcji" }).fill("W toku");
  await page.getByRole("textbox", { name: "Nazwa sekcji" }).press("Enter");
  const col = page.locator(".col", { hasText: "W toku" });
  await expect(col).toBeVisible();
  await col.getByRole("button", { name: "Dodaj zadanie" }).click();
  await col.getByRole("textbox", { name: "Tytuł nowego zadania" }).fill("Pierwsza karta");
  await col.getByRole("textbox", { name: "Tytuł nowego zadania" }).press("Enter");
  await expect(col.locator(".task", { hasText: "Pierwsza karta" })).toBeVisible();
});

test("LIST-03 DND-03 LIST-07: lista: zmiana nazwy w miejscu i kolejność przeciąganiem", async ({ page }) => {
  test.skip(isPhone(page), "na telefonie: przytrzymanie, testujemy ręcznie");
  await start(page);
  const rows = () => page.locator("[data-lrow]").allInnerTexts();
  const before = (await rows()).map((t) => t.split("\n")[0]?.trim());
  await page.locator("[data-lrow]").first().getByText(before[0] ?? "").dblclick();
  const input = page.getByRole("textbox", { name: "Nowa nazwa listy" });
  await expect(input).toBeFocused();
  await input.fill("Dom i ogród");
  await input.press("Enter");
  await expect(page.locator("[data-lrow]").first()).toContainText("Dom i ogród");
  const a = (await page.locator("[data-lrow]").nth(0).boundingBox())!;
  const b = (await page.locator("[data-lrow]").nth(1).boundingBox())!;
  await page.mouse.move(a.x + 60, a.y + a.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(a.x + 60, a.y + a.height / 2 + ((b.y + b.height - 2 - a.y - a.height / 2) * i) / 10);
  await page.mouse.up();
  await expect(page.locator("[data-lrow]").nth(1)).toContainText("Dom i ogród");
});

test("LIST-05: „Pokaż wykonane” zostaje po zmianie listy", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  await page.getByRole("menuitem", { name: /Pokaż wykonane/ }).click();
  await expect(page.locator(".task", { hasText: "Nowa umowa wysłana" })).toBeVisible();
  await openList(page, /^Dom/);
  await openList(page, /^Praca/);
  await expect(page.locator(".task", { hasText: "Nowa umowa wysłana" })).toBeVisible();
});

test("LIST-04: wybór koloru i ikony: 8 kolorów i 8 ikon", async ({ page }) => {
  await start(page);
  await openList(page, /^Dom/);
  const badge = page.getByRole("button", { name: "Zmień kolor i ikonę" });
  if (isPhone(page)) await badge.click();
  else await badge.dblclick();
  const dlg = page.getByRole("dialog", { name: "Kolor i ikona listy" });
  await expect(dlg.getByRole("button", { name: /^Kolor: / })).toHaveCount(8);
  await expect(dlg.locator(".ic")).toHaveCount(8);
});

test("LIST-08: zwykły plik bez zadań nie jest pokazywany ani zmieniany, nowa lista go nie nadpisuje", async ({ page }) => {
  await start(page);
  const before = await file(page, "pomysly.md");
  expect(before).toContain("Zwykły plik");
  await expect(page.getByRole("button", { name: /Pomysły/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Nowa lista" }).click();
  await page.getByRole("textbox", { name: "Nazwa nowej listy" }).fill("Pomysły");
  await page.getByRole("textbox", { name: "Nazwa nowej listy" }).press("Enter");
  await expect(page.getByRole("textbox", { name: "Nazwa listy" })).toHaveValue("Pomysły");
  expect(await file(page, "pomysly-2.md")).toContain("# Pomysły");
  expect(await file(page, "pomysly.md")).toBe(before);
  // zadanie dopisane w Obsidianie robi z pliku listę
  await external(page, "pomysly.md", `${before}\n- [ ] Pierwsze zadanie\n`);
  await openList(page, /^Dom/);
  if (isPhone(page)) await home(page);
  await expect(page.locator("[data-lrow]", { hasText: "Pomysły" })).toHaveCount(2);
});

test("LIST-08 regresja: lista bez oznaczenia nie znika po usunięciu ostatniego zadania", async ({ page }) => {
  await start(page);
  const plain = "# Zakupy\n\n- [ ] Mleko\n";
  await external(page, "zakupy.md", plain);
  await openList(page, /^Zakupy/);
  await task(page, "Mleko").waitFor();
  // przeniesienie jedynego zadania do innej listy
  await moveTask(page, "Mleko", "Dom");
  expect(await file(page, "zakupy.md")).toBe("---\nview: list\n---\n# Zakupy\n\n");
  await expect(page.getByRole("textbox", { name: "Nazwa listy" })).toHaveValue("Zakupy");
  await undo(page);
  await expect(task(page, "Mleko")).toBeVisible();
  expect(await file(page, "zakupy.md")).toBe(plain);
});

test("LIST-09: teksty pustej listy: nowa lista i lista z samymi wykonanymi", async ({ page }) => {
  await start(page);
  const how = isPhone(page) ? "Stuknij" : "Kliknij";
  await openList(page, /^Hobby/);
  await task(page, "Przegląd roweru").locator(".check").click();
  await expect(page.locator(".empty")).toHaveCount(0); // przez 4 s zadanie jeszcze widać
  await expect(page.locator(".empty")).toHaveText(`Wszystkie zadania wykonane. ${how} dwa razy w puste miejsce, aby dodać nowe zadanie.`, { timeout: 7000 });
  if (isPhone(page)) await home(page);
  await page.getByRole("button", { name: "Nowa lista" }).click();
  await page.getByRole("textbox", { name: "Nazwa nowej listy" }).fill("Pusta");
  await page.getByRole("textbox", { name: "Nazwa nowej listy" }).press("Enter");
  await expect(page.locator(".empty")).toHaveText(`Nie masz jeszcze zadań. ${how} dwa razy w puste miejsce, aby dodać nowe zadanie.`);
  await page.getByRole("button", { name: isPhone(page) ? "Nowe zadanie" : "Dodaj nowe zadanie", exact: true }).click();
  await expect(page.locator(".empty")).toHaveCount(0);
});

test("LIST-03: dwuklik (dwa stuknięcia) w puste miejsce paska tworzy listę, w elementy – nie", async ({ page }) => {
  await start(page);
  const field = page.getByRole("textbox", { name: "Nazwa nowej listy" });
  const zone = page.locator(isPhone(page) ? ".home" : ".side");
  const box = (await zone.boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + 480);
  await expect(field).toBeFocused();
  await field.press("Escape");
  await expect(field).toHaveCount(0);
  await page.getByRole("button", { name: "Nowa lista" }).locator("..").dblclick({ position: { x: 170, y: 20 } });
  await expect(field).toHaveCount(0);
  if (!isPhone(page)) {
    await page.locator("[data-lrow]").first().locator(".grow").dblclick();
    await expect(page.getByRole("textbox", { name: "Nowa nazwa listy" })).toBeFocused();
    await expect(field).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.locator("[data-lrow]").first().locator(".ico").dblclick();
    await expect(page.getByRole("dialog", { name: "Kolor i ikona listy" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(field).toHaveCount(0);
  }
  await page.mouse.dblclick(box.x + box.width / 2, box.y + 480);
  await field.fill("Z dwukliku");
  await field.press("Enter");
  await expect(page.getByRole("textbox", { name: "Nazwa listy" })).toHaveValue("Z dwukliku");
});

test.describe("iPhone", () => {
  phoneOnly();

  test("LIST-06 DND-01 SEC-05 iPhone: tablica: przełączenie, dodanie w kolumnie, przeciągnięcie karty", async ({ page }) => {
    await open(page, /Praca/);
    await page.getByRole("button", { name: "Więcej", exact: true }).click();
    await page.getByRole("menuitem", { name: "Pokaż jako tablicę" }).click();
    await expect(page.locator(".board")).toBeVisible();
    const col = page.locator(".col", { hasText: "W toku" });
    await col.getByRole("button", { name: /Dodaj zadanie/ }).click();
    const ta = col.getByRole("textbox");
    await ta.fill("Nowa karta");
    await ta.press("Enter");
    await expect(col.locator(".task", { hasText: "Nowa karta" })).toBeVisible();
    await page.keyboard.press("Escape");
    // przeciągnij kartę w lewo: przy krawędzi tablica sama się przewija do kolumny Sprzedaż
    const src = (await col.locator(".task", { hasText: "Nowa karta" }).boundingBox())!;
    // chwyt za tekst karty (lewe 44 px to obszar stuknięcia kółka, GEN-06)
    await page.mouse.move(src.x + 80, src.y + 10);
    await page.mouse.down();
    await page.mouse.move(src.x + 90, src.y + 20, { steps: 3 });
    await page.mouse.move(8, src.y + 20, { steps: 10 });
    const sales = page.locator(".col", { hasText: "Sprzedaż" });
    await expect.poll(async () => { const b = await sales.boundingBox(); return !!b && b.x < 30 && b.x + b.width > 60; }, { timeout: 5000 }).toBe(true);
    await page.mouse.move(40, src.y + 30, { steps: 3 });
    await page.mouse.up();
    await expect(page.locator(".col", { hasText: "Sprzedaż" }).locator(".task", { hasText: "Nowa karta" })).toBeVisible();
    // z powrotem na listę
    await page.getByRole("button", { name: "Więcej", exact: true }).click();
    await page.getByRole("menuitem", { name: "Pokaż jako listę" }).click();
    await expect(page.locator(".board")).toHaveCount(0);
  });

  test("LIST-03 LIST-04 iPhone: nowa lista w miejscu, zmiana nazwy i koloru, usunięcie", async ({ page }) => {
    await page.getByRole("button", { name: "Nowa lista" }).click();
    await page.getByRole("textbox", { name: "Nazwa nowej listy" }).fill("Remont");
    await page.getByRole("textbox", { name: "Nazwa nowej listy" }).press("Enter");
    const title = page.getByRole("textbox", { name: "Nazwa listy" });
    await expect(title).toHaveValue("Remont");
    await title.fill("Remont łazienki");
    await title.press("Enter");
    // stuknięcie w ikonę listy w nagłówku: kolor i ikona
    await page.getByRole("button", { name: "Zmień kolor i ikonę" }).click();
    await page.getByRole("dialog", { name: "Kolor i ikona listy" }).getByRole("button", { name: "Kolor: Pomarańczowy" }).click();
    await page.getByRole("dialog", { name: "Kolor i ikona listy" }).getByRole("button", { name: "Dom", exact: true }).click();
    await page.mouse.click(5, 5);
    await expect(page.getByRole("dialog", { name: "Kolor i ikona listy" })).toHaveCount(0);
    await home(page);
    await expect(rowOf(page, "Remont łazienki")).toBeVisible();
    await open(page, /Remont łazienki/);
    await page.getByRole("button", { name: "Więcej", exact: true }).click();
    await page.getByRole("menuitem", { name: /Usuń listę/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: /Usuń/ }).click();
    await expect(page.getByRole("heading", { name: "Listy" })).toBeVisible();
    await expect(rowOf(page, "Remont")).toHaveCount(0);
  });

  test("LIST-05 iPhone: pokaż wykonane w liście", async ({ page }) => {
    await open(page, /Praca/);
    await expect(task(page, "Nowa umowa wysłana")).toHaveCount(0);
    await page.getByRole("button", { name: "Więcej", exact: true }).click();
    await page.getByRole("menuitem", { name: /Pokaż wykonane/ }).click();
    await expect(task(page, "Nowa umowa wysłana")).toBeVisible();
  });

  test("LIST-03 iPhone: zmiana nazwy listy w nagłówku", async ({ page }) => {
    await open(page, /Dom/);
    const t = page.getByRole("textbox", { name: "Nazwa listy" });
    await t.fill("Dom i ogród");
    await t.press("Enter");
    await home(page);
    await expect(rowOf(page, "Dom i ogród")).toBeVisible();
  });
});

test("LIST-10 iPhone: ekran „Listy” ma tytuł, ustawienia u góry i grupy w kartach", async ({ page }) => {
  test.skip(!isPhone(page), "tylko telefon");
  await start(page);
  await home(page);
  const title = (await page.getByRole("heading", { name: "Listy", level: 1 }).boundingBox())!;
  const gear = (await page.getByRole("button", { name: "Ustawienia" }).boundingBox())!;
  expect(Math.abs(title.y + title.height / 2 - gear.y - gear.height / 2)).toBeLessThan(2);
  const cards = page.locator(".home .card");
  await expect(cards).toHaveCount(2); // bez pustej karty kosza
  await expect(cards.nth(0)).toContainText(/Szukaj\s*Inbox/);
  await expect(cards.nth(1).locator("[data-lrow]")).not.toHaveCount(0);
  for (const c of await cards.all()) {
    const b = (await c.boundingBox())!;
    expect(b.y).toBeGreaterThan(title.y + title.height);
    expect(Math.round(b.x)).toBe(16);
    expect(Math.round(b.x + b.width)).toBe(Math.round(gear.x + gear.width));
  }
  // pole nowej listy pojawia się w karcie list
  await page.getByRole("button", { name: "Nowa lista" }).click();
  await expect(cards.nth(1).getByRole("textbox", { name: "Nazwa nowej listy" })).toBeFocused();
});

test("LIST-03 iPhone: przytrzymanie listy bez ruchu zmienia jej nazwę", async ({ page }) => {
  test.skip(!isPhone(page), "tylko telefon");
  await start(page);
  await home(page);
  const b = (await rowOf(page, "Praca").boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(500); // dur-hold
  await page.mouse.up();
  const field = page.locator(".home [data-lrow] input");
  await expect(field).toBeFocused();
  await field.fill("Biuro");
  await field.press("Enter");
  await expect(rowOf(page, "Biuro")).toBeVisible();
  await expect.poll(() => file(page, "praca.md")).toContain("# Biuro");
});
