import test from "node:test";
import assert from "node:assert/strict";
import { inspectGradeQuality, normalizeGradingText } from "../supabase/functions/_shared/gradingQuality.js";

test("normalization handles Japanese punctuation, spaces, and full-width text", () => {
  assert.equal(normalizeGradingText(" Ａ ＋ Ｂ。 "), "a+b");
});

test("detects an incorrect grade for an exact reference answer", () => {
  const result = inspectGradeQuality(
    { correct: false, score: 0, feedback: "違います", missingPoints: [] },
    { studentAnswer: "光合成", referenceAnswer: "光合成" }
  );
  assert.equal(result.suspicious, true);
  assert.ok(result.reasons.includes("exact_reference_match_marked_incorrect"));
});

test("detects contradictions between correctness and score without changing the grade", () => {
  const result = inspectGradeQuality(
    { correct: false, score: 95, feedback: "一部不足", missingPoints: ["理由"] },
    { studentAnswer: "回答", referenceAnswer: "模範解答" }
  );
  assert.ok(result.reasons.includes("incorrect_score_conflict"));
});

test("does not flag a consistent grade with a paraphrased answer", () => {
  const result = inspectGradeQuality(
    { correct: true, score: 90, feedback: "意味が正しく伝わっています", missingPoints: [] },
    { studentAnswer: "水が蒸発する", referenceAnswer: "水分が気体になる", requiredKeywords: [] }
  );
  assert.deepEqual(result, { suspicious: false, reasons: [] });
});

test("detects when all required keywords appear but the answer is marked incorrect", () => {
  const result = inspectGradeQuality(
    { correct: false, score: 30, feedback: "不足しています", missingPoints: [] },
    { studentAnswer: "光エネルギーを使い二酸化炭素と水から有機物をつくる", requiredKeywords: ["光エネルギー", "二酸化炭素", "水", "有機物"] }
  );
  assert.ok(result.reasons.includes("all_required_keywords_present_but_marked_incorrect"));
});
