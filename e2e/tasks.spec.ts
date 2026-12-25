import { expect, test, type Page } from "@playwright/test";
import { external, undo, isPhone, openTask, start, openList, open, task, swipe, phoneOnly } from "./helpers";

/* Wymagania: specs/002-tasks/spec.md (002 – zadania). Nazwa testu zaczyna się od ID wymagań. */

test("TASK-02 TASK-03 UNDO-04: dodawanie zadania w miejscu, odhaczanie i cofanie", async ({ page }) => {
  const errors = await start(page);
  await openList(page, /^Inbox/);
  await page.getByRole("button", { name: /^(Nowe zadanie|Dodaj nowe zadanie)$/ }).first().click();
  const title = page.getByRole("textbox", { name: "Tytuł nowego zadania" });
  await expect(title).toBeFocused();
  await title.fill("Kupić mleko");
  await title.press("Enter");
  await expect(page.locator(".task", { hasText: "Kupić mleko" })).toBeVisible();
  // po Enter od razu kolejny wiersz; Esc zamyka
  await expect(title).toBeFocused();
  await title.press("Escape");
  await expect(title).toHaveCount(0);
  const row = page.locator(".task", { hasText: "Kupić mleko" });
  await row.getByRole("button", { name: "Oznacz jako wykonane" }).click();
  // Wykonane zostaje jeszcze 10 s (potem powoli znika), żeby było widać, co się stało.
  await expect(row.locator(".check.done")).toBeVisible();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+z" : "Control+z");
  await expect(row.locator(".check.done")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("TASK-01: aplikacja nie pokazuje dat ani list inteligentnych (MVP)", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  await expect(page.locator(".task", { hasText: "Telefon do zespołu" })).not.toContainText("9:00");
  await expect(page.getByText("Wczoraj")).toHaveCount(0);
  for (const n of ["Dziś", "Nadchodzące", "Kiedykolwiek", "Zrobione"]) await expect(page.getByRole("button", { name: new RegExp(`^${n}`) })).toHaveCount(0);
});

test("TASK-06: szczegóły: tytuł, notatki i miejsce zadania", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  await openTask(page, "Oferta dla klienta");
  const ttl = page.getByRole("textbox", { name: "Tytuł", exact: true });
  await ttl.fill("Oferta dla klienta – wersja 2");
  // opis z treścią pokazuje podgląd Markdown; klik przełącza na edycję
  await page.getByRole("button", { name: "Notatki (kliknij, aby edytować)" }).click();
  await page.getByRole("textbox", { name: "Notatki" }).fill("Do piątku");
  await expect(page.getByRole("complementary", { name: "Szczegóły zadania" })).toContainText("Praca › Sprzedaż");
  await page.getByRole("button", { name: /^(Gotowe|Zamknij)$/ }).click();
  await expect(page.locator(".task", { hasText: "Oferta dla klienta – wersja 2" })).toContainText("Do piątku");
});

test("TASK-05: dwuklik zmienia tytuł w miejscu", async ({ page }) => {
  test.skip(isPhone(page), "dwuklik myszą");
  await start(page);
  await openList(page, /^Praca/);
  await page.getByText("Strategia na 2027").dblclick();
  const input = page.locator(".task input[aria-label='Tytuł zadania']");
  await expect(input).toBeFocused();
  await input.fill("Strategia na 2028");
  await input.press("Enter");
  await expect(page.locator(".task", { hasText: "Strategia na 2028" })).toBeVisible();
});

test("TASK-04 TASK-03 GEN-01: stany zadania: zaznaczenie tłem, czerwony przycisk usuwania, wykonane znika po 4 s", async ({ page }) => {
  await start(page);
  await openList(page, /^Dom/);
  const row = page.locator(".task", { hasText: "Kupić ręcznik papierowy" });
  await openTask(page, "Kupić ręcznik papierowy");
  if (!isPhone(page)) await expect(row).toHaveClass(/sel/);
  const del = page.getByRole("button", { name: "Usuń zadanie" });
  const bg = await del.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe("rgb(255, 59, 48)");
  await page.getByRole("button", { name: isPhone(page) ? "Gotowe" : "Zamknij" }).click();
  await row.getByRole("button", { name: "Oznacz jako wykonane" }).click();
  await expect(row.locator(".check.done")).toBeVisible();
  await expect(row).toHaveCount(0, { timeout: 6000 });
});

test("TASK-02 LIST-03 GEN-04: ⌘N dodaje zadanie na liście, ⌘⇧N tworzy nową listę", async ({ page }) => {
  test.skip(isPhone(page), "skróty klawiszowe na Macu/Windows");
  await start(page);
  await openList(page, /^Dom/);
  await page.locator("main").click({ position: { x: 400, y: 400 } });
  await page.keyboard.press("Control+n");
  const input = page.getByRole("textbox", { name: "Tytuł nowego zadania" });
  await expect(input).toBeFocused();
  await input.fill("Zadanie ze skrótu");
  await input.press("Enter");
  await input.press("Escape");
  await expect(page.locator(".task", { hasText: "Zadanie ze skrótu" })).toBeVisible();
  await page.keyboard.press("Control+Shift+N");
  const name = page.getByRole("textbox", { name: "Nazwa nowej listy" });
  await expect(name).toBeFocused();
  await name.fill("Zakupy świąteczne");
  await name.press("Enter");
  await expect(page.getByRole("heading", { name: "Zakupy świąteczne" }).or(page.getByRole("textbox", { name: "Nazwa listy" }))).toBeVisible();
});

test("TASK-07: Przenieś do… przenosi zadanie z opisem do innej listy i sekcji", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  await openTask(page, "Raport tygodniowy");
  await page.getByRole("combobox", { name: "Przenieś do…" }).selectOption({ label: "Dom" });
  await expect(page.getByRole("complementary", { name: "Szczegóły zadania" })).toContainText("Dom");
  await page.getByRole("button", { name: /^(Gotowe|Zamknij)$/ }).click();
  await openList(page, /^Dom/);
  await expect(page.locator(".task", { hasText: "Raport tygodniowy" })).toContainText("Co tydzień w piątek");
});

