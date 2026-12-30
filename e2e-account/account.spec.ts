import { expect, test } from "@playwright/test";
import { add, allow, device, inbox, leftovers, letters, mailbox, mailCode, openLogin, ready, rename, settings, shareKey, shiftClock, signIn, signUp, task, titles, two } from "./helpers";

/* Tryb konta w prawdziwej przeglądarce z prawdziwym serwerem: 010-sync, 011-account, 014-security. */

test.afterEach(() => shiftClock(0));

test("ACC-01 ACC-03 SYNC-02: pierwsze logowanie, zadanie, a po odświeżeniu wszystko jest", async ({ browser, contextOptions }) => {
  const d = await device(browser, contextOptions);
  const errors: string[] = [];
  d.page.on("pageerror", (e) => errors.push(e.message));
  const codes = await signUp(d, mailbox());
  expect(codes).toHaveLength(10);
  expect(new URL(d.page.url()).hash).toBe("");
  await add(d.page, "Pierwsze na koncie");
  await d.page.reload();
  await ready(d.page);
  await inbox(d.page);
  await expect(task(d.page, "Pierwsze na koncie")).toBeVisible();
  expect(errors).toEqual([]);
});

test("ACC-02 SYNC-09: drugie urządzenie loguje się kluczem i widzi zmiany od razu, w obie strony", async ({ browser, contextOptions }) => {
  const { a, b } = await two(browser, contextOptions);
  await inbox(b.page);
  await add(a.page, "Z pierwszego");
  await expect(task(b.page, "Z pierwszego")).toBeVisible({ timeout: 3000 });
  await rename(b.page, "Z pierwszego", "Zmienione na drugim");
  await expect(task(a.page, "Zmienione na drugim")).toBeVisible({ timeout: 3000 });
  await task(a.page, "Zmienione na drugim").locator(".check").click();
  await expect(task(b.page, "Zmienione na drugim")).toHaveCount(0, { timeout: 8000 });
});

test("SYNC-03 SYNC-06 SYNC-08 SYNC-13: praca bez sieci na obu urządzeniach, potem jedno zadanie z obiema zmianami", async ({ browser, contextOptions }) => {
  const { a, b } = await two(browser, contextOptions);
  await add(a.page, "Wspólne");
  await inbox(b.page);
  await expect(task(b.page, "Wspólne")).toBeVisible();
  await a.context.setOffline(true);
  await b.context.setOffline(true);
  await rename(a.page, "Wspólne", "Wspólne po zmianie");
  await add(a.page, "Offline A");
  await add(b.page, "Offline B");
  // Aplikacja zamknięta i otwarta bez sieci: pliki strony z pamięci, zadania z urządzenia (tu tylko dane, bo service worker jest wyłączony).
  expect((await leftovers(a.page)).join()).toContain("Offline A");
  await a.context.setOffline(false);
  await b.context.setOffline(false);
  await expect.poll(async () => (await titles(a.page)).sort(), { timeout: 20_000 }).toEqual(["Offline A", "Offline B", "Wspólne po zmianie"]);
  await expect.poll(async () => (await titles(b.page)).sort(), { timeout: 20_000 }).toEqual(["Offline A", "Offline B", "Wspólne po zmianie"]);
});

test("SYNC-13 SYNC-34: brak sieci i obca odpowiedź widać na ekranie, a gdy wszystko jest wysłane, nie widać nic", async ({ browser, contextOptions }) => {
  const d = await device(browser, contextOptions);
  await signUp(d, mailbox());
  await expect(d.page.locator(".sync")).toHaveCount(0);
  await d.page.route("http://localhost:4183/**", (r) => r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "http://localhost:4181", "access-control-allow-credentials": "true" }, body: "<h1>Hotel Wi-Fi: zaloguj się</h1>" }));
  await add(d.page, "W hotelu");
  if ((d.page.viewportSize()?.width ?? 0) <= 700) await d.page.getByRole("button", { name: "Listy" }).click();
  await expect(d.page.locator(".sync")).toHaveText(/Brak sieci\. 1 zmiana na tym urządzeniu/);
  await d.page.unroute("http://localhost:4183/**");
  await d.page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(d.page.locator(".sync")).toHaveCount(0);
});

