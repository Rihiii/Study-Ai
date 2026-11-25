import test from "node:test";
import assert from "node:assert/strict";
import { TEMPLATE_QUESTIONS, validateTemplateCatalog } from "../src/lib/templateCatalog.js";

test("template starter catalogue has unique IDs and complete question data", () => {
  assert.equal(validateTemplateCatalog(), true);
  assert.equal(new Set(TEMPLATE_QUESTIONS.map(item => item.id)).size, TEMPLATE_QUESTIONS.length);
  assert.equal(TEMPLATE_QUESTIONS.length, 25);
});

test("template starter catalogue covers the five initial study categories", () => {
  assert.deepEqual(
    [...new Set(TEMPLATE_QUESTIONS.map(item => item.category))].sort(),
    ["情報", "地理", "歴史", "生物", "物理"].sort()
  );
});
