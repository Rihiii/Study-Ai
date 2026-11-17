// StudyAI Learning Extractor
// STEP 2：会話から学習候補を自動抽出する

const normalizeText = (text = '') => {
  return String(text)
    .normalize('NFKC')
    .replace(/\\s+/g, ' ')
    .trim()
}

const containsPersonalInformation = (text) => {
  const patterns = [
    /\\b[\\w.+-]+@[\\w.-]+\\.[a-zA-Z]{2,}\\b/,
    /(?:パスワード|password)\\s*[:：=]\\s*\\S+/i,
    /\\b\\d{10,}\\b/,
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
    '今後',
    'これから',
    '覚えて',
    '記憶して',
    '学習方針',
  ])

  return [...new Set(
    words.filter((word) => !stopWords.has(word))
  )].slice(0, 15)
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

// 明示的な「覚えて・記憶して」指示から学習方針を抽出
// DBで利用できる既存の expression 型を使い、スキーマ変更を避ける。
const extractLearningPreferences = (text) => {
  const explicitMemoryRequest =
    /(?:覚えておいて|覚えて|記憶しておいて|記憶して|保存しておいて|保存して|今後も使って|今後の方針にして)/

  const hasFuturePreference =
    /(?:今後|これから|いつも|毎回|次から|勉強するとき|説明するとき|回答するとき|教えるとき|出題するとき|してほしい|して下さい|してください|するように)/

  if (!explicitMemoryRequest.test(text)) {
    return []
  }

  // 「この方針を覚えて」など、保存対象が別の文にある場合は
  // 明示的な保存指示より前の文章を保存対象にする。
  let preference = text
    .replace(/[。.!！?？]*\\s*(?:これを|この(?:学習)?方針を)?(?:今後も)?(?:覚えておいて|覚えて|記憶しておいて|記憶して|保存しておいて|保存して|今後の方針にして)[。.!！?？]*$/u, '')
    .trim()

  preference = preference
    .replace(/^(?:これから|今後は|今後、|次から|次回から)\\s*/u, '')
    .replace(/^(?:私には|私に|自分には|自分に)\\s*/u, '')
    .trim()

  // 保存指示だけで、具体的な方針が含まれない場合は保存しない。
  if (
    preference.length < 4 ||
    !hasFuturePreference.test(text) ||
    /^(?:これ|それ|あれ|この学習方針)$/u.test(preference)
  ) {
    return []
  }

  // 長文や会話全体の誤保存を避けるため、最大500文字に制限。
  preference = preference.slice(0, 500)

  return [{
    type: 'expression',
    content: preference,
    keywords: extractKeywords(preference),
    sourceType: 'user_learning',
  }]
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
    ...extractLearningPreferences(text),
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
