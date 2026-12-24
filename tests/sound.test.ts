import { describe, expect, it } from "vitest";
import { doneSound, dropSound, liftSound, unlockSound } from "../src/app/sound";

describe("dźwięki", () => {
  it("bez Web Audio (np. stara przeglądarka) nic nie rzuca", () => {
    expect(() => { unlockSound(); liftSound(); dropSound(); doneSound(); }).not.toThrow();
  });
});
