import { afterEach, expect, test, vi } from "vitest";
import { API_BASE, ApiRequestError, requestApi } from "../../src/api/client.ts";
import { listWorldVersions } from "../../src/api/worldVersions.ts";

afterEach(() => vi.unstubAllGlobals());

test.each([
  ["empty activity", []],
  ["committed activity", [
    { id: "v2", version_label: "1.0.1", changes: [{ target_type: "entity", target_id: "e1", action: "update" }] },
    { id: "v1", version_label: "1.0.0", changes: [] },
  ]],
])("world history returns %s through the authenticated HTTP client", async (_label, versions) => {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(versions)));
  vi.stubGlobal("fetch", fetch);

  const result = await listWorldVersions((path, options) => requestApi(path, "test-session", options), "world-1");

  expect(result).toEqual(versions);
  expect(fetch).toHaveBeenCalledTimes(1);
  const [url, options] = fetch.mock.calls[0];
  expect(url).toBe(`${API_BASE}/worlds/world-1/versions`);
  expect(options.method ?? "GET").toBe("GET");
  expect(options.body).toBeUndefined();
  expect(options.headers.Authorization).toBe("Bearer test-session");
});

test.each([401, 403, 404, 500])("world history preserves HTTP %i instead of presenting an empty activity list", async status => {
  const expired = vi.fn();
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: "History unavailable" }), { status }));
  vi.stubGlobal("fetch", fetch);

  await expect(listWorldVersions((path, options) => requestApi(path, "test-session", options, expired), "world-1"))
    .rejects.toMatchObject({ name: "ApiRequestError", status,
      message: status === 401 ? "Your session has expired. Please log in again." : "History unavailable" });
  expect(expired).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("a disconnected history request remains an error and is not retried automatically", async () => {
  const fetch = vi.fn().mockRejectedValue(new TypeError("Offline"));
  vi.stubGlobal("fetch", fetch);
  const pending = listWorldVersions((path, options) => requestApi(path, "test-session", options), "world-1");
  await expect(pending).rejects.toBeInstanceOf(ApiRequestError);
  await expect(pending).rejects.toMatchObject({ status: undefined, message: expect.stringContaining("Could not connect") });
  expect(fetch).toHaveBeenCalledTimes(1);
});
