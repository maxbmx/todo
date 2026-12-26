import { describe, expect, it } from "vitest";
import source from "../app-icon.svg?raw";
import web from "../public/icon.svg?raw";

const drawing = (svg: string) => svg.match(/<path[^>]*>/g) ?? [];

describe("GEN-17 logo", () => {
  it("ikona w przeglądarce ma dokładnie ten sam rysunek co app-icon.svg, tylko zaokrąglone rogi", () => {
    expect(drawing(source).length).toBeGreaterThan(0);
    expect(drawing(web)).toEqual(drawing(source));
    expect(web).toContain("clip-path");
  });
  it("plik nie zawiera skryptów ani odwołań na zewnątrz", () => {
    expect(source).not.toMatch(/<script|<foreignObject|\son\w+=|href=/i);
  });
});
