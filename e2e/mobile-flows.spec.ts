import { expect, test, type Page } from "@playwright/test";

/* Wszystkie główne czynności wykonywane palcem na telefonie (przykładowy vault). */

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1000) <= 700;

test.beforeEach(async ({ page }) => {
  test.skip(!isPhone(page), "tylko telefon");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  (page as unknown as { errors: string[] }).errors = errors;
  await page.goto("./?demo");
  await expect(page.locator(".app")).toBeVisible();
});

test.afterEach(async ({ page }) => {
  expect((page as unknown as { errors: string[] }).errors ?? []).toEqual([]);
});

const home = async (page: Page) => {
  const b = page.getByRole("button", { name: "Listy" });
  if (await b.isVisible()) await b.click();
  await expect(page.getByRole("heading", { name: "Listy" })).toBeVisible();
};
const rowOf = (page: Page, name: RegExp | string) => page.locator(".home .row, .home [data-lrow] .nav", { hasText: name });
const open = async (page: Page, name: RegExp) => {
  await home(page);
  await rowOf(page, name).first().click();
};
/** Otwiera szczegóły zadania: na Macu klik, na telefonie stuknięcie (edycja w miejscu) i ⓘ „Szczegóły”. */
async function openTask(page: Page, text: string) {
  await page.locator(".task", { hasText: text }).first().locator(".title, .edit-input").first().click();
  const info = page.getByRole("button", { name: "Szczegóły", exact: true });
  if (isPhone(page) && (await info.count())) await info.click();
}
const task = (page: Page, text: string) => page.locator(".task", { hasText: text });

async function swipe(page: Page, text: string, dx: number) {
  const box = (await task(page, text).boundingBox())!;
  const y = box.y + box.height / 2;
  const x0 = dx < 0 ? box.x + box.width - 30 : box.x + 60;
  await page.mouse.move(x0, y);
  await page.mouse.down();
  await page.mouse.move(x0 + dx, y, { steps: 10 });
  await page.mouse.up();
}

