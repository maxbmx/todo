import { expect, test, type Page } from "@playwright/test";
import { files, home, external, board, file, lift, sections, isPhone, start, openList, open, task, phoneOnly } from "./helpers";

/* Wymagania: specs/005-drag-and-drop/spec.md (005 – przeciąganie). Nazwa testu zaczyna się od ID wymagań. */

test("DND-08: Esc w trakcie przeciągania przywraca kolejność", async ({ page }) => {
  const errors = await start(page);
  await openList(page, /^Dom/);
  const titles = () => page.locator(".task .title").allInnerTexts();
  const before = await titles();
  const a = (await page.locator(".task", { hasText: before[0]! }).boundingBox())!;
  const c = (await page.locator(".task", { hasText: before[2]! }).boundingBox())!;
  await page.mouse.move(a.x + a.width - 40, a.y + a.height / 2);
  await page.mouse.down();
  if (isPhone(page)) await page.waitForTimeout(500);
  await page.mouse.move(a.x + a.width - 40, c.y + c.height - 2, { steps: 12 });
  await expect(page.locator(".ghost, [data-ghost]").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator(".ghost, [data-ghost]")).toHaveCount(0);
  expect(await titles()).toEqual(before);
  expect(errors).toEqual([]);
});

test("DND-01: przeciąganie karty między kolumnami", async ({ page }) => {
  test.skip(isPhone(page), "na telefonie przeciąganie palcem testujemy ręcznie");
  await start(page);
  await openList(page, /^Praca/);
  await page.getByRole("button", { name: "Tablica" }).click();
  const card = page.locator(".col", { hasText: "Sprzedaż" }).locator(".task", { hasText: "Oferta dla klienta" });
  const target = page.locator(".col", { hasText: "W toku" }).locator(".task", { hasText: "Telefon do zespołu" });
  const a = (await card.boundingBox())!;
  const b = (await target.boundingBox())!;
  await page.mouse.move(a.x + 40, a.y + 12);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(a.x + 40 + ((b.x - a.x) * i) / 10, a.y + 12 + ((b.y - 10 - a.y) * i) / 10);
  await expect(page.locator(".ghost")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator(".col", { hasText: "W toku" }).locator(".task").first()).toContainText("Oferta dla klienta");
  await page.keyboard.press("Control+z");
  await expect(page.locator(".col", { hasText: "Sprzedaż" }).locator(".task", { hasText: "Oferta dla klienta" })).toBeVisible();
});

test("DND-02 SEC-04: tablica: kolumnę przenosi się za nagłówek", async ({ page }) => {
  test.skip(isPhone(page), "na telefonie: przytrzymanie, testujemy ręcznie");
  await start(page);
  await openList(page, /^Praca/);
  await page.getByRole("button", { name: "Tablica" }).click();
  const names = async () => page.locator(".col[data-sec]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sec")));
  const start1 = await names();
  const a = (await page.locator(".col[data-sec]").nth(0).locator("h2").boundingBox())!;
  const b = (await page.locator(".col[data-sec]").nth(1).boundingBox())!;
  await page.mouse.move(a.x + 20, a.y + a.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(a.x + 20 + ((b.x + b.width * 0.8 - a.x - 20) * i) / 12, a.y + a.height / 2);
  await page.mouse.up();
  await expect.poll(names).toEqual([start1[1], start1[0], ...start1.slice(2)]);
  await page.keyboard.press("Control+z");
  await expect.poll(names).toEqual(start1);
});

test("DND-02 SEC-05 regresja: przeciąganie sekcji nie rusza zadań bez sekcji (w trakcie i po upuszczeniu)", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  const heads = page.locator(".group h2.sec");
  const from = (await heads.nth(1).boundingBox())!; // W toku
  const to = (await heads.nth(0).boundingBox())!; // Sprzedaż
  const first = () => page.locator(".task .title").first();
  await page.mouse.move(from.x + from.width - 60, from.y + from.height / 2);
  await page.mouse.down();
  if (isPhone(page)) await page.waitForTimeout(500);
  await page.mouse.move(from.x + from.width - 60, to.y - 4, { steps: 12 });
  await expect(first()).toHaveText("Strategia na 2027");
  await page.mouse.up();
  await expect(first()).toHaveText("Strategia na 2027");
  await expect(page.locator(".group h2 input").first()).toHaveValue("W toku");
  await page.reload();
});

