import test from 'node:test'
import assert from 'node:assert/strict'
import { QUESTION_COUNTS } from '../src/v2/features/study/studyConfig.js'

test('study session choices preserve existing sizes and include 300', () => {
  assert.deepEqual(QUESTION_COUNTS, [5, 10, 20, 30, 50, 100, 150, 200, 300])
})

test('study session choices are ascending and capped at 300', () => {
  assert.deepEqual([...QUESTION_COUNTS].sort((a, b) => a - b), QUESTION_COUNTS)
  assert.equal(QUESTION_COUNTS.at(-1), 300)
  assert.ok(QUESTION_COUNTS.every((count) => Number.isInteger(count) && count > 0 && count <= 300))
})

test('question count choices cannot be mutated at runtime', () => {
  assert.equal(Object.isFrozen(QUESTION_COUNTS), true)
})
