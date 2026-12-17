import { expect, test, type Page } from "@playwright/test";
import { FakeGitHub } from "./fake-github";

const INBOX = "# Inbox\n- [ ] Zadzwonić do klienta\n- [ ] Okna #budowa\n";
const SETTINGS = { owner: "jan", repo: "notatki", branch: "main", folder: "todo", token: "test-token", digestTime: "" };

let errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
});

test.afterEach(async ({ page }) => {
  // Komunikat startowy nie może się pojawić, a strona nie może rzucić błędu.
  const boot = await page.evaluate(() => document.getElementById("boot-error")?.textContent ?? null);
  expect(boot).toBeNull();
  expect(errors).toEqual([]);
});

async function start(page: Page, fake: FakeGitHub, configured = true) {
  await fake.attach(page);
  if (configured) {
    await page.addInitScript((s) => {
      if (!sessionStorage.getItem("seeded")) {
        sessionStorage.setItem("seeded", "1");
        localStorage.setItem("settings", JSON.stringify(s));
      }
    }, SETTINGS);
  }
  await page.goto("./");
}

async function openList(page: Page, name: string) {
  const back = page.getByRole("button", { name: "Listy" });
  if (await back.isVisible()) await back.click();
  await page.getByRole("navigation", { name: "Listy" }).getByRole("button", { name: new RegExp(`^${name}`) }).first().click();
}

async function quickAdd(page: Page, text: string, isMobile: boolean) {
  if (isMobile) await page.getByRole("button", { name: "Nowe zadanie" }).click();
  else await page.keyboard.press("n");
  const input = page.getByRole("textbox", { name: "Nowe zadanie" });
  await input.fill(text);
  await input.press("Enter");
  if (isMobile) await page.getByRole("button", { name: "Anuluj" }).click();
  else await input.press("Escape");
}

async function openEditor(page: Page, title: string, isMobile: boolean) {
  const row = page.getByText(title, { exact: true });
  if (isMobile) await row.click();
  else await row.dblclick();
}

const remote = (fake: FakeGitHub, path = "todo/inbox.md") => fake.files.get(path)?.content ?? "";

async function wizardToken(page: Page, token: string) {
  await expect(page.getByRole("dialog", { name: "Połącz z zadaniami" })).toBeVisible();
  await page.getByRole("button", { name: /^GitHub/ }).click();
  await page.getByPlaceholder("wklej token").fill(` ${token}\n`);
  await page.getByRole("button", { name: "Dalej" }).click();
}

test("kreator: usługa → token → repozytorium z listy → folder podpowiedziany", async ({ page }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", INBOX);
  await start(page, fake, false);
  await wizardToken(page, "test-token");
  await page.getByRole("button", { name: /^notatki/ }).click();
  await expect(page.getByRole("button", { name: /^todo/ })).toHaveClass(/on/);
  await page.getByRole("button", { name: "Gotowe" }).click();
  await expect(page.getByRole("dialog", { name: "Połącz z zadaniami" })).toHaveCount(0);
  await openList(page, "Inbox");
  await expect(page.getByText("Zadzwonić do klienta")).toBeVisible();
});

test("kreator: zły token – czytelny komunikat", async ({ page }) => {
  const fake = new FakeGitHub();
  fake.status401 = true;
  await start(page, fake, false);
  await wizardToken(page, "zly");
  await expect(page.getByRole("alert")).toContainText("Token jest nieprawidłowy");
});

test("kreator: ręcznie wpisane nieistniejące repozytorium – komunikat", async ({ page }) => {
  const fake = new FakeGitHub();
  await start(page, fake, false);
  await wizardToken(page, "test-token");
  await page.getByRole("button", { name: /wpiszę ręcznie/ }).click();
  await page.getByPlaceholder("np. jan-kowalski").fill("jan");
  await page.getByPlaceholder("np. notatki").fill("nie-ma-takiego");
  await page.getByRole("button", { name: "Dalej" }).click();
  await page.getByRole("button", { name: "Gotowe" }).click();
  await expect(page.getByRole("alert")).toContainText("Nie znaleziono");
});

