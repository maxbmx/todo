import { expect, test, type Page } from "@playwright/test";
import { external, file, files, home, isPhone, openList, start, task, undo } from "./helpers";

/* GEN-16: praca równocześnie z inną aplikacją (Obsidian, iCloud) nie gubi zmian żadnej strony. */

type Demo = { readDelay: number; write(p: string, c: string): Promise<void>; external(p: string, c: string): void };
const demo = <T>(page: Page, f: (d: Demo, a: string) => T, a = "") =>
  page.evaluate(({ f, a }) => new Function("d", "a", `return (${f})(d, a)`)((window as unknown as { __demo: unknown }).__demo, a) as T, { f: f.toString(), a });
const newList = async (page: Page, name: string) => {
  if (isPhone(page)) await home(page);
  await page.getByRole("button", { name: "Nowa lista" }).click();
  await page.getByRole("textbox", { name: "Nazwa nowej listy" }).fill(name);
  await page.keyboard.press("Enter");
};

test.beforeEach(async ({ page }) => void (await start(page)));

test("GEN-16 regresja: odhaczenie w trakcie wolnego odczytu zmian z zewnątrz zostaje", async ({ page }) => {
  await openList(page, /^Dom/);
  await demo(page, (d) => void (d.readDelay = 400));
  await external(page, "praca.md", "# Praca\n\n- [ ] Z Obsidiana\n");
  await external(page, "dom.md", "# Dom\n\n- [ ] Posprzątać kuchnię\n- [ ] Dopisane w Obsidianie\n");
  await page.waitForTimeout(150); // odczyt trwa
  await task(page, "Posprzątać").locator(".check").click();
  await expect.poll(() => file(page, "dom.md"), { timeout: 8000 }).toMatch(/- \[x\] Posprzątać kuchnię ✅ [\d-]+\n- \[ \] Dopisane w Obsidianie/);
  await demo(page, (d) => void (d.readDelay = 0));
  await external(page, "hobby.md", "# Hobby\n");
  await expect(task(page, "Dopisane w Obsidianie")).toBeVisible();
  expect((await file(page, "praca.md"))).toContain("Z Obsidiana");
});

test("GEN-16 regresja: cofnięcie nowej listy nie kasuje pliku, do którego dopisała coś inna aplikacja", async ({ page }) => {
  await newList(page, "Zakupy");
  await expect.poll(async () => "zakupy.md" in (await files(page))).toBe(true);
  await demo(page, (d) => d.write("todo/zakupy.md", "# Zakupy\n\n- [ ] Mleko z Obsidiana\n"));
  await undo(page);
  await expect(page.locator(".toast")).toContainText("Lista zmieniła się w innej aplikacji");
  expect((await files(page))["zakupy.md"]).toContain("Mleko z Obsidiana");
});

test("GEN-16 regresja: nowa lista nie nadpisuje pliku, którego aplikacja jeszcze nie wczytała", async ({ page }) => {
  await demo(page, (d) => d.write("todo/zakupy.md", "# Zakupy\n\n- [ ] Już tu było\n"));
  await newList(page, "Zakupy");
  await expect.poll(async () => (await files(page))["zakupy.md"]).toContain("- [ ] Już tu było");
});

test("LIST-03 regresja: lista „Index” i nazwa różna tylko wielkością liter dostają własny plik", async ({ page }) => {
  const order = (await files(page))["index.md"];
  await newList(page, "Index");
  await expect.poll(async () => (await files(page))["index-2.md"]).toContain("# Index");
  expect((await files(page))["index.md"]).toBe(order);
  await external(page, "Zakupy.md", "# Zakupy\n\n- [ ] a\n");
  await newList(page, "zakupy");
  await expect.poll(async () => Object.keys(await files(page))).toContain("zakupy-2.md");
});

test("GEN-16: folder, który nagle jest pusty, to błąd odczytu, a listy zostają na ekranie", async ({ page }) => {
  await openList(page, /^Dom/);
  await page.evaluate(() => { const d = (window as unknown as { __demo: { list: unknown; external(p: string, c: string): void } }).__demo; d.list = async () => []; d.external("inny/x.md", ""); });
  await expect(page.getByText(/Nie udało się odczytać/).first()).toBeVisible();
  await expect(task(page, "Posprzątać")).toBeVisible();
});
