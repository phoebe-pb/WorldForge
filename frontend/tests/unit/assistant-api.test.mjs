import { afterEach, test, vi } from "vitest";
import assert from "node:assert/strict";
vi.mock("../../src/api/client.ts", () => ({
  API_BASE: "/api",
  formatApiError: (detail, fallback) => typeof detail === "string" ? detail : fallback,
}));
const { streamDraft, assistantRequest } = await import("../../src/ai-assistant/api.ts");
const originalFetch = globalThis.fetch;
const originalWindow = globalThis.window;
globalThis.window = { setTimeout, clearTimeout };
afterEach(() => { globalThis.fetch = originalFetch; globalThis.window = { setTimeout, clearTimeout }; });
process.on("exit", () => { globalThis.window = originalWindow; });

const draft = { id: "draft-1", text: "雪落在城门。", sources: [] };
const encode = events => events.map(event => JSON.stringify(event)).join("\n");

test("decodes split UTF-8 and NDJSON lines, including a terminal line without newline", async () => {
  const events = [{ type: "status", message: "Generating" }, { type: "delta", text: draft.text }, { type: "done", draft }];
  const bytes = new TextEncoder().encode(encode(events));
  globalThis.fetch = async () => new Response(new ReadableStream({ start(controller) {
    for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
    controller.close();
  } }));
  const seen = [];
  const value = await streamDraft("token", {}, new AbortController().signal, event => seen.push(event));
  assert.deepEqual(value, draft);
  assert.deepEqual(seen, events);
});

test("an interrupted stream cannot turn partial text into a completed draft", async () => {
  globalThis.fetch = async () => new Response(encode([{ type: "delta", text: "Partial" }]));
  await assert.rejects(streamDraft("token", {}, new AbortController().signal, () => {}), /before completion/);
});

test("an in-stream error rejects and closes the reader", async () => {
  let cancelled = false;
  globalThis.fetch = async () => new Response(new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode(encode([{ type: "error", message: "Model missing" }]) + "\n")); },
    cancel() { cancelled = true; },
  }));
  await assert.rejects(streamDraft("token", {}, new AbortController().signal, () => {}), /Model missing/);
  assert.equal(cancelled, true);
});

test("stop aborts the outgoing request while text is arriving", async () => {
  const stop = new AbortController();
  let upstream;
  globalThis.fetch = async (_, options) => {
    upstream = options.signal;
    return new Response(new ReadableStream({ start(controller) {
      upstream.addEventListener("abort", () => controller.error(new DOMException("Aborted", "AbortError")), { once: true });
      controller.enqueue(new TextEncoder().encode(encode([{ type: "delta", text: "Partial" }]) + "\n"));
    } }));
  };
  await assert.rejects(streamDraft("token", {}, stop.signal, () => stop.abort()), /Generation stopped/);
  assert.equal(upstream.aborted, true);
});

test("a three-minute timer aborts rather than resetting on each token", async () => {
  globalThis.window = { setTimeout(callback, ms) { assert.equal(ms, 180000); queueMicrotask(callback); return 1; }, clearTimeout() {} };
  globalThis.fetch = async (_, options) => {
    await Promise.resolve();
    if (options.signal.aborted) throw new DOMException("Aborted", "AbortError");
    throw new Error("Expected timeout");
  };
  await assert.rejects(streamDraft("token", {}, new AbortController().signal, () => {}), /exceeded 3 minutes/);
});

test("authentication failures are surfaced before parsing a stream", async () => {
  globalThis.fetch = async () => new Response('{}', { status: 401 });
  await assert.rejects(streamDraft("token", {}, new AbortController().signal, () => {}), /Session expired/);
});

test.each([
  [401, { detail: "Unauthorized" }, /Session expired/],
  [409, { detail: { message: "World changed" } }, /World changed/],
  [503, { detail: "Provider unavailable" }, /Provider unavailable/],
  [502, null, /Request failed \(502\)/],
])("assistant request surfaces HTTP %s without replaying the write", async (status, data, message) => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response(data ? JSON.stringify(data) : "bad gateway", { status }); };
  await assert.rejects(assistantRequest("/assistant/generate", "token", {}), message);
  assert.equal(calls, 1);
});

test.each([undefined, { prompt: "A tower" }])("assistant request authenticates GET and POST and removes its abort listener", async body => {
  const signal = new AbortController().signal;
  const remove = vi.spyOn(signal, "removeEventListener");
  let sent;
  globalThis.fetch = async (url, options) => { sent = { url, ...options }; return new Response('{"id":"d1"}'); };
  assert.deepEqual(await assistantRequest("/assistant/drafts", "secret", body, signal), { id: "d1" });
  assert.equal(sent.method, body === undefined ? "GET" : "POST");
  assert.equal(sent.headers.Authorization, "Bearer secret");
  assert.equal(sent.body, body === undefined ? undefined : JSON.stringify(body));
  assert.equal(remove.mock.calls[0][0], "abort");
});

test.each([false, true])("assistant request cancels with caller signal; already aborted=%s", async already => {
  const controller = new AbortController();
  if (already) controller.abort();
  globalThis.fetch = async (_url, { signal }) => new Promise((_resolve, reject) => {
    const fail = () => reject(new DOMException("Aborted", "AbortError"));
    if (signal.aborted) fail(); else signal.addEventListener("abort", fail);
  });
  const pending = assistantRequest("/assistant/drafts", "token", {}, controller.signal);
  controller.abort();
  await assert.rejects(pending, /cancelled or timed out/);
});

test("assistant request preserves network errors and tolerates empty success JSON", async () => {
  globalThis.fetch = async () => { throw new TypeError("Offline"); };
  await assert.rejects(assistantRequest("/assistant/drafts", "token"), /Offline/);
  globalThis.fetch = async () => new Response("", { status: 200 });
  assert.deepEqual(await assistantRequest("/assistant/drafts", "token"), {});
});

test.each([false, true])("text stream rejects invalid HTTP responses; JSON=%s", async json => {
  globalThis.fetch = async () => new Response(json ? '{"detail":"No access"}' : "bad gateway", { status: 403 });
  await assert.rejects(streamDraft("token", {}, new AbortController().signal, () => {}), json ? /No access/ : /Request failed/);
});

test("text stream rejects a missing body and ignores empty protocol lines", async () => {
  globalThis.fetch = async () => ({ ok: true, body: null });
  await assert.rejects(streamDraft("token", {}, new AbortController().signal, () => {}), /Streaming is unavailable/);
  globalThis.fetch = async () => new Response('\n \n' + encode([{ type: "done", draft }]) + '\n');
  assert.deepEqual(await streamDraft("token", {}, new AbortController().signal, () => {}), draft);
});
