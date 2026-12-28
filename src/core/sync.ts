/**
 * Konto i urządzenie bez sieci: przyjmowanie zmian na serwerze oraz kolejka i kopia na urządzeniu.
 * Transport, zapis i logowanie dochodzą osobno; tu są tylko reguły, żeby dało się je sprawdzić w całości.
 */
import { align, type Files } from "./align";
import { applyOps, cloneState, emptyState, type Lost, type State } from "./apply";
import { deriveOps, PROTOCOL, taskNums, type Change, type Op } from "./change";
import { fileText } from "./outline";
import { inverseOps } from "./undo";

/** Zmiana potwierdzona przez serwer zostaje na urządzeniu 7 dni na wypadek odtworzenia serwera z kopii (SYNC-29). */
export const KEEP_ACKED_MS = 7 * 86_400_000;
/** Tyle zmiana czeka na inną, na którą się powołuje; dzieje się tak tylko po odtworzeniu serwera z kopii. */
export const WAIT_MS = 600_000;

/** Czas zmiany poprawiony o różnicę zegarów; nigdy w przyszłości. Gdy zegar skoczył, liczy się chwila przyjęcia (SYNC-06). */
export const madeAt = (at: number, offset: number, now: number, jumped = false): number =>
  jumped || !Number.isFinite(at + offset) ? now : Math.min(at + offset, now);

export type Answer = { ok: true; known: boolean; lost: Lost[] } | { ok: false; reason: "gap" | "protocol" };

export interface AccountData {
  state: State;
  /** Zmienia się po odtworzeniu z kopii. */
  epoch: number;
  /** Numer ostatniej przyjętej zmiany z każdego urządzenia; nie wygasa (SYNC-30). */
  last: Map<string, number>;
  waiting: { change: Change; since: number }[];
}

export class Account {
  data: AccountData = { state: emptyState(), epoch: 0, last: new Map(), waiting: [] };

  /** Przyjmuje zmianę: w całości albo wcale. Ponowiona wysyłka niczego nie zmienia. */
  accept(change: Change, now: number): Answer {
    if (change.protocol > PROTOCOL) return { ok: false, reason: "protocol" };
    const last = this.data.last.get(change.dev) ?? 0;
    if (change.seq <= last) return { ok: true, known: true, lost: [] };
    if (change.seq !== last + 1) return { ok: false, reason: "gap" };
    const made = { ...change, at: Math.min(change.at, now) };
    const lost: Lost[] = [];
    const { state, waiting } = this.data;
    if (missing(state, made).length || waiting.some((w) => w.change.dev === change.dev)) waiting.push({ change: made, since: now });
    else lost.push(...applyOps(state, made));
    this.data.last.set(change.dev, change.seq);
    lost.push(...this.settle(now));
    return { ok: true, known: false, lost };
  }

  /** Wykonuje zmiany, które doczekały się swoich zadań albo czekają za długo. */
  settle(now: number): Lost[] {
    const lost: Lost[] = [];
    for (let again = true; again; ) {
      again = false;
      const held = new Set<string>();
      for (const w of [...this.data.waiting]) {
        // Zmiany jednego urządzenia zostają w swojej kolejności.
        if (held.has(w.change.dev) || (missing(this.data.state, w.change).length && now - w.since < WAIT_MS)) {
          held.add(w.change.dev);
          continue;
        }
        lost.push(...applyOps(this.data.state, w.change));
        this.data.waiting.splice(this.data.waiting.indexOf(w), 1);
        again = true;
      }
    }
    return lost;
  }

  /** Kopia zapasowa i odtworzenie z niej. Nowe wersje są większe od wszystkich poprzednich. */
  backup(): AccountData {
    const d = this.data;
    return { state: cloneState(d.state), epoch: d.epoch, last: new Map(d.last), waiting: [...d.waiting] };
  }
  restore(copy: AccountData, now: number): void {
    const v = Math.max(copy.state.v, this.data.state.v, now) + 1;
    this.data = { state: { ...cloneState(copy.state), v }, epoch: v, last: new Map(copy.last), waiting: [...copy.waiting] };
  }
}

