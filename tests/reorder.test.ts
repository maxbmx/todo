import { describe, expect, it } from "vitest";
import { reordered } from "../src/app/reorder";

describe("DND-02 DND-03 kolejność po upuszczeniu na linii", () => {
  const k = ["a", "b", "c", "d"];
  it("wstawia w wybrany odstęp, w obie strony", () => {
    expect(reordered(k, "a", 2)).toEqual(["b", "a", "c", "d"]);
    expect(reordered(k, "a", 4)).toEqual(["b", "c", "d", "a"]);
    expect(reordered(k, "d", 0)).toEqual(["d", "a", "b", "c"]);
    expect(reordered(k, "c", 1)).toEqual(["a", "c", "b", "d"]);
  });
  it("odstępy obok elementu, nieznany klucz i jeden element nic nie zmieniają", () => {
    expect(reordered(k, "b", 1)).toBeNull();
    expect(reordered(k, "b", 2)).toBeNull();
    expect(reordered(k, "x", 0)).toBeNull();
    expect(reordered(["a"], "a", 1)).toBeNull();
  });
});
