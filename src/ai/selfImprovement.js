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


const IMPROVEMENT_GUIDANCE = {
  unknown_request_fallback: {
    label: '未対応の質問・回答ルート',
    cause: '質問の意図判定や、該当分野の知識ルートが不足している可能性があります。',
    action: '発生した質問の種類を分類し、意図判定キーワードと分野別の説明テンプレートを確認する。',
  },
  low_topic_coverage: {
    label: '重要語のカバー不足',
    cause: '質問に含まれる重要語が、回答に十分反映されていない可能性があります。',
    action: '質問分解・知識検索の結果と回答を比較し、不足している概念を説明構成に追加する。',
  },
  empty_answer: {
    label: '空の回答',
    cause: '回答生成後のテキストが空になった可能性があります。',
    action: '回答生成処理、例外処理、画面へ返すレスポンスの各段階を確認する。',
  },
}

const PRIORITY_ORDER = {
  high: 0,
  medium: 1,
  low: 2,
}

export function analyzeImprovementObservations(observations = []) {
  const rows = Array.isArray(observations) ? observations : []
  const groups = {}

  rows.forEach((row) => {
    const signalType = safeText(row?.signal_type)
    const guidance = IMPROVEMENT_GUIDANCE[signalType]
    if (!guidance) return

    if (!groups[signalType]) {
      groups[signalType] = {
        signalType,
        ...guidance,
        count: 0,
        highCount: 0,
        mediumCount: 0,
        lowCount: 0,
        openCount: 0,
        latestAt: null,
      }
    }

    const group = groups[signalType]
    group.count += 1

    if (row.priority === 'high') group.highCount += 1
    else if (row.priority === 'medium') group.mediumCount += 1
    else group.lowCount += 1

    if (!row.status || row.status === 'detected' || row.status === 'reviewed') {
      group.openCount += 1
    }

    if (
      row.created_at &&
      (!group.latestAt || new Date(row.created_at) > new Date(group.latestAt))
    ) {
      group.latestAt = row.created_at
    }
  })

  return Object.values(groups)
    .map((group) => ({
      ...group,
      recommendationPriority:
        group.highCount > 0
          ? 'high'
          : group.count >= 3
            ? 'medium'
            : 'low',
    }))
    .sort((a, b) => {
      const priorityDifference =
        PRIORITY_ORDER[a.recommendationPriority] -
        PRIORITY_ORDER[b.recommendationPriority]

      if (priorityDifference !== 0) return priorityDifference
      return b.count - a.count
    })
}
