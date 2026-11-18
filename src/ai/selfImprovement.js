/**
 * StudyAI Step 4 / Stage 1: 自己改善のための不足検知
 *
 * 会話の診断結果から改善候補を検出する。
 * この段階ではコードを自動変更せず、改善候補の記録だけを行う。
 */

const GENERIC_FALLBACK_MARKERS = [
  '説明したい単元や用語をもう少し具体的に教えてね。',
  '質問の内容に合わせて、できるだけわかりやすく答えるよ！',
]

function safeText(value) {
  return String(value ?? '').normalize('NFKC').trim()
}

export function detectImprovementOpportunities({
  query = '',
  answer = '',
  verification = null,
  keyTerms = [],
  isExplanationRequest = false,
  isUnknownPhrase = false,
} = {}) {
  const question = safeText(query)
  const response = safeText(answer)
  const terms = Array.isArray(keyTerms) ? keyTerms : []
  const candidates = []

  const hasGenericFallback = GENERIC_FALLBACK_MARKERS.some((marker) =>
    response.includes(marker)
  )

  if (isUnknownPhrase || hasGenericFallback) {
    candidates.push({
      signalType: 'unknown_request_fallback',
      priority: 'high',
      title: '質問への回答ルートが不足している可能性',
      summary: isExplanationRequest
        ? '説明を求める質問に対して、対象の確認を促す汎用回答が返された。説明対象の判定または知識テンプレートを確認する。'
        : '質問に対して汎用的な未対応回答が返された。意図判定または回答ルートを確認する。',
      metrics: {
        explanationRequest: Boolean(isExplanationRequest),
        genericFallback: Boolean(hasGenericFallback),
      },
    })
  }

  if (!response) {
    candidates.push({
      signalType: 'empty_answer',
      priority: 'high',
      title: '回答が空になった',
      summary: '回答生成後のテキストが空だった。回答生成処理と例外処理を確認する。',
      metrics: {
        queryLength: question.length,
      },
    })
  }

  const coverage = Number(verification?.coverage)
  if (
    Number.isFinite(coverage) &&
    terms.length >= 3 &&
    coverage <= 25 &&
    response.length > 0 &&
    !hasGenericFallback
  ) {
    candidates.push({
      signalType: 'low_topic_coverage',
      priority: coverage <= 10 ? 'high' : 'medium',
      title: '質問の重要語を十分に扱えていない可能性',
      summary: '回答検証で質問の重要語との一致率が低かった。質問分解・知識検索・説明構成を確認する。',
      metrics: {
        topicCoverage: coverage,
        keyTermCount: terms.length,
        missingTermCount: Array.isArray(verification?.missingTerms)
          ? verification.missingTerms.length
          : null,
      },
    })
  }

  return candidates
}
