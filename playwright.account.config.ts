import { defineConfig, devices } from "@playwright/test";

/* Tryb konta z prawdziwym serwerem (e2e-account). Osobno od e2e: inny build i trzy adresy. */
const chromePath = process.env.CHROME_PATH;
const launchOptions = chromePath ? { executablePath: chromePath } : {};
const local = { VITE_API_ORIGIN: "http://localhost:4183", VITE_APP_ORIGIN: "http://localhost:4181" };

export default defineConfig({
  testDir: "e2e-account",
  testMatch: "*.spec.ts",
  timeout: 45_000,
  workers: 1, // jeden serwer i jeden zegar
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://localhost:4181/", actionTimeout: 10_000, screenshot: "only-on-failure", trace: "retain-on-failure", serviceWorkers: "block" },
  webServer: { command: "npx vite build && node e2e-account/serve.mjs", env: local, url: "http://localhost:4181/", reuseExistingServer: !process.env.CI, timeout: 180_000 },
  // Tylko Chrome: programowego klucza dostępu nie ma w Safari.
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"], launchOptions } },
    { name: "iphone-chrome", use: { ...devices["Pixel 7"], viewport: { width: 393, height: 852 }, launchOptions } },
  ],
});