/** Przodkowie, którzy przycinają uniesiony element (position: fixed wychodzi poza zwykłe pojemniki). */
const clippers = (page: Page, sel: string) =>
  page.locator(sel).evaluate((el) => {
    const out: string[] = [];
    for (let e: Element | null = el; e && e !== document.documentElement; e = e.parentElement) {
      if (getComputedStyle(e).position === "fixed") return out;
      const p = e.parentElement;
      if (p && p !== document.body && getComputedStyle(p).overflow !== "visible") out.push(p.className);
    }
    return out;
  });

for (const view of ["tablica", "lista"] as const) {
  test("DND-09 DND-08 regresja: kopii sekcji nic nie przycina, Esc przywraca (" + view + ")", async ({ page }) => {
    await start(page);
    await openList(page, /^Praca/);
    if (view === "tablica") await board(page);
    const sel = view === "tablica" ? ".col" : ".group";
    const before = await sections(page);
    const saved = await file(page, "praca.md");
    if (view === "tablica") await page.locator(".col[data-sec='Sprzedaż']").evaluate((e) => e.scrollIntoView({ inline: "start" }));
    await page.waitForTimeout(400);
    const a = (await page.locator(`${sel}[data-sec='Sprzedaż'] h2`).boundingBox())!;
    const size = (await page.locator(`${sel}[data-sec='Sprzedaż']`).boundingBox())!;
    const to = view === "tablica" ? { x: a.x + 180, y: a.y + 10 } : { x: a.x + 60, y: a.y + 160 };
    await lift(page, { x: a.x + (view === "tablica" ? 60 : 150), y: a.y + 10 }, to);
    await expect(page.locator(".ghost.head")).toHaveText("Sprzedaż");
    await expect(page.locator(`${sel}.dragged`)).toHaveCSS("opacity", "0.4");
    expect(await clippers(page, ".ghost")).toEqual([]);
    expect((await page.locator(`${sel}[data-sec='Sprzedaż']`).boundingBox())!.width).toBeCloseTo(size.width, 0);
    await page.keyboard.press("Escape");
    await expect(page.locator(".ghost, .mark")).toHaveCount(0);
    await page.mouse.up();
    await page.waitForTimeout(300);
    expect(await sections(page)).toEqual(before);
    expect(await file(page, "praca.md")).toBe(saved);
  });
}

test("DND-08 regresja: Esc w trakcie przeciągania listy przywraca kolejność i nie otwiera listy", async ({ page }) => {
  test.skip(isPhone(page), "klawiatura");
  await start(page);
  await openList(page, /^Inbox/);
  const names = () => page.locator("[data-lrow] .grow").allInnerTexts();
  const before = await names();
  const a = (await page.locator("[data-lrow]").nth(0).boundingBox())!;
  await lift(page, { x: a.x + 80, y: a.y + 14 }, { x: a.x + 80, y: a.y + 90 });
  await page.keyboard.press("Escape");
  await expect.poll(names).toEqual(before);
  await page.mouse.up();
  await page.waitForTimeout(200);
  expect(await names()).toEqual(before);
  await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
});

