import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  // Ścieżki względne: działa w Tauri i pod adresem GitHub Pages (/todo-app/).
  // GitHub Pages ustawia BASE_PATH (np. "/todo/"); Tauri używa ścieżek względnych.
  base: process.env.BASE_PATH || "./",
  plugins: [svelte()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  build: { target: ["es2020", "safari14"] },
  test: { include: ["tests/**/*.test.ts"], css: true },
});
