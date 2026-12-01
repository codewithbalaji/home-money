import { defineConfig, devices } from "@playwright/test";

// E2E_PORT lets parallel runs use separate dev servers; each also gets its own .next dir
// (NEXT_DIST_DIR) because two `next dev` processes cannot share one.
const port = Number(process.env.E2E_PORT ?? 3100);
const distDir = process.env.E2E_PORT ? `.next-e2e-${port}` : undefined;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  // `next dev` compiles each route on first hit; cold routes can take well over the 30s default.
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1, // data-page flows share the seeded household: run one at a time
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${port}`, trace: "on-first-retry" },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "pixel-7", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `pnpm exec next dev --port ${port}`,
    env: distDir ? { NEXT_DIST_DIR: distDir } : {},
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
