import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// React component tests use jsdom; pure-logic tests run via test:unit.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    pool: "threads",
    testTimeout: 15_000,
    maxWorkers: 2,
    minWorkers: 1,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/components/**/*.test.tsx", "tests/unit/**/*.test.mjs"],
    css: false,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/**/*.spec.{ts,tsx}",
        "src/**/*.d.ts",
        "src/**/__tests__/**",
        "src/**/test-setup.{ts,tsx}",
        "tests/**",
        "node_modules/**",
      ],
      reporter: ["text", "html", "json-summary"],
      // Regression floors for instrumented frontend source; not client acceptance targets.
      thresholds: { statements: 65, branches: 55, functions: 65, lines: 70 },
    },
  },
});
