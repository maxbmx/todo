#!/usr/bin/env node
/*
 * Wszystkie ikony aplikacji z jednego pliku app-icon.svg (GEN-17).
 * - zaokrąglone rogi: przeglądarka, ekran startowy, Mac i Windows,
 * - pełny kwadrat: iPhone i Android (maskable), bo tam rogi przycina system.
 * Użycie: node scripts/icons.mjs (potrzebuje Chromium z Playwrighta).
 */
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const square = readFileSync(join(root, "app-icon.svg"), "utf8");
const size = Number(/viewBox="0 0 (\d+) \1"/.exec(square)?.[1]);
if (!size) throw new Error("app-icon.svg musi mieć kwadratowy viewBox od 0 0");
const radius = Math.round(size * 0.225);
const rounded = square
  .replace(/(<svg[^>]*>)/, `$1<clipPath id="r"><rect width="${size}" height="${size}" rx="${radius}"/></clipPath><g clip-path="url(#r)">`)
  .replace(/<\/svg>\s*$/, "</g></svg>\n");
writeFileSync(join(root, "public/icon.svg"), rounded);
// Android może przyciąć ikonę do koła o średnicy 80%: znak jest odrobinę mniejszy, żeby okrąg się w nim zmieścił.
const margin = size * 0.03;
const maskable = square.replace(/viewBox="[^"]*"/, `viewBox="${-margin} ${-margin} ${size + 2 * margin} ${size + 2 * margin}" style="background:#fff"`);

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage();
async function png(svg, px, file) {
  await page.setViewportSize({ width: px, height: px });
  await page.setContent(`<style>html,body{margin:0;background:none}svg{display:block;width:${px}px;height:${px}px}</style>${svg}`);
  await page.screenshot({ path: file, omitBackground: true });
}
const tmp = mkdtempSync(join(tmpdir(), "ikony-"));
await png(rounded, 192, join(root, "public/icon-192.png"));
await png(rounded, 512, join(root, "public/icon-512.png"));
await png(maskable, 512, join(root, "public/icon-maskable-512.png"));
await png(square, 180, join(root, "public/apple-touch-icon.png"));
await png(rounded, 1024, join(tmp, "rounded.png"));
await png(square, 1024, join(tmp, "square.png"));
await browser.close();

// Komputer (png, ico, icns, Windows) z zaokrąglonej, iPhone z kwadratowej. Androida nie budujemy.
const tauri = (src, out) => execFileSync(process.execPath, [join(root, "node_modules/@tauri-apps/cli/tauri.js"), "icon", join(tmp, src), "-o", join(tmp, out)], { stdio: "ignore" });
tauri("rounded.png", "desktop");
tauri("square.png", "phone");
rmSync(join(tmp, "desktop/android"), { recursive: true, force: true });
rmSync(join(tmp, "desktop/ios"), { recursive: true, force: true });
cpSync(join(tmp, "desktop"), join(root, "src-tauri/icons"), { recursive: true });
cpSync(join(tmp, "phone/ios"), join(root, "src-tauri/icons/ios"), { recursive: true });
rmSync(tmp, { recursive: true, force: true });
console.log("✓ ikony gotowe");
