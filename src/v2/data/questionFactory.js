export function createQuestionToSave(question, { now = Date.now(), random = Math.random } = {}) {
  if (!question) throw new Error('保存する問題がありません。')
  if (question.cloudId && !question.isPersonalizedTestQuestion) return question

  const suffix = random().toString(36).slice(2, 8)
  return {
    ...question,
    cloudId: undefined,
    id: (question.isPersonalizedTestQuestion ? 'personalized-' : 'ai-generated-') + now + '-' + suffix,
  }
}
