import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createChatSessionId,
  getChatSessionTitle,
  formatChatSessionDate,
  isInappropriateOffTopicMessage,
  MATH_CATEGORIES,
  createEmptyMemory,
  normalizeLongTermMemory,
  normalizeCategory,
  shuffleQuestions,
  isQuestionCommand,
  isLearningTrendRequest,
  isWeaknessReviewRequest,
  getRequestedQuestionCount,
  normalizeText,
} from '../src/v2/features/chat/chatUtils.js'

test('chat text normalization handles full-width characters and whitespace', () => {
  assert.equal(normalizeText(' ＡＢＣ　ＤＥＦ '), 'abcdef')
})

test('chat session helpers create ids and readable titles', () => {
  assert.ok(createChatSessionId().length > 0)
  assert.equal(getChatSessionTitle([{ role: 'user', text: '光合成について' }]), '光合成について')
  assert.equal(getChatSessionTitle([]), '新しいチャット')
})

test('chat date formatter safely handles valid and invalid dates', () => {
  assert.equal(formatChatSessionDate(new Date().toISOString()), '今日')
  assert.equal(formatChatSessionDate('not-a-date'), '')
  assert.equal(formatChatSessionDate(null), '')
})

test('long-term memory normalization rejects invalid input and bounds recent history', () => {
  assert.deepEqual(normalizeLongTermMemory('{invalid'), createEmptyMemory())
  const recentResults = Array.from({ length: 60 }, (_, index) => ({ index }))
  const normalized = normalizeLongTermMemory({
    totalAnswered: -4,
    totalCorrect: '12',
    subjectStats: { biology: 2 },
    recentResults,
  })
  assert.equal(normalized.totalAnswered, 0)
  assert.equal(normalized.totalCorrect, 12)
  assert.equal(normalized.recentResults.length, 50)
  assert.equal(normalized.recentResults[0].index, 10)
})

test('category aliases preserve StudyAI subject names', () => {
  assert.equal(normalizeCategory('数学Ｉ'), '数1')
  assert.equal(normalizeCategory('現代文'), '現代の国語')
  assert.equal(normalizeCategory('生物'), '生物')
  assert.deepEqual(MATH_CATEGORIES, ['数1', '数2', '数3', '数a', '数b', '数c'])
})

test('chat request intent helpers recognize existing Japanese commands', () => {
  assert.equal(isQuestionCommand('数学の問題を5問出して'), true)
  assert.equal(isLearningTrendRequest('最近の学習傾向を教えて'), true)
  assert.equal(isWeaknessReviewRequest('苦手分野を復習したい'), true)
  assert.equal(isQuestionCommand('今日は数学を勉強した'), false)
})

test('AI chat question count remains bounded independently of study-session count', () => {
  assert.equal(getRequestedQuestionCount('3問出して'), 3)
  assert.equal(getRequestedQuestionCount('三十問出して'), 30)
  assert.equal(getRequestedQuestionCount('100問出して'), 50)
  assert.equal(getRequestedQuestionCount('問題を出して'), 3)
})

test('off-topic guard keeps educational context available', () => {
  assert.equal(isInappropriateOffTopicMessage('うんちについて教えて'), true)
  assert.equal(isInappropriateOffTopicMessage('生物の授業で生殖について学びます'), false)
  assert.equal(isInappropriateOffTopicMessage('光合成を説明して'), false)
})

test('question shuffling returns a new array with the same questions', () => {
  const original = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]
  const shuffled = shuffleQuestions(original)
  assert.notEqual(shuffled, original)
  assert.deepEqual([...shuffled].sort((a, b) => a.id - b.id), original)
})
