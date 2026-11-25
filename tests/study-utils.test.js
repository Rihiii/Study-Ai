import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EMPTY_ANSWER,
  shuffleQuestionOptions,
  getQuestionKey,
  getAnswerCorrectness,
  getDifficultyLabel,
  getProgress,
  getPriority,
  createPrioritizedQuestions,
} from '../src/v2/features/study/studyUtils.js'

test('empty answer state keeps every established response field', () => {
  assert.deepEqual(EMPTY_ANSWER, {
    userAnswer: '',
    selectedOptions: [],
    orderedItems: [],
    checked: false,
    recordSaved: false,
    geminiExplanationGrade: null,
    isCorrect: null,
  })
})

test('single and multiple choice option shuffling remaps correct indexes', () => {
  const single = { type: 'single', options: ['A', 'B', 'C'], correctAnswers: [1] }
  const shuffledSingle = shuffleQuestionOptions(single)
  assert.equal(shuffledSingle.options[shuffledSingle.correctAnswers[0]], 'B')
  assert.deepEqual(single.options, ['A', 'B', 'C'])

  const multiple = { type: 'multiple', options: ['A', 'B', 'C'], correctAnswers: [0, 2] }
  const shuffledMultiple = shuffleQuestionOptions(multiple)
  const selectedCorrect = shuffledMultiple.correctAnswers.map(index => shuffledMultiple.options[index]).sort()
  assert.deepEqual(selectedCorrect, ['A', 'C'])
})

test('ordering question shuffle preserves the available items', () => {
  const question = { type: 'ordering', options: ['first', 'second', 'third'] }
  const shuffled = shuffleQuestionOptions(question)
  assert.notEqual(shuffled, question)
  assert.deepEqual([...shuffled.options].sort(), [...question.options].sort())
})

test('question keys prefer cloud ids and progress has safe defaults', () => {
  assert.equal(getQuestionKey({ cloudId: 'cloud-1', id: 'local-1' }), 'cloud-1')
  assert.equal(getQuestionKey({ id: 7 }), '7')
  assert.deepEqual(getProgress({ id: 'missing' }, {}), {
    wrong_count: 0,
    weakness_score: 0,
    consecutive_correct: 0,
    mastered: false,
    manual_review: false,
    last_answered_at: null,
    last_asked_at: null,
  })
})

test('answer correctness preserves explicit grades and structured question types', () => {
  assert.equal(getAnswerCorrectness({ type: 'written', answer: 'x' }, { isCorrect: true }), true)
  assert.equal(getAnswerCorrectness({ type: 'single', correctAnswers: [2] }, { selectedOptions: [2] }), true)
  assert.equal(getAnswerCorrectness({ type: 'multiple', correctAnswers: [0, 2] }, { selectedOptions: [2, 0] }), true)
  assert.equal(getAnswerCorrectness({ type: 'ordering', correctOrder: ['B', 'A'] }, { orderedItems: ['B', 'A'] }), true)
  assert.equal(getAnswerCorrectness({ type: 'ordering', correctOrder: ['B', 'A'] }, { orderedItems: ['A', 'B'] }), false)
})

test('difficulty labels remain stable', () => {
  assert.equal(getDifficultyLabel('easy'), '🟢 簡単')
  assert.equal(getDifficultyLabel('normal'), '🟡 普通')
  assert.equal(getDifficultyLabel('hard'), '🔴 難しい')
})

test('manual review and weakness priorities precede normal questions; mastered questions are excluded', () => {
  const questions = [
    { id: 'normal' },
    { id: 'mastered' },
    { id: 'weak' },
    { id: 'manual' },
    { id: 'untouched' },
  ]
  const progress = {
    manual: { manual_review: true },
    weak: { weakness_score: 4 },
    normal: { last_answered_at: '2026-11-24T00:00:00Z', wrong_count: 1 },
    mastered: { mastered: true },
  }

  assert.equal(getPriority({ id: 'manual' }, progress), 0)
  assert.equal(getPriority({ id: 'weak' }, progress), 1)
  assert.equal(getPriority({ id: 'untouched' }, progress), 2)
  assert.equal(getPriority({ id: 'normal' }, progress), 3)
  assert.equal(getPriority({ id: 'mastered' }, progress), 4)

  const prioritized = createPrioritizedQuestions(questions, progress, 5)
  assert.deepEqual(prioritized.map(question => question.id), ['manual', 'weak', 'untouched', 'normal'])
})
