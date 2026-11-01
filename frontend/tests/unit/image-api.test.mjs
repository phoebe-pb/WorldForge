import { afterEach, expect, test, vi } from "vitest";
import { imageBlob, imageRequest } from "../../src/ai-assistant/imageApi";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function pendingFetch() {
  vi.stubGlobal("fetch", vi.fn((_url, { signal }) => new Promise((_resolve, reject) => {
    if (signal.aborted) return reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
  })));
}

test("generation waits up to 370 seconds and never automatically repeats a timed-out request", async () => {
  vi.useFakeTimers();
  pendingFetch();
  const result = imageRequest("/assistant/images/d1/generate", "token", {}).catch(error => error);
  await vi.advanceTimersByTimeAsync(369999);
  expect(fetch.mock.calls[0][1].signal.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect((await result).message).toContain("generation may still finish");
  await vi.advanceTimersByTimeAsync(370000);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

test.each([false, true])("caller cancellation is honoured, including already-aborted signals (%s)", async alreadyAborted => {
  vi.useFakeTimers();
  pendingFetch();
  const controller = new AbortController();
  const remove = vi.spyOn(controller.signal, "removeEventListener");
  if (alreadyAborted) controller.abort();
  const result = imageRequest("/assistant/images/d1/generate", "token", {}, controller.signal).catch(error => error);
  if (!alreadyAborted) controller.abort();
  expect((await result).message).toContain("Refresh image drafts before retrying");
  expect(remove).toHaveBeenCalledWith("abort", expect.any(Function));
  expect(vi.getTimerCount()).toBe(0);
});

test.each([
  [401, { detail: "Unauthorized" }, "Session expired. Sign in again."],
  [409, { detail: { message: "Source changed; regenerate the brief" } }, "Source changed; regenerate the brief"],
  [422, { detail: [{ msg: "Prompt required" }, { message: "Invalid ratio" }] }, "Prompt required. Invalid ratio"],
  [429, { detail: "Provider quota exceeded" }, "Provider quota exceeded"],
  [502, null, "Request failed (502)"],
])("HTTP %s preserves the actionable error and does not retry generation", async (status, data, message) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(data ? JSON.stringify(data) : "Bad gateway", { status })));
  await expect(imageRequest("/assistant/images/d1/generate", "token", {})).rejects.toThrow(message);
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("a successful draft request sends edited data and releases cancellation resources", async () => {
  vi.useFakeTimers();
  const controller = new AbortController();
  const remove = vi.spyOn(controller.signal, "removeEventListener");
  const draft = { id: "d1", status: "prepared" };
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(draft))));
  await expect(imageRequest("/assistant/images/brief", "token", { prompt: "Edited prompt" }, controller.signal)).resolves.toEqual(draft);
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/assistant/images/brief"), expect.objectContaining({
    method: "POST", body: JSON.stringify({ prompt: "Edited prompt" }),
    headers: expect.objectContaining({ Authorization: "Bearer token" }),
  }));
  expect(remove).toHaveBeenCalledWith("abort", expect.any(Function));
  expect(vi.getTimerCount()).toBe(0);
});

test("listing drafts uses GET and an empty successful response is supported", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
  await expect(imageRequest("/assistant/images", "token")).resolves.toBeUndefined();
  expect(fetch.mock.calls[0][1]).toMatchObject({ method: "GET", body: undefined });
});

test("a dropped connection is surfaced once without replaying a potentially completed generation", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Network unavailable")));
  await expect(imageRequest("/assistant/images/d1/generate", "token", {})).rejects.toThrow("Network unavailable");
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("image download uses authenticated binary transport and forwards cancellation", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("image bytes", { headers: { "Content-Type": "image/jpeg" } })));
  const signal = new AbortController().signal;
  expect(await (await imageBlob("/assistant/images/d1/content", "token", signal)).text()).toBe("image bytes");
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/assistant/images/d1/content"), expect.objectContaining({
    headers: expect.objectContaining({ Authorization: "Bearer token" }), signal: expect.any(AbortSignal),
  }));
});
