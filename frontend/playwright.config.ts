import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const frontendURL = process.env.E2E_FRONTEND_URL ?? "http://127.0.0.1:15173";
const backendURL = process.env.E2E_BACKEND_URL ?? "http://127.0.0.1:18000";
const frontendPort = new URL(frontendURL).port || "5173";
const backendPort = new URL(backendURL).port || "8000";
const e2eDatabasePath = resolve("../backend/tests/e2e.db").replaceAll("\\", "/");
const localBackendPython = process.platform === "win32"
  ? "../backend/.venv/Scripts/python.exe"
  : "../backend/.venv/bin/python";
const backendPython = process.env.E2E_PYTHON ??
  (existsSync(localBackendPython) ? resolve(localBackendPython) : "python");
// Replace only external AI calls. Use E2E_AI_MODE=live for provider evaluation.
const backendApp = process.env.E2E_AI_MODE === "live"
  ? "app.main:app"
  : "--app-dir tests/e2e_support server:app";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }], ["junit", { outputFile: "test-results/results.xml" }]]
    : [["list"], ["html", { open: "never", outputFolder: "playwright-report/final-report" }]],
  use: {
    baseURL: frontendURL,
    trace: "retain-on-failure",
    screenshot: process.env.E2E_SCREENSHOTS === "off" ? "off" : "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...(process.env.E2E_CHROMIUM_CHANNEL ? { channel: process.env.E2E_CHROMIUM_CHANNEL } : {}) } },
    ...(process.env.CI || process.env.E2E_FIREFOX_ENABLED
      ? [{ name: "firefox", use: { ...devices["Desktop Firefox"] } }]
      : []),
  ],
  webServer: process.env.E2E_USE_RUNNING_SERVERS ? undefined : [
    {
      command: `"${backendPython}" -m uvicorn ${backendApp} --host 127.0.0.1 --port ${backendPort}`,
      cwd: "../backend",
      env: {
        DATABASE_URL: `sqlite:///${e2eDatabasePath}`,
        ENVIRONMENT: "test",
        FRONTEND_ORIGIN: frontendURL,
        OPENAI_API_KEY: "",
        SECRET_KEY: "e2e-secret-key",
      },
      url: `${backendURL}/api/health`,
      reuseExistingServer: false,
      timeout: 90_000,
    },
    {
      command: `pnpm dev --host 127.0.0.1 --port ${frontendPort} --strictPort`,
      cwd: ".",
      env: { VITE_API_BASE_URL: `${backendURL}/api` },
      url: frontendURL,
      reuseExistingServer: false,
      timeout: 90_000,
    },
  ],
});
