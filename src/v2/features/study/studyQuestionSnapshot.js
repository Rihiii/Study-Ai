export function createStudyQuestionSnapshot(question) {
  if (!question || typeof question.question !== 'string' || !question.question.trim()) {
    return null
  }

  return {
    id: String(question.cloudId ?? question.id ?? ''),
    question: question.question.trim().slice(0, 1800),
    category: String(question.category || question.subject || '未分類').slice(0, 80),
    chapter: String(question.chapter || question.unit || '').slice(0, 100),
    type: String(question.type || 'written').slice(0, 24),
    difficulty: String(question.difficulty || 'normal').slice(0, 24),
    options: Array.isArray(question.options)
      ? question.options.slice(0, 12).map((option) => String(option).slice(0, 160))
      : [],
    answer: String(question.answer || '').slice(0, 1200),
    explanation: String(question.explanation || '').slice(0, 1600),
  }
}
