import { afterEach, expect, test, vi } from "vitest";
import assert from "node:assert/strict";

import { ApiRequestError, requestApi, requestApiBlob } from "../../src/api/client.ts";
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


afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("a slow entity delete can complete after the regular ten-second read deadline", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", vi.fn((_url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    setTimeout(() => resolve(new Response(null, { status: 204 })), 15000);
  })));
  const request = requestApi("/entities/e1", "token", { method: "DELETE" });
  await vi.advanceTimersByTimeAsync(15000);
  await expect(request).resolves.toBeNull();
});

test.each([
  ["GET", "/entities/e1", 120000],
  ["DELETE", "/entities/e1", 120000],
])("%s %s times out with an uncertain outcome instead of an HTTP rejection", async (method, path, deadline) => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", vi.fn((_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
  })));
  const checked = requestApi(path, "token", { method }).catch(error => error);
  await vi.advanceTimersByTimeAsync(deadline - 1);
  expect(fetch.mock.calls[0][1].signal.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  const error = await checked;
  expect(error).toBeInstanceOf(ApiRequestError);
  expect(error.status).toBeUndefined();
  expect(error.message).toContain("did not respond");
});

test("HTTP errors retain their status so a missing entity can be distinguished from access denial", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: "Entity not found" }), { status: 404 })));
  await expect(requestApi("/entities/e1", "token")).rejects.toMatchObject({ status: 404, message: "Entity not found" });
});

test("multipart photo uploads preserve the browser boundary and authenticated ownership", async () => {
  const body = new FormData();
  body.append("file", new Blob(["photo"], { type: "image/png" }), "photo.png");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ avatar_url: "/photo" }))));
  await requestApi("/users/me/avatar", "token", { method: "POST", body });
  const options = fetch.mock.calls[0][1];
  expect(options.body).toBe(body);
  expect(options.headers.Authorization).toBe("Bearer token");
  expect(options.headers).not.toHaveProperty("Content-Type");
});

test("guest reads omit authorization rather than sending an empty bearer token", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("[]")));
  await requestApi("/worlds", "");
  expect(fetch.mock.calls[0][1].headers).not.toHaveProperty("Authorization");
});

test.each(["/worlds", "/auth/login"])("401 handling distinguishes an expired session from rejected credentials: %s", async path => {
  const expired = vi.fn();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: "Invalid credentials" }), { status: 401 })));
  await expect(requestApi(path, "token", {}, expired)).rejects.toMatchObject({
    status: 401, message: path.startsWith("/auth/") ? "Invalid credentials" : "Your session has expired. Please log in again.",
  });
  expect(expired).toHaveBeenCalledTimes(path.startsWith("/auth/") ? 0 : 1);
});

test("field validation errors are readable and retain their HTTP status", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
    detail: [{ msg: "Name required" }, { message: "Invalid visibility" }, {}],
  }), { status: 422 })));
  await expect(requestApi("/worlds", "token", { method: "POST" })).rejects.toMatchObject({
    status: 422, message: "Name required. Invalid visibility",
  });
});

test("protected image bytes are returned with authenticated headers", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("image bytes", { headers: { "Content-Type": "image/png" } })));
  const result = await requestApiBlob("/images/private", "token");
  expect(result.type).toBe("image/png");
  expect(await result.text()).toBe("image bytes");
  expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer token");
});

test.each([401, 403])("an image HTTP %s reports session expiry only for 401", async status => {
  const expired = vi.fn();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: "Access denied" }), { status })));
  await expect(requestApiBlob("/images/private", "token", {}, expired)).rejects.toThrow(
    status === 401 ? "Your session has expired. Please log in again." : "Access denied",
  );
  expect(expired).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
});

test("an image read stops after 120 seconds", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", vi.fn((_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
  })));
  const result = requestApiBlob("/images/private", "token").catch(error => error);
  await vi.advanceTimersByTimeAsync(119999);
  expect(fetch.mock.calls[0][1].signal.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect((await result).message).toContain("timed out");
  expect(vi.getTimerCount()).toBe(0);
});

test("image network failures produce an actionable resource error", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Offline")));
  await expect(requestApiBlob("/images/private", "token")).rejects.toThrow("Could not load the requested image resource.");
});

test.each([
  ["JSON", requestApi],
  ["image", requestApiBlob],
])("a non-JSON gateway failure retains a readable %s request error", async (_kind, request) => {
  const fetch = vi.fn().mockResolvedValue(new Response("<h1>Bad Gateway</h1>", {
    status: 502, statusText: "Bad Gateway", headers: { "Content-Type": "text/html" },
  }));
  vi.stubGlobal("fetch", fetch);
  await expect(request("/protected-resource", "token")).rejects.toThrow("Bad Gateway");
  expect(fetch).toHaveBeenCalledTimes(1);
});