test("SYNC-28: dwie karty mają te same zadania, bez duplikatów", async ({ browser, contextOptions }) => {
  const d = await device(browser, contextOptions);
  await signUp(d, mailbox());
  const second = await d.context.newPage();
  await second.goto("/");
  await ready(second);
  await inbox(second);
  await d.context.setOffline(true);
  await add(d.page, "Z karty 1");
  await expect(task(second, "Z karty 1")).toBeVisible({ timeout: 2000 });
  await add(second, "Z karty 2");
  await expect(task(d.page, "Z karty 2")).toBeVisible({ timeout: 2000 });
  await d.context.setOffline(false);
  const other = await device(browser, contextOptions);
  await shareKey(d, other);
  await signIn(other);
  await inbox(other.page);
  await expect.poll(async () => (await titles(other.page)).sort(), { timeout: 20_000 }).toEqual(["Z karty 1", "Z karty 2"]);
  expect((await titles(second)).sort()).toEqual(["Z karty 1", "Z karty 2"]);
});

test("SYNC-16: ⌘Z cofa własną zmianę także po wysłaniu", async ({ browser, contextOptions, isMobile }) => {
  test.skip(isMobile, "skrót klawiszowy");
  const { a, b } = await two(browser, contextOptions);
  await add(a.page, "Do cofnięcia");
  await inbox(b.page);
  await expect(task(b.page, "Do cofnięcia")).toBeVisible();
  await add(b.page, "Cudze");
  await expect(task(a.page, "Cudze")).toBeVisible();
  await a.page.keyboard.press("Control+z");
  await expect(task(b.page, "Do cofnięcia")).toHaveCount(0);
  await expect(task(b.page, "Cudze")).toBeVisible();
  await a.page.keyboard.press("Control+Shift+z");
  await expect(task(b.page, "Do cofnięcia")).toBeVisible();
});

test("ACC-03 ACC-06: nowe urządzenie z samym e-mailem nie widzi zadań; kod odzyskiwania wpuszcza raz", async ({ browser, contextOptions }) => {
  const [a, b, email] = [await device(browser, contextOptions), await device(browser, contextOptions), mailbox()];
  const codes = await signUp(a, email);
  await openLogin(b.page);
  await mailCode(b.page, email);
  await expect(b.page.getByRole("heading", { name: "Potwierdź, że to Ty" })).toBeVisible();
  await b.page.goto("/");
  await expect(b.page.getByRole("button", { name: "Zaloguj się" })).toBeVisible();
  await openLogin(b.page);
  await mailCode(b.page, email);
  await b.page.getByRole("button", { name: /Kod odzyskiwania/ }).click();
  await b.page.getByLabel("Kod", { exact: true }).fill("ZZZZ-9999");
  await b.page.getByRole("button", { name: "Dalej" }).click();
  await expect(b.page.getByRole("alert")).toHaveText(/nie zgadza/);
  await b.page.getByLabel("Kod", { exact: true }).fill(codes[0]!);
  await b.page.getByRole("button", { name: "Dalej" }).click();
  await ready(b.page);
  await expect.poll(async () => (await letters(email)).some((m) => m.subject === "Nowe urządzenie na koncie Todo")).toBe(true);
});

test("ACC-08 ACC-13: ustawienia pokazują urządzenia, a ważna zmiana prosi o klucz dostępu", async ({ browser, contextOptions }) => {
  const { a, b, email } = await two(browser, contextOptions);
  await settings(a.page);
  const dialog = a.page.getByRole("dialog", { name: "Ustawienia" });
  await expect(dialog.getByText(email)).toBeVisible();
  await expect(dialog.getByText(/Zsynchronizowano/)).toBeVisible();
  await shiftClock(6 * 60_000);
  await dialog.getByRole("button", { name: /Zabezpieczenia/ }).click();
  await dialog.getByRole("button", { name: /Nowe kody odzyskiwania/ }).click();
  await shareKey(b, a); // programowy klucz liczy użycia; prawdziwe klucze z pęku nie
  await dialog.getByRole("button", { name: "Użyj klucza dostępu" }).click();
  await expect(dialog.getByLabel("Kody odzyskiwania", { exact: true }).locator("span")).toHaveCount(10);
  await dialog.getByRole("button", { name: "Wstecz" }).click();
  await dialog.getByRole("button", { name: "Wstecz" }).click();
  await dialog.getByRole("button", { name: /Urządzenia/ }).click();
  await dialog.getByRole("button", { name: /^Wyloguj [^w]/ }).click();
  await expect(dialog.getByText("Pozostałe")).toHaveCount(0);
  await expect(b.page.getByRole("button", { name: "Zaloguj się" })).toBeVisible({ timeout: 10_000 });
});