test("połącz kolejne urządzenie: link + PIN przenosi połączenie", async ({ page, browser }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", INBOX);
  await start(page, fake);
  const settingsButton = page.getByRole("button", { name: "Ustawienia" });
  await settingsButton.click();
  await page.getByRole("button", { name: /Połącz kolejne urządzenie/ }).click();
  const pin = (await page.getByLabel("PIN").textContent())!.replace(/\s/g, "");
  await page.getByRole("button", { name: "Kopiuj link" }).waitFor();
  await expect(page.locator(".qr svg")).toBeVisible();
  const sealed = await page.evaluate(async () => {
    // Link z kodu QR jest też kopiowany do schowka – w teście czytamy go z przycisku.
    return (window as unknown as { __lastConnectLink?: string }).__lastConnectLink ?? "";
  });
  expect(sealed).toContain("#connect=");

  const other = await browser.newContext({ serviceWorkers: "block" });
  const phone = await other.newPage();
  await fake.attach(phone);
  await phone.goto(sealed.replace(/^.*#/, "./#"));
  await expect(phone.getByText("Kod odczytany")).toBeVisible();
  await phone.getByPlaceholder("6 cyfr").fill(pin);
  await phone.getByRole("button", { name: "Połącz", exact: true }).click();
  await expect(phone.getByRole("dialog", { name: "Połącz z zadaniami" })).toHaveCount(0);
  await openList(phone, "Inbox");
  await expect(phone.getByText("Zadzwonić do klienta")).toBeVisible();
  await other.close();
});

test("szybkie dodawanie zapisuje zadanie w pliku na GitHubie", async ({ page, isMobile }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", INBOX);
  await start(page, fake);
  await openList(page, "Inbox");
  await expect(page.getByText("Zadzwonić do klienta")).toBeVisible();

  await quickAdd(page, "Faktura na jutro !2", isMobile);
  await expect(page.getByText("Faktura na")).toBeVisible();
  await expect.poll(() => remote(fake)).toMatch(/- \[ \] Faktura na ⏫ ⏳ \d{4}-\d{2}-\d{2}\n$/);
});

test("dodanie do nowej listy przez +obszar", async ({ page, isMobile }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", INBOX);
  await start(page, fake);
  await openList(page, "Inbox");
  await quickAdd(page, "Wybrać płytki +Dom", isMobile);
  await expect.poll(() => remote(fake, "todo/dom.md")).toBe("# Dom\n\n- [ ] Wybrać płytki\n");
});

test("dwa identyczne zadania nie psują listy", async ({ page }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", "# Inbox\n- [ ] Nowe zadanie\n- [ ] Nowe zadanie\n");
  await start(page, fake);
  await openList(page, "Inbox");
  await expect(page.getByText("Nowe zadanie", { exact: true })).toHaveCount(2);
});

test("odhaczenie zadania i zadanie powtarzalne", async ({ page }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", "# Inbox\n- [ ] Raport 🔁 every week 📅 2026-12-18\n- [ ] Jednorazowe\n");
  await start(page, fake);
  await openList(page, "Inbox");

  await page.getByRole("checkbox", { name: "Oznacz: Jednorazowe" }).click();
  await expect.poll(() => remote(fake)).toMatch(/- \[x\] Jednorazowe ✅ \d{4}-\d{2}-\d{2}/);
  await expect(page.getByText("Jednorazowe")).toHaveCount(0);

  await page.getByRole("checkbox", { name: "Oznacz: Raport" }).click();
  await expect.poll(() => remote(fake)).toContain("- [ ] Raport 🔁 every week 📅 2026-12-25\n- [x] Raport 🔁 every week 📅 2026-12-18 ✅");
});

test("edycja: treść, priorytet i usunięcie", async ({ page, isMobile }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", INBOX);
  await start(page, fake);
  await openList(page, "Inbox");

  await openEditor(page, "Zadzwonić do klienta", isMobile);
  await page.getByLabel("Treść").fill("Zadzwonić do klienta w sprawie umowy");
  await page.getByRole("radio", { name: "Wysoki" }).click();
  await page.getByRole("button", { name: "Gotowe" }).click();
  await expect.poll(() => remote(fake)).toContain("- [ ] Zadzwonić do klienta w sprawie umowy ⏫\n");

  await openEditor(page, "Okna", isMobile);
  await page.getByRole("button", { name: "Usuń", exact: true }).click();
  await page.getByRole("button", { name: "Usuń zadanie" }).click();
  await expect.poll(() => remote(fake)).not.toContain("Okna");
  // Cofnięcie przywraca zadanie.
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect.poll(() => remote(fake)).toContain("Okna");
});

test("offline: zmiana czeka i wysyła się po powrocie sieci; dane zostają po przeładowaniu", async ({ page, isMobile }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", INBOX);
  await start(page, fake);
  await openList(page, "Inbox");
  await expect(page.getByText("Okna")).toBeVisible();

  fake.failAll = true;
  await quickAdd(page, "Dodane bez sieci", isMobile);
  await expect(page.getByText("Dodane bez sieci")).toBeVisible();
  await page.waitForTimeout(2500);
  expect(remote(fake)).not.toContain("Dodane bez sieci");

  await page.reload();
  await openList(page, "Inbox");
  await expect(page.getByText("Dodane bez sieci")).toBeVisible();

  fake.failAll = false;
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect.poll(() => remote(fake), { timeout: 10_000 }).toContain("- [ ] Dodane bez sieci");
});

test("zmiana z innego urządzenia pojawia się bez utraty lokalnych zmian", async ({ page, isMobile }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", INBOX);
  await start(page, fake);
  await openList(page, "Inbox");
  await expect(page.getByText("Okna")).toBeVisible();

  fake.write("todo/inbox.md", INBOX + "- [ ] Z komputera\n");
  await quickAdd(page, "Z telefonu", isMobile);
  await expect.poll(() => remote(fake), { timeout: 10_000 }).toContain("Z komputera");
  await expect.poll(() => remote(fake), { timeout: 10_000 }).toContain("Z telefonu");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByText("Z komputera")).toBeVisible();
});

test("widoki Dziś, Nadchodzące, Kiedykolwiek i Zrobione", async ({ page }) => {
  const fake = new FakeGitHub();
  const today = new Date();
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const plus = (n: number) => iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n));
  fake.write("todo/inbox.md", "# Inbox\n");
  fake.write("todo/praca.md", `# Praca\n- [ ] Na dziś ⏳ ${plus(0)}\n- [ ] Zaległe 📅 ${plus(-2)}\n- [ ] Za trzy dni ⏳ ${plus(3)}\n- [ ] Bez daty\n- [x] Gotowe wcześniej ✅ ${plus(-1)}\n`);
  await start(page, fake);

  await openList(page, "Dziś");
  await expect(page.getByText("Na dziś")).toBeVisible();
  await expect(page.getByText("Zaległe", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Za trzy dni")).toHaveCount(0);

  await openList(page, "Nadchodzące");
  await expect(page.getByText("Za trzy dni")).toBeVisible();

  await openList(page, "Kiedykolwiek");
  await expect(page.getByText("Bez daty")).toBeVisible();

  await openList(page, "Zrobione");
  await expect(page.getByText("Gotowe wcześniej")).toBeVisible();
});

/** Przesunięcie palcem po wierszu (zdarzenia wskaźnika typu "touch"). */
async function swipeRow(page: Page, text: string, dx: number) {
  const row = page.getByText(text, { exact: true });
  const box = (await row.boundingBox())!;
  await row.evaluate(async (el, { dx, y, x }) => {
    const target = el.closest("[data-task]")!;
    const fire = (type: string, cx: number) =>
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", clientX: cx, clientY: y, isPrimary: true }));
    fire("pointerdown", x);
    for (let i = 1; i <= 12; i++) {
      fire("pointermove", x + (dx * i) / 12);
      await new Promise((r) => setTimeout(r, 16));
    }
    fire("pointerup", x + dx);
  }, { dx, x: box.x + box.width / 2, y: box.y + box.height / 2 });
}

test("gesty: w prawo = wykonane, w lewo = usuń z potwierdzeniem", async ({ page }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", "# Inbox\n- [ ] Przesuń w prawo\n- [ ] Przesuń w lewo\n");
  await start(page, fake);
  await openList(page, "Inbox");

  await swipeRow(page, "Przesuń w prawo", 260);
  await expect.poll(() => remote(fake)).toMatch(/- \[x\] Przesuń w prawo ✅/);

  await swipeRow(page, "Przesuń w lewo", -260);
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "Usuń zadanie" }).click();
  await expect.poll(() => remote(fake)).not.toContain("Przesuń w lewo");
});

