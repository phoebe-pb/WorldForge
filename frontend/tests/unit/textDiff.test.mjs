import assert from "node:assert/strict";
import { test } from "vitest";
import { diffText } from "../../src/utils/textDiff.ts";

test("word diff preserves shared text and marks replacements", () => {
  assert.deepEqual(diffText("The old tower", "The new tower"), [
    { value: "The ", kind: "equal" },
    { value: "new", kind: "added" },
    { value: "old", kind: "removed" },
    { value: " tower", kind: "equal" },
  ]);
});

test("word diff handles empty values", () => {
  assert.deepEqual(diffText("", "New lore"), [{ value: "New lore", kind: "added" }]);
  assert.deepEqual(diffText("Old lore", ""), [{ value: "Old lore", kind: "removed" }]);
});
