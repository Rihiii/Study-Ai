import { getQuestionId } from './question.js'

export function createEmptyProgress(questionId) {
  return {
    question_id: String(questionId),
    wrong_count: 0,
    weakness_score: 0,
    consecutive_correct: 0,
    mastered: false,
    manual_review: false,
    last_answered_at: null,
    last_asked_at: null,
  }
}

export function applyAnswerToProgress(progress, questionId, isCorrect, answeredAt = new Date().toISOString()) {
  const next = {
    ...createEmptyProgress(questionId),
    ...(progress || {}),
    question_id: String(questionId),
  }

  if (isCorrect) {
    next.weakness_score = Math.max(0, Number(next.weakness_score || 0) - 1)
    next.consecutive_correct = Number(next.consecutive_correct || 0) + 1
    next.mastered = next.consecutive_correct >= 3
  } else {
    next.wrong_count = Number(next.wrong_count || 0) + 1
    next.weakness_score = Number(next.weakness_score || 0) + 1
    next.consecutive_correct = 0
    next.mastered = false
  }

  next.last_answered_at = answeredAt
  next.last_asked_at = answeredAt
  return next
}

export function buildWeakQuestionList(questions, progressById = {}, history = []) {
  const historyCounts = new Map()
  for (const record of history) {
    if (record?.question_id == null) continue
    const id = String(record.question_id)
    historyCounts.set(id, (historyCounts.get(id) || 0) + 1)
  }

  return questions
    .map((question) => {
      const id = getQuestionId(question)
      const progress = progressById[id] || createEmptyProgress(id)
      return {
        ...question,
        wrongCount: Number(progress.wrong_count || 0),
        weaknessScore: Number(progress.weakness_score || 0),
        consecutiveCorrect: Number(progress.consecutive_correct || 0),
        totalAttempts: historyCounts.get(id) || 0,
        manualReview: Boolean(progress.manual_review),
        mastered: Boolean(progress.mastered),
      }
    })
    .filter((question) => question.weaknessScore > 0 || question.manualReview)
    .sort((a, b) => {
      if (a.manualReview !== b.manualReview) return a.manualReview ? -1 : 1
      return b.weaknessScore - a.weaknessScore
    })
}
