import { Account, Device, replyFor } from "../src/core/sync";

/** Konto z listami i dwa urządzenia, które mają ten sam stan i są offline. */
export function setup(lists: Record<string, string>, names = ["A", "B"]) {
  let n = 0;
  const num = () => `n${++n}`;
  const account = new Account();
  let now = 1_000_000;
  const devices = names.map((d) => new Device(d, num));
  const send = (d: Device) => {
    for (const c of d.outbox(now)) {
      const r = account.accept(c, now);
      if (!r.ok) throw new Error(r.reason);
      lost.push(...r.lost);
    }
    d.receive(replyFor(account, d.dev), now);
  };
  const lost: { num: string; field: string; value: string }[] = [];
  const pull = () => devices.forEach((d) => d.receive(replyFor(account, d.dev), now));
  devices[0]!.save(lists, now);
  send(devices[0]!);
  pull();
  const tick = (ms = 1000) => (now += ms);
  return { account, devices, send, pull, lost, tick, now: () => now };
}

/** Akcja jako zamiana tekstu w plikach, tak jak robi to aplikacja. */
export type Action = (files: Record<string, string>) => Record<string, string>;
export const replace = (path: string, from: string, to: string): Action => (f) => {
  if (!f[path]?.includes(from)) throw new Error(`brak „${from}” w ${path}`);
  return { ...f, [path]: f[path].replace(from, () => to) };
};
export const all = (...a: Action[]): Action => (f) => a.reduce((x, g) => g(x), f);

/** Wynik dwóch równoczesnych akcji: `first` jest zrobiona wcześniej; `order` mówi, kto pierwszy wyśle. */
export function race(lists: Record<string, string>, first: Action, second: Action, order: "first" | "second") {
  const s = setup(lists);
  const [a, b] = s.devices as [Device, Device];
  s.tick();
  a.save(first(a.contents), s.now());
  s.tick();
  b.save(second(b.contents), s.now());
  s.tick();
  for (const d of order === "first" ? [a, b] : [b, a]) s.send(d);
  s.pull();
  if (JSON.stringify(a.contents) !== JSON.stringify(b.contents)) throw new Error("urządzenia mają różne pliki");
  return { files: a.contents, lost: s.lost };
}
