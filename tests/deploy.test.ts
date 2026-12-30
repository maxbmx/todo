import { describe, expect, test } from "vitest";
import source from "../server/wrangler.jsonc?raw";
import { missing, parseJsonc, plan, sendingMissing } from "../server/scripts/deploy-lib.mjs";

const key = (n: number) => btoa(String.fromCharCode(...new Uint8Array(32).fill(n)));

describe("wdrożenie serwera", () => {
  const base = parseJsonc(source);
  test("SAFE-04 SAFE-17 trzy osobne adresy, bez adresu workers.dev, kopie w UE", () => {
    const c = plan(base, "db-1");
    expect(c.routes).toEqual(["app", "login", "api"].map((n) => ({ pattern: `${n}.todo.sleziak.com`, custom_domain: true })));
    expect(c.workers_dev).toBe(false);
    expect(c.preview_urls).toBe(false);
    expect(c.d1_databases[0]).toMatchObject({ database_id: "db-1", binding: "DB" });
    expect(c.r2_buckets[0].jurisdiction).toBe("eu");
    expect(c.secrets.required).toContain("MASTER_KEY");
  });
  test("SAFE-10 regresja: drugie wdrożenie nie zakłada wysyłki e-maili ponownie", () => {
    expect(sendingMissing([], "todo.example.com")).toBe(true);
    expect(sendingMissing(null, "todo.example.com")).toBe(true);
    expect(sendingMissing([{ name: "example.com" }], "todo.example.com")).toBe(true);
    expect(sendingMissing([{ name: "todo.example.com" }], "todo.example.com")).toBe(false);
  });
  test("SAFE-10 bez kompletu sekretów nie ma wdrożenia, a komunikat nie zawiera ich wartości", () => {
    const good = { CLOUDFLARE_API_TOKEN: "t", OWNER_EMAIL: "a@example.com", MASTER_KEY: key(1) };
    expect(missing(good)).toEqual([]);
    expect(missing({ ...good, MASTER_KEY: `${good.MASTER_KEY},${key(2)}` })).toEqual([]);
    for (const bad of [{ CLOUDFLARE_API_TOKEN: "" }, { OWNER_EMAIL: "x" }, { MASTER_KEY: "tajny-krotki" }, { MASTER_KEY: `${good.MASTER_KEY},` }]) {
      expect(missing({ ...good, ...bad })).toHaveLength(1);
      expect(missing({ ...good, ...bad }).join()).not.toContain("tajny");
    }
  });
});
