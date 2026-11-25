import { normalizeDifficulty } from './question.js'

export function isTemplateAlreadyAdded(template, userQuestions = []) {
  if (!template?.id) return false
  return userQuestions.some((question) => String(question.templateId || '') === String(template.id))
}

export function createTemplateQuestion(template, newQuestionId) {
  if (!template?.id) throw new Error('テンプレ問題のIDがありません。')
  if (!newQuestionId) throw new Error('新しい問題IDが必要です。')

  return {
    ...template,
    id: String(newQuestionId),
    templateId: String(template.id),
    difficulty: normalizeDifficulty(template.difficulty),
  }
}
