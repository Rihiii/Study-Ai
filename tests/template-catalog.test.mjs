import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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

test("template library uses the new catalog and preserves source IDs when saving", async () => {
  const component = await readFile(new URL("../src/TemplateLibrary.jsx", import.meta.url), "utf8");
  const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
  assert.match(component, /templateId:\s*item\.id/);
  assert.match(component, /loadQuestionPage/);
  assert.match(component, /saveQuestions/);
  assert.match(app, /activePage === "templates" \? <TemplateLibrary/);
  assert.match(app, /onNavigate\("templates"\)/);
});
