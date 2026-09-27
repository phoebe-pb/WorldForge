import assert from "node:assert/strict";
import { test } from "vitest";
import {
  listDeletedEntities,
  listDeletedRelationships,
  rollbackEntityVersion,
  rollbackRelationshipVersion,
} from "../../src/api/objectVersions.ts";

test("deleted object recovery uses the deleted-only lists and rollback endpoints", async () => {
  const calls = [];
  const api = async (path, options) => {
    calls.push([path, options]);
    return [];
  };

  await listDeletedEntities(api, "world / one");
  await listDeletedRelationships(api, "world / one");
  await rollbackEntityVersion(api, "entity-1", "version-1");
  await rollbackRelationshipVersion(api, "relationship-1", "version-2");

  assert.deepEqual(calls, [
    ["/entities?world_id=world%20%2F%20one&deleted_only=true", undefined],
    ["/relationships?world_id=world%20%2F%20one&deleted_only=true", undefined],
    ["/entities/entity-1/versions/version-1/rollback", { method: "POST" }],
    ["/relationships/relationship-1/versions/version-2/rollback", { method: "POST" }],
  ]);
});
