import { describe, expect, test } from "vitest";
import { all, race, replace, setup, type Action } from "./sync-helpers";

const DOM = "# Dom\n\n- [ ] Pranie\n  opis\n- [ ] Okna\n- [ ] Lampa\n\n## Ogród\n\n- [ ] Trawnik\n";
const LISTS = { "dom.md": DOM, "praca.md": "# Praca\n\n- [ ] Raport\n", "inne.md": "# Inne\n\n- [ ] Książka\n" };
const P = "- [ ] Pranie\n  opis\n";
const count = (files: Record<string, string>, t: string) => Object.values(files).join("\n").split(t).length - 1;

const dom = (from: string, to: string) => replace("dom.md", from, to);
const check = dom("- [ ] Pranie", "- [x] Pranie ✅ 2026-12-28");
const trash = dom("- [ ] Pranie", "- [-] Pranie ❌ 2026-12-28");
const title = (t: string) => dom("Pranie", t);
const moveTo = (path: string): Action => all(dom(P, ""), (f) => ({ ...f, [path]: `${f[path]}${P}` }));
const deleteList: Action = (f) => ({ ...f, "dom.md": `---\ndeleted: 2026-12-28\n---\n${f["dom.md"]!.replace(/^- \[ \] (.*)$/gm, "- [-] $1 ❌ 2026-12-28")}` });

type Files = Record<string, string>;
interface Row {
  name: string;
  a: Action;
  b: Action;
  lists?: Files;
  /** Wynik zależny od tego, która zmiana jest późniejsza: `later` to akcja a albo b. */
  check: (files: Files, later: "a" | "b", lost: { field: string; value: string }[]) => void;
}

