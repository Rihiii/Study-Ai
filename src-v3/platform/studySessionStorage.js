import { getQuestionId } from '../domain/question.js'
import { clampQuestionCount, getQuestionKey } from '../domain/studySession.js'

export function getStudySessionStorageKey(userId, weakOnly = false) {
  if (!userId) throw new Error('ユーザーIDが必要です。')
  return 'study-progress-' + userId + (weakOnly ? '-weak' : '')
}

export function getIncompleteReminderKey(userId) {
  if (!userId) throw new Error('ユーザーIDが必要です。')
  return 'study-incomplete-' + userId
}

export function loadStudySession(storage, userId, questions, options = {}) {
  if (!storage || !userId) return null

  let saved
  try {
    const raw = storage.getItem(getStudySessionStorageKey(userId, options.weakOnly))
    saved = raw ? JSON.parse(raw) : null
  } catch {
    return null
  }

  const savedQuestions = saved?.studyQuestions
  if (!Array.isArray(savedQuestions) || savedQuestions.length === 0) return null

  const currentKeys = new Set((questions || []).map(getQuestionKey))
  const allQuestionsStillExist = savedQuestions.every((question) => currentKeys.has(getQuestionKey(question)))
  if (!allQuestionsStillExist) return null

  const currentIndex = Math.min(
    Math.max(0, Number(saved.currentIndex) || 0),
    savedQuestions.length - 1,
  )

  let answersByQuestion = saved.answersByQuestion
  if (!answersByQuestion || typeof answersByQuestion !== 'object' || Array.isArray(answersByQuestion)) {
    answersByQuestion = {}
  }

  if (Object.keys(answersByQuestion).length === 0 && savedQuestions.length > 0) {
    const hasLegacyAnswer = Boolean(
      saved.userAnswer
      || (Array.isArray(saved.selectedOptions) && saved.selectedOptions.length)
      || saved.checked,
    )
    if (hasLegacyAnswer) {
      answersByQuestion = {
        [currentIndex]: {
          userAnswer: saved.userAnswer || '',
          selectedOptions: Array.isArray(saved.selectedOptions) ? saved.selectedOptions : [],
          checked: Boolean(saved.checked),
          recordSaved: Boolean(saved.checked),
        },
      }
    }
  }

  return {
    questionCount: clampQuestionCount(saved.questionCount ?? 10),
    category: saved.category ?? 'すべて',
    chapter: saved.chapter ?? 'すべて',
    format: saved.format ?? 'all',
    difficulty: saved.difficulty ?? 'all',
    studyQuestions: savedQuestions,
    currentIndex,
    answersByQuestion,
    finished: Boolean(saved.finished),
    correctCount: Math.max(0, Number(saved.correctCount) || 0),
  }
}

export function saveStudySession(storage, userId, session, options = {}) {
  if (!storage || !userId || !session) return false
  const payload = {
    questionCount: clampQuestionCount(session.questionCount ?? 10),
    category: session.category ?? 'すべて',
    chapter: session.chapter ?? 'すべて',
    format: session.format ?? 'all',
    difficulty: session.difficulty ?? 'all',
    studyQuestions: Array.isArray(session.studyQuestions) ? session.studyQuestions : [],
    currentIndex: Math.max(0, Number(session.currentIndex) || 0),
    answersByQuestion: session.answersByQuestion || {},
    finished: Boolean(session.finished),
    correctCount: Math.max(0, Number(session.correctCount) || 0),
  }

  try {
    storage.setItem(
      getStudySessionStorageKey(userId, options.weakOnly),
      JSON.stringify(payload),
    )
    return true
  } catch {
    return false
  }
}

export function updateIncompleteReminder(storage, userId, incomplete) {
  if (!storage || !userId) return false
  const key = getIncompleteReminderKey(userId)
  try {
    if (incomplete) storage.setItem(key, '1')
    else storage.removeItem(key)
    return true
  } catch {
    return false
  }
}

export function hasIncompleteReminder(storage, userId) {
  if (!storage || !userId) return false
  try {
    return storage.getItem(getIncompleteReminderKey(userId)) === '1'
  } catch {
    return false
  }
}

export function getActiveQuestionStorageKey(userId) {
  if (!userId) throw new Error('ユーザーIDが必要です。')
  return 'studyai-active-question-' + userId
}

export function saveActiveQuestion(storage, userId, question) {
  if (!storage || !userId) return false
  const key = getActiveQuestionStorageKey(userId)
  try {
    if (!question) {
      storage.removeItem(key)
      return true
    }
    storage.setItem(key, JSON.stringify({
      id: getQuestionId(question),
      question: String(question.question || ''),
      category: String(question.category || '未分類'),
      chapter: String(question.chapter || ''),
      type: String(question.type || 'written'),
      difficulty: String(question.difficulty || 'normal'),
      options: Array.isArray(question.options) ? question.options : [],
      answer: String(question.answer || ''),
      explanation: String(question.explanation || ''),
    }))
    return true
  } catch {
    return false
  }
}
