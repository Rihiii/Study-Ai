/**
 * StudyAI 独自AIエンジン
 * 日本語理解・文章解析エンジン 完全修正版
 *
 * 主な機能
 * ・文章の正規化
 * ・日本語の依頼表現の認識
 * ・教科の抽出、複数教科の抽出
 * ・除外教科の抽出
 * ・数学Ⅰ・Ⅱ・Ⅲ・A・B・Cの識別
 * ・難易度の抽出
 * ・出題数の抽出
 * ・会話の文脈理解
 * ・学習分析
 * ・長期記憶対応
 */

// ===================================
// 1. 文章を正規化
// ===================================

export function normalizeText(message) {
  return String(message ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[！!？?。、,.「」『』（）()【】]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// 検索・比較用。空白も取り除く
function compactText(message) {
  return normalizeText(message).replace(/\s+/g, '')
}

// ===================================
// 2. キーワード判定
// ===================================

function containsAny(text, keywords) {
  const normalized = compactText(text)

  return keywords.some((keyword) =>
    normalized.includes(compactText(keyword))
  )
}

// ===================================
// 3. 漢数字を数値に変換
// ===================================

function parseKanjiNumber(value) {
  const digits = {
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
  }

  if (!value) return null

  if (digits[value]) {
    return digits[value]
  }

  if (value === '十') {
    return 10
  }

  if (value.includes('十')) {
    const [tens, ones] = value.split('十')

    const tensValue = tens ? digits[tens] : 1
    const onesValue = ones ? digits[ones] : 0

    if (tensValue == null || onesValue == null) {
      return null
    }

    return tensValue * 10 + onesValue
  }

  return null
}

// ===================================
// 4. 出題数を抽出
// ===================================

export function detectQuestionCount(
  message,
  defaultCount = 3
) {
  const text = compactText(message)

  const digitMatch = text.match(
    /(\d{1,3})\+?問/
  )

  if (digitMatch) {
    return Math.min(
      50,
      Math.max(1, Number(digitMatch[1]))
    )
  }

  const kanjiMatch = text.match(
    /([一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])問/
  )

  if (kanjiMatch) {
    const count = parseKanjiNumber(
      kanjiMatch[1]
    )

    if (count !== null) {
      return Math.min(
        50,
        Math.max(1, count)
      )
    }
  }

  return defaultCount
}

// ===================================
// 5. 教科ごとの出題数を指定しているか
// ===================================

export function detectCountPerSubject(message) {
  const text = compactText(message)

  return (
    /問ずつ/.test(text) ||
    /問づつ/.test(text) ||
    /ずつ出して/.test(text)
  )
}

// ===================================
// 6. 教科の定義
// ===================================

const subjectDefinitions = [
  {
    name: '数学',
    keywords: [
      '数学Ⅰ',
      '数学Ⅱ',
      '数学Ⅲ',
      '数学1',
      '数学2',
      '数学3',
      '数学A',
      '数学B',
      '数学C',
      '数Ⅰ',
      '数Ⅱ',
      '数Ⅲ',
      '数I',
      '数II',
      '数III',
      '数1',
      '数2',
      '数3',
      '数A',
      '数B',
      '数C',
      '数学',
    ],
  },
  {
    name: '生物',
    keywords: [
      '生物基礎',
      '生物',
    ],
  },
  {
    name: '物理',
    keywords: [
      '物理基礎',
      '物理',
    ],
  },
  {
    name: '化学',
    keywords: [
      '化学基礎',
      '化学',
    ],
  },
  {
    name: '国語',
    keywords: [
      '現代の国語',
      '言語文化',
      '現代文',
      '古文',
      '漢文',
      '国語',
    ],
  },
  {
    name: '英語',
    keywords: [
      '英文法',
      '英単語',
      '英語',
    ],
  },
  {
    name: '地理',
    keywords: [
      '地理総合',
      '地理探究',
      '地理',
    ],
  },
  {
    name: '歴史',
    keywords: [
      '日本史',
      '世界史',
      '歴史総合',
      '歴史探究',
      '歴史',
    ],
  },
  {
    name: '情報',
    keywords: [
      '情報Ⅰ',
      '情報1',
      '情報',
    ],
  },
]

// ===================================
// 7. 教科の出現位置を取得
// ===================================

function findSubjectOccurrences(message) {
  const text = compactText(message)
  const occurrences = []

  subjectDefinitions.forEach((subject) => {
    subject.keywords.forEach((keyword) => {
      const normalizedKeyword =
        compactText(keyword)

      if (!normalizedKeyword) return

      let position = text.indexOf(
        normalizedKeyword
      )

      while (position !== -1) {
        occurrences.push({
          name: subject.name,
          keyword: normalizedKeyword,
          position,
          end:
            position + normalizedKeyword.length,
        })

        position = text.indexOf(
          normalizedKeyword,
          position + 1
        )
      }
    })
  })

  // 長いキーワードを優先する
  occurrences.sort((a, b) => {
    if (a.position !== b.position) {
      return a.position - b.position
    }

    return b.keyword.length - a.keyword.length
  })

  // 重複した教科名を除去する
  const filtered = []

  occurrences.forEach((item) => {
    const overlaps = filtered.some(
      (existing) =>
        item.position < existing.end &&
        item.end > existing.position
    )

    if (!overlaps) {
      filtered.push(item)
    }
  })

  return filtered
}

// ===================================
// 8. 教科が除外されているか判定
// ===================================

function isExcludedSubject(message, occurrence) {
  const text = compactText(message)

  const after = text.slice(
    occurrence.end,
    occurrence.end + 30
  )

  // 例：
  // 数学以外
  // 数学じゃなくて
  // 数学ではなく
  // 数学を除いて
  // 数学は出さないで

  return /^(?:じゃなくて|ではなくて|ではなく|じゃなく|以外|を除いて|は除いて|除いて|を除く|は除く|除く|を出さないで|は出さないで|を出さなくていい|は出さなくていい|を出すな|は出すな|なし|不要)/.test(
    after
  )
}

// ===================================
// 9. 教科を複数抽出
// ===================================

export function detectSubjects(message) {
  const occurrences =
    findSubjectOccurrences(message)

  return [
    ...new Set(
      occurrences
        .filter(
          (item) =>
            !isExcludedSubject(
              message,
              item
            )
        )
        .map((item) => item.name)
    ),
  ]
}

// ===================================
// 10. 除外教科を抽出
// ===================================

export function detectExcludedSubjects(message) {
  const occurrences =
    findSubjectOccurrences(message)

  return [
    ...new Set(
      occurrences
        .filter((item) =>
          isExcludedSubject(
            message,
            item
          )
        )
        .map((item) => item.name)
    ),
  ]
}

// ===================================
// 11. 数学の細かいカテゴリーを抽出
// ===================================

export function detectMathCategories(message) {
  const text = compactText(message)

  const definitions = [
    {
      category: '数1',
      keywords: [
        '数学Ⅰ',
        '数学1',
        '数Ⅰ',
        '数I',
        '数1',
      ],
    },
    {
      category: '数2',
      keywords: [
        '数学Ⅱ',
        '数学2',
        '数Ⅱ',
        '数II',
        '数2',
      ],
    },
    {
      category: '数3',
      keywords: [
        '数学Ⅲ',
        '数学3',
        '数Ⅲ',
        '数III',
        '数3',
      ],
    },
    {
      category: '数a',
      keywords: [
        '数学A',
        '数A',
      ],
    },
    {
      category: '数b',
      keywords: [
        '数学B',
        '数B',
      ],
    },
    {
      category: '数c',
      keywords: [
        '数学C',
        '数C',
      ],
    },
  ]

  const matched = definitions
    .filter((item) =>
      item.keywords.some((keyword) =>
        text.includes(compactText(keyword))
      )
    )
    .map((item) => item.category)

  return [...new Set(matched)]
}

// ===================================
// 12. 教科を1つ抽出
// ===================================

export function detectSubject(message) {
  const subjects = detectSubjects(message)

  if (subjects.length > 0) {
    return subjects[0]
  }

  const text = compactText(message)

  if (text.includes('理科')) {
    return '理科'
  }

  return null
}

// ===================================
// 13. 難易度を判定
// ===================================

export function detectDifficulty(message) {
  const text = compactText(message)

  if (
    containsAny(text, [
      '難しい',
      '難問',
      '高難易度',
      '応用問題',
      '上級',
      '難しめ',
      '難しくして',
      'レベルを上げて',
      '発展問題',
    ])
  ) {
    return 'hard'
  }

  if (
    containsAny(text, [
      '簡単',
      '基礎',
      '初級',
      'やさしい',
      '易しい',
      '基本問題',
      '簡単にして',
      '易しくして',
      '初心者向け',
      '入門',
    ])
  ) {
    return 'easy'
  }

  if (
    containsAny(text, [
      '普通',
      '標準',
      '一般的な難易度',
    ])
  ) {
    return 'normal'
  }

  return null
}

// ===================================
// 14. 出題依頼を判定
// ===================================

function isQuestionRequest(message) {
  const text = compactText(message)

  const questionWords = [
    '問題',
    'クイズ',
    '出題',
    'テスト',
    '練習',
  ]

  const actionWords = [
    '出して',
    'だして',
    'ちょうだい',
    'ください',
    'お願い',
    '作って',
    'つくって',
    '作成',
    '解きたい',
    'やりたい',
    '挑戦したい',
    '出題して',
  ]

  const hasQuestionWord = containsAny(
    text,
    questionWords
  )

  const hasCount =
    /(?:\d{1,3}|[一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])問/.test(
      text
    )

  const hasActionWord = containsAny(
    text,
    actionWords
  )

  if (
    (!hasQuestionWord && !hasCount) ||
    !hasActionWord
  ) {
    return false
  }

  const isOnlyNegative =
    /(?:問題|クイズ|出題|テスト|練習).{0,12}(?:出さないで|出さなくていい|出すな|作らないで)/.test(
      text
    )

  return !isOnlyNegative
}

// ===================================
// 15. あいさつ判定
// ===================================

function isGreeting(message) {
  return containsAny(message, [
    'こんにちは',
    'おはよう',
    'こんばんは',
    '初めまして',
    'はじめまして',
    'やあ',
    'お疲れ',
    'おつかれ',
  ])
}

// ===================================
// 16. 苦手分野の判定
// ===================================

function isWeaknessRequest(message) {
  return containsAny(message, [
    '苦手',
    '弱点',
    'できない分野',
    '間違えやすい',
    '苦手なところ',
    '弱いところ',
    '不得意',
    '復習したい',
    '弱い分野',
  ])
}

// ===================================
// 17. 学習分析の判定
// ===================================

function isAnalysisRequest(message) {
  return containsAny(message, [
    '分析',
    '登録状況',
    '登録した問題',
    '問題数',
    '学習記録',
    '勉強した回数',
    '学習状況',
    'データ',
    '何問登録',
    '登録数',
    '正答率',
    '成績',
    '教科別',
    '学習結果',
    '何問解いた',
    '正解数',
    '学習履歴',
  ])
}

// ===================================
// 18. 勉強方法の判定
// ===================================

function isStudyAdviceRequest(message) {
  return containsAny(message, [
    '勉強方法',
    '勉強法',
    '学習方法',
    '暗記方法',
    '覚え方',
    '集中する方法',
    '勉強のコツ',
    '復習方法',
    '効率よく勉強',
    '勉強の仕方',
    '学習の仕方',
  ])
}

// ===================================
// 19. 説明・解説の判定
// ===================================

function isExplanationRequest(message) {
  return containsAny(message, [
    '説明',
    '解説',
    '教えて',
    'わからない',
    '分からない',
    'なぜ',
    'どうして',
    '意味',
    '理由',
    '仕組み',
    'とは何',
    'どういうこと',
    '理解できない',
    '詳しく知りたい',
  ])
}

// ===================================
// 20. 質問の意図を分析
// ===================================

export function analyzeIntent(message) {
  const text = compactText(message)

  if (!text) return 'empty'

  // 出題依頼を最優先
  if (isQuestionRequest(text)) {
    return 'question'
  }

  if (isGreeting(text)) {
    return 'greeting'
  }

  if (isWeaknessRequest(text)) {
    return 'weakness'
  }

  if (isAnalysisRequest(text)) {
    return 'analysis'
  }

  if (isStudyAdviceRequest(text)) {
    return 'study_advice'
  }

  if (isExplanationRequest(text)) {
    return 'explain'
  }

  return 'general'
}

// ===================================
// 21. 追加質問の判定
// ===================================

export function isFollowUpQuestion(message) {
  return containsAny(message, [
    'それは',
    'それって',
    'それを',
    'つまり',
    'もう少し',
    'もっと詳しく',
    'もっと難しく',
    '難しくして',
    '簡単にして',
    'レベルを上げて',
    '具体的には',
    'さっきの',
    'その理由',
    'どういうこと',
    '例を',
    '他には',
    '続き',
    'この場合',
    'その部分',
    'ここが',
    'もう一度説明',
    'もう一回',
    'さっき',
    '前の問題',
    '前の説明',
    'その問題',
    'この問題',
    '次は',
    '今度は',
    '別の教科',
    '同じ条件で',
  ])
}

// ===================================
// 22. 会話の補助情報を作成
// ===================================

export function createConversationContext(
  messages = []
) {
  const safeMessages = Array.isArray(messages)
    ? messages
    : []

  const recentMessages = safeMessages
    .slice(-10)
    .map((message) => ({
      role: message?.role ?? 'unknown',
      text: String(message?.text ?? ''),
    }))

  const lastUserMessage = [
    ...recentMessages,
  ]
    .reverse()
    .find(
      (message) => message.role === 'user'
    )?.text || ''

  const lastAssistantMessage = [
    ...recentMessages,
  ]
    .reverse()
    .find(
      (message) =>
        message.role === 'ai' ||
        message.role === 'assistant'
    )?.text || ''

  const previousQuestionRequest = [
    ...recentMessages,
  ]
    .reverse()
    .find(
      (message) =>
        message.role === 'user' &&
        isQuestionRequest(message.text)
    )?.text || ''

  const previousSubjects =
    previousQuestionRequest
      ? detectSubjects(previousQuestionRequest)
      : []

  const previousExcludedSubjects =
    previousQuestionRequest
      ? detectExcludedSubjects(
          previousQuestionRequest
        )
      : []

  const previousMathCategories =
    previousQuestionRequest
      ? detectMathCategories(
          previousQuestionRequest
        )
      : []

  const previousDifficulty =
    previousQuestionRequest
      ? detectDifficulty(previousQuestionRequest)
      : null

  const previousQuestionCount =
    previousQuestionRequest
      ? detectQuestionCount(
          previousQuestionRequest,
          3
        )
      : null

  return {
    recentMessages,
    lastUserMessage,
    lastAssistantMessage,
    hasConversation:
      recentMessages.length > 1,

    previousQuestionRequest,
    previousSubjects,
    previousExcludedSubjects,
    previousMathCategories,
    previousDifficulty,
    previousQuestionCount,
  }
}

// ===================================
// 23. 会話の流れを考慮した意図分析
// ===================================

export function analyzeConversationIntent(
  message,
  messages = []
) {
  const intent = analyzeIntent(message)

  const conversation =
    createConversationContext(messages)

  if (
    intent === 'general' &&
    isFollowUpQuestion(message) &&
    conversation.lastAssistantMessage
  ) {
    return 'follow_up'
  }

  return intent
}

// ===================================
// 24. 日本語文章を総合解析
// ===================================

export function parseJapaneseRequest(
  message,
  messages = []
) {
  const text = normalizeText(message)

  const intent = analyzeConversationIntent(
    message,
    messages
  )

  const subjects = detectSubjects(message)

  const excludedSubjects =
    detectExcludedSubjects(message)

  const mathCategories =
    detectMathCategories(message)

  const isNegated =
    /(?:出さないで|出さなくていい|出すな|作らないで|教えないで|説明しないで)/.test(
      compactText(message)
    )

  return {
    originalText: String(message ?? ''),
    normalizedText: text,

    // 意図
    intent,

    // 教科
    subjects,
    subject: subjects[0] || null,

    // 除外教科
    excludedSubjects,

    // 数学の細かいカテゴリー
    mathCategories,

    // 難易度
    difficulty: detectDifficulty(message),

    // 出題数
    questionCount: detectQuestionCount(
      message,
      3
    ),

    // 教科ごとの出題数
    countPerSubject:
      detectCountPerSubject(message),

    // 否定表現
    isNegated,

    // 追加質問
    isFollowUp:
      isFollowUpQuestion(message),

    // 会話情報
    conversation:
      createConversationContext(messages),
  }
}

// ===================================
// 25. 既存の学習分析・回答生成
// ===================================

export function generateResponse(
  message,
  context = {}
) {
  const intent = analyzeIntent(message)

  const subject =
    context.subject || detectSubject(message)

  const subjectText = subject
    ? `「${subject}」について、`
    : ''

  const memory =
    context.longTermMemory || {}

  const totalAnswered = Number(
    memory.totalAnswered || 0
  )

  const totalCorrect = Number(
    memory.totalCorrect || 0
  )

  const overallRate =
    totalAnswered > 0
      ? Math.round(
          (totalCorrect / totalAnswered) * 100
        )
      : 0

  const subjectStats =
    memory.subjectStats || {}

  // 教科別の成績
  const getSubjectReport = () => {
    const entries = Object.entries(
      subjectStats
    )

    if (entries.length === 0) {
      return (
        'まだ教科別の学習記録がないよ！' +
        '問題を解いて記録を増やしていこう！'
      )
    }

    return entries
      .map(([name, stats]) => {
        const total = Number(
          stats.total || 0
        )

        const correct = Number(
          stats.correct || 0
        )

        const rate =
          total > 0
            ? Math.round(
                (correct / total) * 100
              )
            : 0

        return (
          `${name}：${total}問中${correct}問正解` +
          `（正答率${rate}%）`
        )
      })
      .join('\n')
  }

  // 指定教科の成績
  const getSelectedSubjectReport = () => {
    if (!subject) return null

    const stats = subjectStats[subject]

    if (!stats) {
      return (
        `「${subject}」の学習記録はまだないよ！`
      )
    }

    const total = Number(
      stats.total || 0
    )

    const correct = Number(
      stats.correct || 0
    )

    const rate =
      total > 0
        ? Math.round(
            (correct / total) * 100
          )
        : 0

    return (
      `「${subject}」の学習記録だよ！🌱\n` +
      `解いた問題：${total}問\n` +
      `正解数：${correct}問\n` +
      `正答率：${rate}%`
    )
  }

  // 苦手教科
  const getWeaknessReport = () => {
    const entries = Object.entries(
      subjectStats
    )
      .filter(
        ([, stats]) =>
          Number(stats.total || 0) >= 3
      )
      .map(([name, stats]) => {
        const total = Number(
          stats.total || 0
        )

        const correct = Number(
          stats.correct || 0
        )

        return {
          name,
          total,
          correct,
          rate:
            total > 0
              ? Math.round(
                  (correct / total) * 100
                )
              : 0,
        }
      })
      .sort((a, b) => a.rate - b.rate)

    if (entries.length === 0) {
      return (
        'まだ十分な学習データがないよ！\n' +
        '各教科で3問以上解くと、' +
        '苦手教科を分析できるようになるよ！'
      )
    }

    const weakest = entries[0]

    return (
      `学習記録から分析したよ！🌱\n\n` +
      `現在、一番復習をおすすめする教科は` +
      `「${weakest.name}」だよ。\n` +
      `正答率：${weakest.rate}%` +
      `（${weakest.correct}/${weakest.total}問）\n\n` +
      `まずは${weakest.name}の問題を復習してみよう！`
    )
  }

  switch (intent) {
    case 'empty':
      return '質問を入力してね！🌱'

    case 'greeting':
      return (
        'こんにちは！🌱 今日も一緒に勉強しよう！\n' +
        '勉強の質問や苦手分野の相談など、何でも聞いてね！'
      )

    case 'explain':
      return (
        `${subjectText}わかりやすく説明するよ！\n` +
        '質問したい内容を送ってね。順番に解説するよ！'
      )

    case 'question':
      return (
        `${subjectText}問題を出すね！🌱\n` +
        '登録されている問題から探してみるよ！'
      )

    case 'weakness':
      return getWeaknessReport()

    case 'study_advice':
      return (
        `${subjectText}効率のよい勉強方法を一緒に考えよう！\n` +
        '暗記・理解・問題演習など、目的に合わせて提案するよ！'
      )

    case 'analysis':
      if (subject) {
        return getSelectedSubjectReport()
      }

      if (totalAnswered === 0) {
        return (
          'まだ学習記録がないみたい！\n' +
          '問題を解いてみると、ここに学習状況が表示されるよ！'
        )
      }

      return (
        `これまでの学習状況をまとめたよ！🌱\n\n` +
        `解いた問題：${totalAnswered}問\n` +
        `正解数：${totalCorrect}問\n` +
        `全体の正答率：${overallRate}%\n\n` +
        `【教科別の成績】\n${getSubjectReport()}`
      )

    case 'follow_up':
      return (
        'もちろん！🌱\n' +
        'もう少し詳しく説明するね。' +
        'どの部分について知りたいか教えてね！'
      )

    default:
      return (
        'なるほど！🌱\n' +
        'もう少し詳しく教えてくれる？\n' +
        '質問の内容に合わせて、できるだけわかりやすく答えるよ！'
      )
  }
}

// ===================================
// 26. 外部から使える解析機能一覧
// ===================================

export const studyAIEngine = {
  normalizeText,
  analyzeIntent,
  analyzeConversationIntent,
  createConversationContext,
  parseJapaneseRequest,

  detectSubject,
  detectSubjects,
  detectExcludedSubjects,
  detectMathCategories,

  detectDifficulty,
  detectQuestionCount,
  detectCountPerSubject,

  isFollowUpQuestion,
  generateResponse,
}