const rows: Row[] = [
  { name: "jedno zadanie i inne w tej samej liście", a: title("Pranie białe"), b: dom("Okna", "Okna w kuchni"), check: (f) => expect(f["dom.md"]).toBe(DOM.replace("Pranie", "Pranie białe").replace("Okna", "Okna w kuchni")) },
  { name: "tytuł i odhaczenie", a: title("Pranie białe"), b: check, check: (f) => expect(f["dom.md"]).toBe(DOM.replace("- [ ] Pranie", "- [x] Pranie białe ✅ 2026-12-28")) },
  { name: "tytuł i opis", a: title("Pranie białe"), b: dom("  opis", "  opis\n  druga linia"), check: (f) => expect(f["dom.md"]).toBe(DOM.replace("Pranie\n  opis", "Pranie białe\n  opis\n  druga linia")) },
  {
    name: "tytuł i tytuł",
    a: title("Pranie A"),
    b: title("Pranie B"),
    check: (f, later, lost) => {
      expect(f["dom.md"]).toBe(DOM.replace("Pranie", later === "a" ? "Pranie A" : "Pranie B"));
      expect(lost.some((l) => l.value.includes(later === "a" ? "Pranie B" : "Pranie A"))).toBe(true);
    },
  },
  {
    name: "opis i opis, różne linie",
    lists: { "dom.md": "# Dom\n\n- [ ] Pranie\n  jeden\n  dwa\n  trzy\n" },
    a: dom("jeden", "JEDEN"),
    b: dom("trzy", "TRZY"),
    check: (f) => expect(f["dom.md"]).toBe("# Dom\n\n- [ ] Pranie\n  JEDEN\n  dwa\n  TRZY\n"),
  },
  {
    name: "opis i opis, ta sama linia",
    a: dom("  opis", "  opis A"),
    b: dom("  opis", "  opis B"),
    check: (f, later, lost) => {
      expect(f["dom.md"]).toBe(DOM.replace("  opis", later === "a" ? "  opis A" : "  opis B"));
      expect(lost.some((l) => l.field === "notes" && l.value.includes(later === "a" ? "opis B" : "opis A"))).toBe(true);
    },
  },
  { name: "przeniesienie i odhaczenie", a: moveTo("praca.md"), b: check, check: (f) => { expect(f["praca.md"]).toContain("- [x] Pranie ✅ 2026-12-28\n  opis\n"); expect(count(f, "Pranie")).toBe(1); } },
  { name: "przeniesienie do dwóch list", a: moveTo("praca.md"), b: moveTo("inne.md"), check: (f, later) => { expect(f[later === "a" ? "praca.md" : "inne.md"]).toContain(P); expect(count(f, "Pranie")).toBe(1); } },
  { name: "usunięcie i odhaczenie", a: trash, b: check, check: (f) => expect(f["dom.md"]).toBe(DOM.replace("- [ ] Pranie", "- [x] Pranie ✅ 2026-12-28")) },
  { name: "usunięcie i tytuł", a: trash, b: title("Pranie białe"), check: (f) => expect(f["dom.md"]).toBe(DOM.replace("- [ ] Pranie", "- [-] Pranie białe ❌ 2026-12-28")) },
  { name: "usunięcie i opis", a: trash, b: dom("  opis", "  nowy opis"), check: (f) => expect(f["dom.md"]).toBe(DOM.replace("- [ ] Pranie\n  opis", "- [-] Pranie ❌ 2026-12-28\n  nowy opis")) },
  {
    name: "usunięcie listy i nowe zadanie w niej",
    a: deleteList,
    b: dom("- [ ] Okna\n", "- [ ] Okna\n- [ ] Nowe\n"),
    check: (f) => {
      expect(f["dom.md"]).not.toContain("deleted:");
      expect(f["dom.md"]).toContain("- [ ] Nowe\n");
      for (const t of ["Pranie", "Okna", "Lampa", "Trawnik"]) expect(f["dom.md"]).toContain(`- [-] ${t} ❌`);
    },
  },
  { name: "usunięcie listy i odhaczenie zadania w niej", a: deleteList, b: check, check: (f) => { expect(f["dom.md"]).not.toContain("deleted:"); expect(f["dom.md"]).toContain("- [x] Pranie"); } },
  { name: "usunięcie zadania i nowe podzadanie", a: trash, b: dom("  opis\n", "  opis\n  - [ ] Pod\n"), check: (f) => expect(f["dom.md"]).toBe(DOM.replace("  opis\n", "  opis\n  - [ ] Pod\n")) },
  {
    name: "X pod Y i Y pod X",
    lists: { "dom.md": "# Dom\n\n- [ ] X\n- [ ] Y\n" },
    a: () => ({ "dom.md": "# Dom\n\n- [ ] Y\n    - [ ] X\n" }),
    b: () => ({ "dom.md": "# Dom\n\n- [ ] X\n    - [ ] Y\n" }),
    check: (f, later) => expect(f["dom.md"]).toBe(later === "a" ? "# Dom\n\n- [ ] X\n    - [ ] Y\n" : "# Dom\n\n- [ ] Y\n    - [ ] X\n"),
  },
  {
    name: "opróżnienie kosza i przywrócenie",
    lists: { "dom.md": "# Dom\n\n- [-] Pranie ❌ 2026-12-01\n- [ ] Okna\n" },
    a: dom("- [-] Pranie ❌ 2026-12-01\n", ""),
    b: dom("- [-] Pranie ❌ 2026-12-01", "- [ ] Pranie"),
    check: (f) => { expect(f["dom.md"]).toContain("- [ ] Pranie\n"); expect(count(f, "Pranie")).toBe(1); },
  },
  {
    name: "opróżnienie kosza z usuniętą listą i przywrócenie z niej zadania",
    lists: { "inbox.md": "# Inbox\n", "dom.md": "---\ndeleted: 2026-12-01\n---\n# Dom\n\n- [-] Pranie ❌ 2026-12-01\n" },
    a: ({ "dom.md": _, ...f }) => f,
    b: () => ({ "inbox.md": "# Inbox\n", "dom.md": "# Dom\n\n- [ ] Pranie\n" }),
    check: (f) => { expect(f["dom.md"]).toContain("- [ ] Pranie"); expect(f["dom.md"]).toContain("# Dom"); expect(f["dom.md"]).not.toContain("deleted"); expect(count(f, "Pranie")).toBe(1); },
  },
  { name: "nazwa sekcji i nowe zadanie w niej", a: dom("## Ogród", "## Działka"), b: dom("- [ ] Trawnik\n", "- [ ] Trawnik\n- [ ] Nowe\n"), check: (f) => expect(f["dom.md"]).toBe(DOM.replace("Ogród", "Działka") + "- [ ] Nowe\n") },
  {
    name: "usunięcie sekcji i nowe zadanie w niej",
    a: dom("\n## Ogród\n\n- [ ] Trawnik\n", "- [ ] Trawnik\n"),
    b: dom("- [ ] Trawnik\n", "- [ ] Trawnik\n- [ ] Nowe\n"),
    check: (f) => { expect(f["dom.md"]).toMatch(/## Ogród\n\n- \[ \] Nowe\n/); expect(f["dom.md"]!.indexOf("Trawnik")).toBeLessThan(f["dom.md"]!.indexOf("## Ogród")); },
  },
  {
    name: "dwie listy o tej samej nazwie",
    a: (f) => ({ ...f, "zakupy.md": "# Zakupy\n\n- [ ] Mleko\n" }),
    b: (f) => ({ ...f, "zakupy.md": "# Zakupy\n\n- [ ] Chleb\n" }),
    check: (f) => { expect([f["zakupy.md"], f["zakupy-2.md"]].sort()).toEqual(["# Zakupy\n\n- [ ] Chleb\n", "# Zakupy\n\n- [ ] Mleko\n"]); },
  },
  {
    name: "kolejność list i kolejność list",
    lists: { ...LISTS, "index.md": "- [[dom]]\n- [[praca]]\n- [[inne]]\n" },
    a: (f) => ({ ...f, "index.md": "- [[praca]]\n- [[dom]]\n- [[inne]]\n" }),
    b: (f) => ({ ...f, "index.md": "- [[inne]]\n- [[praca]]\n- [[dom]]\n" }),
    check: (f, later) => { expect(f["index.md"]!.startsWith(later === "a" ? "- [[praca]]" : "- [[inne]]")).toBe(true); expect(Object.keys(f)).toHaveLength(4); },
  },
];

describe("SYNC-06 równoczesne zmiany", () => {
  for (const r of rows)
    for (const later of ["a", "b"] as const)
      for (const order of ["first", "second"] as const)
        test(`SYNC-06 ${r.name}; późniejsza: ${later === "a" ? "pierwsza akcja" : "druga akcja"}, najpierw dociera ${order === "first" ? "wcześniejsza" : "późniejsza"}`, () => {
          const [x, y] = later === "a" ? [r.b, r.a] : [r.a, r.b];
          const { files, lost } = race(r.lists ?? LISTS, x, y, order);
          r.check(files, later, lost);
        });
});

test("SYNC-06 telefon po trzech tygodniach offline nie cofa nowszego tytułu, także przy złym zegarze", () => {
  for (const skew of [0, 15 * 365 * 86_400_000, -6 * 365 * 86_400_000]) {
    const s = setup(LISTS);
    const [phone, mac] = s.devices as [(typeof s.devices)[0], (typeof s.devices)[0]];
    phone.offset = -skew;
    phone.save(title("Stary tytuł")(phone.contents), s.now() + skew);
    s.tick(21 * 86_400_000);
    mac.save(title("Nowy tytuł")(mac.contents), s.now());
    s.tick();
    s.send(mac);
    for (const c of phone.outbox(s.now() + skew)) s.account.accept(c, s.now());
    s.pull();
    expect(phone.contents["dom.md"]).toBe(DOM.replace("Pranie", "Nowy tytuł"));
    expect(mac.contents).toEqual(phone.contents);
  }
});

test("SYNC-06 zegar z przyszłości nie wygrywa na zawsze", () => {
  const s = setup(LISTS);
  const [a, b] = s.devices as [(typeof s.devices)[0], (typeof s.devices)[0]];
  a.save(title("Z przyszłości")(a.contents), s.now() + 1e12);
  for (const c of a.queue) s.account.accept(c, s.now());
  s.tick();
  b.save(title("Teraz")(b.contents), s.now());
  s.send(b);
  expect(b.contents["dom.md"]).toContain("Teraz");
});

test("SYNC-05 spośród 50 zadań o tym samym tytule odhacza się dokładnie wskazane", () => {
  const line = "- [ ] Kupić mleko\n";
  const s = setup({ "dom.md": `# Dom\n\n${line.repeat(50)}` });
  const [a, b] = s.devices as [(typeof s.devices)[0], (typeof s.devices)[0]];
  a.save({ "dom.md": `# Dom\n\n${line.repeat(36)}- [x] Kupić mleko\n${line.repeat(13)}` }, s.now());
  b.save({ "dom.md": `# Dom\n\n${line.repeat(10)}- [ ] Inne\n${line.repeat(40)}` }, s.now());
  s.send(b);
  s.send(a);
  expect(a.contents["dom.md"]).toBe(`# Dom\n\n${line.repeat(10)}- [ ] Inne\n${line.repeat(26)}- [x] Kupić mleko\n${line.repeat(13)}`);
});

test("SYNC-31 nowa nazwa listy i pliku nie zrywa zmian z innego urządzenia", () => {
  for (const order of ["first", "second"] as const) {
    const { files } = race(LISTS, ({ "dom.md": d, ...f }) => ({ ...f, "mieszkanie.md": d!.replace("# Dom", "# Mieszkanie") }), check, order);
    expect(Object.keys(files).sort()).toEqual(["inne.md", "mieszkanie.md", "praca.md"]);
    expect(files["mieszkanie.md"]).toBe(DOM.replace("# Dom", "# Mieszkanie").replace("- [ ] Pranie", "- [x] Pranie ✅ 2026-12-28"));
  }
});

test("SYNC-16 ⌘Z cofa tylko to, czego nikt później nie zmienił", () => {
  const s = setup(LISTS);
  const [a, b] = s.devices as [(typeof s.devices)[0], (typeof s.devices)[0]];
  a.save(all(title("Pranie białe"), dom("- [ ] Pranie", "- [x] Pranie"))(a.contents), s.now());
  s.send(a);
  s.pull();
  s.tick();
  b.save(title("Tytuł z telefonu").call(null, { ...b.contents, "dom.md": b.contents["dom.md"]!.replace("Pranie białe", "Pranie") }), s.now());
  s.send(b);
  s.tick();
  // Raz przed pobraniem zmiany z telefonu, raz po nim: wynik jest ten sam.
  a.undo();
  s.send(a);
  s.pull();
  expect(a.contents["dom.md"]).toBe(DOM.replace("Pranie", "Tytuł z telefonu"));
  expect(b.contents).toEqual(a.contents);

  const t = setup(LISTS);
  const [c, d] = t.devices as [(typeof t.devices)[0], (typeof t.devices)[0]];
  c.save(title("Pranie białe")(c.contents), t.now());
  t.send(c);
  t.pull();
  d.save(dom("Pranie białe", "Tytuł z telefonu")(d.contents), t.now());
  t.send(d);
  t.pull();
  c.save(dom("Tytuł z telefonu", "Znowu ja")(c.contents), t.now());
  c.undo();
  c.undo();
  t.send(c);
  expect(c.contents["dom.md"]).toBe(DOM.replace("Pranie", "Tytuł z telefonu"));
});

test("SYNC-06 SYNC-16 cofnięte opróżnienie kosza nie wygrywa z tytułem, który czeka na wysłanie", () => {
  const s = setup({ "dom.md": "# Dom\n\n- [-] Pranie ❌ 2026-12-01\n" });
  const [a, b] = s.devices as [(typeof s.devices)[0], (typeof s.devices)[0]];
  a.save(title("Pranie białe")(a.contents), s.now());
  s.tick();
  b.save({ "dom.md": "# Dom\n\n" }, s.now());
  s.tick();
  b.undo();
  s.send(b);
  s.send(a);
  expect(a.contents["dom.md"]).toContain("- [-] Pranie białe ❌ 2026-12-01");
});

test("SYNC-06 SYNC-16 cofnięcie nie wygrywa ze zmianą innej osoby, która dotarła później", () => {
  const s = setup(LISTS);
  const [a, b] = s.devices as [(typeof s.devices)[0], (typeof s.devices)[0]];
  a.save(title("Moja wersja")(a.contents), s.now());
  s.tick();
  b.save(title("Z telefonu")(b.contents), s.now());
  s.tick();
  a.undo();
  s.send(a);
  s.send(b);
  s.pull();
  expect(a.contents["dom.md"]).toBe(DOM.replace("Pranie", "Z telefonu"));
});

test("SYNC-29 SYNC-30 po odtworzeniu z kopii starszej niż 7 dni urządzenie dalej synchronizuje", () => {
  const s = setup(LISTS);
  const [a, b] = s.devices as [(typeof s.devices)[0], (typeof s.devices)[0]];
  const copy = s.account.backup();
  a.save(title("Stara zmiana")(a.contents), s.now());
  s.send(a);
  s.tick(8 * 86_400_000);
  a.save(dom("Okna", "Okna i drzwi")(a.contents), s.now());
  s.send(a);
  s.account.restore(copy, s.now());
  s.pull();
  s.send(a);
  a.save(dom("Lampa", "Lampa w holu")(a.contents), s.now());
  s.send(a);
  s.pull();
  expect(a.queue).toHaveLength(0);
  expect(b.contents["dom.md"]).toContain("Okna i drzwi");
  expect(b.contents["dom.md"]).toContain("Lampa w holu");
  expect(b.contents).toEqual(a.contents);
});
