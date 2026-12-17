import { defineConfig, devices } from "@playwright/test";

// Lokalnie można wskazać zainstalowaną przeglądarkę: CHROME_PATH=/usr/bin/google-chrome
const chromePath = process.env.CHROME_PATH;

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  // Service worker wyłączony w testach: inaczej zapytania API omijają atrapę GitHuba.
  use: { baseURL: "http://127.0.0.1:4173/todo/", trace: "retain-on-failure", serviceWorkers: "block" },
  webServer: {
    // Ta sama ścieżka co na GitHub Pages (/todo/).
    command: "BASE_PATH=/todo/ npx vite build && node e2e/serve.mjs",
    url: "http://127.0.0.1:4173/todo/",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    { name: "iphone-safari", use: { ...devices["iPhone 15"] } },
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"], launchOptions: chromePath ? { executablePath: chromePath } : {} } },
    { name: "iphone-chrome", use: { ...devices["Pixel 7"], viewport: { width: 393, height: 852 }, launchOptions: chromePath ? { executablePath: chromePath } : {} } },
  ],
});
