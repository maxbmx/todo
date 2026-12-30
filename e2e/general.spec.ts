import { expect, test } from "@playwright/test";
import { lift, external, failWrites, file, isPhone, start, openList, open, undo, task, phoneOnly } from "./helpers";

/* Wymagania: specs/001-general/spec.md (001 – zasady wspólne). Nazwa testu zaczyna się od ID wymagań. */

test("GEN-11: wczytywanie pokazuje szkielet ekranu, potem aplikację", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("./?demo&delay=1500");
  const sk = page.getByRole("status").filter({ hasText: "Wczytywanie…" });
  await expect(sk).toBeAttached();
  // krótkie wczytanie nie miga: przez pierwsze dur-anim szkielet jest niewidoczny
  expect(Number(await sk.evaluate((e) => getComputedStyle(e).opacity))).toBeLessThan(0.5);
  await expect.poll(() => sk.evaluate((e) => Number(getComputedStyle(e).opacity))).toBe(1);
  await expect(sk.locator(isPhone(page) ? ".prow" : ".row")).toHaveCount(5);
  await expect(page.locator(".app")).toBeVisible({ timeout: 5000 });
  await expect(sk).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("GEN-10 regresja: zablokowany obcy skrypt nie jest awarią, a brak własnego pliku jest", async ({ page }) => {
  const add = (src: string) => page.route(/\/\?demo$/, async (route) => {
    const r = await route.fetch();
    await route.fulfill({ response: r, body: (await r.text()).replace("</body>", `<script src="${src}"></script></body>`) });
  }, { times: 1 });
  await add("https://statystyki.example.com/beacon.min.js");
  await start(page);
  await page.waitForLoadState("load");
  await expect(page.locator("#boot-error")).toHaveCount(0);
  await page.route(/brak-pliku/, (r) => r.abort());
  await add("./brak-pliku.js");
  await page.goto("./?demo");
  await expect(page.locator("#boot-error")).toContainText("brak-pliku.js");
});

test("GEN-12: treść listy najwyżej 720 px od lewej, nagłówek i tablica na całą szerokość; puste miejsce obok listy działa", async ({ page }) => {
  test.skip(isPhone(page), "tylko komputer");
  await page.setViewportSize({ width: 2200, height: 900 });
  const errors = await start(page);
  await openList(page, /^Praca/);
  const main = (await page.locator(".main").boundingBox())!;
  const head = (await page.locator(".head").boundingBox())!;
  expect(head.width).toBe(main.width - 32);
  expect(head.x).toBe(main.x + 16);
  const right = head.x + 720;
  for (const b of await page.locator(".hdr.sec").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().right))) expect(Math.abs(b - right)).toBeLessThanOrEqual(1);
  // uniesione zadanie i sekcja mają szerokość listy, upuszczenie obok listy trafia do najbliższej sekcji
  const t = (await task(page, "Strategia na 2027").boundingBox())!;
  expect(t.width).toBeLessThanOrEqual(740);
  const w = (await task(page, "Telefon do zespołu").boundingBox())!;
  await lift(page, { x: t.x + 100, y: t.y + 14 }, { x: 1700, y: w.y + 4 });
  await page.mouse.up();
  await expect(page.locator("[data-drop='sec:W toku'] .task", { hasText: "Strategia" })).toHaveCount(1);
  await page.mouse.dblclick(1700, 700);
  await expect(page.getByRole("textbox", { name: "Tytuł nowego zadania" })).toBeFocused();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Tablica" }).click();
  const full = main.width - 32; // padding 16 px po bokach
  expect((await page.locator(".head").boundingBox())!.width).toBeGreaterThan(full - 2);
  expect((await page.locator(".board").boundingBox())!.width).toBeGreaterThan(full - 2);
  // węższe okno: bez przewijania w bok
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await page.setViewportSize({ width: 760, height: 700 });
  expect(await page.locator(".main").evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test("GEN-04: klawiatura: strzałki, spacja, ? i N", async ({ page }) => {
  test.skip(isPhone(page), "klawiatura sprzętowa");
  await start(page);
  await openList(page, /^Praca/);
  await page.keyboard.press("Enter"); // z listy do pierwszego zadania (GEN-13)
  await expect(page.locator(".task.sel")).toContainText("Strategia na 2027");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".task.sel")).toContainText("Oferta dla klienta");
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Skróty klawiszowe" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("n");
  await expect(page.getByRole("textbox", { name: "Tytuł nowego zadania" })).toBeFocused();
});

