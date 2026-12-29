import { env } from "cloudflare:workers";
import { describe, expect, test } from "vitest";
import { Device } from "../../src/core/sync";
import type { SyncAnswer } from "../src/account";
import { FILE_BYTES } from "../src/limits";

/** Pliki o największym dozwolonym rozmiarze, ułożone tak, żeby zająć jak najwięcej czasu. */
const fill = (unit: string) => unit.repeat(Math.floor((FILE_BYTES - 100) / new TextEncoder().encode(unit).length));
const HARD: Record<string, string> = {
  "za dużo zadań w jednej zmianie": "- [ ] a\n".repeat(15_000),
  "10 000 zadań": "- [ ] zadanie o zwykłej długości\n".repeat(9_990),
  "zadanie z 9900 podzadań": `- [ ] a\n${"    - [ ] b\n".repeat(9_900)}`,
  "4900 sekcji z zadaniem": "## a\n- [ ] b\n".repeat(4900),
  "sekcje": "## a\n".repeat(9_900),
  "niezamknięte bloki kodu": "- [ ] a\n  ```\n".repeat(9_900),
  "same znaczniki kodu": fill("```\n~~~\n"),
  "głębokie wcięcia": Array.from({ length: 1300 }, (_, i) => `${" ".repeat(i % 700)}- [ ] x`).join("\n"),
  "jedna linia ze spacjami": `- [ ] ${" ".repeat(FILE_BYTES - 200)}x`,
  "daty i priorytety": `- [ ] ${fill("📅 2026-01-01 ").slice(0, 400_000)}`,
};

describe("SAFE-22 złośliwe pliki o największym rozmiarze", () => {
  for (const [name, content] of Object.entries(HARD))
    test(`SAFE-22 ${name}`, async () => {
      let n = 0;
      const device = new Device("A", () => `n${++n}`);
      const base = env.ACCOUNT.getByName(name);
      device.save({ "a.md": content }, Date.now());
      const body = JSON.stringify({ epoch: 0, v: 0, sentAt: Date.now(), changes: device.queue.map(({ dev: _, ...c }) => c) });
      await base.sync("A", "{}"); // rozruch środowiska i nowego konta nie jest częścią żądania
      const start = Date.now();
      const r = (await base.sync("A", body)) as SyncAnswer;
      const ms = Date.now() - start;
      if (name.startsWith("za dużo")) expect(r).toMatchObject({ ok: true, last: 1, refused: [{ reason: "change-size" }] });
      else expect(r).toMatchObject({ ok: true, refused: [] });
      console.log(name, `${ms} ms`, `${(body.length / 1e6).toFixed(1)} MB`, device.queue[0]?.ops.length, r.ok ? r.refused.map((x) => x.reason).join() : r.reason);
      expect(ms).toBeLessThan(1000);
    }, 120_000);
});
