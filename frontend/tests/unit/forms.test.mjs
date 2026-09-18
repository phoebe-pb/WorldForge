import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../../src/utils/forms.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText;
const forms = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

test("password validation accepts the boundary and reports the first meaningful rule violation", () => {
  assert.equal(forms.getPasswordError("Good1234"), "");
  assert.equal(forms.getPasswordError("Aa12345"), "Password must be at least 8 characters long.");
  assert.equal(forms.getPasswordError("PASSWORD1"), "Password must include a lowercase letter.");
  assert.equal(forms.getPasswordError("password1"), "Password must include an uppercase letter.");
  assert.equal(forms.getPasswordError("Password"), "Password must include a number.");
});

test("email-list parsing supports commas semicolons whitespace and removes empty entries", () => {
  assert.deepEqual(
    forms.parseEmailList("alice@example.com, bob@example.com;\ncarol@example.com   "),
    ["alice@example.com", "bob@example.com", "carol@example.com"],
  );
  assert.deepEqual(forms.parseEmailList(" , ; \n "), []);
});
