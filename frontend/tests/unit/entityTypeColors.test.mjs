import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../../src/components/knowledge-graph/entityTypeColors.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText;
const colours = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

test("configured and predefined entity colours take precedence over custom fallback colours", () => {
  assert.equal(colours.getEntityTypeColor("Character"), "#B5432E");
  assert.equal(colours.getEntityTypeColor("  ORGANIZATION  "), "#3D7EA6");
  assert.equal(colours.getEntityTypeColor("Character", "#123456"), "#123456");
});

test("custom entity colours are deterministic while a blank type uses the neutral fallback", () => {
  const first = colours.getEntityTypeColor("Creature");

  assert.equal(first, colours.getEntityTypeColor(" creature "));
  assert.ok(colours.CUSTOM_COLOR_PALETTE.includes(first));
  assert.equal(colours.getEntityTypeColor("   "), "#64748B");
});
