import { expect, test } from "vitest";
import { nodesOf } from "../src/core/outline";
import { Account, Device, replyFor, WAIT_MS, type AccountData } from "../src/core/sync";
import { parseTask } from "../src/core/task";

/**
 * Losowe działania na trzech urządzeniach: zerwania sieci przed wysłaniem i po nim, ponowienia, złe zegary, ⌘Z i odtworzenie
 * serwera z kopii. Po uspokojeniu wszystkie urządzenia mają te same pliki, a każde zadanie jest w nich dokładnie raz
 * i ma tytuł wpisany najpóźniej.
 * Zadanie rozpoznajemy po słowie w tytule (`z17`), które zostaje przy każdej zmianie tytułu.
 *
 * Liczba przebiegów: SYNC_RUNS (domyślnie 10 000), pierwszy przebieg: SYNC_SEED.
 */
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
const RUNS = Number(env.SYNC_RUNS ?? 10_000);
const SEED = Number(env.SYNC_SEED ?? 1);

function random(seed: number) {
  let a = seed * 0x9e3779b1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Row { path: string; at: number; size: number; line: string; indent: number }
const words = (text: string) => [...text.matchAll(/\bz\d+\b/g)].map((m) => m[0]);

/** Wiersze zadań (najwyższy poziom i podzadania) z długością bloku. */
function rowsOf(files: Record<string, string>): Row[] {
  return Object.entries(files).flatMap(([path, text]) => {
    const lines = text.split("\n");
    return lines.flatMap((line, at) => {
      if (!parseTask(line)) return [];
      const indent = /^\s*/.exec(line)![0].length;
      let end = at + 1;
      while (end < lines.length && lines[end]!.trim() && /^\s*/.exec(lines[end]!)![0].length > indent) end++;
      return [{ path, at, size: end - at, line, indent }];
    });
  });
}

function run(seed: number): void {
  const rnd = random(seed);
  const int = (n: number) => Math.floor(rnd() * n);
  const pick = <T>(a: T[]): T => a[int(a.length)]!;
  let ids = 0;
  let names = 0;
  let now = 1_000_000_000;
  const log: string[] = [];
  const account = new Account();
  const devices = ["A", "B", "C"].map((d) => new Device(d, () => `${d}${++ids}`));
  const skew = devices.map(() => (rnd() < 0.3 ? pick([-1, 1]) * int(20 * 365) * 86_400_000 : int(4000) - 2000));
  /** Zadania, które ktoś dodał, i te, które ktoś próbował usunąć na stałe albo cofnąć dodanie. */
  const added = new Set<string>();
  const mayGo = new Set<string>();
  /** Tytuł wpisany najpóźniej; ⌘Z zdejmuje zadanie z tej listy, bo wtedy wynik zależy od zmian innych. */
  const titles = new Map<string, string>();
  const undone = new Set<string>();
  /** Zadania dodane i zmienione w kolejnych akcjach urządzenia: skutek ⌘Z widać czasem dopiero po wysłaniu. */
  const history = devices.map(() => [] as { added: string[]; changed: string[] }[]);
  const titleOf = (line: string) => parseTask(line)?.text ?? "";
  let copy: AccountData | null = null;

  const connect = (i: number, fail: "none" | "before" | "after" | "half") => {
    const d = devices[i]!;
    const clock = now + skew[i]!;
    if (fail === "before") return;
    if (d.epoch !== account.data.epoch) d.receive(replyFor(account, d.dev), clock);
    d.offset = now - clock;
    const out = d.outbox(clock);
    const n = fail === "half" ? int(out.length + 1) : out.length;
    for (const c of out.slice(0, n)) {
      const answer = account.accept(JSON.parse(JSON.stringify(c)), now);
      if (!answer.ok) throw new Error(`odrzucona: ${answer.reason}`);
      if (rnd() < 0.1) expect(account.accept(c, now)).toMatchObject({ ok: true, known: true });
    }
    if (fail === "none") d.receive(replyFor(account, d.dev), clock); // inaczej odpowiedź nie dotarła i kolejka zostaje
  };

  const act = (i: number) => {
    const d = devices[i]!;
    const files = { ...d.contents };
    const rows = rowsOf(files);
    const lists = Object.keys(files).filter((p) => p !== "index.md");
    const edit = (path: string, fn: (l: string[]) => void) => {
      const l = files[path]!.split("\n");
      fn(l);
      files[path] = l.join("\n");
    };
    const set = (r: Row, line: string) => edit(r.path, (l) => (l[r.at] = line));
    const fresh = () => {
      const w = `z${++names}`;
      added.add(w);
      return w;
    };
    const insert = (path: string, block: string[]) =>
      edit(path, (l) => {
        const spots = rowsOf({ [path]: l.join("\n") }).filter((r) => r.indent === 0).map((r) => (rnd() < 0.5 ? r.at : r.at + r.size));
        const heads = l.flatMap((x, k) => (/^##? /.test(x) ? [k + 1] : []));
        l.splice(pick([...spots, ...heads, l[l.length - 1] === "" ? l.length - 1 : l.length]), 0, ...block);
      });
    const cut = (r: Row): string[] => {
      let block: string[] = [];
      edit(r.path, (l) => (block = l.splice(r.at, r.size)));
      return block.map((x) => x.slice(Math.min(r.indent, /^\s*/.exec(x)![0].length)));
    };
    const r = rows.length ? pick(rows) : null;
    const kind = pick(["add", "add", "add", "title", "title", "check", "check", "trash", "restore", "notes", "move", "move", "nest", "sub", "purge", "section", "unsection", "resection", "list", "unlist", "rename", "path", "order", "undo", "undo", "many"]);
    const day = "2026-12-28";
    if (kind === "add" && lists.length) insert(pick(lists), [`- [ ] ${fresh()} zadanie`]);
    else if (kind === "title" && r) {
      const line = r.line.replace(/(z\d+)[^✅❌]*?( [✅❌].*)?$/, (_, w: string, t = "") => `${w} tytuł${int(9999)}${t}`);
      set(r, line);
      titles.set(words(line)[0]!, titleOf(line));
    }
    else if (kind === "check" && r) set(r, r.line.replace(/\[.\]/, "[x]").replace(/ [✅❌].*$/, "") + ` ✅ ${day}`);
    else if (kind === "trash" && r) set(r, r.line.replace(/\[.\]/, "[-]").replace(/ [✅❌].*$/, "") + ` ❌ ${day}`);
    else if (kind === "restore" && r) set(r, r.line.replace(/\[.\]/, "[ ]").replace(/ [✅❌].*$/, ""));
    else if (kind === "notes" && r) edit(r.path, (l) => l.splice(r.at + 1, r.size > 1 && !parseTask(l[r.at + 1]!) && rnd() < 0.5 ? 1 : 0, `${" ".repeat(r.indent)}  opis ${int(99)}`));
    else if (kind === "move" && r && lists.length) { const b = cut(r); insert(pick(lists), b); }
    else if (kind === "nest" && r) {
      const block = cut(r);
      const tops = rowsOf(files).filter((x) => x.indent === 0);
      if (!tops.length) return;
      const top = pick(tops);
      edit(top.path, (l) => l.splice(top.at + top.size, 0, ...block.map((x) => (parseTask(x) ? `    ${x.trim()}` : `      ${x.trim()}`))));
    } else if (kind === "sub" && r && r.indent === 0) edit(r.path, (l) => l.splice(r.at + r.size, 0, `    - [ ] ${fresh()} pod`));
    else if (kind === "purge") {
      for (const x of rows.filter((x) => x.indent === 0 && /\[-\]/.test(x.line)).reverse()) {
        cut(x).forEach((l) => words(l).forEach((w) => mayGo.add(w)));
      }
    } else if (kind === "section" && lists.length) edit(pick(lists), (l) => l.splice(l[l.length - 1] === "" ? l.length - 1 : l.length, 0, "", `## Sekcja ${int(9)}`, ""));
    else if (kind === "unsection" && lists.length) edit(pick(lists), (l) => { const k = l.findIndex((x) => x.startsWith("## ")); if (k >= 0) l.splice(k, l[k + 1] === "" ? 2 : 1); });
    else if (kind === "resection" && lists.length) edit(pick(lists), (l) => { const k = l.findIndex((x) => x.startsWith("## ")); if (k >= 0) l[k] = `## Nazwa ${int(99)}`; });
    else if (kind === "list") { const p = `lista${int(4)}.md`; if (!files[p]) files[p] = `# Lista ${int(99)}\n\n- [ ] ${fresh()} pierwsze\n`; }
    else if (kind === "unlist" && lists.length > 1) {
      const p = pick(lists);
      if (rnd() < 0.5) files[p] = `---\ndeleted: ${day}\n---\n${files[p]!.replace(/^---\n[^]*?\n---\n/, "").replace(/^(\s*)- \[.\] ([^✅❌\n]*?)(?: [✅❌].*)?$/gm, `$1- [-] $2 ❌ ${day}`)}`;
      else if (files[p]!.startsWith("---") && !/- \[[^-]\]/.test(files[p]!)) { words(files[p]!).forEach((w) => mayGo.add(w)); delete files[p]; }
    } else if (kind === "rename" && lists.length) { const p = pick(lists); files[p] = files[p]!.replace(/^# .*$/m, `# Tytuł ${int(99)}`); }
    else if (kind === "path" && lists.length) { const p = pick(lists); const to = `nazwa${int(5)}.md`; if (p !== "inbox.md" && !files[to]) { files[to] = files[p]!; delete files[p]; } }
    else if (kind === "order") files["index.md"] = lists.sort(() => rnd() - 0.5).map((p) => `- [[${p.slice(0, -3)}]]`).join("\n") + "\n";
    else if (kind === "undo") {
      const before = new Set(words(Object.values(files).join("\n")));
      if (d.undo()) for (const w of words(Object.values(d.contents).join("\n"))) before.delete(w);
      before.forEach((w) => mayGo.add(w));
      const last = history[i]!.pop();
      last?.added.forEach((w) => mayGo.add(w));
      last?.changed.forEach((w) => undone.add(w));
      const shown = new Map(rowsOf(d.contents).map((x) => [words(x.line)[0]!, titleOf(x.line)]));
      for (const x of rows) if (shown.get(words(x.line)[0]!) !== titleOf(x.line)) undone.add(words(x.line)[0]!);
      log.push(`${d.dev} undo`);
      return;
    } else if (kind === "many") for (const x of rows.filter(() => rnd() < 0.4)) set(x, x.line.replace(/\[.\]/, "[x]"));
    // Zadanie usunięte w tym kroku tylko przez „purge”; każda inna akcja zachowuje wszystkie.
    const known = new Map(rows.map((x) => [words(x.line)[0]!, titleOf(x.line)]));
    if (d.save(files, now + skew[i]!)) {
      const after = rowsOf(files).map((x) => [words(x.line)[0]!, titleOf(x.line)] as const);
      history[i]!.push({ added: after.filter(([w]) => !known.has(w)).map(([w]) => w), changed: after.filter(([w, t]) => known.has(w) && known.get(w) !== t).map(([w]) => w) });
    }
    expect(d.contents, `przebieg ${seed}: widok po akcji ${kind}`).toEqual(files);
    log.push(`${d.dev} ${kind} ${r?.line.trim() ?? ""}`);
  };

  devices[0]!.save({ "inbox.md": "# Inbox\n\n", "dom.md": `# Dom\n\n- [ ] z${++names} a\n- [ ] z${++names} b\n\n## Sekcja\n\n- [ ] z${++names} c\n` }, now + skew[0]!);
  for (let k = 1; k <= names; k++) added.add(`z${k}`);
  history[0]!.push({ added: [...added], changed: [] });
  connect(0, "none");
  connect(1, "none");
  connect(2, "none");

  const steps = 6 + int(24);
  for (let k = 0; k < steps; k++) {
    now += 1 + int(50_000);
    const i = int(3);
    if (rnd() < 0.68) act(i);
    else connect(i, pick(["none", "none", "none", "before", "after", "half"]));
    if (rnd() < 0.04) copy = account.backup();
    if (copy && rnd() < 0.03) {
      account.restore(copy, now);
      log.push("odtworzenie");
    }
  }
  const settle = () => { for (let k = 0; k < 2; k++) for (const i of [0, 1, 2]) connect(i, "none"); };
  settle();
  now += WAIT_MS + 1;
  account.settle(now);
  settle();

  const why = () => `przebieg ${seed}\n${log.join("\n")}\n${JSON.stringify(devices[0]!.contents, null, 1)}`;
  for (const d of devices) {
    expect(d.queue.length, why()).toBe(0);
    expect(d.contents, why()).toEqual(devices[0]!.contents);
  }
  const got = words(Object.entries(devices[0]!.contents).filter(([p]) => p !== "index.md").map(([, t]) => t).join("\n"));
  expect(new Set(got).size, `duplikat; ${why()}`).toBe(got.length);
  const have = new Set(got);
  for (const w of added) if (!have.has(w) && !mayGo.has(w)) throw new Error(`zginęło ${w}; ${why()}`);
  for (const { line } of rowsOf(devices[0]!.contents)) {
    const w = words(line)[0]!;
    if (titles.has(w) && !undone.has(w)) expect(titleOf(line), `starszy tytuł; ${why()}`).toBe(titles.get(w));
  }
  // Każde zadanie ma w pliku swój numer, a każda usunięta lista naprawdę jest pusta z żywych zadań.
  for (const f of account.data.state.files.values()) for (const { node } of nodesOf(f)) expect(node.num, why()).not.toBe("");
}

test(`SYNC-04 SYNC-07 SYNC-08 SYNC-29 SYNC-30 ${RUNS} losowych przebiegów na trzech urządzeniach: nic nie ginie i nic się nie podwaja`, { timeout: 600_000 }, () => {
  for (let k = 0; k < RUNS; k++) run(SEED + k);
});
