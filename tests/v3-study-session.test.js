import test from 'node:test'
import assert from 'node:assert/strict'
import {
  filterQuestions,
  isChoiceAnswerCorrect,
  isOrderingAnswerCorrect,
  selectStudyQuestions,
  shuffleQuestionOptions,
} from '../src-v3/domain/studySession.js'
import { applyAnswerToProgress } from '../src-v3/domain/progress.js'

test('ordering option shuffle keeps the correct sequence mapped to new indices', () => {
  const question = {
    id: 'order-1',
    type: 'ordering',
    options: ['A', 'B', 'C'],
    correctOrder: [1, 2, 0],
  }
  const shuffled = shuffleQuestionOptions(question, () => 0)
  assert.deepEqual(shuffled.options, ['C', 'A', 'B'])
  assert.deepEqual(shuffled.correctOrder, [2, 0, 1])
  assert.equal(isOrderingAnswerCorrect(shuffled, [2, 0, 1]), true)
})

test('ordering shuffle distinguishes duplicate labels by their original index', () => {
  const question = {
    id: 'order-duplicates',
    type: 'ordering',
    options: ['同じ', '同じ', '最後'],
    correctOrder: [1, 2, 0],
  }
  const shuffled = shuffleQuestionOptions(question, () => 0)
  assert.deepEqual(shuffled.options, ['最後', '同じ', '同じ'])
  assert.deepEqual(shuffled.correctOrder, [0, 1, 2])
})

test('choice grading compares complete answer sets', () => {
  const question = { correctAnswers: [0, 2] }
  assert.equal(isChoiceAnswerCorrect(question, [2, 0]), true)
  assert.equal(isChoiceAnswerCorrect(question, [0]), false)
  assert.equal(isChoiceAnswerCorrect(question, [0, 1, 2]), false)
})

test('study filtering respects category, chapter, difficulty and type', () => {
  const questions = [
    { id: '1', category: '生物', chapter: '免疫', difficulty: 'easy', type: 'written' },
    { id: '2', category: '生物', chapter: '免疫', difficulty: 'hard', type: 'single' },
    { id: '3', category: '物理', chapter: '力学', difficulty: 'easy', type: 'written' },
  ]
  assert.deepEqual(
    filterQuestions(questions, { category: '生物', chapter: '免疫', difficulty: 'easy', type: 'written' }).map(q => q.id),
    ['1'],
  )
})

test('normal study keeps the full pool available while prioritizing weak questions', () => {
  const questions = Array.from({ length: 8 }, (_, index) => ({ id: String(index + 1) }))
  const progress = {
    '1': { manual_review: true },
    '2': { weakness_score: 5 },
  }
  const selected = selectStudyQuestions(questions, progress, 5, { random: () => 0.5 })
  assert.equal(selected.length, 5)
  assert.equal(selected[0].id, '1')
  assert.equal(selected[1].id, '2')
})

test('progress increments weakness and marks mastered after three consecutive correct answers', () => {
  let progress = applyAnswerToProgress(null, 'q1', false, '2026-11-27T00:00:00.000Z')
  assert.equal(progress.wrong_count, 1)
  assert.equal(progress.weakness_score, 1)
  progress = applyAnswerToProgress(progress, 'q1', true, '2026-11-27T00:01:00.000Z')
  progress = applyAnswerToProgress(progress, 'q1', true, '2026-11-27T00:02:00.000Z')
  progress = applyAnswerToProgress(progress, 'q1', true, '2026-11-27T00:03:00.000Z')
  assert.equal(progress.weakness_score, 0)
  assert.equal(progress.consecutive_correct, 3)
  assert.equal(progress.mastered, true)
})
