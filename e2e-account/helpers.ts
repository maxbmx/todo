import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

const API = "http://localhost:4183";
let n = 0;
export const mailbox = () => `osoba${Date.now()}${++n}@example.com`;
export const phone = (page: Page) => (page.viewportSize()?.width ?? 1000) <= 700;
const server = async (path: string, data: unknown) => (await fetch(`${API}/__test/${path}`, { method: "POST", body: JSON.stringify(data) })).json();
export const allow = (email: string) => server("allow", { email });
export const letters = (email: string): Promise<{ subject: string; text: string }[]> => server("mail", { email });
export const shiftClock = (ms: number) => server("shift", { shift: ms });

export interface Device { page: Page; context: BrowserContext; key: { cdp: Awaited<ReturnType<BrowserContext["newCDPSession"]>>; id: string } }

/** Nowa przeglądarka z programowym kluczem dostępu (Face ID / Touch ID w testach). */
export async function device(browser: Browser, options: Parameters<Browser["newContext"]>[0] = {}): Promise<Device> {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId: id } = await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  return { page, context, key: { cdp, id } };
}
/** Klucz dostępu przenosi się na drugie urządzenie przez pęk kluczy, jak w iCloud. */
export async function shareKey(from: Device, to: Device): Promise<void> {
  const { credentials } = await from.key.cdp.send("WebAuthn.getCredentials", { authenticatorId: from.key.id });
  await to.key.cdp.send("WebAuthn.clearCredentials", { authenticatorId: to.key.id });
  for (const credential of credentials) await to.key.cdp.send("WebAuthn.addCredential", { authenticatorId: to.key.id, credential });
}

export async function mailCode(page: Page, email: string): Promise<void> {
  const before = (await letters(email)).length;
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Wyślij kod" }).click();
  await expect(page.getByRole("heading", { name: "Wpisz kod" })).toBeVisible();
  let code = "";
  await expect.poll(async () => (code = /Kod logowania: (\d{6})/.exec((await letters(email)).slice(before).at(-1)?.text ?? "")?.[1] ?? "")).toMatch(/^\d{6}$/);
  await page.getByLabel("Kod z e-maila").fill(code);
  await page.getByRole("button", { name: "Dalej" }).click();
}
export const openLogin = async (page: Page) => { await page.goto("/"); await page.getByRole("button", { name: "Zaloguj się" }).click(); await expect(page).toHaveURL(/:4182\//); };
export const ready = (page: Page) => expect(page.getByRole("button", { name: /^Inbox/ }).first()).toBeVisible({ timeout: 15_000 });

/** Pierwsze logowanie: kod, klucz dostępu, kody odzyskiwania. */
export async function signUp(d: Device, email: string): Promise<string[]> {
  await allow(email);
  await openLogin(d.page);
  await mailCode(d.page, email);
  await d.page.getByRole("button", { name: /Dodaj klucz dostępu/ }).click();
  await expect(d.page.getByRole("heading", { name: "Kody odzyskiwania" })).toBeVisible();
  const codes = await d.page.getByLabel("Kody odzyskiwania", { exact: true }).locator("span").allTextContents();
  await d.page.getByLabel("Mam je w bezpiecznym miejscu").check();
  await d.page.getByRole("button", { name: "Przejdź do zadań" }).click();
  await ready(d.page);
  return codes;
}
export async function signIn(d: Device, shared = false): Promise<void> {
  await openLogin(d.page);
  if (shared) { await d.page.getByRole("switch", { name: "To nie moje urządzenie" }).click(); await expect(d.page.getByRole("switch")).toHaveAttribute("aria-checked", "true"); }
  await d.page.getByRole("button", { name: "Użyj klucza dostępu" }).click();
  await ready(d.page);
}
/** Dwa urządzenia jednej osoby. */
export async function two(browser: Browser, options = {}): Promise<{ a: Device; b: Device; email: string; codes: string[] }> {
  const [a, b, email] = [await device(browser, options), await device(browser, options), mailbox()];
  const codes = await signUp(a, email);
  await shareKey(a, b);
  await signIn(b);
  return { a, b, email, codes };
}

export async function inbox(page: Page): Promise<void> {
  if (phone(page) && !(await page.getByRole("heading", { name: "Listy" }).isVisible())) return;
  await page.getByRole("button", { name: /^Inbox/ }).first().click();
}
export async function add(page: Page, title: string): Promise<void> {
  await inbox(page);
  await page.getByRole("button", { name: /^(Nowe zadanie|Dodaj nowe zadanie)$/ }).first().click();
  const field = page.getByRole("textbox", { name: "Tytuł nowego zadania" });
  await field.fill(title);
  await field.press("Enter");
  await field.press("Escape");
  await expect(task(page, title)).toBeVisible();
}
export const task = (page: Page, text: string) => page.locator(".task:not(.leaving)", { hasText: text });
export const titles = (page: Page) => page.locator("main .task:not(.leaving) .title").allTextContents();
export async function rename(page: Page, from: string, to: string): Promise<void> {
  const title = task(page, from).locator(".title");
  if (phone(page)) await title.click(); else await title.dblclick();
  const field = page.getByRole("textbox", { name: "Tytuł zadania" });
  await field.fill(to);
  await page.locator("main").click({ position: { x: 300, y: 560 } });
  await expect(field).toHaveCount(0);
  await expect(task(page, to)).toBeVisible();
}
export async function settings(page: Page): Promise<void> {
  if (phone(page)) { const back = page.getByRole("button", { name: "Listy" }); if (await back.isVisible()) await back.click(); }
  await page.getByRole("button", { name: "Ustawienia" }).first().click();
  await expect(page.getByRole("dialog", { name: "Ustawienia" })).toBeVisible();
}
/** Wszystko, co przeglądarka zostawiła na dysku pod adresem aplikacji. */
export const leftovers = (page: Page) => page.evaluate(async () => {
  const out: string[] = Object.entries(localStorage).map(([k, v]) => `${k}=${v}`);
  for (const { name } of await indexedDB.databases()) {
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open(name!); o.onsuccess = () => r(o.result); });
    for (const s of db.objectStoreNames) { const all = await new Promise<unknown[]>((r) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); }); out.push(...all.map((x) => `${name}/${s}=${JSON.stringify(x)}`)); }
    db.close();
  }
  return out;
});
