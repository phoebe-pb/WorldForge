import { afterEach, expect, test, vi } from "vitest";
import { API_BASE, requestApi } from "../../src/api/client.ts";
import { listEntityVersions, listRelationshipVersions } from "../../src/api/objectVersions.ts";
import { avatarPath } from "../../src/api/profile.ts";
import { worldCoverPath } from "../../src/api/worldCovers.ts";
import { listWorldRelationships, listEntityRelationships, createRelationship, updateRelationship, deleteRelationship } from "../../src/api/relationships.ts";

afterEach(() => vi.unstubAllGlobals());
const api = (path, options) => requestApi(path, "test-session", options);

test.each([
  ["entity", listEntityVersions, "/entities/e1/versions"],
  ["relationship", listRelationshipVersions, "/relationships/e1/versions"],
])("%s history preserves server version ordering and authenticates the read", async (_kind, list, path) => {
  const versions = [{ id: "v2", version_no: 2 }, { id: "v1", version_no: 1 }];
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(versions)));
  vi.stubGlobal("fetch", fetch);
  await expect(list(api, "e1")).resolves.toEqual(versions);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][0]).toBe(API_BASE + path);
  expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer test-session");
});

test.each([
  ["avatar", stamp => avatarPath(stamp), "/auth/me/avatar"],
  ["cover", stamp => worldCoverPath("w1", stamp), "/worlds/w1/cover"],
])("the %s cache URL preserves a timezone-bearing revision as one query value", (_kind, path, pathname) => {
  const stamp = "2026-10-30T11:00:00+11:00";
  const url = new URL(path(stamp), "https://example.test");
  expect(url.pathname).toBe(pathname);
  expect([...url.searchParams]).toEqual([["v", stamp]]);
});

test("world relationship reads encode the complete world identifier into one query value", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response("[]"));
  vi.stubGlobal("fetch", fetch);
  await expect(listWorldRelationships(api, "world / one&two")).resolves.toEqual([]);
  const url = new URL(fetch.mock.calls[0][0]);
  expect(url.pathname.endsWith("/relationships")).toBe(true);
  expect([...url.searchParams]).toEqual([["world_id", "world / one&two"]]);
  expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer test-session");
});

test("entity relationship reads retain the requested entity and both edge directions", async () => {
  const edges = [{ id: "r1", source_entity_id: "e1", target_entity_id: "e2" }, { id: "r2", source_entity_id: "e3", target_entity_id: "e1" }];
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(edges)));
  vi.stubGlobal("fetch", fetch);
  await expect(listEntityRelationships(api, "e1")).resolves.toEqual(edges);
  expect(fetch.mock.calls[0][0]).toBe(`${API_BASE}/relationships/entity/e1`);
});

test("canonical relationship creation sends authenticated endpoints and the custom label", async () => {
  const payload = { world_id: "w1", source_entity_id: "e1", target_entity_id: "e2", label: "守护", description: "Line one\nLine two" };
  const saved = { id: "r1", ...payload, current_version: 1 };
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(saved), { status: 201 }));
  vi.stubGlobal("fetch", fetch);
  await expect(createRelationship(api, payload)).resolves.toEqual(saved);
  expect(fetch).toHaveBeenCalledTimes(1);
  const [url, options] = fetch.mock.calls[0];
  expect(url).toBe(`${API_BASE}/relationships`);
  expect(options.method).toBe("POST");
  expect(options.headers.Authorization).toBe("Bearer test-session");
  expect(JSON.parse(options.body)).toEqual(payload);
});

test("relationship edits send only requested fields, including an intentionally cleared description", async () => {
  const patch = { description: "" };
  const saved = { id: "r1", label: "knows", description: "", current_version: 2 };
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(saved)));
  vi.stubGlobal("fetch", fetch);
  await expect(updateRelationship(api, "r1", patch)).resolves.toEqual(saved);
  const [url, options] = fetch.mock.calls[0];
  expect(url).toBe(`${API_BASE}/relationships/r1`);
  expect(options.method).toBe("PATCH");
  expect(JSON.parse(options.body)).toEqual({ description: "" });
});

test("successful relationship deletion accepts 204 without parsing a nonexistent JSON body", async () => {
  const response = new Response(null, { status: 204 });
  const json = vi.spyOn(response, "json");
  const fetch = vi.fn().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetch);
  await expect(deleteRelationship(api, "r1")).resolves.toBeNull();
  expect(fetch.mock.calls[0][0]).toBe(`${API_BASE}/relationships/r1`);
  expect(fetch.mock.calls[0][1].method).toBe("DELETE");
  expect(json).not.toHaveBeenCalled();
});
