import test from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizeQuestionRow,
  serializeQuestion,
} from '../src-v3/domain/question.js'
import {
  applyAnswerToProgress,
  buildWeakQuestionList,
} from '../src-v3/domain/progress.js'
import {
  MAX_QUESTION_COUNT,
  QUESTION_COUNTS,
  clampQuestionCount,
  createPrioritizedQuestions,
  filterQuestions,
  isChoiceAnswerCorrect,
  isOrderingAnswerCorrect,
  selectStudyQuestions,
  shuffleQuestionOptions,
} from '../src-v3/domain/studySession.js'
import {
  createTemplateQuestion,
  isTemplateAlreadyAdded,
} from '../src-v3/domain/templateQuestions.js'

test('database question rows normalize without losing cloud and template identity', () => {
  const question = normalizeQuestionRow({
    id: 'cloud-uuid',
    question_data: {
      id: 'template-local-id',
      templateId: 'biology-001',
      question: '問い',
      difficulty: 'advanced',
      type: 'single',
      options: ['A', 'B'],
      correctAnswers: [1],
    },
  })
  assert.equal(question.id, 'template-local-id')
  assert.equal(question.cloudId, 'cloud-uuid')
  assert.equal(question.templateId, 'biology-001')
  assert.equal(question.difficulty, 'hard')
  assert.deepEqual(question.options, ['A', 'B'])
})

test('serialization removes runtime progress but retains stored question fields', () => {
  const saved = serializeQuestion({
    id: 'local-id',
    cloudId: 'cloud-id',
    templateId: 'template-id',
    question: '問い',
    difficulty: 'basic',
    weaknessScore: 4,
    mastered: true,
  })
  assert.equal(saved.id, 'local-id')
  assert.equal(saved.templateId, 'template-id')
  assert.equal(saved.difficulty, 'easy')
  assert.equal('cloudId' in saved, false)
  assert.equal('weaknessScore' in saved, false)
})

test('progress score and mastery follow the V1 learning rules', () => {
  let progress = applyAnswerToProgress(null, 'q-1', false, '2026-01-01T00:00:00.000Z')
  assert.equal(progress.wrong_count, 1)
  assert.equal(progress.weakness_score, 1)
  assert.equal(progress.consecutive_correct, 0)

  progress = applyAnswerToProgress(progress, 'q-1', true, '2026-01-02T00:00:00.000Z')
  assert.equal(progress.weakness_score, 0)
  assert.equal(progress.consecutive_correct, 1)
  assert.equal(progress.mastered, false)

  progress = applyAnswerToProgress(progress, 'q-1', true, '2026-01-03T00:00:00.000Z')
  progress = applyAnswerToProgress(progress, 'q-1', true, '2026-01-04T00:00:00.000Z')
  assert.equal(progress.consecutive_correct, 3)
  assert.equal(progress.mastered, true)
})

test('weak questions put manual review first and then higher weakness score', () => {
  const questions = [
    { id: 'normal' },
    { id: 'weak-1' },
    { id: 'manual' },
    { id: 'weak-2' },
  ]
  const progress = {
    'weak-1': { weakness_score: 2 },
    manual: { manual_review: true, weakness_score: 1 },
    'weak-2': { weakness_score: 5 },
  }
  const result = buildWeakQuestionList(questions, progress)
  assert.deepEqual(result.map((question) => question.id), ['manual', 'weak-2', 'weak-1'])
})

test('regular study prioritizes weak questions but retains the full question pool', () => {
  const questions = [
    { id: 'mastered' },
    { id: 'normal' },
    { id: 'untouched' },
    { id: 'weak' },
    { id: 'manual' },
  ]
  const progress = {
    mastered: { mastered: true, consecutive_correct: 3, last_answered_at: '2026-01-01' },
    normal: { consecutive_correct: 1, last_answered_at: '2026-01-01' },
    weak: { weakness_score: 4 },
    manual: { manual_review: true },
  }
  const result = createPrioritizedQuestions(questions, progress, 5, () => 0.5)
  assert.deepEqual(result.map((question) => question.id), ['manual', 'weak', 'untouched', 'normal', 'mastered'])
  assert.equal(selectStudyQuestions(questions, progress, 300, { random: () => 0.5 }).length, 5)
})

test('the study question limit is capped at 300', () => {
  assert.equal(MAX_QUESTION_COUNT, 300)
  assert.deepEqual(QUESTION_COUNTS, [5, 10, 20, 30, 50, 100, 150, 200, 250, 300])
  assert.equal(clampQuestionCount(999), 300)
  assert.equal(clampQuestionCount(0), 5)
})

test('weak-only study excludes normal and mastered questions', () => {
  const questions = [{ id: 'normal' }, { id: 'weak' }, { id: 'manual' }]
  const progress = {
    weak: { weakness_score: 2 },
    manual: { manual_review: true },
  }
  const result = selectStudyQuestions(questions, progress, 10, { weakOnly: true })
  assert.deepEqual(result.map((question) => question.id), ['manual', 'weak'])
})

