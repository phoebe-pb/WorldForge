import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";

const frontendURL = process.env.E2E_FRONTEND_URL ?? "http://127.0.0.1:5173";
const backendURL = process.env.E2E_BACKEND_URL ?? "http://127.0.0.1:8000";
const frontendPort = new URL(frontendURL).port || "5173";
const backendPort = new URL(backendURL).port || "8000";
const backendPython = process.env.E2E_PYTHON ??
  (existsSync("../backend/.venv/bin/python") ? ".venv/bin/python" : "python");

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }], ["junit", { outputFile: "test-results/results.xml" }]]
    : [["list"], ["html", { open: "never", outputFolder: "../docs/test-coverage/e2e" }]],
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
      command: `${backendPython} -m uvicorn app.main:app --host 127.0.0.1 --port ${backendPort}`,
      cwd: "../backend",
      url: `${backendURL}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 90_000,
    },
    {
      command: `pnpm dev --host 127.0.0.1 --port ${frontendPort} --strictPort`,
      cwd: ".",
      url: frontendURL,
      reuseExistingServer: !process.env.CI,
      timeout: 90_000,
    },
  ],
});
