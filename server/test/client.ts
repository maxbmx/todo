/** Urządzenia i konto do testów serwera. */
import { env } from "cloudflare:workers";
import { parseFile } from "../../src/core/outline";
import { Device } from "../../src/core/sync";
import type { SyncAnswer, SyncReply } from "../src/account";

export const MASTER = env.MASTER_KEY!;
let n = 0;
const newNum = () => `n${++n}`;
export const open = () => env.ACCOUNT.getByName(`konto-${++n}`);
type Base = ReturnType<typeof open>;
type Files = Record<string, string>;

/** Urządzenie rozmawiające z serwerem; `lose` = odpowiedź nie dociera. */
export class Client {
  device: Device;
  refused: SyncReply["refused"] = [];
  private files = new Map<string, SyncReply["files"][number]>();
  constructor(readonly name: string, private base: Base, private skew = 0) {
    this.device = new Device(name, newNum);
  }
  request(changes = this.device.queue) {
    return JSON.stringify({ epoch: this.device.epoch, v: this.device.base, sentAt: Date.now() + this.skew, changes: changes.map(({ dev: _, ...c }) => c) });
  }
  async sync(lose = false): Promise<void> {
    const r = (await this.base.sync(this.name, this.request())) as SyncAnswer;
    if (!r.ok) throw new Error(r.reason);
    if (lose) return;
    if (r.epoch !== this.device.epoch) this.files.clear();
    for (const f of r.files) this.files.set(f.num, f);
    for (const num of [...this.files.keys()]) if (!r.all.includes(num)) this.files.delete(num);
    this.refused = r.refused;
    const files = new Map([...this.files.values()].map((f) => [f.num, parseFile(f.num, f.path, f.content, (l) => new Map(f.nums).get(l) ?? "")]));
    this.device.receive({ epoch: r.epoch, v: r.v, last: r.last, files }, Date.now());
  }
  save(change: (f: Files) => Files): void {
    this.device.save(change(this.device.contents), Date.now() + this.skew);
  }
  get text(): Files {
    return this.device.contents;
  }
}
export async function pair(files: Files = { "dom.md": "# Dom\n\n- [ ] Pranie\n- [ ] Okna\n" }) {
  const base = open();
  const [a, b] = [new Client("A", base), new Client("B", base)];
  await a.sync();
  a.save((f) => ({ ...f, ...files }));
  await a.sync();
  await b.sync();
  return { base, a, b };
}
export const swap = (x: string, y: string) => (f: Files) => ({ ...f, "dom.md": f["dom.md"]!.replace(x, () => y) });
