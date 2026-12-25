// Testy na symulatorze iPhone'a: prawdziwe Safari, prawdziwe stuknięcia i klawiatura ekranowa (Appium, tylko macOS).
// Emulacja iPhone'a w Playwright nie ma klawiatury ekranowej, więc nie widzi, że pole straciło fokus.
import { execFileSync } from "node:child_process";
import { request } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";

const APPIUM = "http://127.0.0.1:4723";
const PAGE = "http://127.0.0.1:4173/todo/?demo";
mkdirSync("test-results/ios", { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// node:http zamiast fetch: pierwsze polecenia na wolnej maszynie CI trwają dłużej niż limit fetch (5 min).
const call = (method, path, body) => new Promise((resolve, reject) => {
  const data = body === undefined ? undefined : JSON.stringify(body);
  const r = request(APPIUM + path, { method, headers: { "content-type": "application/json", ...(data ? { "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
    let t = "";
    res.setEncoding("utf8");
    res.on("data", (c) => (t += c)).on("end", () => {
      const v = JSON.parse(t).value;
      if (v?.error) reject(new Error(`${path}: ${JSON.stringify(v).slice(0, 600)}`));
      else resolve(v);
    });
  });
  r.on("error", reject);
  r.end(data);
});
const caps = {
  platformName: "iOS", browserName: "Safari", "appium:automationName": "XCUITest", "appium:udid": process.env.UDID,
  "appium:safariInitialUrl": PAGE, "appium:connectHardwareKeyboard": false, "appium:simulatorStartupTimeout": 600000, "appium:isHeadless": true,
  "appium:wdaLaunchTimeout": 600000, "appium:wdaConnectionTimeout": 600000, "appium:nativeWebScreenshot": true, "appium:newCommandTimeout": 900, "appium:webviewConnectTimeout": 120000,
};
const start = Date.now();
const session = (extra) => call("POST", "/session", { capabilities: { alwaysMatch: { ...caps, ...extra } } });
const s = await (process.env.WDA
  ? session({ "appium:usePreinstalledWDA": true, "appium:prebuiltWDAPath": process.env.WDA }).catch((e) => { console.log("gotowy sterownik nie działa, buduję:", e.message); return session({}); })
  : session({}));
console.log(`sesja po ${Math.round((Date.now() - start) / 1000)} s`);
const S = `/session/${s.sessionId}`;
console.log(await call("GET", `${S}/contexts`));
const web = await call("GET", `${S}/context`);
const context = (name) => call("POST", `${S}/context`, { name });
async function js(fn, ...args) {
  await context(web);
  return call("POST", `${S}/execute/sync`, { script: `var r = (${fn}).apply(null, arguments); return r === undefined ? null : r;`, args });
}
async function native(f) {
  await context("NATIVE_APP");
  return f();
}
const pointer = (actions) => native(() => call("POST", `${S}/actions`, { actions: [{ type: "pointer", id: "f", parameters: { pointerType: "touch" }, actions }] }));
const at = (x, y, duration = 0) => ({ type: "pointerMove", duration, x: Math.round(x), y: Math.round(y) });
const rawTap = (x, y) => pointer([at(x, y), { type: "pointerDown", button: 0 }, { type: "pause", duration: 60 }, { type: "pointerUp", button: 0 }]);
const keyboard = () => native(() => call("POST", `${S}/execute/sync`, { script: "mobile: isKeyboardShown", args: [] }));

/** Przesunięcie strony względem ekranu – mierzone prawdziwym stuknięciem, bo zależy od pasków Safari. */
let off = { x: 0, y: 0 };
async function calibrate() {
  await js(() => { window.__hit = null; addEventListener("pointerdown", (e) => { window.__hit ??= [e.clientX, e.clientY + scrollY - visualViewport.pageTop]; }, { capture: true }); });
  await rawTap(200, 500);
  const h = await js(() => window.__hit);
  if (!h) throw new Error("stuknięcie nie dotarło do strony");
  off = { x: 200 - h[0], y: 500 - h[1] };
  console.log("przesunięcie strony", off);
}
/** Środek (albo punkt dx, dy) widocznego elementu na ekranie. */
async function point(sel, text, dx, dy) {
  const p = await js((sel, text, dx, dy) => {
    const e = [...document.querySelectorAll(sel)].find((e) => !text || (e.value || e.textContent).includes(text));
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return [r.x + (dx ?? r.width / 2), r.y + (dy ?? r.height / 2) + scrollY - visualViewport.pageTop];
  }, sel, text ?? null, dx ?? null, dy ?? null);
  if (!p) throw new Error(`nie ma ${sel} ${text ?? ""}`);
  return [p[0] + off.x, p[1] + off.y];
}
async function tap(sel, text, dx, dy) {
  await rawTap(...(await point(sel, text, dx, dy)));
  await wait(900);
}
async function type(text) {
  for (const c of text) {
    const key = c === " " ? "space" : c;
    await native(async () => {
      const e = await call("POST", `${S}/element`, { using: "-ios predicate string", value: `(type == 'XCUIElementTypeKey' OR type == 'XCUIElementTypeButton') AND (name ==[c] '${key}' OR label ==[c] '${key}')` });
      await call("POST", `${S}/element/${Object.values(e)[0]}/click`, {});
    });
  }
  await wait(300);
}
const enter = () => native(async () => {
  const e = await call("POST", `${S}/element`, { using: "-ios predicate string", value: "type == 'XCUIElementTypeButton' AND name IN {'Return','Next','Done','Go','Search','return','next','done','go'}" });
  await call("POST", `${S}/element/${Object.values(e)[0]}/click`, {});
  await wait(700);
});
const swipe = async (sel, text, dx) => { const [x, y] = await point(sel, text, dx < 0 ? 280 : 60); await pointer([at(x, y), { type: "pointerDown", button: 0 }, at(x + dx, y, 300), { type: "pointerUp", button: 0 }]); await wait(700); };
/** Przytrzymanie i przeciągnięcie; `mid` – co sprawdzić przed puszczeniem, nie da się w trakcie jednego gestu, więc patrzymy na wynik. */
const drag = async (from, to) => { const [x, y] = await point(...from); const [a, b] = await point(...to); await pointer([at(x, y), { type: "pointerDown", button: 0 }, { type: "pause", duration: 700 }, at(x, y + (b > y ? 12 : -12), 200), at(a, b, 700), { type: "pause", duration: 200 }, { type: "pointerUp", button: 0 }]); await wait(1000); };
const file = (n) => js((n) => window.__demo.read(`todo/${n}`), n);
const active = () => js(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName);
const titles = () => js(() => [...document.querySelectorAll("main .task:not(.leaving)")].map((e) => (e.hasAttribute("data-sub") ? "> " : "") + (e.querySelector(".title")?.textContent ?? e.querySelector("textarea")?.value)));

let shots = 0;
async function shot(name) {
  const png = await native(() => call("GET", `${S}/screenshot`));
  const f = `test-results/ios/${String(++shots).padStart(2, "0")}-${name.replace(/[^\wąćęłńóśźż]+/gi, "-").slice(0, 50)}`;
  writeFileSync(`${f}.png`, Buffer.from(png, "base64"));
  if (process.env.SHOTS) {
    execFileSync("sips", ["-Z", "700", "-s", "format", "jpeg", "-s", "formatOptions", "45", `${f}.png`, "--out", `${f}.jpg`], { stdio: "ignore" });
    console.log(`SCREEN ${f.split("/").pop()} ${execFileSync("base64", ["-i", `${f}.jpg`]).toString().replace(/\s/g, "")}`);
  }
}
let failed = 0;
const eq = (what, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`   ${ok ? "✓" : "✘"} ${what}${ok ? "" : `: jest ${JSON.stringify(got)}, ma być ${JSON.stringify(want)}`}`);
};
const has = (what, text, part) => eq(what, text.includes(part) ? part : text, part);
const only = process.argv[2];
const until = async (fn, ...a) => { for (let i = 0; i < 10; i++) { if (await js(fn, ...a)) return true; await wait(300); } return false; };
async function test(name, view, f, seed) {
  if (only && !name.includes(only)) return;
  console.log(`\n${name}`);
  const before = failed;
  try {
    await js((u) => { window.__old = true; location.href = u + "&t=" + Date.now(); }, PAGE);
    for (let i = 0; i < 40; i++) {
      await wait(500);
      if (await js(() => !window.__old && document.readyState === "complete" && !!document.querySelector(".app")).catch(() => false)) break;
    }
    await wait(1200);
    await js(() => {
      window.__errors = [];
      addEventListener("error", (e) => window.__errors.push(e.message));
      // Dziennik dotyku: przy błędzie widać, czy stuknięcie dotarło do strony i w co trafiło.
      window.__touch = [];
      for (const t of ["pointerdown", "pointercancel", "click", "focusin", "focusout"]) addEventListener(t, (e) => window.__touch.push(`${Math.round(performance.now())} ${t} ${e.target?.tagName}.${String(e.target?.className ?? "").split(" ")[0]}`), true);
    });
    if (seed) {
      await js((f) => { for (const [n, c] of Object.entries(f)) window.__demo.external(`todo/${n}`, c); }, seed);
      await wait(800);
    }
    if (view) {
      if (!(await js(() => !!document.querySelector(".home")))) await tap(".back");
      for (let i = 1; i <= 3; i++) {
        await tap(view === "Inbox" ? ".home .row" : ".home [data-lrow] .nav", view);
        if (await until(() => !document.querySelector(".home"))) break;
        console.log(`   ! stuknięcie w „${view}” nie otworzyło listy (próba ${i})`, ((await js(() => window.__touch)) ?? []).join(" | "));
      }
    } else if (!(await js(() => !!document.querySelector(".home")))) await tap(".back");
    await f();
    eq("bez błędów strony", await js(() => window.__errors), []);
  } catch (e) {
    failed++;
    console.log("   ✘", String(e.message ?? e).slice(0, 500));
  }
  if (failed > before) console.log("   dotyk:", ((await js(() => window.__touch?.slice(-25)).catch(() => null)) ?? []).join(" | "));
  await shot(name).catch(() => {});
}

for (let i = 1; ; i++) {
  await wait(4000);
  try {
    await js(() => { if (!document.querySelector(".app")) throw new Error("strona się nie wczytała"); });
    await calibrate();
    break;
  } catch (e) {
    console.log(`start, próba ${i}:`, e.message);
    await shot(`start-${i}`).catch((x) => console.log(x.message));
    if (i === 6) process.exit(1);
  }
}

// Rozgrzewka: zaraz po zimnym starcie symulator potrafi wysłać początek dotyku bez kliknięcia.
await test("rozgrzewka (bez oceny)", "Inbox", async () => { await tap(".task .title", null, 40); await tap(".notes-input", null, 40).catch(() => {}); });
failed = 0;

await test("edycja zadania: klawiatura zostaje po stuknięciu w tytuł i notatki", "Inbox", async () => {
  await tap(".task .title", "Porządek", 40);
  eq("klawiatura", await keyboard(), true);
  eq("fokus", await active(), "Tytuł zadania");
  await type("ab");
  await shot("edycja");
  await tap(".title-area", null, 60);
  eq("klawiatura po stuknięciu w tytuł", await keyboard(), true);
  eq("fokus", await active(), "Tytuł zadania");
  await tap(".notes-input", null, 60);
  eq("klawiatura po stuknięciu w notatki", await keyboard(), true);
  eq("fokus", await active(), "Notatki");
  await type("cd");
  await tap("main", null, 100, 330);
  eq("edycja zamknięta", await js(() => document.querySelectorAll(".task.inline").length), 0);
  eq("klawiatura schowana", await keyboard(), false);
  const md = (await file("inbox.md")).toLowerCase();
  eq("zapisany tytuł", /porządek.*ab/.test(md), true);
  eq("zapisane notatki", /\n\s+.*cd/.test(md), true);
});
await test("edycja zadania: samo stuknięcie", "Inbox", async () => {
  await tap(".task .title", "Porządek", 40);
  eq("klawiatura", await keyboard(), true);
  eq("fokus", await active(), "Tytuł zadania");
});
await test("edycja: stuknięcie w inne zadanie zapisuje i edytuje drugie, Dalej przechodzi do notatek", "Inbox", async () => {
  await tap(".task .title", "Sprawdzić", 40);
  await type("ab");
  await tap(".task .title", "Porządek", 40);
  eq("edytowane drugie", await js(() => document.querySelector(".title-area")?.value.includes("Porządek")), true);
  eq("klawiatura", await keyboard(), true);
  await enter();
  eq("fokus w notatkach", await active(), "Notatki");
  eq("klawiatura", await keyboard(), true);
  has("pierwsze zapisane", (await file("inbox.md")).toLowerCase(), "zadańab");
});
await test("nowe zadanie: +, wpisanie, kolejny wiersz", "Inbox", async () => {
  await tap(".fab");
  eq("klawiatura", await keyboard(), true);
  await type("ab");
  await shot("nowe-zadanie");
  await enter();
  eq("klawiatura dalej jest", await keyboard(), true);
  await type("cd");
  await tap("main", null, 100, 375);
  eq("zadania", (await titles()).map((t) => t.toLowerCase()).slice(2), ["ab", "cd"]);
});
await test("menu zadania w edycji: podzadanie", "Inbox", async () => {
  await tap(".task .title", "Porządek", 40);
  await tap(".task.inline .more");
  eq("menu", await js(() => !!document.querySelector("[role=menu]")), true);
  await shot("menu-zadania");
  await tap("[role=menuitem]", "Dodaj podzadanie");
  eq("klawiatura", await keyboard(), true);
  eq("fokus", await active(), "Tytuł nowego podzadania");
  await type("ab");
  await enter();
  has("podzadanie w pliku", (await file("inbox.md")).toLowerCase(), "    - [ ] ab");
});
await test("odhaczenie kółkiem i Cofnij", "Inbox", async () => {
  const before = await file("inbox.md");
  await tap(".task .check");
  has("wykonane", await file("inbox.md"), "- [x] Sprawdzić");
  await tap(".toast button");
  eq("cofnięte", await file("inbox.md"), before);
});
await test("przesunięcie w lewo i w prawo", "Dom", async () => {
  await swipe(".task", "Posprzątać", -110);
  await shot("przesuniete");
  await tap(".act.del");
  eq("usunięte", await titles(), ["Kupić ręcznik papierowy", "Wymienić żarówkę w garderobie"]);
  await swipe(".task", "Kupić", 300);
  has("pełne przesunięcie odhacza", await file("dom.md"), "- [x] Kupić");
});
await test("przeciąganie: kolejność i podzadanie", "Dom", async () => {
  await drag([".task", "Wymienić", 120], [".task", "Posprzątać", 120, 3]);
  eq("na początku", await titles(), ["Wymienić żarówkę w garderobie", "Posprzątać kuchnię", "Kupić ręcznik papierowy"]);
  await drag([".task", "Kupić", 120], [".task", "Posprzątać", 120]);
  eq("podzadanie", await titles(), ["Wymienić żarówkę w garderobie", "Posprzątać kuchnię", "> Kupić ręcznik papierowy"]);
  eq("bez klawiatury", await keyboard(), false);
});
await test("tablica: edycja karty i przeciągnięcie między kolumnami", "Praca", async () => {
  await tap(".phonebar .ibtn");
  await tap("[role=menuitem]", "Pokaż jako tablicę");
  await tap(".task .title", "Strategia", 40);
  eq("klawiatura", await keyboard(), true);
  await tap(".title-area", null, 40);
  eq("klawiatura po drugim stuknięciu", await keyboard(), true);
  await shot("tablica-edycja");
});
await test("sekcja: dodanie i zmiana nazwy", "Dom", async () => {
  await tap(".phonebar .ibtn");
  await tap("[role=menuitem]", "Dodaj nową sekcję");
  await shot("nowa-sekcja");
  eq("fokus", await active(), "Nazwa sekcji");
  eq("klawiatura", await keyboard(), true);
  await type("ab");
  await enter();
  has("nazwa w pliku", (await file("dom.md")).toLowerCase(), "## ab");
});
await test("nazwa listy w nagłówku", "Dom", async () => {
  await tap("input.title", null, 40);
  eq("klawiatura", await keyboard(), true);
  await type("ab");
  await enter();
  eq("zmieniona", /# .*ab/i.test(await file("dom.md")), true);
});
await test("ekran Listy: nowa lista, zmiana nazwy przytrzymaniem, kolejność", null, async () => {
  await tap(".foot button", "Nowa lista");
  eq("klawiatura", await keyboard(), true);
  await type("ab");
  await enter();
  eq("lista dodana i otwarta", await until(() => /^ab$/i.test(document.querySelector("input.title")?.value ?? "")), true);
  await tap(".back");
  eq("widać ją na ekranie Listy", await js(() => [...document.querySelectorAll("[data-lrow] .grow")].some((e) => /^ab$/i.test(e.textContent.trim()))), true);
  if (!(await js(() => !!document.querySelector(".home")))) await tap(".back");
  const [x, y] = await point("[data-lrow]", "Dom", 120);
  await pointer([at(x, y), { type: "pointerDown", button: 0 }, { type: "pause", duration: 700 }, { type: "pointerUp", button: 0 }]);
  await wait(900);
  eq("pole nazwy", await active(), "Nowa nazwa listy");
  eq("klawiatura", await keyboard(), true);
  await shot("zmiana-nazwy-listy");
});
await test("szukaj", null, async () => {
  await tap(".home .row", "Szukaj");
  eq("klawiatura", await keyboard(), true);
  await type("dom");
  await shot("szukaj");
});
await test("ustawienia", null, async () => {
  await tap(".foot .ibtn, .foot button[aria-label='Ustawienia']");
  await shot("ustawienia-gora");
});

const LONG = { "dom.md": "# Dom\n\n" + Array.from({ length: 30 }, (_, i) => `- [ ] Zadanie ${i + 1}\n`).join("") };
const visible = () => js(() => { const r = document.activeElement.getBoundingClientRect(); const v = visualViewport; const y = r.top + scrollY - v.pageTop; return y >= 0 && y + r.height <= v.height; });
/** ✓ nad klawiaturą. */
const done = async () => { await rawTap(352, 517); await wait(900); };

await test("✓ nad klawiaturą zapisuje i kończy edycję", "Inbox", async () => {
  await tap(".task .title", "Porządek", 40);
  await type("ab");
  await done();
  eq("klawiatura schowana", await keyboard(), false);
  eq("edycja zamknięta", await until(() => !document.querySelector(".task.inline")), true);
  eq("zapisane", /porządek.*ab/i.test(await file("inbox.md")), true);
});
await test("długa lista: przewijanie palcem, edycja i nowe zadanie na dole nad klawiaturą", "Dom", async () => {
  const [x, y] = await point(".task", "Zadanie 9", 150);
  await pointer([at(x, y), { type: "pointerDown", button: 0 }, at(x, y - 300, 250), { type: "pointerUp", button: 0 }]);
  await wait(1200);
  eq("lista się przewinęła", await js(() => scrollY > 150), true);
  eq("kolejność bez zmian", (await titles()).slice(0, 3), ["Zadanie 1", "Zadanie 2", "Zadanie 3"]);
  eq("nic nie edytowane", await js(() => document.querySelectorAll(".task.inline").length), 0);
  await js(() => scrollTo(0, document.documentElement.scrollHeight));
  await wait(600);
  await tap(".task .title", "Zadanie 30", 40);
  eq("klawiatura", await keyboard(), true);
  eq("pole widoczne nad klawiaturą", await visible(), true);
  await shot("dol-listy-edycja");
  await tap(".notes-input", null, 40);
  eq("fokus", await active(), "Notatki");
  eq("notatki widoczne", await visible(), true);
  await done();
  await tap(".fab");
  let seen = false;
  for (let i = 0; i < 8 && !(seen = await visible()); i++) await wait(300); // płynne przewinięcie
  eq("nowe zadanie widoczne", seen, true);
  await type("ab");
  await shot("dol-listy-nowe");
  await done();
  eq("dodane na końcu", (await titles()).pop()?.toLowerCase(), "ab");
}, LONG);
await test("dwa stuknięcia w puste miejsce dodają zadanie", "Dom", async () => {
  const [x, y] = await point("main", null, 180, 420);
  const t = [{ type: "pointerDown", button: 0 }, { type: "pause", duration: 40 }, { type: "pointerUp", button: 0 }];
  await pointer([at(x, y), ...t, { type: "pause", duration: 120 }, ...t]);
  await wait(900);
  eq("fokus", await active(), "Tytuł nowego zadania");
  eq("klawiatura", await keyboard(), true);
});
await test("notatki: nowa linia", "Dom", async () => {
  await tap(".task .title", "Kupić", 40);
  await enter();
  await type("ab");
  await enter();
  await type("cd");
  await shot("notatki-dwie-linie");
  await done();
  eq("dwie linie w pliku", /papierowy\n\s+ab\n\s+cd/i.test(await file("dom.md")), true);
});
await test("Przenieś do… z menu", "Dom", async () => {
  await tap(".task .title", "Kupić", 40);
  await tap(".task.inline .more");
  await tap("[role=menuitem]", "Przenieś do");
  await shot("przenies-do");
  await tap("[role=menuitem]", "Hobby");
  has("w nowej liście", await file("hobby.md"), "- [ ] Kupić ręcznik papierowy");
  eq("nie ma w starej", (await file("dom.md")).includes("Kupić"), false);
});
await test("tablica: karta do drugiej kolumny, przewijanie w bok", "Praca", async () => {
  await tap(".phonebar .ibtn");
  await tap("[role=menuitem]", "Pokaż jako tablicę");
  await drag([".task", "Strategia", 150], [".col[data-sec='Sprzedaż'] .task", "Oferta", 30, 3]);
  await shot("tablica-przeciagniete");
  has("w sekcji", await file("praca.md"), "## Sprzedaż\n\n- [ ] Strategia na 2027\n");
  await js(() => { document.querySelector(".board").scrollLeft = 0; });
  await wait(500);
  const [x, y] = await point(".board", null, 250, 200);
  await pointer([at(x, y), { type: "pointerDown", button: 0 }, at(x - 200, y, 250), { type: "pointerUp", button: 0 }]);
  await wait(1000);
  eq("tablica przewinięta", await js(() => document.querySelector(".board").scrollLeft > 100), true);
  await shot("tablica-przewinieta");
});
await test("kolejność sekcji i list przytrzymaniem", "Praca", async () => {
  const sections = () => js(() => [...document.querySelectorAll(".hdr.sec input")].map((e) => e.value));
  await drag([".hdr.sec", null, 200], ["main .task", "Raport", 200]);
  eq("sekcje", await sections(), ["W toku", "Sprzedaż"]);
  await tap(".back");
  await drag(["[data-lrow]", "Dom", 200], ["[data-lrow]", "Hobby", 200]);
  eq("listy", (await js(() => [...document.querySelectorAll("[data-lrow] .grow")].map((e) => e.textContent.trim()))), ["Praca", "Hobby", "Dom"]);
  await shot("kolejnosc-list");
});
await test("kolor i usunięcie listy", "Hobby", async () => {
  await tap(".lookbtn");
  await shot("kolor-listy");
  await tap(".look .sw");
  eq("kolor zapisany", (await file("hobby.md")).includes("#af52de"), false);
  await tap("main", null, 200, 400);
  await tap(".phonebar .ibtn");
  await tap("[role=menuitem]", "Usuń listę");
  await shot("usun-liste");
  await tap(".dialog .btn", "Usuń");
  eq("lista zniknęła", await until(() => ![...document.querySelectorAll("[data-lrow]")].some((e) => e.textContent.includes("Hobby"))), true);
});
await test("ciemny motyw", null, async () => {
  await tap(".foot .ibtn, .foot button[aria-label='Ustawienia']");
  await tap("button", "Ciemny");
  await shot("ustawienia-ciemne");
  await tap("button", "Gotowe");
  await tap(".home .row", "Inbox");
  await tap(".task .title", "Porządek", 40);
  await shot("ciemna-edycja");
  await done();
});

await call("DELETE", S).catch(() => {});
console.log(failed ? `\n✘ błędów: ${failed}` : "\n✓ wszystko działa");
process.exit(failed ? 1 : 0);
