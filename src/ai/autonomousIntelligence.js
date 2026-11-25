/**
 * StudyAI Autonomous Intelligence Engine
 *
 * One automatic coordinator for deterministic learning, memory and improvement.
 * It uses only JavaScript and the existing Supabase data layer; no external AI API.
 *
 * Privacy boundaries:
 * - Conversation history is processed only for the signed-in user's own account.
 * - Raw conversation pairs are not uploaded to a shared/global knowledge table.
 * - Only compact study notes are saved to that user's personal_knowledge table.
 * - Cross-user sharing requires a separate, explicit contribution flow.
 *
 * This is deterministic automation, not a general-purpose language model.
 */

import { processLearningMessage } from './learningService'
import { savePersonalKnowledge } from './autonomousLearning'

const MAX_NOTE_LENGTH = 1800
const MAX_KEYWORDS = 18
const GENERIC_ANSWER_MARKERS = [
  '質問の内容に合わせて、できるだけわかりやすく答えるよ！',
  '説明したい単元や用語をもう少し具体的に教えてね。',
  '回答を作成できませんでした。',
]
const STUDY_INTENT_MARKERS = [
  'とは', 'って何', 'とは何', '何ですか', '何か', '意味',
  'なぜ', 'どうして', '仕組み', '理由', '説明して', '教えて',
  '解説して', '違い', '比較', 'まとめて', '覚え方',
  'の働き', 'の役割', 'の特徴', 'の構造', 'の流れ',
  'の原因', 'の結果', 'の計算', '計算方法', '求め方',
  'どう求める', 'について', '要点', '定義', '分類',
  'どのように', '何が起こる', 'なぜ起こる',
]
const NON_STUDY_MARKERS = [
  '問題を出して', 'クイズを出して', '何問', '採点して',
  '正解?', '正解？', '今日の記録', '履歴を見せて',
]
const STOP_WORDS = new Set([
  'これ', 'それ', 'あれ', 'ここ', 'そこ', '今回', '今日', '昨日',
  '明日', '自分', '私', 'あなた', 'ください', 'お願いします',
  'できる', 'したい', '思います', '今後', 'これから', '覚えて',
  '記憶して', '学習方針', 'について', '教えて', '説明して',
  '解説して', '詳しく', 'もう少し', 'どうして', 'なぜ',
  '何ですか', '何か', 'とは', 'です', 'ます', 'する',
])

