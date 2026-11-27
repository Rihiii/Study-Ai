import { getQuestionId } from './question.js'

export const MAX_QUESTION_COUNT = 300
export const QUESTION_COUNTS = Object.freeze([5, 10, 20, 30, 50, 100, 150, 200, 250, 300])

export function clampQuestionCount(value) {
  const count = Math.floor(Number(value) || 1)
  return Math.max(5, Math.min(MAX_QUESTION_COUNT, count))
}

export function shuffleItems(items, random = Math.random) {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1))
    ;[result[index], result[target]] = [result[target], result[index]]
  }
  return result
}

export function shuffleQuestionOptions(question, random = Math.random) {
  if (!question || !Array.isArray(question.options) || question.options.length < 2) {
    return question
  }

  if (question.type === 'ordering') {
    const originalCorrectOrder = Array.isArray(question.correctOrder) ? question.correctOrder : []
    const shuffled = shuffleItems(
      question.options.map((option, originalIndex) => ({ option, originalIndex })),
      random,
    )
    const newIndexByOriginal = new Map(
      shuffled.map((item, newIndex) => [item.originalIndex, newIndex]),
    )
    const correctOrder = originalCorrectOrder
      .map((originalIndex) => newIndexByOriginal.get(originalIndex))
      .filter((newIndex) => Number.isInteger(newIndex))
    return { ...question, options: shuffled.map((item) => item.option), correctOrder }
  }

  if (question.type !== 'single' && question.type !== 'multiple') {
    return question
  }

  const originalCorrect = new Set(
    Array.isArray(question.correctAnswers) ? question.correctAnswers : [],
  )
  const shuffled = shuffleItems(
    question.options.map((option, originalIndex) => ({ option, originalIndex })),
    random,
  )
  const correctAnswers = []

  shuffled.forEach((item, newIndex) => {
    if (originalCorrect.has(item.originalIndex)) correctAnswers.push(newIndex)
  })

  return {
    ...question,
    options: shuffled.map((item) => item.option),
    correctAnswers,
  }
}

export function getQuestionPriority(question, progressById = {}) {
  const id = getQuestionId(question)
  const progress = progressById[id] || {}
  if (progress.manual_review) return 0
  if (progress.mastered) return 4
  if (Number(progress.weakness_score || 0) > 0) return 1

  const neverAttempted = !progress.last_answered_at
    && Number(progress.wrong_count || 0) === 0
    && Number(progress.consecutive_correct || 0) === 0

  return neverAttempted ? 2 : 3
}

export function createPrioritizedQuestions(questions, progressById = {}, count = 10, random = Math.random) {
  const groups = { 0: [], 1: [], 2: [], 3: [], 4: [] }

  for (const question of questions) {
    groups[getQuestionPriority(question, progressById)].push(question)
  }

  groups[0] = shuffleItems(groups[0], random)
  groups[1].sort((a, b) => {
    const scoreA = Number(progressById[getQuestionId(a)]?.weakness_score || 0)
    const scoreB = Number(progressById[getQuestionId(b)]?.weakness_score || 0)
    return scoreB - scoreA || random() - 0.5
  })
  groups[2] = shuffleItems(groups[2], random)
  groups[3] = shuffleItems(groups[3], random)
  groups[4] = shuffleItems(groups[4], random)

  return [
    ...groups[0],
    ...groups[1],
    ...groups[2],
    ...groups[3],
    ...groups[4],
  ].slice(0, clampQuestionCount(count))
}

export function selectStudyQuestions(questions, progressById = {}, count = 10, options = {}) {
  const limit = clampQuestionCount(count)
  if (options.weakOnly) {
    return questions
      .filter((question) => {
        const progress = progressById[getQuestionId(question)] || {}
        return Number(progress.weakness_score || 0) > 0 || Boolean(progress.manual_review)
      })
      .sort((a, b) => {
        const pa = progressById[getQuestionId(a)] || {}
        const pb = progressById[getQuestionId(b)] || {}
        if (Boolean(pa.manual_review) !== Boolean(pb.manual_review)) return pa.manual_review ? -1 : 1
        return Number(pb.weakness_score || 0) - Number(pa.weakness_score || 0)
      })
      .slice(0, limit)
  }
  return createPrioritizedQuestions(questions, progressById, limit, options.random || Math.random)
}

export function filterQuestions(questions, filters = {}) {
  return questions.filter((question) => {
    if (filters.category && filters.category !== 'すべて' && question.category !== filters.category) return false
    if (filters.chapter && filters.chapter !== 'すべて' && question.chapter !== filters.chapter) return false
    if (filters.difficulty && filters.difficulty !== 'all' && question.difficulty !== filters.difficulty) return false
    if (filters.type && filters.type !== 'all') {
      if (filters.type === 'choice') {
        if (question.type !== 'single' && question.type !== 'multiple') return false
      } else if (question.type !== filters.type) {
        return false
      }
    }
    return true
  })
}

export function isChoiceAnswerCorrect(question, selectedOptions = []) {
  const expected = [...(question.correctAnswers || [])].sort((a, b) => a - b)
  const actual = [...selectedOptions].sort((a, b) => a - b)
  return expected.length === actual.length && expected.every((value, index) => value === actual[index])
}

export function isOrderingAnswerCorrect(question, orderedItems = []) {
  const expected = question.correctOrder || []
  return expected.length === orderedItems.length
    && expected.every((value, index) => value === orderedItems[index])
}
