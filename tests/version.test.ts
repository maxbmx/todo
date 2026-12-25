import { describe, expect, it } from "vitest";
import pkg from "../package.json";
import cargo from "../src-tauri/Cargo.toml?raw";
import tauri from "../src-tauri/tauri.conf.json";

describe("SET-07 wersja", () => {
  it("jest taka sama w package.json, tauri.conf.json i Cargo.toml", () => {
    expect(tauri.version).toBe(pkg.version);
    expect(/^version\s*=\s*"([^"]+)"/m.exec(cargo)?.[1]).toBe(pkg.version);
  });
});
