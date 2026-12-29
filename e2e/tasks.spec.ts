import { expect, test, type Page } from "@playwright/test";
import { files, external, undo, isPhone, editTask, file, moveTask, taskAction, board, start, openList, open, task, swipe, phoneOnly } from "./helpers";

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

test("TASK-05 TASK-12: edycja w miejscu: tytuł i notatki, Enter i klik obok zapisują, Esc anuluje", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  const before = await file(page, "praca.md");
  await editTask(page, "Strategia na 2027");
  const title = page.getByRole("textbox", { name: "Tytuł zadania" });
  const notes = page.getByRole("textbox", { name: "Notatki" });
  await title.fill("Porzucony");
  await title.press("Escape");
  await expect(task(page, "Strategia na 2027")).toBeVisible();
  expect(await file(page, "praca.md")).toBe(before);
  await editTask(page, "Strategia na 2027");
  await title.fill("Strategia na 2028");
  await notes.fill("Pierwsza linia\n**Druga**");
  await page.locator("main").click({ position: { x: 300, y: 560 } });
  await expect(title).toHaveCount(0);
  await expect(task(page, "Strategia na 2028").locator(".notes strong")).toHaveText("Druga");
  expect(await file(page, "praca.md")).toContain("- [ ] Strategia na 2028\n  Pierwsza linia\n  **Druga**\n");
  if (isPhone(page)) return;
  // Mac: Enter na zaznaczonym edytuje, Enter w tytule zapisuje
  await task(page, "Strategia na 2028").locator(".title").click();
  await page.keyboard.press("Enter");
  await expect(title).toBeFocused();
  await page.keyboard.type(" i dalej");
  await page.keyboard.press("Enter");
  await expect(task(page, "Strategia na 2028 i dalej")).toBeVisible();
});

