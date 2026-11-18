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


const IMPROVEMENT_BLUEPRINTS = {
  unknown_request_fallback: {
    targetFiles: ['src/ai/aiEngine.js', 'src/ai/autonomousLearning.js'],
    riskLevel: 'medium',
    riskReason: '意図判定や知識検索の変更は、既存の質問ルートに影響する可能性があります。',
    expectedEffect: '未対応になりやすい質問の分類精度と、適切な説明ルートへの接続を改善する。',
    implementationPlan: [
      '既存の説明対象判定・分野判定・フォールバック処理を読み、現在の分岐順を整理する。',
      '検出された質問タイプに対応するルートが不足しているか確認する。',
      '既存の分野別テンプレートや知識検索を優先して再利用し、必要最小限の判定だけを追加する。',
      '既存の質問で誤判定が増えていないか、正常系と未対応系の両方をテストする。',
    ],
    testPlan: [
      '既存の免疫・地理など、対応済み分野の質問が従来どおり回答される。',
      '未対応の質問で、対象を確認する案内が適切に表示される。',
      '無関係な分野の知識が回答に混ざらない。',
    ],
  },
  low_topic_coverage: {
    targetFiles: ['src/ai/reasoningEngine.js', 'src/ChatAI.jsx'],
    riskLevel: 'medium',
    riskReason: '質問分解や回答検証の変更は、回答の長さ・関連性・誤検知に影響する可能性があります。',
    expectedEffect: '質問の重要語を回答に反映しやすくし、必要な説明の抜けを減らす。',
    implementationPlan: [
      '重要語の抽出・証拠検索・回答検証の現行処理を確認する。',
      '日本語の表記ゆれや同義語による誤検知と、本当の説明不足を区別する。',
      '関連性が確認できた知識だけを回答構成に追加する。',
      '検証スコアの閾値は既存質問の回帰テストを行ってから調整する。',
    ],
    testPlan: [
      '質問の中心概念が回答に含まれる。',
      '関係のない重要語を無理に回答へ追加しない。',
      '短い質問や一問一答で誤った不足判定が増えない。',
    ],
  },
  empty_answer: {
    targetFiles: ['src/ChatAI.jsx', 'src/ai/aiEngine.js'],
    riskLevel: 'high',
    riskReason: '回答生成と例外処理はチャット全体に関わるため、変更範囲を小さくして慎重に検証する必要があります。',
    expectedEffect: '空の回答をユーザーへ返すケースを減らし、失敗時の案内を安定させる。',
    implementationPlan: [
      '回答生成から画面表示までの戻り値の形式と非同期処理を追跡する。',
      '空文字・null・想定外の戻り値が発生する経路を特定する。',
      '原因を隠さない範囲で、失敗時の安全な案内とログを追加する。',
      '通常回答・エラー回答・連続送信の動作を確認する。',
    ],
    testPlan: [
      '通常の質問に対して従来どおり回答が表示される。',
      '回答生成に失敗した場合、空欄ではなく案内が表示される。',
      '失敗時にも会話履歴や学習記録が不整合にならない。',
    ],
  },
}

export function buildImprovementProposal(group = {}) {
  const blueprint = IMPROVEMENT_BLUEPRINTS[group.signalType]
  if (!blueprint) return null

  const count = Math.max(0, Number(group.count) || 0)
  const highCount = Math.max(0, Number(group.highCount) || 0)
  const openCount = Math.max(0, Number(group.openCount) || 0)
  const impactScore = Math.min(100, count * 12 + highCount * 10 + openCount * 3)
  const confidence = count >= 5 ? 'high' : count >= 2 ? 'medium' : 'low'
  const priority = highCount > 0 || impactScore >= 65
    ? 'high'
    : impactScore >= 30 ? 'medium' : 'low'

  const codeGenerationPrompt = [
    'StudyAIの改善コード案を作成してください。',
    'これは提案用の草案です。コードを自動適用・自動デプロイしてはいけません。',
    '',
    `対象ファイル: ${blueprint.targetFiles.join(', ')}`,
    `検出された問題: ${group.label || group.signalType}`,
    `検出件数: ${count}`,
    `期待する効果: ${blueprint.expectedEffect}`,
    '',
    '実装条件:',
    '- 必ず対象ファイルの最新の全文を取得してから編集する。',
    '- 既存機能・既存データ形式・既存のAIルートを維持する。',
    '- 必要最小限の変更に限定する。',
    '- 変更対象ファイルごとに、修正理由と完全版コードを提示する。',
    '- 実行可能なテストと、確認できていない項目を明確に分ける。',
    '- 人間の確認・承認なしにGitHubへ変更を反映しない。',
    '',
    '実装手順:',
    ...blueprint.implementationPlan.map((step, index) => `${index + 1}. ${step}`),
    '',
    '受け入れテスト:',
    ...blueprint.testPlan.map((test) => `- ${test}`),
  ].join('\n')

  return {
    signalType: group.signalType,
    title: `${group.label || 'AI機能'}の改善案`,
    priority,
    impactScore,
    confidence,
    riskLevel: blueprint.riskLevel,
    riskReason: blueprint.riskReason,
    targetFiles: blueprint.targetFiles,
    summary: blueprint.expectedEffect,
    implementationPlan: blueprint.implementationPlan,
    testPlan: blueprint.testPlan,
    codeGenerationPrompt,
  }
}
