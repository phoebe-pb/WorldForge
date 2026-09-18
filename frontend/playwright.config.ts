import { defineConfig, devices } from "@playwright/test";

const frontendURL = process.env.E2E_FRONTEND_URL ?? "http://127.0.0.1:5173";
const backendURL = process.env.E2E_BACKEND_URL ?? "http://127.0.0.1:8000";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }], ["junit", { outputFile: "test-results/results.xml" }]]
    : "list",
  use: {
    baseURL: frontendURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    ...(process.env.CI || process.env.E2E_FIREFOX_ENABLED
      ? [{ name: "firefox", use: { ...devices["Desktop Firefox"] } }]
      : []),
  ],
  webServer: process.env.E2E_USE_RUNNING_SERVERS ? undefined : [
    {
      command: "python -m uvicorn app.main:app --host 127.0.0.1 --port 8000",
      cwd: "../backend",
      url: `${backendURL}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 90_000,
    },
    {
      command: "pnpm dev --host 127.0.0.1",
      cwd: ".",
      url: frontendURL,
      reuseExistingServer: !process.env.CI,
      timeout: 90_000,
    },
  ],
});
