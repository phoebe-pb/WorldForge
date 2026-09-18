import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// React component tests use jsdom; pure-logic tests run via test:unit.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    maxWorkers: 2,
    minWorkers: 1,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/components/**/*.test.tsx"],
    css: false,
    coverage: {
      provider: "v8",
      include: ["src/**/*.tsx"],
      exclude: ["tests/**"],
      reporter: ["text", "html", "json-summary"],
      // Regression floors for instrumented TSX only; not client acceptance targets.
      thresholds: { statements: 65, branches: 55, functions: 65, lines: 70 },
    },
  },
});