test("GEN-04: skróty zamienne: / i ⌘F otwierają wyszukiwanie, ⌘Y ponawia", async ({ page }) => {
  test.skip(isPhone(page), "klawiatura sprzętowa");
  await start(page);
  await openList(page, /^Praca/);
  const search = page.getByRole("textbox", { name: "Szukaj" });
  for (const keys of ["/", "Control+f"]) {
    await page.keyboard.press(keys);
    await expect(search).toBeFocused();
    await expect(search).toHaveValue("");
    await page.keyboard.press("Escape");
    await expect(search).toHaveCount(0);
  }
  const before = await file(page, "praca.md");
  await page.locator(".task", { hasText: "Strategia na 2027" }).click();
  await page.keyboard.press("Backspace");
  await expect.poll(() => file(page, "praca.md")).not.toBe(before);
  const after = await file(page, "praca.md");
  await undo(page);
  await expect.poll(() => file(page, "praca.md")).toBe(before);
  await page.keyboard.press("Control+y");
  await expect.poll(() => file(page, "praca.md")).toBe(after);
});

test("GEN-17: ikony strony i manifestu istnieją i mają podane rozmiary", async ({ page }) => {
  await start(page);
  const icons = await page.evaluate(async () => {
    const manifest = document.querySelector<HTMLLinkElement>("link[rel=manifest]")!.href;
    const list = ((await (await fetch(manifest)).json()) as { icons: { src: string; sizes: string }[] }).icons.map((i) => ({ src: new URL(i.src, manifest).href, sizes: i.sizes }));
    for (const l of document.querySelectorAll<HTMLLinkElement>("link[rel=icon], link[rel=apple-touch-icon]")) list.push({ src: l.href, sizes: l.rel === "apple-touch-icon" ? "180x180" : l.sizes.value });
    return Promise.all(list.map(async (i) => {
      const img = new Image();
      img.src = i.src;
      await img.decode();
      return { ...i, real: `${img.naturalWidth}x${img.naturalHeight}` };
    }));
  });
  expect(icons).toHaveLength(7);
  for (const i of icons) if (i.sizes !== "any") expect(i.real, i.src).toBe(i.sizes);
});

test.describe("iPhone", () => {
  phoneOnly();

  test("GEN-06 iPhone: każdy widoczny przycisk ma obszar stuknięcia co najmniej 44 × 44 px", async ({ page }) => {
    const misses = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("button, [role=button]")]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && getComputedStyle(e).visibility !== "hidden";
          })
          .filter((e) => {
            const r = e.getBoundingClientRect();
            // obszar 44 × 44 może być przesunięty (kółko rośnie w prawo): szukamy kwadratu 44 px zawierającego przycisk
            const xs = [r.x + r.width / 2 - 21, r.x + 1].map((x) => [x, x + 42]);
            const cy = r.y + r.height / 2;
            const hit = (x: number, y: number) => { const t = document.elementFromPoint(x, y); return !!t && (t === e || e.contains(t)); };
            return !xs.some(([a, b]) => hit(a!, cy) && hit(b!, cy) && hit(a! + 21, cy - 21) && hit(a! + 21, cy + 21));
          })
          .map((e) => `${e.getAttribute("aria-label") ?? e.textContent?.trim().slice(0, 20)} ${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)}`),
      );
    expect(await misses()).toEqual([]);
    await open(page, /Dom/);
    expect(await misses()).toEqual([]);
  });

  test("GEN-03 iPhone: regresja: menu sekcji i kolor listy zamyka stuknięcie obok", async ({ page }) => {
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

  test("GEN-06 iPhone: regresja: pola tekstowe na telefonie mają co najmniej 16 px (bez powiększania w iOS)", async ({ page }) => {
    await open(page, /Praca/);
    await task(page, "Oferta").locator(".title").click();
    const sizes = await page.locator("input, textarea").evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent).map((e) => parseFloat(getComputedStyle(e).fontSize)));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
  });

  test("GEN-10 iPhone: 300 losowych gestów bez błędów i bez zawieszonych stanów (niefunkcjonalny)", async ({ page }) => {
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
      slots: document.querySelectorAll(".mark").length,
      half: [...document.querySelectorAll<HTMLElement>(".task")].filter((t) => /translateX\((?!-?88px)/.test(t.style.transform)).length,
    }));
    expect(stuck).toEqual({ dragged: 0, slots: 0, half: 0 });
  });
});

