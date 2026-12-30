import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

const host = process.env.TAURI_DEV_HOST;
/** Wersja z kontem (SAFE-04): dochodzi strona logowania, a aplikacja może się łączyć tylko z tym jednym serwerem. Bez zmiennej konta nie ma wcale. */
const api = process.env.VITE_API_ORIGIN ?? "";

export default defineConfig({
  // GitHub Pages ustawia BASE_PATH (np. "/todo/"); Tauri używa ścieżek względnych.
  base: process.env.BASE_PATH || "./",
  plugins: [svelte(), {
    name: "adres-serwera",
    transformIndexHtml: { order: "pre", handler: (html, { filename }) => (api && filename.endsWith("index.html") ? html.replace("connect-src 'self'", `connect-src 'self' ${api} ${api.replace(/^http/, "ws")}`) : html) },
  }],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  build: { target: ["es2020", "safari14"], ...(api && { outDir: "server/dist", rollupOptions: { input: ["index.html", "login.html"] } }) },
  test: { include: ["tests/**/*.test.ts"], css: true },
});