test("krótkie przesunięcie nic nie robi", async ({ page }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", "# Inbox\n- [ ] Zostań\n");
  await start(page, fake);
  await openList(page, "Inbox");
  await swipeRow(page, "Zostań", 30);
  await page.waitForTimeout(1500);
  expect(remote(fake)).toBe("# Inbox\n- [ ] Zostań\n");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});

test("sekcje: dodanie zadania do sekcji i nowa sekcja", async ({ page, isMobile }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", "# Inbox\n");
  fake.write("todo/praca.md", "# Praca\n\n## Sprzedaż\n- [ ] Oferta\n");
  await start(page, fake);
  await openList(page, "Praca");
  await expect(page.getByRole("heading", { name: "Sprzedaż" })).toBeVisible();

  await page.getByRole("button", { name: "Dodaj do sekcji Sprzedaż" }).click();
  const input = page.getByRole("textbox", { name: "Nowe zadanie" });
  await input.fill("Telefon do klienta");
  await input.press("Enter");
  await expect.poll(() => remote(fake, "todo/praca.md")).toBe("# Praca\n\n## Sprzedaż\n- [ ] Oferta\n- [ ] Telefon do klienta\n");
  if (isMobile) await page.getByRole("button", { name: "Anuluj" }).click();
  else await input.press("Escape");

  await page.getByRole("button", { name: "Nowa sekcja" }).click();
  await page.getByRole("textbox", { name: "Nazwa sekcji" }).fill("Wdrożenia");
  await page.getByRole("textbox", { name: "Nazwa sekcji" }).press("Enter");
  await expect.poll(() => remote(fake, "todo/praca.md")).toContain("## Wdrożenia");
});

