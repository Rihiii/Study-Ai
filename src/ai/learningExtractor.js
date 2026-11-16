
// StudyAI Learning Extractor
// STEP 2：会話から学習候補を自動抽出する

const normalizeText = (text = '') => {
  return String(text)
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim()
}

const containsPersonalInformation = (text) => {
  const patterns = [
    /\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/,
    /(?:パスワード|password)\s*[:：=]\s*\S+/i,
    /\b\d{10,}\b/,
  ]

  return patterns.some((pattern) => pattern.test(text))
}

const extractKeywords = (text) => {
  const words = text.match(
    /[一-龯々ぁ-ゖァ-ヺー]{2,}/g
  ) || []

  const stopWords = new Set([
    'これ',
    'それ',
    'あれ',
    'ここ',
    'そこ',
    '今回',
    '今日',
    '昨日',
    '明日',
    '自分',
    '私',
    'あなた',
    'ください',
    'お願いします',
    'できる',
    'したい',
    '思います',
  ])

  return [...new Set(
    words.filter((word) => !stopWords.has(word))
  )].slice(0, 10)
}

// 出題依頼パターンの抽出
const extractQuestionPatterns = (text) => {
  const patterns = [
    /(?:問題|クイズ|練習問題).{0,15}(?:出して|作って|ください)/,
    /(?:出して|作って).{0,15}(?:問題|クイズ)/,
    /(?:何問|[0-9０-９]+問).{0,15}(?:出して|作って)/,
    /(?:テスト|試験).{0,15}(?:問題|対策)/,
  ]

  return patterns
    .filter((pattern) => pattern.test(text))
    .map(() => ({
      type: 'question_pattern',
      content: text,
      keywords: extractKeywords(text),
      sourceType: 'user_learning',
    }))
}

// 日本語表現の抽出
const extractExpressions = (text) => {
  const expressions = [
    /詳しく説明して/,
    /簡潔に説明して/,
    /わかりやすく説明して/,
    /例を挙げて説明して/,
    /もう少し詳しく/,
    /簡単にまとめて/,
    /一つずつ教えて/,
    /順番に説明して/,
    /ヒントを出して/,
  ]

  return expressions
    .filter((pattern) => pattern.test(text))
    .map((pattern) => {
      const match = text.match(pattern)

      return {
        type: 'expression',
        content: match[0],
        keywords: extractKeywords(match[0]),
        sourceType: 'user_learning',
      }
    })
}

// 学習候補をまとめて抽出
export const extractLearningCandidates = (input) => {
  const text = normalizeText(input)

  if (!text || text.length < 2) {
    return []
  }

  // 個人情報を含むメッセージは候補にしない
  if (containsPersonalInformation(text)) {
    return []
  }

  const candidates = [
    ...extractQuestionPatterns(text),
    ...extractExpressions(text),
  ]

  // 同じ候補の重複を防ぐ
  const uniqueCandidates = new Map()

  candidates.forEach((candidate) => {
    const key = `${candidate.type}:${candidate.content}`

    if (!uniqueCandidates.has(key)) {
      uniqueCandidates.set(key, candidate)
    }
  })

  return [...uniqueCandidates.values()]
}

// 候補の簡易検証
export const validateLearningCandidate = (candidate) => {
  if (!candidate || typeof candidate !== 'object') {
    return false
  }

  const allowedTypes = [
    'vocabulary',
    'expression',
    'question_pattern',
    'subject_knowledge',
  ]

  return (
    allowedTypes.includes(candidate.type) &&
    typeof candidate.content === 'string' &&
    candidate.content.trim().length >= 2 &&
    candidate.content.length <= 500 &&
    !containsPersonalInformation(candidate.content)
  )
}

export default {
  extractLearningCandidates,
  validateLearningCandidate,
}
