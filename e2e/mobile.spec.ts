import { expect, test, type Page } from "@playwright/test";

/*
 * Przegląd całej aplikacji na telefonie: każdy ekran i okno.
 * Na każdym sprawdza, że nic nie wychodzi poza ekran, przyciski na siebie nie nachodzą,
 * a pola tekstowe mają co najmniej 16 px (inaczej Safari na iPhonie powiększa stronę przy pisaniu).
 * Zrzuty ekranu trafiają do test-results/mobile/<projekt>/.
 */

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1000) <= 700;

type Problem = string;

async function audit(page: Page): Promise<Problem[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const doc = document.scrollingElement ?? document.documentElement;
    if (doc.scrollWidth > vw + 1) out.push(`strona szersza niż ekran: ${doc.scrollWidth} > ${vw}`);
    const name = (el: Element) => {
      const h = el as HTMLElement;
      const label = h.getAttribute("aria-label") || h.innerText?.trim().slice(0, 30) || (h as HTMLInputElement).placeholder || "";
      return `<${el.tagName.toLowerCase()}${h.className && typeof h.className === "string" ? "." + h.className.trim().split(/\s+/).join(".") : ""}> "${label}"`;
    };
    const visible = (el: Element) => {
      const s = getComputedStyle(el);
      if (s.visibility === "hidden" || s.display === "none" || Number(s.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    // Czy element jest przycięty przez przodka, który przewija się w poziomie (np. kolumny tablicy)?
    const inScroller = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (/(auto|scroll)/.test(s.overflowX)) return true;
        if (/(hidden|clip)/.test(s.overflowX)) {
          const r = p.getBoundingClientRect();
          if (r.left >= -1 && r.right <= vw + 1) return true; // przycięte przez kontener mieszczący się na ekranie
        }
      }
      return false;
    };
    const all = [...document.querySelectorAll("body *")].filter(visible);
    // Żaden ekran poza tablicą nie może przewijać się w bok.
    for (const el of all) {
      const st = getComputedStyle(el);
      if (/(auto|scroll)/.test(st.overflowX) && !el.matches(".board, .board *") && el.scrollWidth > el.clientWidth + 1) {
        out.push(`przewija się w bok: ${name(el)} ${el.scrollWidth} > ${el.clientWidth} (scrollLeft ${Math.round(el.scrollLeft)})`);
      }
    }
    for (const el of all) {
      if (el.closest("svg") && el.tagName.toLowerCase() !== "svg") continue;
      const r = el.getBoundingClientRect();
      if ((r.right > vw + 1 || r.left < -1) && !inScroller(el)) out.push(`poza ekranem w poziomie: ${name(el)} [${Math.round(r.left)}–${Math.round(r.right)}]`);
    }
    // Safari na iPhonie powiększa stronę przy pisaniu w polu < 16 px, chyba że maximum-scale=1.
    const vp = document.querySelector('meta[name=viewport]')?.getAttribute("content") ?? "";
    if (!/maximum-scale=1/.test(vp)) {
      for (const el of all.filter((e) => e.matches("input:not([type=checkbox]):not([type=radio]), textarea, select"))) {
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (fs < 16) out.push(`pole ${fs}px (<16): ${name(el)}`);
      }
    }
    // Nachodzące na siebie przyciski (rodzeństwo w drzewie, nie zagnieżdżone).
    const hit = all.filter((e) => e.matches("button, a[href], input, textarea, select, [role=button]"));
    const floating = (el: Element) => {
      for (let p: Element | null = el; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === "fixed") return true;
      return false;
    };
    const topLayer = (el: Element) => {
      const r = el.getBoundingClientRect();
      const cx = Math.min(Math.max(r.left + r.width / 2, 0), vw - 1);
      const cy = Math.min(Math.max(r.top + r.height / 2, 0), vh - 1);
      const t = document.elementFromPoint(cx, cy);
      return !!t && (t === el || el.contains(t) || t.contains(el));
    };
    for (let i = 0; i < hit.length; i++) {
      for (let j = i + 1; j < hit.length; j++) {
        const a = hit[i], b = hit[j];
        if (a.contains(b) || b.contains(a)) continue;
        if (!!a.closest('[role=menu]') !== !!b.closest('[role=menu]')) continue; // menu leży nad treścią
        if (floating(a) !== floating(b)) continue; // treść przewija się pod pływającym przyciskiem/paskiem, jak w iOS
        const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (w > 4 && h > 4 && ra.bottom > 0 && rb.bottom > 0 && ra.top < vh && rb.top < vh && topLayer(a) && topLayer(b)) {
          out.push(`nachodzą na siebie: ${name(a)} i ${name(b)}`);
        }
      }
    }
    return [...new Set(out)];
  });
}

let step = 0;
async function check(page: Page, label: string, problems: string[], projectName: string) {
  await page.waitForTimeout(350); // animacje okien
  step++;
  await page.screenshot({ path: `test-results/mobile/${projectName}/${String(step).padStart(2, "0")}-${label}.jpg`, type: "jpeg", quality: 60, scale: "css" });
  for (const p of await audit(page)) problems.push(`[${label}] ${p}`);
}

