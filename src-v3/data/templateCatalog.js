import sourceQuestions from './templateCatalogSource.js'
import { normalizeDifficulty, QUESTION_TYPES } from '../domain/question.js'

const idCounts = new Map()

export const TEMPLATE_QUESTIONS = Object.freeze(sourceQuestions.map((source, index) => {
  const sourceId = String(source?.id || `template-source-${index + 1}`)
  const occurrence = (idCounts.get(sourceId) || 0) + 1
  idCounts.set(sourceId, occurrence)
  const id = occurrence === 1 ? sourceId : `${sourceId}-duplicate-${occurrence}`
  const answer = String(source?.answer ?? source?.correctAnswer ?? '')
  const options = Array.isArray(source?.options) ? source.options.map(String) : []
  const type = QUESTION_TYPES.includes(source?.type) ? source.type : 'written'
  let correctAnswers = Array.isArray(source?.correctAnswers)
    ? source.correctAnswers.map(Number).filter((value) => Number.isInteger(value) && value >= 0 && value < options.length)
    : []
  if ((type === 'single' || type === 'multiple') && correctAnswers.length === 0 && answer) {
    const answerParts = answer.split(/[、,，]/).map((part) => part.trim()).filter(Boolean)
    correctAnswers = options.flatMap((option, optionIndex) => answerParts.includes(option) ? [optionIndex] : [])
  }

  return Object.freeze({
    ...source,
    id,
    templateId: id,
    sourceId,
    category: String(source?.category || '未分類'),
    chapter: String(source?.chapter || source?.unit || '未分類'),
    question: String(source?.question || ''),
    type,
    difficulty: normalizeDifficulty(source?.difficulty),
    options,
    correctAnswers,
    correctOrder: Array.isArray(source?.correctOrder) ? source.correctOrder.map(Number) : [],
    answer,
    correctAnswer: answer,
    explanation: String(source?.explanation || ''),
    requiredKeywords: Array.isArray(source?.requiredKeywords) ? source.requiredKeywords.map(String) : [],
    keywordAliases: source?.keywordAliases && typeof source.keywordAliases === 'object' ? source.keywordAliases : {},
  })
}))

export function validateTemplateCatalog(items = TEMPLATE_QUESTIONS) {
  const ids = new Set()
  return items.every((item) => {
    if (!item?.id || ids.has(item.id) || !item.question.trim() || !item.answer.trim() || !item.explanation.trim()) return false
    ids.add(item.id)
    if (item.type === 'single' || item.type === 'multiple') {
      if (item.options.length < 2 || item.correctAnswers.length === 0) return false
    }
    if (item.type === 'ordering' && item.correctOrder.length === 0) return false
    return true
  })
}

export const TEMPLATE_CATEGORIES = Object.freeze([...new Set(TEMPLATE_QUESTIONS.map((item) => item.category))].sort())
export const TEMPLATE_CATALOG_COUNT = TEMPLATE_QUESTIONS.length
