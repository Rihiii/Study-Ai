export const QUESTION_TYPES = Object.freeze([
  'written',
  'explain',
  'single',
  'multiple',
  'ordering',
])

export const DIFFICULTIES = Object.freeze(['easy', 'normal', 'hard'])

const DIFFICULTY_ALIASES = Object.freeze({
  basic: 'easy',
  standard: 'normal',
  advanced: 'hard',
})

export function normalizeDifficulty(value) {
  const normalized = DIFFICULTY_ALIASES[value] || value
  return DIFFICULTIES.includes(normalized) ? normalized : 'normal'
}

export function getQuestionId(question) {
  return String(question?.cloudId ?? question?.id ?? '')
}

export function normalizeQuestionRow(row) {
  const data = row?.question_data && typeof row.question_data === 'object'
    ? row.question_data
    : row || {}
  const cloudId = row?.question_data && row?.id != null
    ? String(row.id)
    : (data.cloudId == null ? undefined : String(data.cloudId))

  return {
    ...data,
    id: String(data.id ?? cloudId ?? ''),
    ...(cloudId ? { cloudId } : {}),
    type: QUESTION_TYPES.includes(data.type) ? data.type : (data.type || 'written'),
    difficulty: normalizeDifficulty(data.difficulty),
    options: Array.isArray(data.options) ? [...data.options] : [],
    correctAnswers: Array.isArray(data.correctAnswers) ? [...data.correctAnswers] : [],
    correctOrder: Array.isArray(data.correctOrder) ? [...data.correctOrder] : [],
    answerParts: Array.isArray(data.answerParts) ? [...data.answerParts] : [],
    requiredKeywords: Array.isArray(data.requiredKeywords) ? [...data.requiredKeywords] : [],
    keywordAliases: data.keywordAliases && typeof data.keywordAliases === 'object' ? (Array.isArray(data.keywordAliases) ? [...data.keywordAliases] : { ...data.keywordAliases }) : [],
  }
}

const RUNTIME_FIELDS = new Set([
  'cloudId',
  'wrongCount',
  'weaknessScore',
  'consecutiveCorrect',
  'totalAttempts',
  'manualReview',
  'mastered',
  'lastAnsweredAt',
  'lastAskedAt',
  'recordSaved',
  'checked',
  'isCorrect',
])

export function serializeQuestion(question) {
  const result = {}
  for (const [key, value] of Object.entries(question || {})) {
    if (!RUNTIME_FIELDS.has(key)) result[key] = value
  }
  result.difficulty = normalizeDifficulty(result.difficulty)
  return result
}
