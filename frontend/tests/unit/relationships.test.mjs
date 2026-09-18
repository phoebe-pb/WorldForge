import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../../src/api/relationships.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText;
const graphApi = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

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
