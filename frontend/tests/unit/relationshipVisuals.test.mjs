import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../../src/components/knowledge-graph/relationshipVisuals.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText;
const visuals = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

test("reciprocal detection requires reverse endpoints and an equivalent normalized label", () => {
  const edge = { id: "forward", source_entity_id: "a", target_entity_id: "b", label: "  Knows  " };
  const reverse = { id: "reverse", source_entity_id: "b", target_entity_id: "a", label: "knows" };
  const reverseDifferentLabel = { id: "other", source_entity_id: "b", target_entity_id: "a", label: "trusts" };
  const sameDirection = { id: "parallel", source_entity_id: "a", target_entity_id: "b", label: "knows" };

  assert.equal(visuals.findReciprocalEdge(edge, [edge, reverseDifferentLabel, sameDirection]), null);
  assert.deepEqual(visuals.findReciprocalEdge(edge, [edge, reverse]), reverse);
});

test("a single graph edge is straight and is not marked parallel or reciprocal", () => {
  const edge = { id: "one", source_entity_id: "a", target_entity_id: "b", label: "knows" };

  assert.deepEqual(visuals.getEdgeVisualCurve(edge, [edge]), {
    controlPointDistance: 0,
    isParallel: false,
    isReciprocal: false,
    labelOffset: 0,
  });
});

test("multiple edges between a node pair receive distinct deterministic curves", () => {
  const edges = [
    { id: "first", source_entity_id: "a", target_entity_id: "b", label: "knows" },
    { id: "second", source_entity_id: "a", target_entity_id: "b", label: "trusts" },
    { id: "third", source_entity_id: "b", target_entity_id: "a", label: "knows" },
  ];
  const curves = edges.map((edge) => visuals.getEdgeVisualCurve(edge, edges));

  assert.deepEqual(curves.map((curve) => curve.controlPointDistance), [-52, 0, -52]);
  assert.deepEqual(curves.map((curve) => curve.labelOffset), [-9, 0, 9]);
  assert.deepEqual(curves.map((curve) => curve.isReciprocal), [true, false, true]);
  assert.ok(curves.every((curve) => curve.isParallel));
});
