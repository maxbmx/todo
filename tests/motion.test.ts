import { describe, expect, it } from "vitest";
import { cssMs } from "../src/app/motion";

describe("DND-07 GEN-14 regresja: czas ruchu z CSS niezależnie od zapisu", () => {
  it.each([["200ms", 200], [".2s", 200], ["0.2s", 200], [" 200ms ", 200], ["0ms", 0], ["0s", 0], ["", 0]])("%s", (v, ms) => expect(cssMs(v)).toBeCloseTo(ms));
});
