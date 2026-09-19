import assert from "node:assert/strict";
import { test } from "vitest";
import * as colours from "../../src/components/knowledge-graph/entityTypeColors.ts";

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
