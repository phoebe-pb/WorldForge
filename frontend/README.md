# WorldForge frontend

React and TypeScript application built with Vite. Start the backend using the [project setup instructions](../README.md#run-locally).

## Development

From `frontend/`:

```bash
pnpm install --frozen-lockfile
pnpm dev
```

The development server runs at `http://localhost:5173`.

## Build and tests

```bash
pnpm build
pnpm test
pnpm test:coverage
pnpm test:e2e
```

See the [testing guide](../TESTING.md) for browser prerequisites, isolated test services and execution commands. [Frontend results and coverage](../docs/testing/evidence/2026-11-01-final/frontend/README.md) document the recorded test scope and limitations.

## Source structure

- `src/views/`: application pages and world workspace.
- `src/components/`: shared controls and knowledge graph components.
- `src/api/` and `src/ai-assistant/`: API integration and AI draft workflows.
- `src/utils/`: shared utilities.
- `src/styles.css` and `src/styles/`: global and feature styles.
- `tests/`: unit, component and Chromium workflow tests.