/** Podnosi kartę i prowadzi ją nad kosz (pojawia się dopiero w trakcie przeciągania). */
async function toBin(page: Page, text: string) {
  const c = (await task(page, text).boundingBox())!;
  await lift(page, { x: c.x + 100, y: c.y + 14 }, { x: c.x + 100, y: c.y + 60 });
  const bin = page.locator("[data-trash]");
  await expect(bin).toBeVisible();
  await page.waitForTimeout(250);
  const b = (await bin.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await expect(bin).toHaveClass(/over/);
}

test("DND-10: tablica: upuszczenie karty na kosz usuwa, Cofnij przywraca na miejsce, Esc nic nie zmienia", async ({ page }) => {
  await start(page);
  await openList(page, /^Praca/);
  await board(page);
  await expect(page.locator("[data-trash]")).toHaveCount(0);
  const before = await file(page, "praca.md");
  const order = await page.locator(".task .title").allInnerTexts();
  await page.locator(".col[data-sec='Sprzedaż']").evaluate((e) => e.scrollIntoView({ inline: "start" }));
  await page.waitForTimeout(400);
  await toBin(page, "Oferta dla klienta");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator("[data-trash]")).toHaveCount(0);
  expect(await file(page, "praca.md")).toBe(before);
  // nad kosz i z powrotem nad kolumnę
  await toBin(page, "Oferta dla klienta");
  const u = (await task(page, "Umowa – poprawki").boundingBox())!;
  await page.mouse.move(u.x + 100, u.y + u.height + 10, { steps: 6 });
  await page.mouse.up();
  await expect(task(page, "Oferta dla klienta")).toHaveCount(1);
  await page.keyboard.press("Control+z");
  await toBin(page, "Oferta dla klienta");
  await page.mouse.up();
  await expect(task(page, "Oferta dla klienta")).toHaveCount(0);
  await expect(page.locator("[data-trash]")).toHaveCount(0);
  expect(await page.locator(".task .title").allInnerTexts()).toEqual(order.filter((t) => !t.startsWith("Oferta")));
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect.poll(() => page.locator(".task .title").allInnerTexts()).toEqual(order);
  expect(await file(page, "praca.md")).toBe(before);
});