test('question filters support subject, chapter, format and difficulty', () => {
  const questions = [
    { id: 'a', category: '生物', chapter: '免疫', type: 'single', difficulty: 'easy' },
    { id: 'b', category: '生物', chapter: 'ホルモン', type: 'multiple', difficulty: 'hard' },
    { id: 'c', category: '地理', chapter: '気候', type: 'written', difficulty: 'normal' },
  ]
  const result = filterQuestions(questions, {
    category: '生物',
    chapter: '免疫',
    type: 'choice',
    difficulty: 'easy',
  })
  assert.deepEqual(result.map((question) => question.id), ['a'])
})

test('choice option shuffle remaps correct answer indexes', () => {
  const question = { type: 'single', options: ['A', 'B', 'C'], correctAnswers: [0] }
  const shuffled = shuffleQuestionOptions(question, () => 0)
  assert.deepEqual(shuffled.options, ['B', 'C', 'A'])
  assert.deepEqual(shuffled.correctAnswers, [2])
  assert.deepEqual(question.options, ['A', 'B', 'C'])
})

test('choice and ordering answers compare exact sets and order', () => {
  assert.equal(isChoiceAnswerCorrect({ correctAnswers: [0, 2] }, [2, 0]), true)
  assert.equal(isChoiceAnswerCorrect({ correctAnswers: [0, 2] }, [0]), false)
  assert.equal(isOrderingAnswerCorrect({ correctOrder: ['A', 'B'] }, ['A', 'B']), true)
  assert.equal(isOrderingAnswerCorrect({ correctOrder: ['A', 'B'] }, ['B', 'A']), false)
})

test('template additions retain the source template id and prevent duplicates', () => {
  const template = { id: 'template-1', question: '問い', difficulty: 'standard' }
  const added = createTemplateQuestion(template, 'new-question-id')
  assert.equal(added.id, 'new-question-id')
  assert.equal(added.templateId, 'template-1')
  assert.equal(added.difficulty, 'normal')
  assert.equal(isTemplateAlreadyAdded(template, [added]), true)
  assert.equal(isTemplateAlreadyAdded({ id: 'template-2' }, [added]), false)
})

import {
  getStudySessionStorageKey,
  loadStudySession,
  saveStudySession,
  updateIncompleteReminder,
} from '../src-v3/platform/studySessionStorage.js'

test('session storage keeps the V1 key contract and restores only existing questions', () => {
  const values = new Map()
  const storage = {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
  const questions = [{ id: 'q-1' }, { id: 'q-2' }]
  const session = {
    questionCount: 300,
    category: '生物',
    chapter: '免疫',
    format: 'choice',
    difficulty: 'hard',
    studyQuestions: questions,
    currentIndex: 1,
    answersByQuestion: { 1: { userAnswer: 'A', checked: true, recordSaved: true } },
    finished: false,
    correctCount: 1,
  }
  assert.equal(getStudySessionStorageKey('user-1', false), 'study-progress-user-1')
  assert.equal(getStudySessionStorageKey('user-1', true), 'study-progress-user-1-weak')
  saveStudySession(storage, 'user-1', session)
  const restored = loadStudySession(storage, 'user-1', questions)
  assert.equal(restored.questionCount, 300)
  assert.equal(restored.currentIndex, 1)
  assert.equal(restored.answersByQuestion[1].recordSaved, true)
  assert.equal(loadStudySession(storage, 'user-1', [{ id: 'q-1' }]), null)
})

test('legacy single-answer session is upgraded and incomplete reminder persists', () => {
  const values = new Map()
  const storage = {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
  values.set('study-progress-user-2', JSON.stringify({
    questionCount: 10,
    studyQuestions: [{ id: 'legacy-q' }],
    currentIndex: 0,
    userAnswer: '途中の回答',
    selectedOptions: [1],
    checked: true,
  }))
  const restored = loadStudySession(storage, 'user-2', [{ id: 'legacy-q' }])
  assert.equal(restored.answersByQuestion[0].userAnswer, '途中の回答')
  assert.equal(restored.answersByQuestion[0].recordSaved, true)

  updateIncompleteReminder(storage, 'user-2', true)
  assert.equal(storage.getItem('study-incomplete-user-2'), '1')
  updateIncompleteReminder(storage, 'user-2', false)
  assert.equal(storage.getItem('study-incomplete-user-2'), null)
})

import { fetchAllPages } from '../src-v3/data/pagination.js'

test('Supabase repositories can page beyond the default 1000-row response cap', async () => {
  const calls = []
  const result = await fetchAllPages(async (from, to) => {
    calls.push([from, to])
    const rows = from === 0
      ? Array.from({ length: 1000 }, (_, index) => index)
      : [1000, 1001]
    return { data: rows, error: null }
  })
  assert.equal(result.length, 1002)
  assert.deepEqual(calls, [[0, 999], [1000, 1999]])
})


test('question normalization preserves generated keyword alias maps', () => {
  const aliases = { '抗体': ['免疫グロブリン'], '抗原': ['異物'] }
  const question = normalizeQuestionRow({
    id: 'cloud-alias',
    question_data: {
      id: 'generated-question',
      question: '抗体とは何か。',
      answer: '抗原に特異的に結合するタンパク質。',
      requiredKeywords: ['抗原'],
      keywordAliases: aliases,
    },
  })
  assert.deepEqual(question.keywordAliases, aliases)
})
