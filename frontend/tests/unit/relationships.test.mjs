import assert from "node:assert/strict";
import { afterEach, test } from "vitest";
import * as graphApi from "../../src/api/relationships.ts";

const originalDateNow = Date.now;
afterEach(() => {
  Date.now = originalDateNow;
  graphApi.invalidateWorldGraphCache();
});

test("world graph requests are cached per world until explicitly invalidated", async () => {
  const calls = [];
  const api = async (path) => {
    calls.push(path);
    return { world_id: path, nodes: [], edges: [] };
  };

  const first = await graphApi.getWorldGraph(api, "world-1");
  const second = await graphApi.getWorldGraph(api, "world-1");
  assert.equal(first, second);
  assert.deepEqual(calls, ["/worlds/world-1/graph"]);

  graphApi.invalidateWorldGraphCache("world-1");
  await graphApi.getWorldGraph(api, "world-1");
  assert.equal(calls.length, 2);
});

test("concurrent world graph consumers share one in-flight request", async () => {
  let resolveGraph;
  const pendingGraph = new Promise((resolve) => {
    resolveGraph = resolve;
  });
  let calls = 0;
  const api = () => {
    calls += 1;
    return pendingGraph;
  };

  const first = graphApi.getWorldGraph(api, "world-1");
  const second = graphApi.getWorldGraph(api, "world-1");

  assert.equal(first, second);
  assert.equal(calls, 1);
  resolveGraph({ world_id: "world-1", nodes: [], edges: [] });
  await first;
});

test("an expired world graph cache entry is refreshed", async () => {
  let now = 1_000;
  Date.now = () => now;
  let calls = 0;
  const api = async () => ({ world_id: `response-${++calls}`, nodes: [], edges: [] });

  assert.equal((await graphApi.getWorldGraph(api, "world-1")).world_id, "response-1");
  now += 60_001;
  assert.equal((await graphApi.getWorldGraph(api, "world-1")).world_id, "response-2");
});

test("a failed world graph request is not cached and can be retried", async () => {
  let calls = 0;
  const api = async () => {
    calls += 1;
    if (calls === 1) throw new Error("temporary failure");
    return { world_id: "world-1", nodes: [], edges: [] };
  };

  await assert.rejects(graphApi.getWorldGraph(api, "world-1"), /temporary failure/);
  assert.equal((await graphApi.getWorldGraph(api, "world-1")).world_id, "world-1");
  assert.equal(calls, 2);
});

test("invalidating one world leaves other world graph caches intact", async () => {
  const calls = [];
  const api = async (path) => {
    calls.push(path);
    return { world_id: path, nodes: [], edges: [] };
  };

  await graphApi.getWorldGraph(api, "world-1");
  await graphApi.getWorldGraph(api, "world-2");
  graphApi.invalidateWorldGraphCache("world-1");
  await graphApi.getWorldGraph(api, "world-1");
  await graphApi.getWorldGraph(api, "world-2");

  assert.deepEqual(calls, [
    "/worlds/world-1/graph",
    "/worlds/world-2/graph",
    "/worlds/world-1/graph",
  ]);
});

test("invalidating an in-flight graph prevents its late response from replacing a newer graph", async () => {
  let finishOld;
  const old = new Promise(resolve => { finishOld = resolve; });
  let calls = 0;
  const fresh = { world_id: "world-1", nodes: [{ id: "new" }], edges: [] };
  const api = () => ++calls === 1 ? old : Promise.resolve(fresh);
  const stale = graphApi.getWorldGraph(api, "world-1");
  graphApi.invalidateWorldGraphCache("world-1");
  assert.equal(await graphApi.getWorldGraph(api, "world-1"), fresh);
  finishOld({ world_id: "world-1", nodes: [{ id: "deleted" }], edges: [] });
  await stale;
  assert.equal(await graphApi.getWorldGraph(api, "world-1"), fresh);
  assert.equal(calls, 2);
});
