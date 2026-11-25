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

/**
 * Remove the client-only cloud identifier before writing question_data.
 * Keep the caller's object unchanged so optimistic UI state can retain cloudId.
 */
export function createQuestionUpdatePayload(updatedQuestion) {
  if (!updatedQuestion || typeof updatedQuestion !== 'object' || Array.isArray(updatedQuestion)) {
    throw new Error('更新する問題データが正しくありません。')
  }

  const questionData = { ...updatedQuestion }
  delete questionData.cloudId
  return questionData
}