test("DND-10: karta podniesiona i puszczona w miejscu, w którym pojawia się kosz, zostaje", async ({ page }) => {
  await start(page);
  const vp = page.viewportSize()!;
  const many = Array.from({ length: 40 }, (_, i) => `- [ ] Karta nr ${i + 101}`).join("\n");
  await external(page, "dom.md", `---\nview: board\n---\n# Dom\n\n${many}\n`);
  await openList(page, /^Dom/);
  await expect(page.locator(".board")).toBeVisible();
  const before = await file(page, "dom.md");
  // karta pod środkiem przyszłego kosza (kosz: 24–80 px od dołu, na środku okna)
  const main = (await page.locator(".col").first().boundingBox())!;
  const x = Math.max(main.x + 100, isPhone(page) ? vp.width / 2 : main.x + 100);
  if (!isPhone(page)) await page.setViewportSize({ width: 760, height: 600 });
  const h = page.viewportSize()!.height;
  const at = { x: isPhone(page) ? x : 380, y: h - 52 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.waitForTimeout(isPhone(page) ? 500 : 50);
  await page.mouse.move(at.x, at.y - 8, { steps: 4 });
  await expect(page.locator("[data-trash]")).toBeVisible();
  await page.waitForTimeout(300);
  await page.mouse.move(at.x, at.y, { steps: 2 });
  await expect(page.locator("[data-trash]")).not.toHaveClass(/over/);
  await page.mouse.up();
  await page.waitForTimeout(300);
  expect((await file(page, "dom.md")).match(/- \[ \]/g)).toHaveLength(before.match(/- \[ \]/g)!.length);
});

test("DND-10: karta nad koszem nie przewija widoku; kosza nie ma na liście ani przy przeciąganiu sekcji", async ({ page }) => {
  await start(page);
  const many = Array.from({ length: 40 }, (_, i) => `- [ ] Karta nr ${i + 101}`).join("\n");
  await external(page, "dom.md", `---\nview: board\n---\n# Dom\n\n## Długa\n\n${many}\n\n## Druga\n`);
  await openList(page, /^Dom/);
  await expect(page.locator(".board")).toBeVisible();
  const top = () => page.evaluate(() => (document.querySelector("main")!.scrollTop || 0) + document.scrollingElement!.scrollTop);
  await toBin(page, "Karta nr 103");
  const at = await top();
  await page.waitForTimeout(700);
  expect(await top()).toBe(at);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await page.evaluate(() => { document.querySelector("main")!.scrollTop = 0; document.scrollingElement!.scrollTop = 0; });
  const h = (await page.locator(".col[data-sec='Długa'] h2").boundingBox())!;
  await lift(page, { x: h.x + 150, y: h.y + 10 }, { x: h.x + 190, y: h.y + 10 });
  await expect(page.locator(".col.dragged")).toHaveCount(1);
  await expect(page.locator("[data-trash]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await openList(page, /^Praca/);
  const c = (await task(page, "Umowa – poprawki").boundingBox())!;
  await lift(page, { x: c.x + 150, y: c.y + 10 }, { x: c.x + 150, y: c.y + 50 });
  await expect(page.locator(".ghost")).toBeVisible();
  await expect(page.locator("[data-trash]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.mouse.up();
});

for (const view of ["lista", "tablica"]) {
  test("DND-12 SEC-07: Mac: sekcja upuszczona na listę w pasku bocznym przenosi się cała (" + view + ")", async ({ page }) => {
    test.skip(isPhone(page), "pasek boczny jest na Macu/Windows");
    await start(page);
    await openList(page, /^Praca/);
    if (view === "tablica") await board(page);
    const before = await files(page);
    const names = await sections(page);
    const side = (n: string) => page.locator(".side [data-list]", { hasText: n });
    const lifted = page.locator(".ghost");
    const drag = async (to: { x: number; y: number }) => {
      const h = (await page.locator("[data-sec='W toku'] h2").boundingBox())!;
      await lift(page, { x: h.x + 150, y: h.y + 12 }, to);
    };
    const mid = async (n: string) => { const b = (await side(n).boundingBox())!; return { x: b.x + 80, y: b.y + b.height / 2 }; };
    // własna lista, puste miejsce paska i Esc nic nie zmieniają
    await drag(await mid("Praca"));
    await expect(page.locator(".side .drop")).toHaveCount(0);
    await page.mouse.up();
    await drag({ x: 100, y: 500 });
    await page.mouse.up();
    await drag(await mid("Dom"));
    await expect(side("Dom")).toHaveClass(/drop/);
    expect((await lifted.boundingBox())!.height).toBeLessThan(70); // sam nagłówek, nie zasłania list
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(lifted).toHaveCount(0);
    expect(await files(page)).toEqual(before);
    expect(await sections(page)).toEqual(names);
    // z paska z powrotem nad widok: zwykła zmiana kolejności dalej działa, bez przenoszenia
    await drag(await mid("Dom"));
    await page.mouse.move(700, 400, { steps: 5 });
    await expect(page.locator(".side .drop")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    for (const [name, md] of [["Dom", "dom.md"], ["Inbox", "inbox.md"]] as const) {
      await drag(await mid(name));
      await expect(side(name)).toHaveClass(/drop/);
      await page.mouse.up();
      await expect.poll(() => sections(page)).toEqual(["Sprzedaż"]);
      await expect(page.getByRole("status")).toContainText(`Przeniesiono sekcję „W toku” do „${name}”`);
      await expect(page.getByRole("textbox", { name: "Nazwa listy" })).toHaveValue("Praca");
      expect(await file(page, md)).toContain("## W toku\n\n- [ ] Telefon do zespołu");
      await page.keyboard.press("Control+z");
      await expect.poll(() => sections(page)).toEqual(names);
      expect(await files(page)).toEqual(before);
    }
  });
}

test.describe("iPhone", () => {
  phoneOnly();

  test("DND-01 iPhone: lista: przytrzymanie i przeciągnięcie zmienia kolejność zadań", async ({ page }) => {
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

  test("DND-01 iPhone: lista: palcem przytrzymanie podnosi zadanie, potem przeciąganie", async ({ page, browserName }) => {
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

  test("DND-04 iPhone: regresja: lista: upuszczenie pod ostatnim zadaniem przenosi na koniec", async ({ page }) => {
    await open(page, /Dom/);
    const src = (await task(page, "Posprzątać kuchnię").boundingBox())!;
    await page.mouse.move(src.x + 80, src.y + src.height / 2);
    await page.mouse.down();
    await page.mouse.move(src.x + 80, src.y + 400, { steps: 12 });
    await page.mouse.up();
    await expect(page.locator(".task .title").last()).toHaveText("Posprzątać kuchnię");
  });

  test("DND-05 iPhone: regresja: lista: przeciąganie palcem przetrwa pointercancel (jak w iOS Safari)", async ({ page, browserName }) => {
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

  test("DND-06 TASK-10 iPhone: dźwięki: oderwanie i odłożenie przy sortowaniu, dźwięk wykonania", async ({ page }) => {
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
});

test("DND-09: przeciągane zadanie, sekcja, kolumna i lista są lekko przezroczyste", async ({ page }) => {
  test.skip(isPhone(page), "ten sam styl na telefonie; tu mysz");
  await start(page);
  await openList(page, /^Praca/);
  const check = async (from: string, lifted: string) => {
    const b = (await page.locator(from).first().boundingBox())!;
    const at = { x: b.x + 60, y: b.y + b.height / 2 };
    await lift(page, at, { x: at.x + 6, y: at.y + 30 });
    await expect(page.locator(lifted)).toHaveCSS("opacity", "0.8");
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(page.locator(lifted)).toHaveCount(0);
  };
  await check(".task", ".ghost");
  await check(".hdr.sec", ".ghost");
  await check(".side .lrow", ".ghost");
  await board(page);
  await check(".col[data-sec] h2", ".ghost");
});

for (const what of ["lista", "sekcja", "kolumna"] as const) {
  test(`DND-02 DND-03: ${what}: w trakcie wszystko stoi, linia pokazuje miejsce, elementy trafiają na linię`, async ({ page }) => {
    if (isPhone(page) && what === "kolumna") await page.setViewportSize({ width: 690, height: 852 });
    await start(page);
    await external(page, "praca.md", "# Praca\n\n- [ ] Luzem\n\n## A\n\n- [ ] a1\n- [ ] a2\n- [ ] a3\n\n## B\n\n- [ ] b1\n\n## C\n");
    if (what !== "lista") await openList(page, /^Praca/);
    else if (isPhone(page)) await home(page);
    if (what === "kolumna") {
      await board(page);
      if (!isPhone(page)) await page.setViewportSize({ width: 1500, height: 800 });
      else await page.locator(".col[data-sec='A']").evaluate((e) => e.scrollIntoView({ inline: "start" }));
      await page.waitForTimeout(400);
    }
    const sel = what === "lista" ? "[data-lrow]" : what === "sekcja" ? ".group[data-sec]" : ".col[data-sec]";
    const items = page.locator(sel);
    const names = () => (what === "lista" ? page.locator("[data-lrow] .grow").allInnerTexts() : sections(page));
    const rects = () => page.locator(`${sel}, main .task`).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));
    const X = what === "kolumna";
    const before = await names();
    const saved = await files(page);
    const still = await rects();
    const box = async (i: number) => (await items.nth(i).boundingBox())!;
    const mark = page.locator(X ? ".mark.vline" : ".mark.line");
    // pierwszy za drugi: tuż za jego środek
    const a = await box(0);
    const b = await box(1);
    const from = { x: a.x + (X ? 60 : 100), y: a.y + 14 };
    await lift(page, from, X ? { x: b.x + b.width / 2 + 10, y: from.y } : { x: from.x, y: b.y + b.height / 2 + 4 });
    await expect(mark).toHaveCount(1);
    expect(await rects()).toEqual(still);
    const m = (await mark.boundingBox())!;
    if (X) expect(Math.abs(m.x - (b.x + b.width + 8))).toBeLessThanOrEqual(2);
    else expect(Math.abs(m.y - (b.y + b.height))).toBeLessThanOrEqual(14);
    // nad sobą: bez linii
    await page.mouse.move(from.x + 2, from.y + 2, { steps: 4 });
    await expect(page.locator(".mark")).toHaveCount(0);
    await page.mouse.move(X ? b.x + b.width / 2 + 10 : from.x, X ? from.y : b.y + b.height / 2 + 4, { steps: 6 });
    await page.mouse.up();
    await expect(page.locator(".mark, .ghost")).toHaveCount(0);
    await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)]);
    if (what !== "lista") await expect(page.locator("main .task .title").first()).toHaveText("Luzem");
    // i z powrotem: drugi przed pierwszy
    await page.waitForTimeout(350);
    const c = await box(1);
    const f = await box(0);
    const back = { x: c.x + (X ? 60 : 100), y: c.y + 14 };
    await lift(page, back, X ? { x: f.x + 30, y: back.y } : { x: back.x, y: f.y + 4 });
    await expect(mark).toHaveCount(1);
    await page.mouse.up();
    await expect.poll(names).toEqual(before);
    if (what !== "lista") expect((await files(page))["praca.md"]).toBe(saved["praca.md"]);
  });
}
