import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Compile the actual AI transport, stubbing only the shared CRUD module boundary.
const source = readFileSync(new URL("../../src/ai-assistant/api.ts", import.meta.url), "utf8").replace(
  'import { API_BASE, formatApiError } from "../api/client";',
  'const API_BASE = "/api"; const formatApiError = (detail: unknown, fallback: string) => typeof detail === "string" ? detail : fallback;',
);
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
const { streamDraft } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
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
