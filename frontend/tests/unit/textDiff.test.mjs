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

test("large document comparison retains complete original and replacement content", () => {
  const before = "Old lore. ".repeat(110), after = "New lore! ".repeat(110);
  const result = diffText(before, after);
  assert.equal(result.filter(s => s.kind !== "added").map(s => s.value).join(""), before);
  assert.equal(result.filter(s => s.kind !== "removed").map(s => s.value).join(""), after);
  assert.equal(result.length, 2);
});

test("absent values are empty while numeric zero remains visible", () => {
  assert.deepEqual(diffText(null, undefined), []);
  assert.deepEqual(diffText(null, 0), [{ value: "0", kind: "added" }]);
});