test("nowe zadanie w miejscu: przycisk +, Enter dodaje kolejne, stuknięcie obok zapisuje", async ({ page }) => {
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

test("szybkie dodawanie z ekranu list trafia do Inboxu", async ({ page }) => {
  await page.getByRole("button", { name: "Nowe zadanie w Inbox" }).click();
  const input = page.getByRole("textbox", { name: "Tytuł nowego zadania" });
  await input.fill("Zadzwonić do banku");
  await input.press("Enter");
  await input.press("Escape");
  await expect(task(page, "Zadzwonić do banku")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
});

test("Esc i pusty wiersz zamykają nowe zadanie bez zapisu", async ({ page }) => {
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

test("przesunięcie w prawo odsłania Wykonane, pełne przesunięcie odhacza od razu", async ({ page }) => {
  await open(page, /Inbox/);
  await swipe(page, "Porządek w promptach", 150);
  await page.getByRole("button", { name: "Wykonane", exact: true }).click();
  await expect(task(page, "Porządek w promptach").locator(".check.done")).toBeVisible();
  await swipe(page, "Porządek w promptach", 150);
  await expect(page.getByRole("button", { name: "Przywróć", exact: true })).toBeVisible();
});

test("pełne przesunięcie w prawo odhacza, Cofnij przywraca", async ({ page }) => {
  await open(page, /Inbox/);
  await swipe(page, "Sprawdzić narzędzia", 300);
  // wykonane zostaje jeszcze 4 s, potem znika
  await expect(task(page, "Sprawdzić narzędzia").locator(".check.done")).toBeVisible();
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(task(page, "Sprawdzić narzędzia").locator(".check.done")).toHaveCount(0);
});

test("przesunięcie w lewo i Usuń, z potwierdzeniem i cofnięciem", async ({ page }) => {
  await open(page, /Inbox/);
  await swipe(page, "Sprawdzić narzędzia", -150);
  await page.getByRole("button", { name: "Usuń", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: /Usuń/ }).click();
  await expect(task(page, "Sprawdzić narzędzia")).toHaveCount(0);
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(task(page, "Sprawdzić narzędzia")).toBeVisible();
});

test("stuknięcie w odsłonięty wiersz chowa Usuń, nie otwiera szczegółów", async ({ page }) => {
  await open(page, /Inbox/);
  await swipe(page, "Sprawdzić narzędzia", -150);
  await task(page, "Sprawdzić narzędzia").locator(".title").click();
  await expect(page.getByRole("button", { name: "Usuń", exact: true })).toBeHidden();
  await expect(page.locator(".sheet")).toHaveCount(0);
});

test("szczegóły: tytuł, notatki i miejsce zadania", async ({ page }) => {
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

test("szczegóły: oznacz jako wykonane i usuń", async ({ page }) => {
  await open(page, /Inbox/);
  await openTask(page, "Sprawdzić narzędzia");
  const sheet = page.getByRole("complementary", { name: "Szczegóły zadania" });
  await sheet.getByRole("button", { name: "Oznacz jako wykonane" }).click();
  await expect(sheet.getByRole("button", { name: "Przywróć jako niewykonane" })).toBeVisible();
  await sheet.getByRole("button", { name: "Usuń zadanie" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Usuń/ }).click();
  await expect(sheet).toHaveCount(0);
});

test("odhaczenie kółkiem: zostaje chwilę widoczne", async ({ page }) => {
  await open(page, /Inbox/);
  await task(page, "Sprawdzić narzędzia").getByRole("button", { name: "Oznacz jako wykonane" }).click();
  await expect(task(page, "Sprawdzić narzędzia").locator(".check.done")).toBeVisible();
});

test("dwa stuknięcia w puste miejsce otwierają nowe zadanie", async ({ page }) => {
  await open(page, /Inbox/);
  await page.locator("main").dblclick({ position: { x: 200, y: 600 } });
  await expect(page.getByRole("textbox", { name: "Tytuł nowego zadania" })).toBeFocused();
});

test("sekcje: nowa, zmiana nazwy, usunięcie", async ({ page }) => {
  await open(page, /Dom/);
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  await page.getByRole("menuitem", { name: "Dodaj nową sekcję" }).click();
  const name = page.getByRole("textbox", { name: "Nazwa sekcji" }).last();
  await expect(name).toBeFocused();
  await name.fill("Ogród");
  await name.press("Enter");
  await expect(page.getByRole("textbox", { name: "Nazwa sekcji" }).last()).toHaveValue("Ogród");
  await page.getByRole("button", { name: "Więcej: Ogród" }).click();
  await page.getByRole("menuitem", { name: "Dodaj zadanie" }).click();
  await page.getByRole("textbox", { name: "Tytuł nowego zadania" }).fill("Skosić trawę");
  await page.getByRole("textbox", { name: "Tytuł nowego zadania" }).press("Enter");
  await expect(page.locator(".group").last().locator(".task", { hasText: "Skosić trawę" })).toBeVisible();
  await page.getByRole("button", { name: "Więcej: Ogród" }).click();
  await page.getByRole("menuitem", { name: "Usuń sekcję" }).click();
  await expect(page.getByRole("textbox", { name: "Nazwa sekcji" })).toHaveCount(0);
  await expect(task(page, "Skosić trawę")).toBeVisible();
});

test("tablica: przełączenie, dodanie w kolumnie, przeciągnięcie karty", async ({ page }) => {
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
  await page.mouse.move(src.x + 20, src.y + 10);
  await page.mouse.down();
  await page.mouse.move(src.x + 30, src.y + 20, { steps: 3 });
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

test("nowa lista w miejscu, zmiana nazwy i koloru, usunięcie", async ({ page }) => {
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

test("wyszukiwanie i otwarcie wyniku", async ({ page }) => {
  await page.getByRole("button", { name: "Szukaj", exact: true }).click();
  await page.getByRole("textbox", { name: "Szukaj zadań" }).fill("zarowke");
  await expect(page.locator(".task")).toHaveCount(1);
  await openTask(page, "Wymienić żarówkę");
  await expect(page.getByRole("complementary", { name: "Szczegóły zadania" })).toBeVisible();
});

test("ustawienia: tylko folder z listami", async ({ page }) => {
  await page.getByRole("button", { name: "Ustawienia" }).click();
  await expect(page.getByText("Folder z listami")).toBeVisible();
  await expect(page.getByRole("switch")).toHaveCount(0);
  await page.getByRole("button", { name: "Gotowe" }).click();
});

test("pokaż wykonane w liście", async ({ page }) => {
  await open(page, /Praca/);
  await expect(task(page, "Nowa umowa wysłana")).toHaveCount(0);
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  await page.getByRole("menuitem", { name: /Pokaż wykonane/ }).click();
  await expect(task(page, "Nowa umowa wysłana")).toBeVisible();
});

test("zmiana nazwy listy w nagłówku", async ({ page }) => {
  await open(page, /Dom/);
  const t = page.getByRole("textbox", { name: "Nazwa listy" });
  await t.fill("Dom i ogród");
  await t.press("Enter");
  await home(page);
  await expect(rowOf(page, "Dom i ogród")).toBeVisible();
});

test("lista: przytrzymanie i przeciągnięcie zmienia kolejność zadań", async ({ page }) => {
  await open(page, /Dom/);
  const src = (await task(page, "Wymienić żarówkę").boundingBox())!;
  const dst = (await task(page, "Posprzątać kuchnię").boundingBox())!;
  await page.mouse.move(src.x + 80, src.y + src.height / 2);
  await page.mouse.down();
  // myszą ruch w pionie przeciąga od razu (palcem – po przytrzymaniu, test niżej)
  await page.mouse.move(src.x + 80, dst.y + 4, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator(".task .title").first()).toHaveText("Wymienić żarówkę w garderobie");
  await expect(page.getByRole("textbox", { name: "Notatki" })).toHaveCount(0);
});

test("lista: palcem przytrzymanie podnosi zadanie, potem przeciąganie", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "zdarzenia dotyku przez CDP");
  await open(page, /Dom/);
  const s = await page.context().newCDPSession(page);
  const src = (await task(page, "Wymienić żarówkę").boundingBox())!;
  const dst = (await task(page, "Posprzątać kuchnię").boundingBox())!;
  const x = src.x + 120;
  const y0 = src.y + src.height / 2;
  const touch = (type: string, y = 0) => s.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  await touch("touchStart", y0);
  await page.waitForTimeout(550);
  for (let i = 1; i <= 12; i++) await touch("touchMove", y0 + ((dst.y + 4 - y0) * i) / 12);
  await touch("touchEnd");
  await expect(page.locator(".task .title").first()).toHaveText("Wymienić żarówkę w garderobie");
});

test("lista: upuszczenie pod ostatnim zadaniem przenosi na koniec", async ({ page }) => {
  await open(page, /Dom/);
  const src = (await task(page, "Posprzątać kuchnię").boundingBox())!;
  await page.mouse.move(src.x + 80, src.y + src.height / 2);
  await page.mouse.down();
  await page.mouse.move(src.x + 80, src.y + 400, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator(".task .title").last()).toHaveText("Posprzątać kuchnię");
});

test("lista: przeciąganie palcem przetrwa pointercancel (jak w iOS Safari)", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "zdarzenia dotyku przez CDP");
  await open(page, /Dom/);
  const s = await page.context().newCDPSession(page);
  const src = (await task(page, "Wymienić żarówkę").boundingBox())!;
  const dst = (await task(page, "Posprzątać kuchnię").boundingBox())!;
  const x = src.x + 120;
  const y0 = src.y + src.height / 2;
  const touch = (type: string, y = 0) => s.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  await touch("touchStart", y0);
  await page.waitForTimeout(550);
  await touch("touchMove", y0 - 10);
  await page.evaluate(() => window.dispatchEvent(new PointerEvent("pointercancel", { pointerType: "touch" })));
  for (let i = 1; i <= 12; i++) await touch("touchMove", y0 + ((dst.y + 4 - y0) * i) / 12);
  await touch("touchEnd");
  await expect(page.locator(".task .title").first()).toHaveText("Wymienić żarówkę w garderobie");
  await expect(page.locator(".under")).toHaveCount(0);
});

test("edycja w miejscu: stuknięcie w inne zadanie zapisuje pierwsze i edytuje drugie", async ({ page }) => {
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

test("menu sekcji i kolor listy zamyka stuknięcie obok", async ({ page }) => {
  await open(page, /Praca/);
  await page.getByRole("button", { name: "Więcej: Sprzedaż" }).click();
  await expect(page.getByRole("menuitem", { name: "Usuń sekcję" })).toBeVisible();
  await page.mouse.click(200, 760);
  await expect(page.getByRole("menuitem", { name: "Usuń sekcję" })).toHaveCount(0);
  await page.getByRole("button", { name: "Zmień kolor i ikonę" }).click();
  await expect(page.getByRole("dialog", { name: "Kolor i ikona listy" })).toBeVisible();
  await page.mouse.click(200, 760);
  await expect(page.getByRole("dialog", { name: "Kolor i ikona listy" })).toHaveCount(0);
});

test("pola tekstowe na telefonie mają co najmniej 16 px (bez powiększania w iOS)", async ({ page }) => {
  await open(page, /Praca/);
  await task(page, "Oferta").locator(".title").click();
  const sizes = await page.locator("input, textarea").evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent).map((e) => parseFloat(getComputedStyle(e).fontSize)));
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
});

test("akcje przesunięcia ma najwyżej jeden wiersz; stuknięcie obok je chowa", async ({ page }) => {
  await open(page, /Dom/);
  await swipe(page, "Posprzątać kuchnię", -150);
  await swipe(page, "Wymienić żarówkę", -150);
  await expect(page.getByRole("button", { name: "Usuń", exact: true })).toHaveCount(1);
  await page.mouse.click(200, 700);
  await expect(page.getByRole("button", { name: "Usuń", exact: true })).toHaveCount(0);
});

test("regresja: „Cofnij” po odhaczeniu nie cofa późniejszego przeciągnięcia (komunikat znika po nowej zmianie)", async ({ page }) => {
  await open(page, /Praca/);
  await task(page, "Strategia na 2027").locator(".check").click();
  await expect(page.getByRole("status")).toContainText("Wykonane");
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

test("regresja: „Cofnij” w komunikacie przywraca zadanie jako niewykonane w tym samym miejscu", async ({ page }) => {
  await open(page, /Praca/);
  const before = await page.locator(".task .title").allTextContents();
  await task(page, "Strategia na 2027").locator(".check").click();
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(task(page, "Strategia na 2027").locator(".check.done")).toHaveCount(0);
  await page.waitForTimeout(4500);
  await expect(page.locator(".task .title")).toHaveText(before);
});

test("regresja: dwa komunikaty po sobie – „Cofnij” cofa tylko ostatnią zmianę", async ({ page }) => {
  await open(page, /Dom/);
  await swipe(page, "Posprzątać kuchnię", -150);
  await page.getByRole("button", { name: "Usuń", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Usuń/ }).click();
  await expect(task(page, "Posprzątać kuchnię")).toHaveCount(0);
  await task(page, "Kupić ręcznik papierowy").locator(".check").click();
  await expect(page.getByRole("status")).toContainText("Wykonane");
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(task(page, "Kupić ręcznik papierowy").locator(".check.done")).toHaveCount(0);
  await expect(task(page, "Posprzątać kuchnię")).toHaveCount(0); // usunięcie zostaje
});

test("niefunkcjonalny: 300 losowych gestów bez błędów i bez zawieszonych stanów", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const vp = page.viewportSize()!;
  for (let i = 0; i < 300; i++) {
    const x = Math.floor(rnd() * vp.width), y = Math.floor(rnd() * vp.height), r = rnd();
    if (r < 0.6) await page.mouse.click(x, y);
    else if (r < 0.7) await page.mouse.dblclick(x, y);
    else if (r < 0.85) { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + (rnd() - 0.5) * 300, y + (rnd() - 0.5) * 300, { steps: 5 }); await page.mouse.up(); }
    else await page.keyboard.press(["Escape", "Enter", "a", "Backspace"][Math.floor(rnd() * 4)]!);
  }
  await page.waitForTimeout(800);
  expect(errors).toEqual([]);
  const stuck = await page.evaluate(() => ({
    dragged: document.querySelectorAll("[data-dragged=true]").length,
    slots: document.querySelectorAll("[data-slot], .slot").length,
    half: [...document.querySelectorAll<HTMLElement>(".task")].filter((t) => /translateX\((?!-?88px)/.test(t.style.transform)).length,
  }));
  expect(stuck).toEqual({ dragged: 0, slots: 0, half: 0 });
});

test("dźwięki: oderwanie i odłożenie przy sortowaniu, dźwięk wykonania", async ({ page }) => {
  await open(page, /Dom/);
  const sounds = () => page.evaluate(() => (globalThis as unknown as { __sounds?: string[] }).__sounds ?? []);
  await task(page, "Kupić ręcznik papierowy").locator(".check").click();
  await expect.poll(sounds).toContain("done");
  const src = (await task(page, "Wymienić żarówkę").boundingBox())!;
  const dst = (await task(page, "Posprzątać kuchnię").boundingBox())!;
  await page.mouse.move(src.x + 80, src.y + src.height / 2);
  await page.mouse.down();
  await page.mouse.move(src.x + 80, dst.y + 4, { steps: 10 });
  await page.mouse.up();
  await expect.poll(sounds).toEqual(expect.arrayContaining(["done", "lift", "drop"]));
});
