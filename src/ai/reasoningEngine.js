/**
 * StudyAI Level 3：思考エンジン
 *
 * 質問を分解し、登録知識を照合し、回答の関連性を検証する。
 * 外部AIに依存せず、既存のAIエンジンと知識ベースを接続する。
 */

const STOP_WORDS = new Set([
  'について', '教えて', '説明', '解説', 'ください', 'お願い',
  'もう少し', '詳しく', '知りたい', 'わからない', '分からない',
  'なぜ', 'どうして', 'とは', 'ですか', 'ますか', 'する',
  'これ', 'それ', 'あれ', 'こと', 'もの', 'ため', 'そして',
  'また', 'どの', 'どれ', '何', 'なに', 'いつ', 'どこ',
  'は', 'が', 'を', 'に', 'へ', 'で', 'と', 'も', 'の',
])

function normalize(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[！!？?。、,.「」『』（）()\[\]{}・：:；;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function compact(value) {
  return normalize(value).replace(/\s+/g, '')
}

function extractTerms(value) {
  const text = normalize(value)
  if (!text) return []

  let terms = []

  if (
    typeof Intl !== 'undefined' &&
    typeof Intl.Segmenter === 'function'
  ) {
    const segmenter = new Intl.Segmenter('ja', {
      granularity: 'word',
    })

    terms = [...segmenter.segment(text)]
      .filter((part) => part.isWordLike)
      .map((part) => part.segment)
  } else {
    const compactText = text.replace(/\s/g, '')
    for (let index = 0; index < compactText.length - 1; index++) {
      terms.push(compactText.slice(index, index + 2))
    }
    if (compactText.length === 1) terms.push(compactText)
  }

  return [...new Set(
    terms
      .map((term) => term.trim())
      .filter((term) =>
        term.length >= 2 &&
        !STOP_WORDS.has(term) &&
        !/^\d+$/.test(term)
      )
  )]
}

function splitSubQuestions(query) {
  const parts = String(query ?? '')
    .split(/[。！？!?；;\n]+|、(?=(?:なぜ|どうして|また|さらに|そして))/)
    .map((part) => part.trim())
    .filter(Boolean)

  return parts.length > 0 ? parts.slice(0, 5) : [String(query ?? '').trim()]
}

export function buildReasoningPlan(query) {
  const originalQuery = String(query ?? '').trim()
  const subQuestions = splitSubQuestions(originalQuery)
  const keyTerms = extractTerms(originalQuery)

  return {
    query: originalQuery,
    normalizedQuery: normalize(originalQuery),
    intent: keyTerms.length === 0 ? 'clarify' : 'answer',
    subQuestions,
    keyTerms,
    searchQueries: [...new Set([
      originalQuery,
      ...subQuestions,
    ].filter(Boolean))],
    createdAt: new Date().toISOString(),
  }
}

function getEvidenceText(item) {
  return [
    item?.subject,
    item?.category,
    item?.question,
    item?.answer,
    item?.explanation,
    ...(Array.isArray(item?.options) ? item.options : []),
  ].filter(Boolean).join(' ')
}

export function rankReasoningEvidence(plan, knowledge = [], limit = 4) {
  const safeKnowledge = Array.isArray(knowledge) ? knowledge : []
  const terms = Array.isArray(plan?.keyTerms) ? plan.keyTerms : []

  if (terms.length === 0) return []

  return safeKnowledge
    .map((item) => {
      const sourceText = normalize(getEvidenceText(item))
      const questionText = normalize(item?.question)
      const matchedTerms = terms.filter((term) =>
        sourceText.includes(normalize(term))
      )
      const questionMatches = terms.filter((term) =>
        questionText.includes(normalize(term))
      )

      const coverage = matchedTerms.length / Math.max(terms.length, 1)
      const questionCoverage = questionMatches.length / Math.max(terms.length, 1)
      const exactPhraseBonus =
        plan.normalizedQuery &&
        sourceText.includes(plan.normalizedQuery)
          ? 0.35
          : 0

      const score = Math.min(
        1,
        coverage * 0.65 +
        questionCoverage * 0.25 +
        exactPhraseBonus
      )

      return {
        item,
        score,
        coverage,
        matchedTerms,
        questionMatches,
      }
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      return b.matchedTerms.length - a.matchedTerms.length
    })
    .slice(0, Math.max(0, Math.min(10, Number(limit) || 4)))
}

function shorten(value, maxLength = 240) {
  const text = String(value ?? '').trim()
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength).trimEnd() + '…'
}

export function attachReasoningEvidence(answer, evidence = []) {
  const baseAnswer = String(answer ?? '').trim()
  const safeEvidence = Array.isArray(evidence) ? evidence : []
  const relevant = safeEvidence
    .filter((entry) =>
      entry &&
      entry.score >= 0.2 &&
      entry.item &&
      (entry.item.question || entry.item.answer || entry.item.explanation)
    )
    .slice(0, 3)

  if (relevant.length === 0) return baseAnswer

  const lines = [
    '【関連する登録知識】',
    '登録済みの問題データから、質問に関係する情報を見つけたよ。',
  ]

  relevant.forEach((entry, index) => {
    const item = entry.item
    lines.push('')
    lines.push((index + 1) + '. ' + String(item.subject || '登録問題'))
    if (item.question) lines.push('問題：' + shorten(item.question, 180))
    if (item.answer) lines.push('答え：' + shorten(item.answer, 180))
    if (item.explanation) lines.push('解説：' + shorten(item.explanation, 260))
  })

  lines.push('')
  lines.push('※これはStudyAIに登録された知識との照合結果だよ。関連情報が見つからない場合は、無理に断定しないよ。')

  return baseAnswer
    ? baseAnswer + '\n\n' + lines.join('\n')
    : lines.join('\n')
}

export function verifyReasonedAnswer(answer, plan) {
  const text = normalize(answer)
  const terms = Array.isArray(plan?.keyTerms) ? plan.keyTerms : []
  const coveredTerms = terms.filter((term) =>
    text.includes(normalize(term))
  )
  const missingTerms = terms.filter((term) =>
    !text.includes(normalize(term))
  )
  const coverage = terms.length === 0
    ? 1
    : coveredTerms.length / terms.length

  const issues = []
  if (!String(answer ?? '').trim()) issues.push('empty_answer')
  if (terms.length >= 2 && coverage < 0.25) {
    issues.push('low_topic_coverage')
  }

  return {
    passed: issues.length === 0,
    coverage: Math.round(coverage * 100),
    coveredTerms,
    missingTerms,
    issues,
    checkedAt: new Date().toISOString(),
  }
}
