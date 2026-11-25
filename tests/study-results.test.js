import test from 'node:test'
import assert from 'node:assert/strict'
import { buildStudyResultSummary } from '../src/v2/features/study/studyResults.js'
import {
  shuffleQuestionOptions,
  getQuestionKey,
  getAnswerCorrectness,
  getPriority,
  createPrioritizedQuestions,
} from '../src/v2/features/study/studyUtils.js'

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


function withDeterministicShuffle(callback) {
  const originalRandom = Math.random
  Math.random = () => 0
  try {
    return callback()
  } finally {
    Math.random = originalRandom
  }
}

test('single-choice shuffling remaps the correct option without mutating source data', () => {
  withDeterministicShuffle(() => {
    const source = {
      id: 'single-1',
      type: 'single',
      options: ['A', 'B', 'C', 'D'],
      correctAnswers: [2],
    }
    const shuffled = shuffleQuestionOptions(source)
    const newCorrectIndex = shuffled.options.indexOf('C')

    assert.notEqual(newCorrectIndex, -1)
    assert.deepEqual(shuffled.correctAnswers, [newCorrectIndex])
    assert.deepEqual(source.options, ['A', 'B', 'C', 'D'])
    assert.deepEqual(source.correctAnswers, [2])
  })
})

test('multiple-choice shuffling preserves every correct answer mapping', () => {
  withDeterministicShuffle(() => {
    const source = {
      id: 'multiple-1',
      type: 'multiple',
      options: ['A', 'B', 'C', 'D'],
      correctAnswers: [0, 2],
    }
    const shuffled = shuffleQuestionOptions(source)
    const expected = ['A', 'C']
      .map((option) => shuffled.options.indexOf(option))
      .sort((a, b) => a - b)

    assert.deepEqual([...shuffled.correctAnswers].sort((a, b) => a - b), expected)
  })
})

test('ordering questions shuffle available items without rewriting the answer order', () => {
  withDeterministicShuffle(() => {
    const source = {
      type: 'ordering',
      options: ['first', 'second', 'third'],
      correctOrder: ['second', 'first', 'third'],
    }
    const shuffled = shuffleQuestionOptions(source)

    assert.deepEqual([...shuffled.options].sort(), ['first', 'second', 'third'])
    assert.deepEqual(shuffled.correctOrder, source.correctOrder)
    assert.deepEqual(source.options, ['first', 'second', 'third'])
  })
})

test('question keys prefer cloud IDs and safely handle missing questions', () => {
  assert.equal(getQuestionKey({ cloudId: 'cloud-1', id: 'local-1' }), 'cloud-1')
  assert.equal(getQuestionKey({ id: 'local-1' }), 'local-1')
  assert.equal(getQuestionKey({ question: 'A question' }), 'text:A question')
  assert.equal(getQuestionKey(null), '')
})

test('manual review and weakness priority remain ahead of normal questions', () => {
  const questions = [
    { id: 'normal' },
    { id: 'mastered' },
    { id: 'weak' },
    { id: 'manual' },
    { id: 'new' },
  ]
  const progress = {
    mastered: { mastered: true },
    weak: { weakness_score: 4 },
    manual: { manual_review: true, weakness_score: 0 },
    new: {},
    normal: { last_answered_at: '2026-11-01T00:00:00Z', wrong_count: 1 },
  }

  assert.equal(getPriority(questions[1], progress), 4)
  const selected = createPrioritizedQuestions(questions, progress, 4)

  assert.deepEqual(selected.slice(0, 2).map((question) => question.id), ['manual', 'weak'])
  assert.equal(selected.length, 4)
  assert.ok(!selected.some((question) => question.id === 'mastered'))
})

test('multiple-choice answer comparison is order-independent and requires exact selection', () => {
  const question = { type: 'multiple', correctAnswers: [1, 3] }

  assert.equal(getAnswerCorrectness(question, { selectedOptions: [3, 1] }), true)
  assert.equal(getAnswerCorrectness(question, { selectedOptions: [1] }), false)
  assert.equal(getAnswerCorrectness(question, { selectedOptions: [1, 2, 3] }), false)
})
