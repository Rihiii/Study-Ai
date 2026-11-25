import test from "node:test";
import assert from "node:assert/strict";
import { normalizeQuestion, validateQuestion } from "../src/v3/domain/questions/questionModel.js";
import { prepareTemplateBatch } from "../src/v3/domain/questions/templateQuestionService.js";
import { calculateProgressFromRecords, rankWeakQuestions } from "../src/v3/domain/study/progressEngine.js";

test("normalizes V1 question fields without dropping explanation metadata", () => {
  const result = normalizeQuestion({ question: "免疫とは", category: "生物", type: "explain", answer: "体を守る仕組み", requiredKeywords: ["抗体"], keywordAliases: { 抗体: ["免疫グロブリン"] }, images: [{ url: "https://example.com/a.png", caption: "図" }] });
  assert.equal(result.type, "explain");
  assert.deepEqual(result.requiredKeywords, ["抗体"]);
  assert.deepEqual(result.keywordAliases, { 抗体: ["免疫グロブリン"] });
  assert.equal(result.images[0].caption, "図");
});

test("validates written and explain question requirements", () => {
  assert.equal(validateQuestion({ question: "Q", category: "生物", type: "written", answer: "A" }).valid, true);
  assert.equal(validateQuestion({ question: "Q", category: "生物", type: "explain", answer: "A", requiredKeywords: [] }).valid, false);
});

test("template batch prevents duplicate additions", () => {
  const result = prepareTemplateBatch([
    { id: "t1", question: "Q1", category: "生物", type: "written", answer: "A" },
    { id: "t2", question: "Q2", category: "生物", type: "written", answer: "B" }
  ], [{ templateId: "t1" }]);
  assert.equal(result.accepted.length, 1);
  assert.equal(result.skipped[0].id, "t1");
});

test("progress reconstruction and weakness ranking use learning records", () => {
  const progress = calculateProgressFromRecords([
    { question_id: "q1", is_correct: false, created_at: "2026-01-01T00:00:00Z" },
    { question_id: "q1", is_correct: false, created_at: "2026-01-02T00:00:00Z" },
    { question_id: "q2", is_correct: true, created_at: "2026-01-02T00:00:00Z" }
  ]);
  assert.equal(progress.q1.wrong_count, 2);
  assert.equal(progress.q2.consecutive_correct, 1);
  const ranked = rankWeakQuestions([{ id: "q1" }, { id: "q2" }], progress);
  assert.equal(ranked[0].question.id, "q1");
});
