import { describe, expect, it } from "vitest";
import { extractSealed, openConnection, randomPin, sealConnection } from "../src/platform/transfer";
import { suggestFolder } from "../src/sync/discovery";

describe("przeniesienie połączenia", () => {
  it("szyfruje i odszyfrowuje PIN-em; zły PIN i wygaśnięcie są odrzucane", async () => {
    const pin = randomPin();
    expect(pin).toMatch(/^\d{6}$/);
    const sealed = await sealConnection({ token: "sekret", repo: "notatki" }, pin, 1000);
    expect(sealed).not.toContain("sekret");
    expect(await openConnection(sealed, pin, 2000)).toEqual({ token: "sekret", repo: "notatki" });
    await expect(openConnection(sealed, pin === "000000" ? "111111" : "000000", 2000)).rejects.toThrow("Zły PIN");
    await expect(openConnection(sealed, pin, 1000 + 16 * 60_000)).rejects.toThrow("wygasł");
    expect(extractSealed(`https://x.io/todo/#connect=${sealed}`)).toBe(sealed);
    expect(extractSealed("coś innego")).toBeNull();
  }, 20000);
  it("podpowiedź folderu", () => {
    expect(suggestFolder(["docs", "todo"])).toBe("todo");
    expect(suggestFolder(["docs"])).toBe("todo");
  });
});
