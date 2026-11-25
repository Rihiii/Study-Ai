import test from 'node:test'
import assert from 'node:assert/strict'
import { createStudyQuestionSnapshot } from '../src/v2/features/study/studyQuestionSnapshot.js'

test('creates a bounded snapshot of the question just answered', () => {
  const snapshot = createStudyQuestionSnapshot({
    cloudId: 42,
    question: '  光合成とは何か。  ',
    category: '生物',
    chapter: '植物',
    type: 'explain',
    options: ['A', 'B'],
    answer: '葉緑体で光エネルギーを使う',
    explanation: '光エネルギーを化学エネルギーに変える',
  })

  assert.deepEqual(snapshot, {
    id: '42',
    question: '光合成とは何か。',
    category: '生物',
    chapter: '植物',
    type: 'explain',
    difficulty: 'normal',
    options: ['A', 'B'],
    answer: '葉緑体で光エネルギーを使う',
    explanation: '光エネルギーを化学エネルギーに変える',
  })
})

test('rejects missing or empty question text', () => {
  assert.equal(createStudyQuestionSnapshot(null), null)
  assert.equal(createStudyQuestionSnapshot({ question: '  ' }), null)
})