/** Numery, na które powołuje się zmiana, a których konto nigdy nie widziało. */
function missing(state: State, change: Change): string[] {
  const have = new Set([...taskNums(state.files), ...state.files.keys(), ...[...state.files.values()].flatMap((f) => f.parts.map((p) => p.num)), ...state.gone.keys()]);
  const out: string[] = [];
  const need = (n: string) => void (n && !have.has(n) && out.push(n));
  for (const o of change.ops) {
    if (o.op === "list.add") have.add(o.num);
    else if (o.op === "section.add") { need(o.list); have.add(o.num); }
    else if (o.op === "section.move") { need(o.num); need(o.list); }
    else if (o.op === "task.add" || o.op === "task.move") {
      if (o.op === "task.move") need(o.num);
      for (const n of [o.place.list, o.place.part, o.place.parent]) need(n);
      have.add(o.num);
    } else if ("num" in o) need(o.num);
  }
  return out;
}

export interface Reply {
  epoch: number;
  v: number;
  files: Files;
  last: number;
}

/** Urządzenie: ostatnia kopia z serwera, kolejka niewysłanych zmian i to, co widzi użytkownik. */
export class Device {
  epoch = 0;
  base = 0;
  seq = 0;
  /** Różnica zegarów zmierzona przy połączeniu: czas serwera minus czas urządzenia. */
  offset = 0;
  private server: Files = new Map();
  private view: State = emptyState();
  queue: Change[] = [];
  acked: Change[] = [];
  private undoStack: { ops: Op[]; base: number; at: number }[] = [];

  constructor(readonly dev: string, private newNum: () => string) {}

  get files(): Files {
    return this.view.files;
  }
  get contents(): Record<string, string> {
    return Object.fromEntries([...this.files.values()].map((f) => [f.path, fileText(f)]));
  }

  /** Akcja użytkownika: nowe treści plików. Zwraca false, gdy nic się nie zmieniło. */
  save(after: Record<string, string>, at: number): boolean {
    const before = this.files;
    const next = align(before, after, this.newNum);
    const ops = deriveOps(before, next);
    if (!ops.length) return false;
    this.undoStack.push({ ops: inverseOps(before, next), base: this.base, at });
    this.push({ ops, base: this.base, at });
    return true;
  }
  /** ⌘Z: cofa ostatnią własną zmianę z tego urządzenia. */
  undo(): boolean {
    const last = this.undoStack.pop();
    if (last) this.push({ ...last, undo: true });
    return !!last;
  }
  private push(c: Pick<Change, "ops" | "base" | "at" | "undo">): void {
    const change: Change = { protocol: PROTOCOL, id: this.newNum(), dev: this.dev, seq: ++this.seq, ...c };
    this.queue.push(change);
    applyOps(this.view, change);
  }

  /** Zmiany do wysłania, z czasem poprawionym o różnicę zegarów. */
  outbox(now: number): Change[] {
    return this.queue.map((c) => ({ ...c, at: madeAt(c.at, this.offset, now + this.offset) }));
  }

  /** Stan z serwera. Po zmianie epoki wraca do kolejki wszystko, czego serwer już nie pamięta (SYNC-29). */
  receive(r: Reply, now: number): void {
    if (r.epoch === this.epoch && r.v < this.base) return; // spóźniona odpowiedź
    if (r.epoch !== this.epoch) {
      // Numery kolejne od nowa: gdy kopia była starsza niż 7 dni, części zmian już nie ma i zostałaby luka nie do przejścia.
      this.queue = [...this.acked, ...this.queue].filter((c) => c.seq > r.last).map((c, i) => ({ ...c, seq: r.last + 1 + i }));
      this.seq = r.last + this.queue.length;
      this.acked = [];
      this.epoch = r.epoch;
    }
    this.acked.push(...this.queue.filter((c) => c.seq <= r.last));
    this.queue = this.queue.filter((c) => c.seq > r.last);
    while (this.acked[0] && now - this.acked[0].at > KEEP_ACKED_MS) this.acked.shift();
    this.server = r.files;
    this.base = r.v;
    this.view = { ...emptyState(), files: new Map(this.server) };
    for (const c of this.queue) applyOps(this.view, c);
  }
}

export const replyFor = (a: Account, dev: string): Reply => ({ epoch: a.data.epoch, v: a.data.state.v, files: new Map(a.data.state.files), last: a.data.last.get(dev) ?? 0 });
