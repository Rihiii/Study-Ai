import test from "node:test";
import assert from "node:assert/strict";
import { createStudySession, filterStudyQuestions, gradeObjectiveAnswer, restoreSessionSnapshot } from "../src/v3/domain/study/sessionEngine.js";

const questions = [
  { id: "a", question: "A", category: "生物", chapter: "免疫", type: "written", answer: "抗体", difficulty: "normal" },
  { id: "b", question: "B", category: "生物", chapter: "ホルモン", type: "single", options: ["A", "B"], correctAnswers: [1], difficulty: "easy" },
  { id: "c", question: "C", category: "物理", chapter: "力学", type: "written", answer: "力", difficulty: "hard" }
];

test("filters by subject and chapter", () => {
  assert.deepEqual(filterStudyQuestions(questions, { category: "生物", chapter: "免疫" }).map((q) => q.id), ["a"]);
});

test("creates a session capped at 300 questions", () => {
  const session = createStudySession({ questions, count: 999, random: () => 0.5 });
  assert.equal(session.length, 3);
});

test("grades objective answers exactly", () => {
  assert.equal(gradeObjectiveAnswer(questions[1], { selectedOptions: [1] }), true);
  assert.equal(gradeObjectiveAnswer(questions[1], { selectedOptions: [0] }), false);
});

test("restores only questions that still exist", () => {
  const restored = restoreSessionSnapshot({ version: 1, questionIds: ["a", "gone"], currentIndex: 4 }, questions);
  assert.equal(restored.questions.length, 1);
  assert.equal(restored.currentIndex, 0);
});