function normalize(value) {
  return String(value ?? '')
    .normalize('NFKC')
    // eslint-disable-next-line no-control-regex -- strip control characters from untrusted learning text.
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function containsSensitivePattern(value) {
  const text = normalize(value)
  return [
    /\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/,
    /(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+/i,
    /\b\d{10,}\b/,
    /(?:電話番号|携帯番号)\s*[:：=]?\s*[0-9０-９-]{8,}/,
  ].some((pattern) => pattern.test(text))
}

function extractKeywords(...values) {
  const combined = values.map(normalize).join(' ')
  let tokens;

  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('ja', { granularity: 'word' })
    tokens = [...segmenter.segment(combined)]
      .filter((part) => part.isWordLike)
      .map((part) => part.segment)
  } else {
    tokens = combined.match(/[a-z0-9]{2,}|[一-龯々ぁ-ゖァ-ヺー]{2,}/gi) || []
  }

  return [...new Set(tokens
    .map((token) => normalize(token).toLowerCase())
    .filter((token) =>
      token.length >= 2 &&
      token.length <= 40 &&
      !STOP_WORDS.has(token) &&
      !/^\d+$/.test(token)
    ))].slice(0, MAX_KEYWORDS)
}

function isStudyQuestion(query) {
  const text = normalize(query)
  if (text.length < 4 || text.length > 500) return false
  if (containsSensitivePattern(text)) return false
  if (NON_STUDY_MARKERS.some((marker) => text.includes(marker))) return false

  // StudyAI自身の開発相談・設定相談を、教科学習メモとして誤保存しない。
  const selfDevelopmentMarkers = [
    'StudyAI', '自己開発', 'アプリ', 'コード', 'プログラム',
    'API', 'GitHub', 'Supabase', 'Gemini', 'OpenAI',
    'デプロイ', '実装', 'アップデート', 'バグ',
  ]
  if (selfDevelopmentMarkers.some((marker) => text.toLowerCase().includes(marker.toLowerCase()))) {
    return false
  }

  // 「肝臓の働き」「腎臓のろ過の仕組み」など、短い単元名型の質問も拾う。
  return STUDY_INTENT_MARKERS.some((marker) => text.includes(marker))
}

function isUsableAnswer(answer) {
  const text = normalize(answer)
  if (text.length < 60 || text.length > 10000) return false
  if (containsSensitivePattern(text)) return false
  if (GENERIC_ANSWER_MARKERS.some((marker) => text.includes(marker))) return false
  if (/^(?:もちろん|はい|いいえ|わかった|了解)[！!。\s]*$/u.test(text)) return false
  return true
}

export function extractAutonomousKnowledgeCandidate({
  userMessage = '',
  assistantMessage = '',
} = {}) {
  const query = normalize(userMessage)
  const answer = normalize(assistantMessage)

  if (!isStudyQuestion(query) || !isUsableAnswer(answer)) {
    return null
  }

  const keywords = extractKeywords(query, answer)
  if (keywords.length < 2) return null

  const content = [
    '学習テーマ：' + query.slice(0, 350),
    '学習メモ：' + answer.slice(0, 1350),
  ].join('\n')

  if (content.length > MAX_NOTE_LENGTH || containsSensitivePattern(content)) {
    return null
  }

  return {
    knowledgeType: 'subject_knowledge',
    content,
    keywords,
    sourceType: 'user_learning',
    confidence: 'medium',
    reason: '学習目的の質問と、一定量の説明回答を検出したため個人用の復習メモ候補を作成',
  }
}

export async function runAutonomousIntelligenceCycle({
  userMessage = '',
  assistantMessage = '',
} = {}) {
  const result = {
    success: true,
    explicitLearning: null,
    knowledgeCandidate: null,
    savedKnowledge: false,
    errors: [],
  }

  const query = normalize(userMessage)
  const answer = normalize(assistantMessage)

  if (!query) {
    return { ...result, success: false, errors: ['ユーザーメッセージがありません。'] }
  }

  // 既存の明示的な学習指示・質問パターンの保存処理を維持する。
  try {
    result.explicitLearning = await processLearningMessage(query)
    if (result.explicitLearning?.success === false) {
      result.errors.push(result.explicitLearning.error || '明示的な学習候補の保存に失敗しました。')
    }
  } catch (error) {
    result.errors.push(error?.message || '明示的な学習処理に失敗しました。')
  }

  // 十分な学習質問と説明回答の組み合わせだけを個人用メモとして保存する。
  const candidate = extractAutonomousKnowledgeCandidate({
    userMessage: query,
    assistantMessage: answer,
  })

  if (candidate) {
    result.knowledgeCandidate = {
      knowledgeType: candidate.knowledgeType,
      keywords: candidate.keywords,
      confidence: candidate.confidence,
      reason: candidate.reason,
    }

    try {
      const saved = await savePersonalKnowledge(candidate)
      if (saved?.success) {
        result.savedKnowledge = true
      } else {
        result.errors.push(saved?.error || '個人用学習メモを保存できませんでした。')
      }
    } catch (error) {
      result.errors.push(error?.message || '個人用学習メモの保存に失敗しました。')
    }
  }

  result.success = result.errors.length === 0
  return result
}

function getConversationPairs(messages = []) {
  const rows = Array.isArray(messages) ? messages : []
  const pairs = []

  for (let index = 0; index < rows.length - 1; index += 1) {
    const current = rows[index]
    const next = rows[index + 1]

    if (
      current?.role === 'user' &&
      next?.role === 'ai' &&
      typeof current.text === 'string' &&
      typeof next.text === 'string' &&
      next.type !== 'questions'
    ) {
      pairs.push({
        userMessage: current.text,
        assistantMessage: next.text,
      })
    }
  }

  return pairs
}

/**
 * Processes a limited set of the current user's own history while the app is open.
 * It yields between records and stops immediately when the component unmounts.
 * Browser background execution after the app is closed is not guaranteed.
 */
export function scheduleAutonomousHistoryLearning({
  messages = [],
  maxPairs = 12,
  onProgress,
  onComplete,
} = {}) {
  const pairs = getConversationPairs(messages).slice(-Math.max(1, Number(maxPairs) || 12))
  let cancelled = false
  let currentIndex = 0
  let idleHandle = null
  let timeoutHandle = null
  let usingIdleCallback = false

  const scheduleNext = () => {
    if (cancelled || currentIndex >= pairs.length) {
      if (!cancelled) onComplete?.({ processed: currentIndex, total: pairs.length })
      return
    }

    const runOne = async () => {
      if (cancelled) return
      const pair = pairs[currentIndex]
      try {
        await runAutonomousIntelligenceCycle(pair)
      } catch (error) {
        // One history record failing must not stop the rest.
        console.warn('自律履歴学習をスキップ:', error)
      }
      currentIndex += 1
      onProgress?.({ processed: currentIndex, total: pairs.length })
      scheduleNext()
    }

    if (
      typeof window !== 'undefined' &&
      typeof window.requestIdleCallback === 'function'
    ) {
      usingIdleCallback = true
      idleHandle = window.requestIdleCallback(() => { void runOne() }, { timeout: 4000 })
    } else {
      usingIdleCallback = false
      timeoutHandle = setTimeout(() => { void runOne() }, 900)
    }
  }

  scheduleNext()

  return () => {
    cancelled = true
    if (usingIdleCallback && idleHandle !== null && typeof window !== 'undefined') {
      window.cancelIdleCallback?.(idleHandle)
    }
    if (timeoutHandle !== null) clearTimeout(timeoutHandle)
  }
}

export function runAutonomousIntelligenceSelfTests() {
  const tests = [
    {
      name: '学習質問と説明から候補を作る',
      run: () => Boolean(extractAutonomousKnowledgeCandidate({
        userMessage: '光合成とは何ですか？',
        assistantMessage: '光合成とは、植物が光エネルギーを利用して二酸化炭素と水から有機物をつくる仕組みです。葉緑体で行われ、酸素が発生します。植物が成長するための重要な働きです。',
      })),
      expected: true,
    },
    {
      name: '短い回答は候補にしない',
      run: () => extractAutonomousKnowledgeCandidate({
        userMessage: '光合成とは？',
        assistantMessage: '植物が栄養を作ることです。',
      }) === null,
      expected: true,
    },
    {
      name: '個人情報らしい内容を除外する',
      run: () => extractAutonomousKnowledgeCandidate({
        userMessage: 'メール test@example.com の設定について教えて',
        assistantMessage: 'これは個人情報を含む説明なので、長さがあっても保存しないようにします。',
      }) === null,
      expected: true,
    },
    {
      name: '問題出題依頼は知識メモにしない',
      run: () => extractAutonomousKnowledgeCandidate({
        userMessage: '生物の問題を出して',
        assistantMessage: 'ここに十分な長さの回答があったとしても、問題出題の依頼は学習メモ候補として保存しません。',
      }) === null,
      expected: true,
    },
    {
      name: '未知の一般質問フォールバックを保存しない',
      run: () => extractAutonomousKnowledgeCandidate({
        userMessage: '光合成とは何ですか？',
        assistantMessage: GENERIC_ANSWER_MARKERS[0],
      }) === null,
      expected: true,
    },
    {
      name: '短い単元名型の学習質問を候補にする',
      run: () => Boolean(extractAutonomousKnowledgeCandidate({
        userMessage: '肝臓の働きについて',
        assistantMessage: '肝臓は、栄養分の貯蔵や有害物質の分解、胆汁の生成などを行う臓器です。小腸で吸収された栄養分を受け取り、体内で利用しやすい形に変えたり、必要に応じて蓄えたりします。さらにアンモニアを尿素に変える働きもあります。',
      })),
      expected: true,
    },
    {
      name: 'StudyAIの開発相談を教科学習メモにしない',
      run: () => extractAutonomousKnowledgeCandidate({
        userMessage: 'StudyAIの自己開発機能を強化する方法を教えて',
        assistantMessage: '自己開発機能を強化するには、学習データの管理や安全なテスト環境、改善履歴の記録などを組み合わせる必要があります。この内容はアプリ開発に関する相談なので、教科学習の個人メモとして自動保存しません。',
      }) === null,
      expected: true,
    },
  ]

  const results = tests.map((test) => {
    try {
      const actual = Boolean(test.run())
      return { name: test.name, passed: actual === test.expected, expected: test.expected, actual }
    } catch (error) {
      return { name: test.name, passed: false, expected: test.expected, error: error.message }
    }
  })

  return {
    passed: results.filter((item) => item.passed).length,
    failed: results.filter((item) => !item.passed).length,
    total: results.length,
    results,
  }
}

export const autonomousIntelligenceEngine = {
  extractAutonomousKnowledgeCandidate,
  runAutonomousIntelligenceCycle,
  scheduleAutonomousHistoryLearning,
  runAutonomousIntelligenceSelfTests,
}

export default autonomousIntelligenceEngine