test("TASK-08: opis w Markdown: pogrubienie i link w podglądzie, HTML nie działa", async ({ page }) => {
  await start(page);
  await openList(page, /^Dom/);
  await openTask(page, "Kupić ręcznik papierowy");
  const notes = page.getByRole("textbox", { name: "Notatki" });
  await notes.fill("**Ważne** <b>x</b> [sklep](https://example.com)");
  await notes.blur();
  const preview = page.getByRole("button", { name: "Notatki (kliknij, aby edytować)" });
  await expect(preview.locator("strong")).toHaveText("Ważne");
  await expect(preview.locator("a")).toHaveAttribute("href", "https://example.com");
  await expect(preview.locator("b")).toHaveCount(0);
});

/** Kółko zadania. */
const check = (page: Page, text: string) => task(page, text).locator(".check").first();

test("TASK-03 regresja: ponowne odhaczenie liczy 4 s od nowa, otwarte zadanie nie znika", async ({ page }) => {
  await page.clock.install();
  await start(page);
  await openList(page, /^Dom/);
  const row = task(page, "Posprzątać kuchnię");
  for (let i = 0; i < 4; i++) {
    await check(page, "Posprzątać kuchnię").click(); // odhacz, otwórz, odhacz, otwórz
    await page.clock.runFor(1500);
  }
  await page.clock.runFor(10_000);
  await expect(row).toHaveCount(1);
  await expect(row).not.toHaveClass(/fading/);
  await check(page, "Posprzątać kuchnię").click();
  await page.clock.runFor(1500);
  await check(page, "Posprzątać kuchnię").click();
  await page.clock.runFor(1500);
  await check(page, "Posprzątać kuchnię").click();
  await page.clock.runFor(3800);
  await expect(row).toHaveCount(1);
  await expect(row).not.toHaveClass(/fading/);
  await page.clock.runFor(600);
  await expect(row).toHaveCount(0);
});

test("TASK-03 regresja: ⌘Z kasuje odliczanie, a ponowne odhaczenie ma pełne 4 s", async ({ page }) => {
  await page.clock.install();
  await start(page);
  await openList(page, /^Dom/);
  await check(page, "Posprzątać kuchnię").click();
  await page.clock.runFor(2000);
  await undo(page);
  await page.clock.runFor(200);
  await check(page, "Posprzątać kuchnię").click();
  await page.clock.runFor(3500);
  await expect(task(page, "Posprzątać kuchnię")).toHaveCount(1);
  await expect(task(page, "Posprzątać kuchnię")).not.toHaveClass(/fading/);
  await page.clock.runFor(1000);
  await expect(task(page, "Posprzątać kuchnię")).toHaveCount(0);
});

