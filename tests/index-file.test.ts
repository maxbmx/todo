import { describe, expect, it } from "vitest";
import { parseIndex, writeIndex } from "../src/core/index-file";

describe("LIST-07 index.md", () => {
  it("zapis i odczyt kolejności, polskie znaki i spacje w nazwach plików", () => {
    const md = writeIndex([{ name: "Dom", file: "dom.md" }, { name: "Życie [prywatne]", file: "życie prywatne.md" }]);
    expect(md).toContain("- [Dom](dom.md)");
    expect(parseIndex(md)).toEqual(["dom.md", "życie prywatne.md"]);
  });
  it("pomija powtórzenia i inne linie, przyjmuje ./ i *", () => {
    expect(parseIndex("# Listy\n\nTekst\n* [A](./a.md)\n- [B](b.md)\n- [A znowu](a.md)\n")).toEqual(["a.md", "b.md"]);
  });
});
