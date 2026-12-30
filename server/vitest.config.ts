import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => ({
  plugins: [cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc" }, miniflare: { bindings: { MIGRATIONS: await readD1Migrations("./migrations"), MASTER_KEY: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" } } })],
  // Pliki po kolei: pomiar czasu nie konkuruje z innymi testami o procesor.
  test: { include: ["test/**/*.test.ts"], fileParallelism: false },
}));