test("ACC-11 SYNC-27: wylogowanie ostrzega o niewysłanych zmianach i niczego nie zostawia na urządzeniu", async ({ browser, contextOptions }) => {
  const d = await device(browser, contextOptions);
  await signUp(d, mailbox());
  await add(d.page, "Tajne zadanie");
  await expect.poll(async () => (await leftovers(d.page)).join()).toMatch(/Tajne zadanie[^]*"queue":\[\]|"queue":\[\][^]*Tajne zadanie/);
  await d.context.setOffline(true);
  await add(d.page, "Niewysłane");
  await settings(d.page);
  await d.page.getByRole("button", { name: "Wyloguj się" }).click();
  await expect(d.page.getByText("1 zmiana tylko na tym urządzeniu.")).toBeVisible();
  await d.page.getByRole("button", { name: "Wyślij i wyloguj" }).click();
  await expect(d.page.getByRole("alert")).toHaveText(/Nie udało się wysłać/);
  await d.context.setOffline(false);
  await d.page.getByRole("button", { name: "Wyślij i wyloguj" }).click();
  await expect(d.page.getByRole("button", { name: "Zaloguj się" })).toBeVisible();
  expect((await leftovers(d.page)).join()).not.toMatch(/Tajne|Niewysłane|example\.com/);
  await signIn(d);
  await inbox(d.page);
  await expect.poll(async () => (await titles(d.page)).sort()).toEqual(["Niewysłane", "Tajne zadanie"]);
});

test("ACC-10 SYNC-15: „To nie moje urządzenie” nie zapisuje zadań na dysku i nie loguje po odświeżeniu", async ({ browser, contextOptions }) => {
  const [a, b] = [await device(browser, contextOptions), await device(browser, contextOptions)];
  await signUp(a, mailbox());
  await add(a.page, "Prywatne");
  await shareKey(a, b);
  await signIn(b, true);
  await inbox(b.page);
  await expect(task(b.page, "Prywatne")).toBeVisible();
  await add(b.page, "Z cudzego");
  await expect(task(a.page, "Z cudzego")).toBeVisible();
  expect((await leftovers(b.page)).join()).not.toMatch(/Prywatne|Z cudzego|example\.com/);
  await b.page.reload();
  await expect(b.page.getByRole("button", { name: "Zaloguj się" })).toBeVisible();
});

test("ACC-08 zdalne wylogowanie usuwa zadania z ekranu i z dysku, w każdej karcie, a na koncie zostają", async ({ browser, contextOptions }) => {
  const { a, b } = await two(browser, contextOptions);
  await inbox(a.page);
  await add(a.page, "Tajne z laptopa");
  await inbox(b.page);
  await expect(task(b.page, "Tajne z laptopa")).toBeVisible();
  const second = await b.context.newPage();
  await second.goto(b.page.url());
  await ready(second);
  await inbox(second);
  await expect(task(second, "Tajne z laptopa")).toBeVisible();
  await settings(a.page);
  const dialog = a.page.getByRole("dialog", { name: "Ustawienia" });
  await dialog.getByRole("button", { name: /Urządzenia/ }).click();
  await dialog.getByRole("button", { name: /^Wyloguj [^w]/ }).click();
  for (const p of [b.page, second]) {
    await expect(p.getByRole("button", { name: "Zaloguj się" })).toBeVisible();
    await expect(p.getByText("To urządzenie zostało wylogowane")).toBeVisible();
    await expect(p.getByText("Tajne z laptopa")).toHaveCount(0);
  }
  expect((await leftovers(b.page)).join()).not.toMatch(/Tajne|example\.com/);
  await b.page.reload();
  await expect(b.page.getByRole("button", { name: "Zaloguj się" })).toBeVisible();
  await a.page.reload();
  await ready(a.page);
  await inbox(a.page);
  await expect(task(a.page, "Tajne z laptopa")).toBeVisible();
});