test("przegląd wszystkich ekranów na telefonie", async ({ page }, info) => {
  test.skip(!isPhone(page), "tylko telefon");
  test.setTimeout(120_000);
  step = 0;
  const problems: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const shot = (label: string) => check(page, label, problems, info.project.name);
  const back = async () => {
    const b = page.getByRole("button", { name: "Listy" });
    if (await b.isVisible()) await b.click();
  };
  const closeSheet = async () => {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
  };

  // Ekran powitalny tak jak w Safari (bez dostępu do folderów).
  await page.addInitScript(() => {
    delete (window as unknown as Record<string, unknown>).showDirectoryPicker;
    // Dla testu: tekst dłuższy niż ekran nie może rozepchać strony.
  });
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Todo" })).toBeVisible();
  await shot("powitanie");
  await page.getByRole("button", { name: "Wypróbuj na przykładowym vaulcie" }).click();
  await expect(page.locator(".app")).toBeVisible();
  await shot("listy");

  // Listy inteligentne są domyślnie ukryte – na potrzeby przeglądu włączamy je w Ustawieniach.
  await page.getByRole("button", { name: "Ustawienia" }).click();
  for (const n of ["Dziś", "Nadchodzące", "Kiedykolwiek", "Zrobione"]) await page.getByRole("switch", { name: n }).click();
  await page.getByRole("button", { name: "Gotowe" }).click();
  for (const name of ["Inbox", "Dziś", "Nadchodzące", "Kiedykolwiek", "Zrobione"]) {
    await page.getByRole("button", { name: new RegExp(`^${name}`) }).first().click();
    await shot(`smart-${name}`);
    await back();
  }

  // Lista z sekcjami.
  await page.getByRole("button", { name: /Praca/ }).first().click();
  await shot("lista-praca");
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  await shot("menu-listy");
  await page.getByRole("menuitem", { name: /tablic/ }).click();
  await shot("tablica");
  await page.locator(".board").evaluate((el) => (el.scrollLeft = el.scrollWidth));
  await shot("tablica-koniec");
  await page.getByRole("button", { name: "Więcej", exact: true }).click();
  await page.getByRole("menuitem", { name: "Pokaż jako listę" }).click();

  // Nowe zadanie i wybór daty.
  await page.getByRole("button", { name: "Nowe zadanie", exact: true }).click();
  await shot("nowe-zadanie");
  await page.getByRole("button", { name: /Data/ }).first().click();
  await shot("nowe-zadanie-data");
  await closeSheet();
  if (await page.locator(".sheet").isVisible()) await closeSheet();

  // Szczegóły zadania.
  await page.locator(".task").first().locator(".title, .ttl, .text").first().click({ force: true }).catch(async () => {
    await page.locator(".task").first().click();
  });
  await page.waitForTimeout(300);
  if (await page.locator(".sheet").isVisible()) {
    await shot("szczegoly");
    const date = page.locator(".sheet").getByRole("button", { name: /Data|Dziś|Jutro|Bez daty|Dodaj datę/ }).first();
    if (await date.isVisible()) {
      await date.click();
      await shot("szczegoly-data");
    }
    await closeSheet();
    if (await page.locator(".sheet").isVisible()) await closeSheet();
  } else problems.push("[szczegoly] stuknięcie w zadanie nie otwiera szczegółów");

  // Przesunięcie w lewo pokazuje Usuń.
  await expect(page.locator(".sheet")).toHaveCount(0);
  const row = page.locator(".task").first();
  const box = await row.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width - 20, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 140, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    if (!(await page.getByRole("button", { name: "Usuń", exact: true }).first().isVisible())) problems.push("[przesuniecie-w-lewo] nie pokazuje przycisku Usuń");
    await shot("przesuniecie-w-lewo");
    await page.mouse.click(5, 5);
  }

  await back();

  // Nowa lista w miejscu.
  await page.getByRole("button", { name: "Nowa lista" }).click();
  await shot("nowa-lista");
  await page.keyboard.press("Escape");

  // Wyszukiwanie.
  await page.getByRole("textbox", { name: "Szukaj" }).click();
  await page.getByRole("textbox", { name: "Szukaj zadań" }).fill("a");
  await shot("szukaj");
  await back();

  // Ustawienia.
  await page.getByRole("button", { name: "Ustawienia" }).click();
  await shot("ustawienia");
  await page.locator(".sheet, .dialog").last().evaluate((el) => (el.scrollTop = el.scrollHeight));
  await shot("ustawienia-dol");
  await closeSheet();

  // Szybkie dodawanie do Inboxu z ekranu list.
  await page.getByRole("button", { name: "Nowe zadanie w Inbox" }).click();
  await shot("szybkie-dodawanie");
  await closeSheet();

  expect(errors, "błędy JavaScript").toEqual([]);
  expect(problems, problems.join("\n")).toEqual([]);
});