test("TASK-04 TASK-03 GEN-01: stany zadania: zaznaczenie tłem bez zmiany układu, wykonane znika po 4 s", async ({ page }) => {
  await start(page);
  await openList(page, /^Dom/);
  const row = page.locator(".task", { hasText: "Kupić ręcznik papierowy" });
  if (!isPhone(page)) {
    const width = (await page.locator("main").boundingBox())!.width;
    await row.click();
    await expect(row).toHaveClass(/sel/);
    expect((await page.locator("main").boundingBox())!.width).toBe(width);
    await expect(page.getByRole("complementary")).toHaveCount(0);
  }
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

for (const view of ["lista", "tablica"]) {
  test("TASK-07 TASK-11: menu ⋯: Przenieś do… przenosi zadanie z opisem do innej listy i sekcji (" + view + ")", async ({ page }) => {
    await start(page);
    await openList(page, /^Praca/);
    if (view === "tablica") await board(page);
    const before = await files(page);
    await moveTask(page, "Raport tygodniowy", "Dom");
    await expect(task(page, "Raport tygodniowy")).toHaveCount(0);
    expect(await file(page, "dom.md")).toMatch(/- \[ \] Raport tygodniowy.*\n  Co tydzień w piątek\n/);
    await undo(page);
    await expect(task(page, "Raport tygodniowy")).toHaveCount(1);
    expect(await files(page)).toEqual(before);
    await moveTask(page, "Raport tygodniowy", "Praca › Sprzedaż");
    expect((await file(page, "praca.md")).split("## W toku")[0]).toContain("Raport tygodniowy");
    // obecnego miejsca nie ma na liście celów
    await taskAction(page, "Raport tygodniowy", "Przenieś do…");
    await expect(page.getByRole("menuitem", { name: "Praca › Sprzedaż", exact: true })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
  });

  test("TASK-11 UNDO-01: menu ⋯: Usuń zadanie, Cofnij (" + view + ")", async ({ page }) => {
    await start(page);
    await openList(page, /^Praca/);
    if (view === "tablica") await board(page);
    await taskAction(page, "Umowa – poprawki", "Usuń zadanie");
    await expect(task(page, "Umowa – poprawki")).toHaveCount(0);
    await page.getByRole("button", { name: "Cofnij" }).click();
    await expect(task(page, "Umowa – poprawki")).toHaveCount(1);
  });
}

test("TASK-11: Mac: prawy przycisk myszy i klawiatura; menu mieści się w oknie i nie przeciąga zadania", async ({ page }) => {
  test.skip(isPhone(page), "mysz i klawiatura");
  await start(page);
  await openList(page, /^Dom/);
  await task(page, "Wymienić żarówkę").click({ button: "right" });
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect(page.locator(".ghost")).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Dodaj podzadanie" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Przenieś do…" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Praca › W toku" })).toBeVisible();
  const b = (await menu.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(vp.width);
  expect(b.y + b.height).toBeLessThanOrEqual(vp.height);
  await page.keyboard.press("Backspace"); // skróty nie działają pod otwartym menu
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(task(page, "Wymienić żarówkę")).toBeVisible();
});

test("TASK-12 TASK-08: opis w Markdown: formatowanie, najwyżej 3 linie, link otwiera się osobno, HTML nie działa", async ({ page, context }) => {
  await context.route("https://example.com/**", (r) => r.fulfill({ body: "ok" }));
  await start(page);
  await openList(page, /^Dom/);
  await editTask(page, "Kupić ręcznik papierowy");
  await page.getByRole("textbox", { name: "Notatki" }).fill("**Ważne** <b>x</b> [sklep](https://example.com/a)\n- jeden\n- dwa\n- trzy\n- cztery");
  await page.locator("main").click({ position: { x: 300, y: 560 } });
  const notes = task(page, "Kupić ręcznik papierowy").locator(".notes");
  await expect(notes.locator("strong")).toHaveText("Ważne");
  await expect(notes.locator("b")).toHaveCount(0);
  expect((await notes.boundingBox())!.height).toBeLessThanOrEqual(isPhone(page) ? 60 : 48);
  await page.keyboard.press("Escape");
  const popup = page.waitForEvent("popup");
  await notes.locator("a").click();
  expect((await popup).url()).toBe("https://example.com/a");
  await expect(page.getByRole("textbox", { name: "Tytuł zadania" })).toHaveCount(0);
  await expect(page.locator(".task.sel")).toHaveCount(0);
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

  test("TASK-09 UNDO-01 iPhone: przesunięcie w lewo i Usuń, bez okna, z cofnięciem", async ({ page }) => {
    await open(page, /Inbox/);
    await swipe(page, "Sprawdzić narzędzia", -150);
    await page.getByRole("button", { name: "Usuń", exact: true }).click();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(task(page, "Sprawdzić narzędzia")).toHaveCount(0);
    await page.getByRole("button", { name: "Cofnij" }).click();
    await expect(task(page, "Sprawdzić narzędzia")).toBeVisible();
  });

  test("TASK-09 iPhone: stuknięcie w odsłonięty wiersz chowa Usuń, nie zaczyna edycji", async ({ page }) => {
    await open(page, /Inbox/);
    await swipe(page, "Sprawdzić narzędzia", -150);
    await task(page, "Sprawdzić narzędzia").locator(".title").click();
    await expect(page.getByRole("button", { name: "Usuń", exact: true })).toBeHidden();
    await expect(page.getByRole("textbox", { name: "Tytuł zadania" })).toHaveCount(0);
  });

  test("TASK-11 TASK-12 iPhone: ⋯ w edycji zapisuje zmiany i otwiera menu tego zadania", async ({ page }) => {
    await open(page, /Inbox/);
    await editTask(page, "Sprawdzić narzędzia");
    await page.getByRole("textbox", { name: "Tytuł zadania" }).fill("Sprawdzić narzędzia AI");
    await page.getByRole("textbox", { name: "Notatki" }).fill("Porównać trzy");
    await page.getByRole("button", { name: /^Więcej: Sprawdzić/ }).click();
    await expect(page.getByRole("menu", { name: "Menu zadania Sprawdzić narzędzia AI" })).toBeVisible();
    await expect(task(page, "Sprawdzić narzędzia AI")).toContainText("Porównać trzy");
    await page.getByRole("menuitem", { name: "Przenieś do…" }).click();
    await page.getByRole("menuitem", { name: "Dom", exact: true }).click();
    expect(await file(page, "dom.md")).toContain("- [ ] Sprawdzić narzędzia AI\n  Porównać trzy");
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

test("TASK-05: edytowane zadanie ma inne tło niż zaznaczone, a tekst zostaje na miejscu", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  for (const view of ["lista", "tablica"]) {
    if (view === "tablica") await board(page);
    const row = task(page, "Strategia na 2027").first();
    const look = () => page.locator(".task", { has: page.locator(".title, .title-area") }).first().evaluate((e) => ({ bg: getComputedStyle(e).backgroundImage, color: getComputedStyle(e).backgroundColor }));
    const x = (await row.locator(".title").boundingBox())!.x;
    if (!isPhone(page)) await row.locator(".title").click();
    await page.waitForTimeout(300);
    const before = await look();
    await editTask(page, "Strategia na 2027");
    await page.waitForTimeout(300);
    expect(await look()).not.toEqual(before);
    expect((await look()).bg).toContain("gradient");
    await expect(page.locator(".task.inline")).toHaveCSS("box-shadow", /12px/);
    await expect(page.locator(".task.sel")).toHaveCount(0);
    expect(Math.abs((await page.getByRole("textbox", { name: "Tytuł zadania" }).boundingBox())!.x - x)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.locator(".task.inline")).toHaveCount(0);
  }
});

for (const scheme of ["light", "dark"] as const) {
  test(`TASK-05: tytuł i opis w edycji mają kontrast co najmniej 15:1 (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await start(page);
    await openList(page, /^Praca/);
    for (const view of ["lista", "tablica"]) {
      if (view === "tablica") await board(page);
      await editTask(page, "Oferta dla klienta");
      await page.waitForTimeout(300);
      const ratios = await page.locator(".task.inline").evaluate((row) => {
        const rgba = (c: string) => { const n = (c.match(/[\d.]+/g) ?? []).map(Number); return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, n[3] ?? 1] as const; };
        const over = (top: readonly number[], under: readonly number[]) => [0, 1, 2].map((i) => top[i]! * top[3]! + under[i]! * (1 - top[3]!));
        // tło pod zadaniem: kolor strony, potem nieprzezroczyste tła przodków, na końcu tło edycji
        let bg: number[] = [255, 255, 255];
        const chain: Element[] = [];
        for (let e: Element | null = row; e; e = e.parentElement) chain.unshift(e);
        for (const e of chain) bg = over(rgba(getComputedStyle(e).backgroundColor), bg);
        bg = over(rgba(/rgba?\([^)]*\)/.exec(getComputedStyle(row).backgroundImage)![0]), bg);
        const lum = (c: readonly number[]) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
        return [...row.querySelectorAll("textarea")].map((t) => { const a = lum(rgba(getComputedStyle(t).color).slice(0, 3)); const b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); });
      });
      expect(ratios).toHaveLength(2);
      for (const r of ratios) expect(r).toBeGreaterThanOrEqual(15);
      await page.keyboard.press("Escape");
      await expect(page.locator(".task.inline")).toHaveCount(0);
    }
  });
}

test("TASK-05 iPhone: regresja: stuknięcie palcem w tytuł i notatki w trakcie edycji nie zabiera fokusu", async ({ page }) => {
  test.skip(!isPhone(page), "dotyk");
  await start(page);
  await openList(page, /^Praca/);
  for (const view of ["lista", "tablica"]) {
    if (view === "tablica") await board(page);
    const tap = async (sel: string) => { const b = (await page.locator(sel).first().boundingBox())!; await page.touchscreen.tap(b.x + 40, b.y + b.height / 2); await page.waitForTimeout(200); };
    await tap(".task .title");
    const title = page.getByRole("textbox", { name: "Tytuł zadania" });
    const notes = page.getByRole("textbox", { name: "Notatki" });
    await expect(title).toBeFocused();
    await tap(".title-area");
    await expect(title).toBeFocused();
    await tap(".notes-input");
    await expect(notes).toBeFocused();
    await page.keyboard.type("dopisane");
    await tap(".title-area");
    await expect(title).toBeFocused();
    await expect(notes).toHaveValue("dopisane");
    await page.keyboard.press("Escape");
    await expect(title).toHaveCount(0);
  }
});

test("TASK-01 TASK-12 regresja: niezamknięty blok kodu w opisie nie ukrywa zadań pod spodem", async ({ page }) => {
  await start(page);
  await external(page, "dom.md", "# Dom\n\n- [ ] Pierwsze\n  ```\n- [ ] Drugie\n\n## Ogród\n\n- [ ] Trzecie\n");
  await openList(page, /^Dom/);
  await expect(task(page, "Pierwsze")).toBeVisible();
  await expect(task(page, "Drugie")).toBeVisible();
  await expect(task(page, "Trzecie")).toBeVisible();
  await task(page, "Drugie").locator(".check").click();
  await expect.poll(() => file(page, "dom.md")).toMatch(/^# Dom\n\n- \[ \] Pierwsze\n  ```\n- \[x\] Drugie ✅ [\d-]+\n\n## Ogród\n\n- \[ \] Trzecie\n$/);
});