test("TASK-03 regresja: dwa zadania o tym samym tytule mają osobne odliczanie", async ({ page }) => {
  await page.clock.install();
  await start(page);
  await openList(page, /^Dom/);
  await external(page, "dom.md", "---\ncolor: \"#ff9500\"\n---\n# Dom\n\n- [ ] Mleko\n- [ ] Mleko\n");
  await page.clock.runFor(500);
  await expect(task(page, "Mleko")).toHaveCount(2);
  await task(page, "Mleko").nth(0).locator(".check").click();
  await page.clock.runFor(2500);
  await task(page, "Mleko").nth(1).locator(".check").click();
  await page.clock.runFor(2000);
  await expect(task(page, "Mleko")).toHaveCount(1);
  await expect(task(page, "Mleko")).not.toHaveClass(/fading/);
  await page.clock.runFor(2500);
  await expect(task(page, "Mleko")).toHaveCount(0);
});

test.describe("iPhone", () => {
  phoneOnly();

  test("TASK-02 iPhone: nowe zadanie w miejscu: przycisk +, Enter dodaje kolejne, stuknięcie obok zapisuje", async ({ page }) => {
    await open(page, /Dom/);
    await page.getByRole("button", { name: "Nowe zadanie", exact: true }).click();
    const input = page.getByRole("textbox", { name: "Tytuł nowego zadania" });
    await expect(input).toBeFocused();
    await input.fill("Kupić farbę");
    await input.press("Enter");
    await expect(task(page, "Kupić farbę")).toBeVisible();
    await input.fill("Kupić pędzel");
    await page.mouse.click(200, 120);
    await expect(task(page, "Kupić pędzel")).toBeVisible();
    await expect(input).toHaveCount(0);
  });

  test("TASK-02 iPhone: szybkie dodawanie z ekranu list trafia do Inboxu", async ({ page }) => {
    await page.getByRole("button", { name: "Nowe zadanie w Inbox" }).click();
    const input = page.getByRole("textbox", { name: "Tytuł nowego zadania" });
    await input.fill("Zadzwonić do banku");
    await input.press("Enter");
    await input.press("Escape");
    await expect(task(page, "Zadzwonić do banku")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
  });

  test("TASK-02 iPhone: Esc i pusty wiersz zamykają nowe zadanie bez zapisu", async ({ page }) => {
    await open(page, /Inbox/);
    await page.getByRole("button", { name: "Nowe zadanie", exact: true }).click();
    const input = page.getByRole("textbox", { name: "Tytuł nowego zadania" });
    await input.fill("Nie zapisuj");
    await input.press("Escape");
    await expect(input).toHaveCount(0);
    await expect(task(page, "Nie zapisuj")).toHaveCount(0);
    await page.getByRole("button", { name: "Nowe zadanie", exact: true }).click();
    await input.press("Enter");
    await expect(input).toHaveCount(0);
  });

  test("TASK-09 iPhone: przesunięcie w prawo odsłania Wykonane, pełne przesunięcie odhacza od razu", async ({ page }) => {
    await open(page, /Inbox/);
    await swipe(page, "Porządek w promptach", 150);
    await page.getByRole("button", { name: "Wykonane", exact: true }).click();
    await expect(task(page, "Porządek w promptach").locator(".check.done")).toBeVisible();
    await swipe(page, "Porządek w promptach", 150);
    await expect(page.getByRole("button", { name: "Przywróć", exact: true })).toBeVisible();
  });

  test("TASK-09 UNDO-04 iPhone: pełne przesunięcie w prawo odhacza, Cofnij przywraca", async ({ page }) => {
    await open(page, /Inbox/);
    await swipe(page, "Sprawdzić narzędzia", 300);
    // wykonane zostaje jeszcze 4 s, potem znika
    await expect(task(page, "Sprawdzić narzędzia").locator(".check.done")).toBeVisible();
    await page.getByRole("button", { name: "Cofnij" }).click();
    await expect(task(page, "Sprawdzić narzędzia").locator(".check.done")).toHaveCount(0);
  });

  test("TASK-09 UNDO-01 iPhone: przesunięcie w lewo i Usuń, z potwierdzeniem i cofnięciem", async ({ page }) => {
    await open(page, /Inbox/);
    await swipe(page, "Sprawdzić narzędzia", -150);
    await page.getByRole("button", { name: "Usuń", exact: true }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.getByRole("alertdialog").getByRole("button", { name: /Usuń/ }).click();
    await expect(task(page, "Sprawdzić narzędzia")).toHaveCount(0);
    await page.getByRole("button", { name: "Cofnij" }).click();
    await expect(task(page, "Sprawdzić narzędzia")).toBeVisible();
  });

  test("TASK-09 iPhone: stuknięcie w odsłonięty wiersz chowa Usuń, nie otwiera szczegółów", async ({ page }) => {
    await open(page, /Inbox/);
    await swipe(page, "Sprawdzić narzędzia", -150);
    await task(page, "Sprawdzić narzędzia").locator(".title").click();
    await expect(page.getByRole("button", { name: "Usuń", exact: true })).toBeHidden();
    await expect(page.locator(".sheet")).toHaveCount(0);
  });

  test("TASK-06 iPhone: szczegóły: tytuł, notatki i miejsce zadania", async ({ page }) => {
    await open(page, /Inbox/);
    await openTask(page, "Sprawdzić narzędzia");
    const sheet = page.getByRole("complementary", { name: "Szczegóły zadania" });
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("Inbox");
    await sheet.getByRole("textbox", { name: "Tytuł" }).fill("Sprawdzić narzędzia AI");
    await sheet.getByRole("textbox", { name: "Notatki" }).fill("Porównać trzy");
    await sheet.getByRole("button", { name: "Gotowe" }).click();
    await expect(sheet).toHaveCount(0);
    const t = task(page, "Sprawdzić narzędzia AI");
    await expect(t).toBeVisible();
    await expect(t).toContainText("Porównać trzy");
  });

  test("TASK-06 UNDO-01 iPhone: szczegóły: oznacz jako wykonane i usuń", async ({ page }) => {
    await open(page, /Inbox/);
    await openTask(page, "Sprawdzić narzędzia");
    const sheet = page.getByRole("complementary", { name: "Szczegóły zadania" });
    await sheet.getByRole("button", { name: "Oznacz jako wykonane" }).click();
    await expect(sheet.getByRole("button", { name: "Przywróć jako niewykonane" })).toBeVisible();
    await sheet.getByRole("button", { name: "Usuń zadanie" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: /Usuń/ }).click();
    await expect(sheet).toHaveCount(0);
  });

  test("TASK-03 iPhone: odhaczenie kółkiem: zostaje chwilę widoczne", async ({ page }) => {
    await open(page, /Inbox/);
    await task(page, "Sprawdzić narzędzia").getByRole("button", { name: "Oznacz jako wykonane" }).click();
    await expect(task(page, "Sprawdzić narzędzia").locator(".check.done")).toBeVisible();
  });

  test("TASK-02 iPhone: dwa stuknięcia w puste miejsce otwierają nowe zadanie", async ({ page }) => {
    await open(page, /Inbox/);
    await page.locator("main").dblclick({ position: { x: 200, y: 600 } });
    await expect(page.getByRole("textbox", { name: "Tytuł nowego zadania" })).toBeFocused();
  });

  test("TASK-05 iPhone: regresja: edycja w miejscu: stuknięcie w inne zadanie zapisuje pierwsze i edytuje drugie", async ({ page }) => {
    await open(page, /Praca/);
    await task(page, "Oferta dla klienta").locator(".title").click();
    const title = page.getByRole("textbox", { name: "Tytuł zadania" });
    await expect(title).toBeFocused();
    await title.press("End");
    await page.keyboard.type(" v2");
    await task(page, "Umowa – poprawki").locator(".title").click();
    await expect(task(page, "Oferta dla klienta – MVP v2")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Tytuł zadania" })).toHaveValue("Umowa – poprawki");
    await expect(page.getByRole("textbox", { name: "Tytuł zadania" })).toBeFocused();
  });

  test("TASK-09 iPhone: regresja: akcje przesunięcia ma najwyżej jeden wiersz; stuknięcie obok je chowa", async ({ page }) => {
    await open(page, /Dom/);
    await swipe(page, "Posprzątać kuchnię", -150);
    await swipe(page, "Wymienić żarówkę", -150);
    await expect(page.getByRole("button", { name: "Usuń", exact: true })).toHaveCount(1);
    await page.mouse.click(200, 700);
    await expect(page.getByRole("button", { name: "Usuń", exact: true })).toHaveCount(0);
  });
});
