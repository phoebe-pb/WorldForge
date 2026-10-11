import { afterEach, test, vi } from "vitest";
import assert from "node:assert/strict";

const { requestApi } = await import("../../src/api/client.ts");
const originalFetch = globalThis.fetch;
const originalWindow = globalThis.window;

function useFakeClock() {
  vi.useFakeTimers();
  globalThis.window = { setTimeout, clearTimeout };
}

function abortableFetch(respondAfterMs) {
  return (_url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    if (respondAfterMs !== undefined) {
      setTimeout(() => resolve(new Response(JSON.stringify({ ok: true }), { status: 200 })), respondAfterMs);
    }
  });
}

afterEach(() => {
  vi.useRealTimers();
  globalThis.fetch = originalFetch;
  globalThis.window = originalWindow;
});

test("a slow backend response is still delivered instead of failing after ten seconds", async () => {
  useFakeClock();
  globalThis.fetch = abortableFetch(45000);

  const pending = requestApi("/worlds/w1/proposals", "token");
  await vi.advanceTimersByTimeAsync(45000);

  assert.deepEqual(await pending, { ok: true });
});

test("a backend that never answers is still reported eventually", async () => {
  useFakeClock();
  globalThis.fetch = abortableFetch();

  const assertion = assert.rejects(requestApi("/worlds", "token"), /did not respond/);
  await vi.advanceTimersByTimeAsync(120000);

  await assertion;
});
