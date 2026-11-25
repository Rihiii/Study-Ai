import test from 'node:test'
import assert from 'node:assert/strict'
import { createQuestionToSave, createQuestionUpdatePayload } from '../src/v2/data/questionFactory.js'

test('existing cloud questions are returned unchanged', () => {
  const question = { id: 'local-1', cloudId: 'cloud-1', question: 'saved' }
  assert.equal(createQuestionToSave(question), question)
})

test('new generated questions receive a stable prefixed id without a cloud id', () => {
  const question = { question: 'generated', answer: 'answer' }
  const result = createQuestionToSave(question, { now: 12345, random: () => 0.5 })
  assert.equal(result.id, 'ai-generated-12345-i')
  assert.equal(result.cloudId, undefined)
  assert.equal(result.question, 'generated')
  assert.equal(question.id, undefined)
})

test('personalized questions retain their distinct id prefix', () => {
  const result = createQuestionToSave({ question: 'personalized', isPersonalizedTestQuestion: true }, {
    now: 42,
    random: () => 0.25,
  })
  assert.match(result.id, /^personalized-42-/)
})

test('missing question data is rejected before persistence', () => {
  assert.throws(() => createQuestionToSave(null), /保存する問題がありません/)
})

test('question update payload excludes the client-only cloud id without mutating the source', () => {
  const updatedQuestion = {
    id: 'local-1',
    cloudId: 'cloud-1',
    question: 'edited',
    answer: 'answer',
  }

  const payload = createQuestionUpdatePayload(updatedQuestion)

  assert.deepEqual(payload, {
    id: 'local-1',
    question: 'edited',
    answer: 'answer',
  })
  assert.equal(updatedQuestion.cloudId, 'cloud-1')
})

test('question update payload rejects invalid input', () => {
  assert.throws(() => createQuestionUpdatePayload(null), /更新する問題データ/)
  assert.throws(() => createQuestionUpdatePayload([]), /更新する問題データ/)
})
