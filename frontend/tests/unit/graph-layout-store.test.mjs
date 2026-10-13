import { afterEach, beforeEach, expect, test, vi } from "vitest";

let store;
const key = name => `worldforge.graph-layout.${name}`;
beforeEach(async () => {
  vi.resetModules();
  localStorage.clear();
  store = await import("../../src/components/knowledge-graph/graphLayoutStore");
});
afterEach(() => vi.restoreAllMocks());

test.each([null, "{broken", "null", "true", "[]", '"text"'])("unusable stored layout %s opens as an empty graph layout", raw => {
  if (raw !== null) localStorage.setItem(key("w1"), raw);
  expect(store.loadGraphPositions("w1")).toEqual({});
});

test("mixed persisted nodes retain only finite numeric coordinate pairs", () => {
  localStorage.setItem(key("w1"), '{"valid":{"x":0,"y":-12},"text":{"x":"2","y":3},"missing":{"x":1},"null":null,"scalar":3,"infinite":{"x":1e999,"y":2}}');
  expect(store.loadGraphPositions("w1")).toEqual({ valid: { x: 0, y: -12 } });
});

test("a scoped neighbour view merges positions without losing the rest of its world", () => {
  store.saveGraphPositions("w1", { a: { x: 1, y: 2 }, b: { x: 3, y: 4 } });
  store.saveGraphPositions("w1", { b: { x: 9, y: 8 } });
  expect(store.loadGraphPositions("w1")).toEqual({ a: { x: 1, y: 2 }, b: { x: 9, y: 8 } });
  expect(JSON.parse(localStorage.getItem(key("w1")))).toEqual(store.loadGraphPositions("w1"));
});

test("positions and auto/manual settings survive a reload without leaking across worlds", async () => {
  store.saveGraphPositions("w1", { a: { x: 10, y: 20 } }, { mode: "auto", aspectRatio: 1.6 });
  store.saveGraphPositions("w2", { a: { x: 90, y: 80 } }, { mode: "manual", aspectRatio: 0.8 });
  vi.resetModules();
  const reloaded = await import("../../src/components/knowledge-graph/graphLayoutStore");
  expect(reloaded.loadGraphPositions("w1")).toEqual({ a: { x: 10, y: 20 } });
  expect(reloaded.loadGraphPositions("w2")).toEqual({ a: { x: 90, y: 80 } });
  expect(reloaded.loadGraphLayoutMetadata("w1")).toEqual({ mode: "auto", aspectRatio: 1.6 });
  expect(reloaded.loadGraphLayoutMetadata("w2")).toEqual({ mode: "manual", aspectRatio: 0.8 });
});

test.each(["{bad", "null", '{"mode":"unknown","aspectRatio":2}', '{"mode":"auto","aspectRatio":"2"}', '{"mode":"auto","aspectRatio":1e999}'])(
  "invalid layout metadata %s preserves old layouts as manual", raw => {
    localStorage.setItem(`${key("w1")}.metadata`, raw);
    expect(store.loadGraphLayoutMetadata("w1")).toEqual({ mode: "manual", aspectRatio: 0 });
  },
);

test("blocked site storage still allows navigation to reuse the session layout", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new DOMException("Blocked", "SecurityError"); });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("Full", "QuotaExceededError"); });
  expect(store.loadGraphPositions("w1")).toEqual({});
  store.saveGraphPositions("w1", { a: { x: 1, y: 2 } }, { mode: "auto", aspectRatio: 2 });
  expect(store.loadGraphPositions("w1")).toEqual({ a: { x: 1, y: 2 } });
  expect(store.loadGraphLayoutMetadata("w1")).toEqual({ mode: "auto", aspectRatio: 2 });
});

test("clearing one world removes both caches and stored settings but preserves another world", () => {
  store.saveGraphPositions("w1", { a: { x: 1, y: 2 } }, { mode: "auto", aspectRatio: 2 });
  store.saveGraphPositions("w2", { b: { x: 3, y: 4 } });
  store.clearGraphPositions("w1");
  expect(localStorage.getItem(key("w1"))).toBeNull();
  expect(localStorage.getItem(`${key("w1")}.metadata`)).toBeNull();
  expect(store.loadGraphPositions("w1")).toEqual({});
  expect(store.loadGraphLayoutMetadata("w1")).toEqual({ mode: "manual", aspectRatio: 0 });
  expect(store.loadGraphPositions("w2")).toEqual({ b: { x: 3, y: 4 } });
});

test("clearing also removes memory data when the browser refuses storage access", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("Blocked"); });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Blocked"); });
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => { throw new Error("Blocked"); });
  store.saveGraphPositions("w1", { a: { x: 1, y: 2 } });
  store.clearGraphPositions("w1");
  expect(store.loadGraphPositions("w1")).toEqual({});
  expect(store.loadGraphLayoutMetadata("w1")).toEqual({ mode: "manual", aspectRatio: 0 });
});