test("ACC-08 ACC-11 laptop bez sieci czyści się po połączeniu, razem z niewysłanymi zmianami", async ({ browser, contextOptions }) => {
  const { a, b } = await two(browser, contextOptions);
  await inbox(b.page);
  await b.context.setOffline(true);
  await add(b.page, "Niewysłane");
  await settings(a.page);
  const dialog = a.page.getByRole("dialog", { name: "Ustawienia" });
  await dialog.getByRole("button", { name: /Urządzenia/ }).click();
  await dialog.getByRole("button", { name: /^Wyloguj [^w]/ }).click();
  await expect(dialog.getByRole("button", { name: /^Wyloguj [^w]/ })).toHaveCount(0);
  await expect(task(b.page, "Niewysłane")).toBeVisible();
  await b.context.setOffline(false);
  await expect(b.page.getByRole("button", { name: "Zaloguj się" })).toBeVisible({ timeout: 40_000 });
  expect((await leftovers(b.page)).join()).not.toMatch(/Niewysłane|example\.com/);
});

test("ACC-10 regresja: koniec sesji na cudzym urządzeniu zabiera zadania z ekranu", async ({ browser, contextOptions }) => {
  const [a, b] = [await device(browser, contextOptions), await device(browser, contextOptions)];
  await signUp(a, mailbox());
  await add(a.page, "Prywatne");
  await shareKey(a, b);
  await signIn(b, true);
  await inbox(b.page);
  await expect(task(b.page, "Prywatne")).toBeVisible();
  await b.context.clearCookies(); // sesja nie działa
  await add(a.page, "Nowe");
  await b.page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(b.page.getByRole("button", { name: "Zaloguj się" })).toBeVisible();
  await expect(b.page.getByText("Prywatne")).toHaveCount(0);
});

