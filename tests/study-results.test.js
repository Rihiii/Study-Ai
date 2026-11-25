import test from 'node:test'
import assert from 'node:assert/strict'
import { buildStudyResultSummary } from '../src/v2/features/study/studyResults.js'

const questions = Array.from({ length: 8 }, (_, index) => ({
  id: `q${index + 1}`,
  question: `Question ${index + 1}`,
}))

const answers = {
  0: { checked: true, isCorrect: true },
  1: { checked: true, isCorrect: false },
  2: { checked: false, isCorrect: false },
  3: { checked: true, isCorrect: true },
  4: { checked: true, isCorrect: true },
  5: { checked: true, isCorrect: false },
  6: { checked: true, isCorrect: false },
  7: { checked: true, isCorrect: false },
}

function build(overrides = {}) {
  return buildStudyResultSummary({
    studyQuestions: questions,
    answersByQuestion: answers,
    questionProgress: {
      q1: { manual_review: true, weakness_score: 0 },
      q6: { manual_review: false, weakness_score: 1 },
      q8: { manual_review: false, weakness_score: 3 },
    },
    emptyAnswer: { checked: false },
    getQuestionKey: (question) => question.id,
    getAnswerCorrectness: (_question, answer) => answer.isCorrect,
    getProgress: (question, progress) => progress[question.id] || {
      manual_review: false,
      weakness_score: 0,
    },
    ...overrides,
  })
}

test('session result totals and accuracy remain based on answered questions', () => {
  const result = build()
  assert.equal(result.total, 8)
  assert.equal(result.answeredItems.length, 7)
  assert.equal(result.correctItems.length, 3)
  assert.equal(result.incorrectItems.length, 4)
  assert.equal(result.unansweredItems.length, 1)
  assert.equal(result.percentage, 43)
})

test('only adjacent streaks of at least two answered questions are classified', () => {
  const result = build()
  assert.deepEqual(result.correctStreakItems.map((item) => item.key), ['q4', 'q5'])
  assert.deepEqual(result.incorrectStreakItems.map((item) => item.key), ['q6', 'q7', 'q8'])
  assert.equal(result.streakOtherCount, 2)
})

test('weakness groups preserve manual review and score thresholds', () => {
  const result = build()
  assert.deepEqual(result.focusWeaknessItems.map((item) => item.key), ['q1', 'q8'])
  assert.deepEqual(result.reviewWeaknessItems.map((item) => item.key), ['q6'])
  assert.deepEqual(result.noWeaknessItems.map((item) => item.key), ['q2', 'q3', 'q4', 'q5', 'q7'])
})

test('empty sessions return zero-valued result groups safely', () => {
  const result = build({ studyQuestions: [], answersByQuestion: {}, questionProgress: {} })
  assert.equal(result.total, 0)
  assert.equal(result.percentage, 0)
  assert.deepEqual(result.overallSegments.map((segment) => segment.value), [0, 0, 0])
  assert.deepEqual(result.streakSegments.map((segment) => segment.value), [0, 0, 0])
})