test("GEN-13: strzałki po listach, Enter i → do zadań, Esc i ← z powrotem", async ({ page }) => {
  test.skip(isPhone(page), "klawiatura sprzętowa");
  await start(page);
  await openList(page, /^Dom/);
  const active = page.locator(".side .active");
  const sel = page.locator(".task.sel");
  await page.keyboard.press("ArrowDown");
  await expect(active).toContainText("Praca");
  await expect(sel).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown"); // koniec listy – bez zawijania
  await expect(active).toContainText("Hobby");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowUp");
  await expect(active).toContainText("Inbox");
  // zadania
  await page.keyboard.press("ArrowDown");
  await task(page, "Kupić ręcznik").click();
  await page.keyboard.press("ArrowDown");
  await expect(sel).toContainText("Wymienić żarówkę");
  await expect(active).toContainText("Dom");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  await expect(active).toContainText("Praca");
  await page.keyboard.press("ArrowRight");
  await expect(sel).toContainText("Strategia");
  await page.keyboard.press("Escape");
  await page.keyboard.press("ArrowUp");
  await expect(active).toContainText("Dom");
  // kliknięty przycisk listy ma fokus przeglądarki – Enter wchodzi do zadań, zamiast klikać go drugi raz
  await openList(page, /^Praca/);
  await page.keyboard.press("Enter");
  await expect(sel).toContainText("Strategia");
  // usunięte i odhaczone zadanie nie gubi strzałek
  await page.keyboard.press("Backspace");
  await expect(sel).toContainText("Oferta");
  await page.keyboard.press("ArrowDown");
  await expect(sel).toContainText("Umowa");
  await page.keyboard.press("Escape");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown");
  await expect(active).toContainText("Ostatnio usunięte");
});

test("GEN-07: zmiana pliku z zewnątrz pojawia się w aplikacji", async ({ page }) => {
  await start(page);
  await openList(page, /^Dom/);
  await external(page, "dom.md", (await file(page, "dom.md")) + "- [ ] Dopisane w Obsidianie\n");
  await expect(task(page, "Dopisane w Obsidianie")).toBeVisible();
});

test("GEN-05: błąd zapisu: pasek i ⚠, po ponowieniu zmiana jest w pliku", async ({ page }) => {
  await start(page);
  await openList(page, /^Dom/);
  await failWrites(page, true);
  await task(page, "Posprzątać kuchnię").getByRole("button", { name: "Oznacz jako wykonane" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Nie udało się zapisać" })).toBeVisible();
  await expect(task(page, "Kupić ręcznik").locator(".warn")).toBeVisible();
  expect(await file(page, "dom.md")).toContain("- [ ] Posprzątać kuchnię");
  await failWrites(page, false);
  await page.getByRole("button", { name: /^(Spróbuj ponownie|Ponów)$/ }).first().click();
  await expect(page.locator(".saveerr")).toHaveCount(0);
  await expect(page.locator(".warn")).toHaveCount(0);
  expect(await file(page, "dom.md")).toContain("- [x] Posprzątać kuchnię");
});

test("GEN-05: dostęp testów do plików istnieje tylko w trybie ?demo", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Todo" })).toBeVisible();
  expect(await page.evaluate(() => "__demo" in window)).toBe(false);
});
