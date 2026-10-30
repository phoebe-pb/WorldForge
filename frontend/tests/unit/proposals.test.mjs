import { afterEach, expect, test, vi } from "vitest";
import { API_BASE, requestApi } from "../../src/api/client.ts";
import {
  listWorldProposals, submitEntityProposal, updateEntityProposal,
  submitRelationshipProposal, updateRelationshipProposal,
  reviewEntityProposal, reviewProposal, resolveProposal,
} from "../../src/api/proposals.ts";

// Keep the wrappers and HTTP client real; replace only the network boundary.
const api = (path, options) => requestApi(path, "test-reviewer", options);
const entity = {
  world_id: "w1", entity_type_id: "character", name: 'Eira "North"',
  summary: "First line\n第二行", body: "", attributes: { rank: 0, active: false, note: null },
};
const relationship = {
  world_id: "w1", source_entity_id: "e1", target_entity_id: "e2", label: "knows",
  description: "", action_type: "create",
};

afterEach(() => vi.unstubAllGlobals());

function respond(value, status = 200) {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(value), { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function expectRequest(fetch, path, method, body) {
  expect(fetch).toHaveBeenCalledTimes(1);
  const [url, options] = fetch.mock.calls[0];
  expect(url).toBe(`${API_BASE}${path}`);
  expect(options.method ?? "GET").toBe(method);
  expect(options.headers.Authorization).toBe("Bearer test-reviewer");
  expect(options.headers["Content-Type"]).toBe("application/json");
  expect(options.body === undefined ? undefined : JSON.parse(options.body)).toEqual(body);
}

test("world proposals retain server review/conflict metadata for the requested world", async () => {
  const proposals = [{ id: "p1", target_type: "entity", status: "conflict", conflicting_fields: ["summary"], base_version_no: 2 }];
  const fetch = respond(proposals);
  await expect(listWorldProposals(api, "w1")).resolves.toEqual(proposals);
  expectRequest(fetch, "/worlds/w1/proposals", "GET", undefined);
});

test.each([
  ["create", { ...entity, action_type: "create", entity_id: null }],
  ["rollback", { ...entity, entity_id: "e1", action_type: "rollback", rollback_target_version_id: "v1" }],
])("submitting an entity %s retains its exact payload and pending proposal response", async (_action, payload) => {
  const original = structuredClone(payload);
  const saved = { id: "p1", target_type: "entity", status: "pending", proposed_snapshot: payload };
  const fetch = respond(saved, 201);
  await expect(submitEntityProposal(api, payload)).resolves.toEqual(saved);
  expectRequest(fetch, "/proposals/entities", "POST", original);
  expect(payload).toEqual(original);
});

test("editing a pending entity proposal PATCHes the proposal rather than the canonical entity", async () => {
  const payload = { ...entity, entity_id: "e1", action_type: "update" };
  const saved = { id: "p1", status: "pending", proposed_snapshot: payload };
  const fetch = respond(saved);
  await expect(updateEntityProposal(api, "p1", payload)).resolves.toEqual(saved);
  expectRequest(fetch, "/proposals/entities/p1", "PATCH", payload);
});

test("relationship creation submits endpoints and an empty optional description as a proposal", async () => {
  const saved = { id: "p2", target_type: "relationship", status: "pending" };
  const fetch = respond(saved, 201);
  await expect(submitRelationshipProposal(api, relationship)).resolves.toEqual(saved);
  expectRequest(fetch, "/proposals/relationships", "POST", relationship);
});

test("editing a relationship proposal preserves its target and requested delete action", async () => {
  const payload = { ...relationship, relationship_id: "r1", action_type: "delete" };
  const fetch = respond({ id: "p2", status: "pending" });
  await expect(updateRelationshipProposal(api, "p2", payload)).resolves.toMatchObject({ status: "pending" });
  expectRequest(fetch, "/proposals/relationships/p2", "PATCH", payload);
});

test.each(["approved", "rejected"])("the entity review helper sends the explicit %s decision", async decision => {
  const fetch = respond({ id: "p1", status: decision });
  await expect(reviewEntityProposal(api, "p1", decision)).resolves.toEqual({ id: "p1", status: decision });
  expectRequest(fetch, "/proposals/entities/p1/review", "POST", { decision });
});

test.each([
  ["entity", "approved", "/proposals/entities/p1/review"],
  ["entity", "rejected", "/proposals/entities/p1/review"],
  ["relationship", "approved", "/proposals/relationships/p1/review"],
  ["relationship", "rejected", "/proposals/relationships/p1/review"],
  ["image", "approved", "/assistant/images/drafts/p1/review"],
  ["image", "rejected", "/assistant/images/drafts/p1/review"],
])("%s proposal review routes %s to its own resource", async (target_type, decision, path) => {
  const reviewed = { id: "p1", target_type, status: decision, reviewed_by_name: "Owner" };
  const fetch = respond(reviewed);
  await expect(reviewProposal(api, { id: "p1", target_type }, decision)).resolves.toEqual(reviewed);
  expectRequest(fetch, path, "POST", { decision });
});

test.each([
  ["entity", { name: "Reconciled", summary: "Keep current", attributes: { rank: 0 } }, "/proposals/entities/p1/resolve"],
  ["relationship", { ...relationship, label: "supports" }, "/proposals/relationships/p1/resolve"],
])("%s conflict resolution preserves chosen fields and remains resolved rather than approved", async (target_type, resolved_snapshot, path) => {
  const original = structuredClone(resolved_snapshot);
  const saved = { id: "p1", target_type, status: "resolved", resolved_snapshot };
  const fetch = respond(saved);
  await expect(resolveProposal(api, { id: "p1", target_type }, resolved_snapshot)).resolves.toEqual(saved);
  expectRequest(fetch, path, "POST", { resolved_snapshot: original });
  expect(resolved_snapshot).toEqual(original);
});

test.each(["/entities/e1/resources/original/content?v=1", ""])("image resolution binds the choice to the observed image revision %j", async currentImage => {
  const proposal = { id: "image-p1", target_type: "image", current_snapshot: { image: currentImage } };
  const chosen = { image: "/assistant/images/drafts/image-p1/content", summary: "must not overwrite summary", resolution_base_image: "forged" };
  const fetch = respond({ id: "image-p1", status: "resolved" });
  await expect(resolveProposal(api, proposal, chosen)).resolves.toMatchObject({ status: "resolved" });
  expectRequest(fetch, "/assistant/images/drafts/image-p1/resolve", "POST", {
    resolved_snapshot: { image: chosen.image, resolution_base_image: currentImage },
  });
  expect(proposal.current_snapshot.image).toBe(currentImage);
  expect(chosen.resolution_base_image).toBe("forged");
});

test.each([null, undefined])("an image proposal without a current snapshot does not invent a revision: %s", async current_snapshot => {
  const fetch = respond({ detail: "The world changed while resolving this image" }, 409);
  await expect(resolveProposal(api, { id: "image-p1", target_type: "image", current_snapshot }, { image: "/draft-image" }))
    .rejects.toMatchObject({ status: 409, message: "The world changed while resolving this image" });
  expectRequest(fetch, "/assistant/images/drafts/image-p1/resolve", "POST", { resolved_snapshot: { image: "/draft-image" } });
});

test.each([
  [403, () => reviewProposal(api, { id: "p1", target_type: "entity" }, "approved"), "Review permission required"],
  [409, () => reviewProposal(api, { id: "p1", target_type: "relationship" }, "approved"), "Proposal has conflicts"],
  [409, () => resolveProposal(api, { id: "p1", target_type: "image", current_snapshot: { image: "old" } }, { image: "new" }), "The world changed"],
  [422, () => submitEntityProposal(api, entity), "Invalid entity fields"],
])("proposal HTTP %i is surfaced without a second write", async (status, action, detail) => {
  const fetch = respond({ detail }, status);
  await expect(action()).rejects.toMatchObject({ name: "ApiRequestError", status, message: detail });
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("a lost review response is reported as uncertain and never automatically resubmitted", async () => {
  const fetch = vi.fn().mockRejectedValue(new TypeError("Connection closed"));
  vi.stubGlobal("fetch", fetch);
  await expect(reviewProposal(api, { id: "p1", target_type: "entity" }, "approved"))
    .rejects.toMatchObject({ status: undefined, message: expect.stringContaining("Could not connect") });
  expect(fetch).toHaveBeenCalledTimes(1);
});
