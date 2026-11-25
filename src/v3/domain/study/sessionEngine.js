import { normalizeQuestion } from "../questions/questionModel.js";
import { prioritizeStudyQuestions } from "./progressEngine.js";

export function filterStudyQuestions(questions = [], filters = {}) {
  return questions.filter((source) => {
    const question = normalizeQuestion(source);
    if (filters.category && filters.category !== "すべて" && question.category !== filters.category) return false;
    if (filters.chapter && filters.chapter !== "すべて" && question.chapter !== filters.chapter) return false;
    if (filters.difficulty && filters.difficulty !== "all" && question.difficulty !== filters.difficulty) return false;
    if (filters.type && filters.type !== "all" && question.type !== filters.type) return false;
    return true;
  });
}

export function createStudySession({ questions = [], progressById = {}, count = 10, filters = {}, weakOnly = false, random = Math.random } = {}) {
  const filtered = filterStudyQuestions(questions, filters);
  const pool = weakOnly
    ? filtered.filter((question) => {
        const id = String(question.cloudId ?? question.id ?? "");
        const progress = progressById[id];
        return Boolean(progress && (Number(progress.weakness_score) > 0 || Number(progress.wrong_count) > 0 || progress.manual_review));
      })
    : filtered;
  const prioritized = prioritizeStudyQuestions(pool, progressById, random);
  const safeCount = Math.max(1, Math.min(300, Math.trunc(Number(count) || 10)));
  return prioritized.slice(0, safeCount);
}

const normalizeAnswer = (value) => String(value ?? "").normalize("NFKC").toLowerCase().replace(/[\s　、。.,，．・:：;；!！?？「」『』（）()]/g, "");

export function gradeObjectiveAnswer(question, response) {
  const q = normalizeQuestion(question);
  if (q.type === "single" || q.type === "multiple") {
    const selected = [...new Set((response?.selectedOptions ?? []).map(Number))].sort((a, b) => a - b);
    const expected = [...q.correctAnswers].sort((a, b) => a - b);
    return selected.length === expected.length && selected.every((value, index) => value === expected[index]);
  }
  if (q.type === "ordering") {
    const actual = response?.orderedItems ?? [];
    const expected = q.correctOrder.map((index) => q.options[index]);
    return actual.length === expected.length && actual.every((value, index) => value === expected[index]);
  }
  if (q.type === "written") return normalizeAnswer(response?.text) === normalizeAnswer(q.answer);
  return null;
}

export function createEmptyResponse() {
  return { text: "", selectedOptions: [], orderedItems: [], checked: false, isCorrect: null };
}

export function createVersionedSessionSnapshot(session) {
  return { version: 1, savedAt: new Date().toISOString(), ...session };
}

export function restoreSessionSnapshot(snapshot, currentQuestions = []) {
  if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.questionIds)) return null;
  const byId = new Map(currentQuestions.map((question) => [String(question.cloudId ?? question.id), question]));
  const questions = snapshot.questionIds.map((id) => byId.get(String(id))).filter(Boolean);
  if (!questions.length) return null;
  return { ...snapshot, questions, currentIndex: Math.max(0, Math.min(Number(snapshot.currentIndex) || 0, questions.length - 1)) };
}
