import { supabase } from './supabaseClient.js'

function requireClient() {
  if (!supabase) throw new Error('Supabaseの接続設定がありません。')
  return supabase
}

export async function generateQuestionDrafts({ subject, topic = '', count = 3, sourceText = '', files = [] }) {
  const safeSubject = String(subject || '').trim().slice(0, 40)
  if (!safeSubject) throw new Error('教科を選択してください。')
  const safeCount = Math.max(1, Math.min(5, Math.round(Number(count) || 3)))
  const safeFiles = Array.isArray(files) ? files.slice(0, 3).map((file) => ({
    name: String(file?.name || '添付ファイル').slice(0, 120),
    mimeType: String(file?.mimeType || ''),
    data: String(file?.data || ''),
  })) : []

  const { data, error } = await requireClient().functions.invoke('studyai-gemini-assistant', {
    body: {
      mode: 'generate_questions',
      subject: safeSubject,
      topic: String(topic || '').trim().slice(0, 80),
      count: safeCount,
      sourceText: String(sourceText || '').slice(0, 12000),
      files: safeFiles,
    },
  })

  if (error) {
    const message = data && typeof data.error === 'string' ? data.error : error.message
    throw new Error(message || 'AI問題を生成できませんでした。')
  }
  if (!data || data.success !== true || !Array.isArray(data.questions)) {
    throw new Error(data?.error || 'AIから問題データを受け取れませんでした。')
  }

  const questions = data.questions.map((item) => {
    const question = String(item?.question || '').trim()
    const answer = String(item?.answer || '').trim()
    if (!question || !answer) return null
    const difficulty = item?.difficulty === 'basic'
      ? 'easy'
      : item?.difficulty === 'advanced'
        ? 'hard'
        : 'normal'
    const aliases = item?.keyword_aliases && typeof item.keyword_aliases === 'object' && !Array.isArray(item.keyword_aliases)
      ? Object.fromEntries(Object.entries(item.keyword_aliases).slice(0, 12).map(([key, values]) => [
          String(key).slice(0, 60),
          Array.isArray(values) ? values.map(String).slice(0, 5) : [],
        ]))
      : {}

    return {
      question: question.slice(0, 900),
      answer: answer.slice(0, 1200),
      explanation: String(item?.explanation || '').slice(0, 1400),
      requiredKeywords: Array.isArray(item?.required_keywords) ? item.required_keywords.map(String).slice(0, 12) : [],
      keywordAliases: aliases,
      difficulty,
    }
  }).filter(Boolean).slice(0, safeCount)

  if (!questions.length) throw new Error('有効な問題が生成されませんでした。資料や単元を変えて再度お試しください。')
  return {
    subject: String(data.subject || safeSubject),
    topic: String(data.topic || topic || '').slice(0, 80),
    questions,
    generatedBy: String(data.generatedBy || 'AI').toLowerCase(),
  }
}
