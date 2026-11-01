import { afterEach, expect, test, vi } from "vitest";
import { streamImage } from "../../src/ai-assistant/imageApi";

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });
const draft = { id: "generation-1", status: "draft", target_name: "卫士" };
const path = "/assistant/images/generate/stream";

function response(chunks) {
  const reader = {
    read: vi.fn(), cancel: vi.fn().mockResolvedValue(undefined), releaseLock: vi.fn(),
  };
  for (const value of chunks) reader.read.mockResolvedValueOnce({ value, done: false });
  reader.read.mockResolvedValue({ done: true });
  return { reader, value: { ok: true, body: { getReader: () => reader } } };
}
const encode = text => new TextEncoder().encode(text);
const done = JSON.stringify({ type: "done", draft });

test("fragmented UTF-8 status, sources and previews complete one authenticated image draft", async () => {
  vi.useFakeTimers();
  const events = [
    { type: "status", message: "正在生成" }, { type: "sources", sources: [{ name: "卫士" }] },
    { type: "preview", b64_json: "aW1hZ2U=", mime_type: "image/jpeg" }, { type: "done", draft },
  ];
  const bytes = encode(events.map(e => JSON.stringify(e)).join("\n") + "\n");
  const r = response([...bytes].map(byte => new Uint8Array([byte])));
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(r.value));
  const signal = new AbortController().signal, onEvent = vi.fn();
  const remove = vi.spyOn(signal, "removeEventListener");
  await expect(streamImage(path, "token", { prompt: "卫士" }, draft.id, signal, onEvent)).resolves.toEqual(draft);
  expect(onEvent.mock.calls.map(call => call[0])).toEqual(events);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][1]).toMatchObject({
    method: "POST", headers: { Authorization: "Bearer token", "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: "卫士" }),
  });
  expect(r.reader.cancel).toHaveBeenCalledOnce();
  expect(r.reader.releaseLock).toHaveBeenCalledOnce();
  expect(remove).toHaveBeenCalledWith("abort", expect.any(Function));
  expect(vi.getTimerCount()).toBe(0);
});

test.each([done, "\n \n" + done + "\n\n"])("completion supports final records and empty lines: %s", async text => {
  const r = response([encode(text)]);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(r.value));
  await expect(streamImage(path, "token", {}, draft.id, new AbortController().signal, vi.fn())).resolves.toEqual(draft);
  expect(r.reader.releaseLock).toHaveBeenCalledOnce();
});

test.each([
  [JSON.stringify({ type: "preview", b64_json: "partial", mime_type: "image/jpeg" }) + "\n", "ended before completion"],
  [JSON.stringify({ type: "error", message: "Both providers unavailable" }) + "\n", "Both providers unavailable"],
  ["{invalid-json}\n", "JSON"],
])("incomplete or invalid streams release the reader without replaying generation", async (text, message) => {
  vi.useFakeTimers();
  const r = response([encode(text)]);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(r.value));
  const onEvent = vi.fn();
  await expect(streamImage(path, "token", {}, draft.id, new AbortController().signal, onEvent)).rejects.toThrow(message);
  expect(onEvent.mock.calls.some(([event]) => event.type === "done")).toBe(false);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(r.reader.cancel).toHaveBeenCalledOnce();
  expect(r.reader.releaseLock).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

test.each([401, 403, 429, 502])("HTTP %s fails before reading image bytes", async status => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: "Access or provider error" }), { status })));
  await expect(streamImage(path, "token", {}, draft.id, new AbortController().signal, vi.fn())).rejects.toThrow(
    status === 401 ? "Session expired" : "Access or provider error",
  );
  expect(fetch).toHaveBeenCalledTimes(1);
});

test.each([false, true])("stopping a pending stream confirms server cleanup; cleanup failure=%s", async cleanupFails => {
  vi.useFakeTimers();
  const caller = new AbortController();
  vi.stubGlobal("fetch", vi.fn((url, { signal }) => {
    if (url.endsWith("/stop")) return cleanupFails ? Promise.reject(new TypeError("Offline")) : Promise.resolve(new Response(null, { status: 204 }));
    return new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError"))));
  }));
  const result = streamImage(path, "token", {}, draft.id, caller.signal, vi.fn()).catch(error => error);
  caller.abort();
  expect((await result).message).toContain(cleanupFails ? "Could not confirm draft cleanup" : "No image draft was saved");
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1][0]).toContain(`/drafts/${draft.id}/stop`);
  expect(fetch.mock.calls[1][1]).toMatchObject({ method: "POST", body: "{}" });
  expect(vi.getTimerCount()).toBe(0);
});

test("the stream deadline waits 370 seconds then confirms cleanup without retrying generation", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", vi.fn((url, { signal }) => {
    if (url.endsWith("/stop")) return Promise.resolve(new Response(null, { status: 204 }));
    return new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError"))));
  }));
  const result = streamImage(path, "token", {}, draft.id, new AbortController().signal, vi.fn()).catch(error => error);
  await vi.advanceTimersByTimeAsync(369999);
  expect(fetch).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect((await result).message).toContain("Image generation timed out");
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
});

test("a non-JSON gateway error is actionable and does not open a stream", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Bad gateway", { status: 502 })));
  const emit = vi.fn();
  await expect(streamImage(path, "token", {}, draft.id, new AbortController().signal, emit)).rejects.toThrow("Request failed (502)");
  expect(emit).not.toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledOnce();
});

test("a reader cancellation failure cannot replace a confirmed completed draft", async () => {
  const r = response([encode(done + "\n")]);
  r.reader.cancel.mockRejectedValue(new Error("Reader already closed"));
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(r.value));
  await expect(streamImage(path, "token", {}, draft.id, new AbortController().signal, vi.fn())).resolves.toEqual(draft);
  expect(r.reader.releaseLock).toHaveBeenCalledOnce();
});

test("cleanup has its own ten-second deadline and reports unconfirmed deletion", async () => {
  vi.useFakeTimers();
  const caller = new AbortController();
  vi.stubGlobal("fetch", vi.fn((_url, { signal }) => new Promise((_resolve, reject) => {
    const fail = () => reject(new DOMException("Aborted", "AbortError"));
    if (signal.aborted) fail(); else signal.addEventListener("abort", fail, { once: true });
  })));
  const result = streamImage(path, "token", {}, draft.id, caller.signal, vi.fn()).catch(error => error);
  caller.abort();
  await vi.advanceTimersByTimeAsync(9999);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1][1].signal.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect((await result).message).toContain("Could not confirm draft cleanup");
  expect(fetch.mock.calls[1][1].signal.aborted).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});