test("SYNC-27 ACC-11: inna osoba na tym samym komputerze nie widzi moich zadań ani ich nie wysyła", async ({ browser, contextOptions }) => {
  const d = await device(browser, contextOptions);
  const [me, other] = [mailbox(), mailbox()];
  await signUp(d, me);
  await d.context.setOffline(true);
  await add(d.page, "Moje niewysłane");
  await d.context.clearCookies(); // sesja wygasła
  await d.context.setOffline(false);
  await d.page.evaluate(() => window.dispatchEvent(new Event("online")));
  if ((d.page.viewportSize()?.width ?? 0) <= 700) await d.page.getByRole("button", { name: "Listy" }).click();
  await expect(d.page.locator(".sync")).toHaveText(/Sesja wygasła/, { timeout: 10_000 });
  await d.page.locator(".sync").getByRole("button", { name: "Zaloguj się" }).click();
  await expect(d.page).toHaveURL(/:4182\//);
  await allow(other);
  await mailCode(d.page, other);
  await d.page.getByRole("button", { name: /Dodaj klucz dostępu/ }).click();
  await d.page.getByLabel("Mam je w bezpiecznym miejscu").check();
  await d.page.getByRole("button", { name: "Przejdź do zadań" }).click();
  await ready(d.page);
  await inbox(d.page);
  await expect(task(d.page, "Moje niewysłane")).toHaveCount(0);
});

test("ACC-07 ACC-18: komunikaty odzyskiwania i niepełnego adresu", async ({ browser, contextOptions }) => {
  const [a, b, email] = [await device(browser, contextOptions), await device(browser, contextOptions), mailbox()];
  await signUp(a, email);
  await openLogin(b.page);
  await mailCode(b.page, email);
  await b.page.getByRole("button", { name: "Nie mam żadnego z nich" }).click();
  await b.page.getByRole("button", { name: "Zacznij odzyskiwanie" }).click();
  await expect(b.page.getByText(/Trwa odzyskiwanie konta/)).toBeVisible();
  await settings(a.page);
  await expect(a.page.getByText(/Ktoś odzyskuje to konto/)).toBeVisible();
  await a.page.getByRole("button", { name: "Zatrzymaj" }).click();
  await expect(a.page.getByText(/Ktoś odzyskuje to konto/)).toHaveCount(0);
  await b.page.goto("http://localhost:4182/");
  await expect(b.page.getByRole("heading", { name: "Zacznij w Todo" })).toBeVisible();
});

test("SAFE-03 regresja: serwer zabrania doklejania skryptów do stron po drodze", async ({ request }) => {
  for (const port of [4181, 4182]) expect((await request.get(`http://localhost:${port}/`)).headers()["cache-control"]).toBe("no-cache, no-transform");
});

test("SAFE-03 SAFE-04: aplikacja i logowanie nie ładują niczego z obcych adresów, a błędów CSP nie ma", async ({ browser, contextOptions }) => {
  const d = await device(browser, contextOptions);
  const outside: string[] = [];
  const csp: string[] = [];
  d.page.on("request", (r) => { if (!/^(http|ws):\/\/localhost:418[123]\//.test(r.url()) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  d.page.on("console", (m) => { if (/Content Security Policy/.test(m.text())) csp.push(m.text()); });
  await signUp(d, mailbox());
  expect(outside).toEqual([]);
  expect(csp).toEqual([]);
});

test("SYNC-01: bez zalogowania aplikacja nie łączy się z serwerem", async ({ browser, contextOptions }) => {
  const d = await device(browser, contextOptions);
  const calls: string[] = [];
  d.page.on("request", (r) => { if (r.url().includes(":4183") || r.url().includes(":4182")) calls.push(r.url()); });
  await d.page.goto("/");
  await d.page.getByRole("button", { name: /Wypróbuj/ }).click();
  await add(d.page, "Pokazowe");
  await d.page.waitForTimeout(500);
  expect(calls).toEqual([]);
});

test("SYNC-06 GEN-16: zmiana z innego urządzenia nie przerywa pisania i niczego nie nadpisuje", async ({ browser, contextOptions, isMobile }) => {
  const { a, b } = await two(browser, contextOptions);
  await add(a.page, "Pierwsze");
  await add(a.page, "Drugie");
  await inbox(b.page);
  await expect(task(b.page, "Drugie")).toBeVisible();
  const title = task(b.page, "Drugie").locator(".title");
  if (isMobile) await title.click(); else await title.dblclick();
  const field = b.page.getByRole("textbox", { name: "Tytuł zadania" });
  await field.fill("Drugie pisane na b");
  await rename(a.page, "Pierwsze", "Pierwsze z a"); // inne zadanie
  await task(a.page, "Drugie").locator(".check").click(); // to samo zadanie, inne pole
  await b.page.waitForTimeout(1500);
  await expect(field).toHaveValue("Drugie pisane na b");
  await b.page.locator("main").click({ position: { x: 300, y: 560 } });
  await expect(task(b.page, "Pierwsze z a")).toBeVisible();
  await expect.poll(async () => (await leftovers(b.page)).join()).toMatch(/- \[x\] Drugie pisane na b ✅/);
});

test("SYNC-06 GEN-16: opis pisany równocześnie na dwóch urządzeniach łączy się, a usunięte zadanie zachowuje wpisany tekst", async ({ browser, contextOptions, isMobile }) => {
  const { a, b } = await two(browser, contextOptions);
  await add(a.page, "Z opisem");
  await inbox(b.page);
  await expect(task(b.page, "Z opisem")).toBeVisible();
  const edit = async (page: typeof a.page, name: string) => { const t = task(page, name).locator(".title"); if (isMobile) await t.click(); else await t.dblclick(); return page.getByRole("textbox", { name: "Notatki" }); };
  const close = (page: typeof a.page) => page.locator("main").click({ position: { x: 300, y: 560 } });
  await (await edit(a.page, "Z opisem")).fill("pierwsza\nostatnia");
  await close(a.page);
  await expect(task(b.page, "Z opisem")).toContainText("ostatnia");
  const notes = await edit(b.page, "Z opisem");
  await notes.fill("pierwsza z b\nostatnia");
  await (await edit(a.page, "Z opisem")).fill("pierwsza\nostatnia\ndopisana na a");
  await close(a.page);
  await b.page.waitForTimeout(1000);
  await close(b.page);
  await expect.poll(async () => (await leftovers(a.page)).join()).toMatch(/Z opisem\\n\s+pierwsza z b\\n\s+ostatnia\\n\s+dopisana na a/);
  // b pisze dalej, a w tym czasie usuwa zadanie.
  await edit(b.page, "Z opisem");
  await b.page.getByRole("textbox", { name: "Tytuł zadania" }).fill("Pisane w usuwanym");
  if (isMobile) return; // usuwanie z klawiatury
  await task(a.page, "Z opisem").click();
  await a.page.keyboard.press("Delete");
  await expect.poll(async () => (await leftovers(a.page)).join(), { timeout: 10_000 }).toMatch(/- \[-\] Pisane w usuwanym ❌/);
});
