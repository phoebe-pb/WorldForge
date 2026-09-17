import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Component-level unit tests only (Phase 2). Pure-logic modules keep using
// the plain `node --test` suite (see package.json's "test:unit" script) -
// this config exists purely so those .tsx tests get jsdom + React support
// without touching the app's own build, which has no vite.config at all.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    maxWorkers: 2,
    minWorkers: 1,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.component.test.tsx"],
    css: false,
    coverage: {
      provider: "v8",
      include: ["src/**/*.tsx"],
      exclude: ["src/**/*.test.tsx", "src/test/**"],
      reporter: ["text", "html", "json-summary"],
      // Regression floors for instrumented TSX only; not client acceptance targets.
      thresholds: { statements: 65, branches: 55, functions: 65, lines: 70 },
    },
  },
});
