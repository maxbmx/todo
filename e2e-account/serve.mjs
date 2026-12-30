// Trzy adresy (aplikacja, logowanie, API) jak na produkcji, na jednym komputerze. Wszystkie trafiają do jednego serwera,
// a on rozpoznaje je po nagłówku Host, tak samo jak w Cloudflare.
import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { connect, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

const INNER = 4180;
const root = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "todo-e2e-")); // każde uruchomienie zaczyna z pustą bazą
const child = spawn(join(root, "server/node_modules/.bin/wrangler"), ["dev", "--local", "--config", "e2e-account/wrangler.jsonc", "--port", String(INNER), "--inspector-port", "0", "--persist-to", dir, "--show-interactive-dev-session=false"], { cwd: root, stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, WRANGLER_SEND_METRICS: "false" } });
child.on("exit", (code) => process.exit(code ?? 1));
for (const s of ["SIGINT", "SIGTERM", "exit"]) process.on(s, () => { child.kill(); if (s !== "exit") process.exit(0); });

const init = { method: "POST", body: JSON.stringify({ sql: readdirSync(join(root, "server/migrations")).sort().map((f) => readFileSync(join(root, "server/migrations", f), "utf8")).join("\n") }) };
for (let i = 0; ; i++) {
  const ok = await fetch(`http://127.0.0.1:${INNER}/__test/init`, init).then((r) => r.ok, () => false);
  if (ok) break;
  if (i > 120) throw new Error("serwer nie wystartował");
  await new Promise((r) => setTimeout(r, 500));
}
for (const port of [4181, 4182, 4183]) {
  createServer((from) => {
    const to = connect(INNER, "127.0.0.1");
    from.pipe(to).pipe(from);
    from.on("error", () => to.destroy());
    to.on("error", () => from.destroy());
  }).listen(port, "127.0.0.1");
}
console.log("gotowe");