test("pokaż/ukryj wykonane", async ({ page }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", "# Inbox\n- [ ] Otwarte\n- [x] Zrobione wcześniej ✅ 2026-12-01\n");
  await start(page, fake);
  await openList(page, "Inbox");
  await expect(page.getByText("Zrobione wcześniej")).toHaveCount(0);
  await page.getByRole("button", { name: /Wykonane \(1\)/ }).click();
  await expect(page.getByText("Zrobione wcześniej")).toBeVisible();
  await page.getByRole("button", { name: "Ukryj wykonane" }).click();
  await expect(page.getByText("Zrobione wcześniej")).toHaveCount(0);
});

test("tablica: kolumny = sekcje, przeciąganie karty myszą", async ({ page, isMobile }) => {
  test.skip(isMobile, "przeciąganie myszą tylko na desktopie");
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", "# Inbox\n");
  fake.write("todo/praca.md", "# Praca\n\n## Do zrobienia\n- [ ] Karta\n\n## W toku\n- [ ] Inna\n");
  await start(page, fake);
  await openList(page, "Praca");
  await page.getByRole("radio", { name: "Tablica" }).click();
  const card = page.locator(".card", { hasText: "Karta" });
  const target = page.locator("[data-column='W toku']");
  await expect(card).toBeVisible();
  const from = (await card.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + 40, from.y + 15);
  await page.mouse.down();
  await page.mouse.move(from.x + 60, from.y + 25, { steps: 3 });
  await page.mouse.move(to.x + to.width / 2, to.y + 60, { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => remote(fake, "todo/praca.md")).toBe("# Praca\n\n## Do zrobienia\n\n## W toku\n- [ ] Inna\n- [ ] Karta\n");
});

test("podwójne kliknięcie w puste miejsce otwiera dodawanie", async ({ page, isMobile }) => {
  test.skip(isMobile, "na dotyku sprawdzane gestem w innym teście");
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", "# Inbox\n- [ ] Jedno\n");
  await start(page, fake);
  await openList(page, "Inbox");
  await page.locator("section.list").dblclick({ position: { x: 300, y: 500 } });
  await expect(page.getByRole("textbox", { name: "Nowe zadanie" })).toBeFocused();
});

test("wyszukiwanie bez polskich znaków", async ({ page, isMobile }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", "# Inbox\n- [ ] Wybrać płytki do łazienki\n- [ ] Coś innego\n");
  await start(page, fake);
  if (isMobile) await page.getByRole("searchbox", { name: "Szukaj zadań" }).first().click();
  await page.getByRole("searchbox", { name: "Szukaj zadań" }).last().fill("plytki LAZ");
  await expect(page.getByText("Wybrać płytki do łazienki")).toBeVisible();
  await expect(page.getByText("Coś innego")).toHaveCount(0);
});

test("zmiana nazwy listy i sekcji", async ({ page, isMobile }) => {
  test.skip(isMobile, "podwójne kliknięcie – desktop");
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", "# Inbox\n");
  fake.write("todo/praca.md", "# Praca\n\n## Stara\n- [ ] X\n");
  await start(page, fake);
  await openList(page, "Praca");
  await page.getByRole("heading", { name: "Praca", level: 1 }).dblclick();
  await page.getByRole("textbox", { name: "Nazwa listy" }).fill("Praca – projekty");
  await page.getByRole("textbox", { name: "Nazwa listy" }).press("Enter");
  await page.getByText("Stara", { exact: true }).dblclick();
  await page.getByRole("textbox", { name: "Nazwa sekcji" }).fill("Nowa");
  await page.getByRole("textbox", { name: "Nazwa sekcji" }).press("Enter");
  await expect.poll(() => remote(fake, "todo/praca.md")).toBe("# Praca – projekty\n\n## Nowa\n- [ ] X\n");
});

test("przestawianie zadania przeciąganiem myszą", async ({ page, isMobile }) => {
  test.skip(isMobile, "mysz – desktop");
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", "# Inbox\n- [ ] Pierwsze\n- [ ] Drugie\n- [ ] Trzecie\n");
  await start(page, fake);
  await openList(page, "Inbox");
  const from = (await page.getByText("Trzecie", { exact: true }).boundingBox())!;
  const to = (await page.getByText("Pierwsze", { exact: true }).boundingBox())!;
  await page.mouse.move(from.x + 60, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 60, from.y - 10, { steps: 4 });
  await page.mouse.move(to.x + 60, to.y + 3, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => remote(fake)).toBe("# Inbox\n- [ ] Trzecie\n- [ ] Pierwsze\n- [ ] Drugie\n");
});

test("klawiatura: strzałki, spacja, ⌘↓, T, 1, pomoc ?", async ({ page, isMobile }) => {
  test.skip(isMobile, "klawiatura – desktop");
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", "# Inbox\n- [ ] Jeden\n- [ ] Dwa\n- [ ] Trzy\n");
  await start(page, fake);
  await openList(page, "Inbox");
  await page.locator("body").click({ position: { x: 5, y: 5 } }).catch(() => undefined);
  await page.keyboard.press("ArrowDown"); // Jeden
  await page.keyboard.press("ArrowDown"); // Dwa
  await page.keyboard.press(process.platform === "darwin" ? "Meta+ArrowDown" : "Control+ArrowDown");
  await expect.poll(() => remote(fake)).toBe("# Inbox\n- [ ] Jeden\n- [ ] Trzy\n- [ ] Dwa\n");
  await page.keyboard.press("t");
  await expect.poll(() => remote(fake)).toMatch(/- \[ \] Dwa ⏳ \d{4}-\d{2}-\d{2}\n$/);
  await page.keyboard.press("1");
  await expect.poll(() => remote(fake)).toMatch(/- \[ \] Dwa 🔺 ⏳/);
  await page.keyboard.press("ArrowUp"); // Trzy
  await page.keyboard.press(" ");
  await expect.poll(() => remote(fake)).toMatch(/- \[x\] Trzy ✅/);
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Skróty klawiszowe" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Skróty klawiszowe" })).toHaveCount(0);
});

test("pole nowego zadania nie korzysta z autouzupełniania; wklejona lista = kilka zadań", async ({ page, isMobile }) => {
  const fake = new FakeGitHub();
  fake.write("todo/inbox.md", "# Inbox\n");
  await start(page, fake);
  await openList(page, "Inbox");
  if (isMobile) await page.getByRole("button", { name: "Nowe zadanie" }).click();
  else await page.keyboard.press("n");
  const field = page.getByRole("textbox", { name: "Nowe zadanie" });
  expect(await field.evaluate((el) => el.tagName)).toBe("TEXTAREA");
  await field.fill("- [ ] Mleko\n- Chleb\n3. Masło");
  await field.press("Enter");
  await expect.poll(() => remote(fake)).toBe("# Inbox\n\n- [ ] Mleko\n- [ ] Chleb\n- [ ] Masło\n");
});
