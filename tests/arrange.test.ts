import { describe, expect, it } from "vitest";
import { arrangeBy } from "../src/app/reo.svelte";

describe("DND-02 arrangeBy – kolejność w trakcie przeciągania (regresja)", () => {
  const key = (s: string) => s;
  it("zadania bez sekcji zostają na swoim miejscu, przestawiają się tylko sekcje", () => {
    expect(arrangeBy(["W toku", "Sprzedaż"], ["#bez", "Sprzedaż", "W toku"], key)).toEqual(["#bez", "W toku", "Sprzedaż"]);
  });
  it("element spoza kolejności w środku też zostaje na miejscu", () => {
    expect(arrangeBy(["c", "a"], ["a", "#x", "c"], key)).toEqual(["c", "#x", "a"]);
  });
  it("bez kolejności nic się nie zmienia, liczba elementów zawsze ta sama", () => {
    const items = ["#bez", "A", "B"];
    expect(arrangeBy([], items, key)).toEqual(items);
    expect(arrangeBy(["B", "A", "Z"], items, key)).toHaveLength(3);
  });
});
