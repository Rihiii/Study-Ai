
/**
 * StudyAI 独自AIエンジン
 * 日本語理解・文章解析・長期記憶活用エンジン
 *
 * ・文章の正規化
 * ・日本語の依頼表現の認識
 * ・教科の抽出、複数教科の抽出
 * ・除外教科の抽出
 * ・「AではなくB」の訂正表現に対応
 * ・数学Ⅰ・Ⅱ・Ⅲ・A・B・Cの識別
 * ・難易度の抽出
 * ・出題数の抽出
 * ・会話の文脈理解
 * ・学習分析
 * ・長期記憶対応
 * ・苦手教科の分析
 * ・最近の学習履歴の分析
 * ・個別学習アドバイス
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

// 記述問題の正解表記に付いた略称・補足（例：甲状腺刺激ホルモン（TSH））を
// 別表記としても認める。括弧内外のどちらかが一致すれば正解とする。
// 計算問題向け：数値が一致していれば、単位の書き忘れだけは不正解にしない。
// 正解側に単位が明記されている場合、回答に単位があるなら単位も一致させる。
export function isCalculationAnswerCorrect(userAnswer, correctAnswer) {
  const normalize = (value) => String(value ?? '').normalize('NFKC')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (ch) => String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(ch)))
    .replace(/[⁻−]/g, '-').replace(/，/g, ',').replace(/\s+/g, '').trim();
  const extract = (value) => {
    const text = normalize(value).replace(/^(?:約|およそ|ほぼ|答えは)/, '').replace(/[。．]$/, '')
      .replace(/×10\^?(-?\d+)/i, 'e$1').replace(/×10(-?\d+)/i, 'e$1');
    const match = text.match(/[-+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:e[-+]?\d+)?/i);
    if (!match) return null;
    const number = Number(match[0].replace(/,/g, ''));
    if (!Number.isFinite(number)) return null;
    const decimals = (match[0].split('.')[1] || '').split(/[eE]/)[0].length;
    return { number, decimals, unit: text.slice(match.index + match[0].length).replace(/^[=＝:：]/, '').replace(/[。．,，]/g, '') };
  };
  const expected = extract(correctAnswer), actual = extract(userAnswer);
  if (!expected || !actual) return false;
  const tolerance = Math.max(0.5 * Math.pow(10, -actual.decimals), Math.abs(expected.number) * 1e-9, 1e-12);
  if (Math.abs(actual.number - expected.number) > tolerance) return false;
  return !actual.unit || actual.unit === expected.unit;
}

export function isWrittenAnswerCorrect(userAnswer, correctAnswer) {
  const normalizeForComparison = (value) =>
    String(value ?? '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s　]/g, '')
      .replace(/[！!？?。、,.「」『』（）()【】［］\[\]・:：]/g, '')

  const getVariants = (value) => {
    const raw = String(value ?? '').normalize('NFKC').trim()
    if (!raw) return []

    const variants = [normalizeForComparison(raw)]

    // 「η＝W/Q₁＝(Q₁－Q₂)/Q₁」のような等式の連鎖は、
    // どれか一つの等価な式だけを入力しても正解として扱う。
    // 分子・分母を括弧で囲んだ表記の違いも正規化で吸収する。
    raw.split(/[=＝]/).forEach((part) => {
      const normalizedPart = normalizeForComparison(part)
      if (normalizedPart) variants.push(normalizedPart)
    })

    // 熱力学第一法則の「ΔU＝W＋Q」と「ΔU＝Q＋W」のように、
    // 足し算の項の順番だけが異なる等式も同じ式として扱う。
    const equationParts = raw.split(/[=＝]/)
    if (equationParts.length === 2) {
      const left = normalizeForComparison(equationParts[0])
      const right = normalizeForComparison(equationParts[1])
      if (left && right.includes('+')) {
        const terms = right.split('+').filter(Boolean).sort()
        if (terms.length > 1) {
          variants.push(`${left}=${terms.join('+')}`)
        }
      }
    }

    const suffix = raw.match(/^(.*?)\s*\(([^()]+)\)\s*$/)

    if (suffix) {
      variants.push(normalizeForComparison(suffix[1]))
      variants.push(normalizeForComparison(suffix[2]))
    }

    return [...new Set(variants.filter(Boolean))]
  }

  const accepted = new Set(getVariants(correctAnswer))
  return getVariants(userAnswer).some((variant) => accepted.has(variant))
}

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
  if (digits[value]) return digits[value]
  if (value === '十') return 10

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

  const digitMatch = text.match(/(\d{1,3})\+?問/)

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
    const count = parseKanjiNumber(kanjiMatch[1])

    if (count !== null) {
      return Math.min(50, Math.max(1, count))
    }
  }

  return defaultCount
}

// ===================================
// 5. 教科ごとの出題数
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
    keywords: ['生物基礎', '生物'],
  },
  {
    name: '物理',
    keywords: ['物理基礎', '物理'],
  },
  {
    name: '化学',
    keywords: ['化学基礎', '化学'],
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
    keywords: ['英文法', '英単語', '英語'],
  },
  {
    name: '地理',
    keywords: ['地理総合', '地理探究', '地理'],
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
    keywords: ['情報Ⅰ', '情報1', '情報'],
  },
]

// ===================================
// 7. 訂正・対比表現を解析
// ===================================

const contrastPhrases = [
  'ではなくて',
  'じゃなくて',
  'ではなく',
  'じゃなく',
]

function findContrast(message) {
  const text = compactText(message)

  let found = null

  contrastPhrases.forEach((phrase) => {
    const normalizedPhrase = compactText(phrase)
    const position = text.indexOf(normalizedPhrase)

    if (
      position !== -1 &&
      (!found || position < found.position)
    ) {
      found = {
        phrase: normalizedPhrase,
        position,
        end: position + normalizedPhrase.length,
      }
    }
  })

  if (!found) return null

  return {
    before: text.slice(0, found.position),
    after: text.slice(found.end),
    position: found.position,
  }
}

// ===================================
// 8. 教科の出現位置を取得
// ===================================

function findSubjectOccurrences(message) {
  const text = compactText(message)
  const occurrences = []

  subjectDefinitions.forEach((subject) => {
    subject.keywords.forEach((keyword) => {
      const normalizedKeyword = compactText(keyword)

      if (!normalizedKeyword) return

      let position = text.indexOf(normalizedKeyword)

      while (position !== -1) {
        occurrences.push({
          name: subject.name,
          keyword: normalizedKeyword,
          position,
          end: position + normalizedKeyword.length,
        })

        position = text.indexOf(
          normalizedKeyword,
          position + 1
        )
      }
    })
  })

  occurrences.sort((a, b) => {
    if (a.position !== b.position) {
      return a.position - b.position
    }

    return b.keyword.length - a.keyword.length
  })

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
// 9. 教科が除外されているか判定
// ===================================

function isExcludedSubject(message, occurrence) {
  const text = compactText(message)

  const after = text.slice(
    occurrence.end,
    occurrence.end + 40
  )

  return /^(?:じゃなくて|ではなくて|ではなく|じゃなく|以外|を除いて|は除いて|除いて|を除く|は除く|除く|を出さないで|は出さないで|を出さなくていい|は出さなくていい|を出すな|は出すな|なし|不要)/.test(
    after
  )
}

// ===================================
// 10. 教科を複数抽出
// ===================================

export function detectSubjects(message) {
  const contrast = findContrast(message)

  const activeText = contrast
    ? contrast.after
    : compactText(message)

  const occurrences = findSubjectOccurrences(activeText)

  return [
    ...new Set(
      occurrences
        .filter(
          (item) =>
            !isExcludedSubject(activeText, item)
        )
        .map((item) => item.name)
    ),
  ]
}

// ===================================
// 11. 除外教科を抽出
// ===================================

export function detectExcludedSubjects(message) {
  const contrast = findContrast(message)

  const excluded = []

  if (contrast) {
    const beforeOccurrences =
      findSubjectOccurrences(contrast.before)

    beforeOccurrences.forEach((item) => {
      if (!excluded.includes(item.name)) {
        excluded.push(item.name)
      }
    })
  }

  const activeText = contrast
    ? contrast.after
    : compactText(message)

  const activeOccurrences =
    findSubjectOccurrences(activeText)

  activeOccurrences
    .filter((item) =>
      isExcludedSubject(activeText, item)
    )
    .forEach((item) => {
      if (!excluded.includes(item.name)) {
        excluded.push(item.name)
      }
    })

  return excluded
}

// ===================================
// 12. 数学の細かいカテゴリーを抽出
// ===================================

export function detectMathCategories(message) {
  const contrast = findContrast(message)

  const text = contrast
    ? contrast.after
    : compactText(message)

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
      keywords: ['数学A', '数A'],
    },
    {
      category: '数b',
      keywords: ['数学B', '数B'],
    },
    {
      category: '数c',
      keywords: ['数学C', '数C'],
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
// 13. 教科を1つ抽出
// ===================================

export function detectSubject(message) {
  const subjects = detectSubjects(message)

  if (subjects.length > 0) {
    return subjects[0]
  }

  if (compactText(message).includes('理科')) {
    return '理科'
  }

  return null
}

// ===================================
// 14. 難易度を判定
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
// 15. 出題依頼を判定
// ===================================

function isQuestionRequest(message) {
  const text = compactText(message)

  // 出題を明確に断っている場合は、出題依頼として扱わない。
  const isNegated =
    /(?:問題|クイズ|出題|テスト|練習|演習).{0,16}(?:出さないで|出さなくていい|出すな|作らないで|いらない|不要|やめて)/.test(text) ||
    /(?:出題|問題作成|テスト).{0,10}(?:しないで|しなくていい|しなくてよい)/.test(text)

  if (isNegated) return false

  const questionWords = [
    '問題', 'クイズ', '出題', 'テスト', '練習', '演習',
    '小テスト', '確認テスト', '確認問題', '模擬試験',
    '模試', 'ドリル', '一問一答', '腕試し', '実力試し',
  ]

  const actionWords = [
    '出して', 'だして', 'ちょうだい', 'ください', 'お願い',
    '作って', 'つくって', '作成', '解きたい', '解かせて',
    'やりたい', '取り組みたい',
    '挑戦したい', '受けたい', '始めたい', '出題して',
    '試したい', '練習させて', 'だせ', '出せ', 'だして', '出題しろ',
  ]

  // 「腕試ししたい」など、問題という単語を使わない自然な依頼。
  const implicitPracticePhrases = [
    '腕試ししたい', '実力を試したい', '実力試したい',
    '理解度を確認したい', '理解度チェック', '力試ししたい',
    '問題に挑戦したい', '問題に取り組みたい',
    '何か解きたい', '何問か解きたい', 'テストして',
    'テストしてほしい', '小テストして', '模試を受けたい',
    '演習したい', '演習をしたい', '練習したい', '練習をしたい',
    'テストを受けたい', '小テストを受けたい', '練習問題に取り組みたい',
  ]

  if (containsAny(text, implicitPracticePhrases)) {
    return true
  }

  const hasQuestionWord = containsAny(text, questionWords)
  const hasCount =
    /(?:\d{1,3}|[一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])問/.test(text)
  const hasActionWord = containsAny(text, actionWords)

  return (hasQuestionWord || hasCount) && hasActionWord
}

// ===================================
// 16. あいさつ判定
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
// 17. 苦手分野の判定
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
// 18. 学習分析の判定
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
    'これまでの勉強',
    '学習の進み具合',
  ])
}

// ===================================
// 19. 勉強方法の判定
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
// 20. 説明・解説の判定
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
// 21. 質問の意図を分析
// ===================================

export function analyzeIntent(message) {
  const text = compactText(message)

  if (!text) return 'empty'

  if (isQuestionRequest(text)) {
    return 'question'
  }

  if (isGreeting(text)) return 'greeting'
  if (isWeaknessRequest(text)) return 'weakness'
  if (isAnalysisRequest(text)) return 'analysis'

  if (isStudyAdviceRequest(text)) {
    return 'study_advice'
  }

  if (isExplanationRequest(text)) return 'explain'

  return 'general'
}

// ===================================
// 22. 追加質問の判定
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
// 23. 会話の補助情報を作成
// ===================================

export function createConversationContext(messages = []) {
  const safeMessages = Array.isArray(messages)
    ? messages
    : []

  const recentMessages = safeMessages
    .slice(-10)
    .map((message) => ({
      role: message?.role ?? 'unknown',
      text: String(message?.text ?? ''),
    }))

  const lastUserMessage = [...recentMessages]
    .reverse()
    .find((message) => message.role === 'user')
    ?.text || ''

  const lastAssistantMessage = [...recentMessages]
    .reverse()
    .find(
      (message) =>
        message.role === 'ai' ||
        message.role === 'assistant'
    )?.text || ''

  const previousQuestionRequest = [...recentMessages]
    .reverse()
    .find(
      (message) =>
        message.role === 'user' &&
        isQuestionRequest(message.text)
    )?.text || ''

  const previousSubjects = previousQuestionRequest
    ? detectSubjects(previousQuestionRequest)
    : []

  const previousExcludedSubjects =
    previousQuestionRequest
      ? detectExcludedSubjects(previousQuestionRequest)
      : []

  const previousMathCategories =
    previousQuestionRequest
      ? detectMathCategories(previousQuestionRequest)
      : []

  const previousDifficulty = previousQuestionRequest
    ? detectDifficulty(previousQuestionRequest)
    : null

  const previousQuestionCount = previousQuestionRequest
    ? detectQuestionCount(previousQuestionRequest, 3)
    : null

  return {
    recentMessages,
    lastUserMessage,
    lastAssistantMessage,
    hasConversation: recentMessages.length > 1,
    previousQuestionRequest,
    previousSubjects,
    previousExcludedSubjects,
    previousMathCategories,
    previousDifficulty,
    previousQuestionCount,
  }
}

// ===================================
// 24. 会話の流れを考慮した意図分析
// ===================================

export function analyzeConversationIntent(
  message,
  messages = []
) {
  const intent = analyzeIntent(message)
  const conversation = createConversationContext(messages)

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
// 25. 日本語文章を総合解析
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
  const excludedSubjects = detectExcludedSubjects(message)
  const mathCategories = detectMathCategories(message)

  const isNegated =
    /(?:出さないで|出さなくていい|出すな|作らないで|教えないで|説明しないで)/.test(
      compactText(message)
    )

  return {
    originalText: String(message ?? ''),
    normalizedText: text,
    intent,
    subjects,
    subject: subjects[0] || null,
    excludedSubjects,
    mathCategories,
    difficulty: detectDifficulty(message),
    questionCount: detectQuestionCount(message, 3),
    countPerSubject: detectCountPerSubject(message),
    isNegated,
    isFollowUp: isFollowUpQuestion(message),
    conversation: createConversationContext(messages),
  }
}

// ===================================
// 26. 長期記憶のデータを整理
// ===================================

function normalizeMemory(memory) {
  let value = memory

  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      value = {}
    }
  }

  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value)
  ) {
    value = {}
  }

  return {
    totalAnswered: Math.max(
      0,
      Number(value.totalAnswered) || 0
    ),

    totalCorrect: Math.max(
      0,
      Number(value.totalCorrect) || 0
    ),

    subjectStats:
      value.subjectStats &&
      typeof value.subjectStats === 'object' &&
      !Array.isArray(value.subjectStats)
        ? value.subjectStats
        : {},

    recentResults: Array.isArray(value.recentResults)
      ? value.recentResults.slice(-50)
      : [],

    updatedAt: value.updatedAt || null,
  }
}

// ===================================
// 27. 教科名を統一
// ===================================

function normalizeSubjectName(subject) {
  const text = compactText(subject)

  const aliases = {
    '数学1': '数1',
    '数学Ⅰ': '数1',
    '数Ⅰ': '数1',
    '数i': '数1',

    '数学2': '数2',
    '数学Ⅱ': '数2',
    '数Ⅱ': '数2',
    '数ii': '数2',

    '数学3': '数3',
    '数学Ⅲ': '数3',
    '数Ⅲ': '数3',
    '数iii': '数3',

    '数学a': '数a',
    '数学b': '数b',
    '数学c': '数c',

    '日本史': '歴史',
    '世界史': '歴史',

    '生物基礎': '生物',
    '物理基礎': '物理',
    '化学基礎': '化学',

    '英文法': '英語',
    '英単語': '英語',

    '情報1': '情報',
    '情報Ⅰ': '情報',

    '現代文': '現代の国語',
  }

  return aliases[text] || text
}

// ===================================
// 28. 数学カテゴリーか判定
// ===================================

function isMathSubject(subject) {
  const normalized = normalizeSubjectName(subject)

  return [
    '数学',
    '数1',
    '数2',
    '数3',
    '数a',
    '数b',
    '数c',
  ].includes(normalized)
}

// ===================================
// 29. 教科別の成績を整理
// ===================================

function getNormalizedSubjectStats(memory) {
  const normalizedMemory = normalizeMemory(memory)
  const result = {}

  Object.entries(normalizedMemory.subjectStats)
    .forEach(([originalName, rawStats]) => {
      const name = normalizeSubjectName(originalName)

      if (!name) return

      const total = Math.max(
        0,
        Number(rawStats?.total) || 0
      )

      const correct = Math.max(
        0,
        Number(rawStats?.correct) || 0
      )

      if (!result[name]) {
        result[name] = {
          total: 0,
          correct: 0,
        }
      }

      result[name].total += total
      result[name].correct += correct
    })

  return Object.entries(result)
    .map(([name, stats]) => ({
      name,
      total: stats.total,
      correct: stats.correct,
      incorrect: Math.max(
        0,
        stats.total - stats.correct
      ),
      rate:
        stats.total > 0
          ? Math.round(
              (stats.correct / stats.total) * 100
            )
          : 0,
    }))
    .sort((a, b) => a.rate - b.rate)
}

// ===================================
// 30. 特定教科の成績を取得
// ===================================

function getSubjectStats(memory, requestedSubject) {
  const stats = getNormalizedSubjectStats(memory)

  const normalizedRequested =
    normalizeSubjectName(requestedSubject)

  if (!normalizedRequested) return null

  // 数学全体の場合は数1・数2などを合算
  if (normalizedRequested === '数学') {
    const mathStats = stats.filter((item) =>
      isMathSubject(item.name)
    )

    if (mathStats.length === 0) return null

    const total = mathStats.reduce(
      (sum, item) => sum + item.total,
      0
    )

    const correct = mathStats.reduce(
      (sum, item) => sum + item.correct,
      0
    )

    return {
      name: '数学',
      total,
      correct,
      incorrect: total - correct,
      rate:
        total > 0
          ? Math.round((correct / total) * 100)
          : 0,
      details: mathStats,
    }
  }

  return (
    stats.find(
      (item) => item.name === normalizedRequested
    ) || null
  )
}

// ===================================
// 31. 全体の学習成績を取得
// ===================================

function getOverallStats(memory) {
  const normalizedMemory = normalizeMemory(memory)

  const total = normalizedMemory.totalAnswered
  const correct = normalizedMemory.totalCorrect

  return {
    total,
    correct,
    incorrect: Math.max(0, total - correct),
    rate:
      total > 0
        ? Math.round((correct / total) * 100)
        : 0,
  }
}

// ===================================
// 32. 苦手教科を分析
// ===================================

function getWeakSubjects(memory) {
  return getNormalizedSubjectStats(memory)
    .filter((item) => item.total >= 3)
    .sort((a, b) => {
      if (a.rate !== b.rate) {
        return a.rate - b.rate
      }

      return b.total - a.total
    })
}

// ===================================
// 33. 最近の学習履歴を分析
// ===================================

function getRecentLearningAnalysis(memory) {
  const normalizedMemory = normalizeMemory(memory)

  const recentResults =
    normalizedMemory.recentResults.slice(-20)

  if (recentResults.length === 0) {
    return {
      total: 0,
      correct: 0,
      incorrect: 0,
      rate: 0,
      subjectStats: {},
      mistakes: [],
    }
  }

  let correct = 0
  let incorrect = 0

  const subjectStats = {}
  const mistakes = []

  recentResults.forEach((result) => {
    const subject = normalizeSubjectName(
      result.subject || '未分類'
    )

    if (!subjectStats[subject]) {
      subjectStats[subject] = {
        total: 0,
        correct: 0,
        incorrect: 0,
      }
    }

    subjectStats[subject].total++

    if (result.isCorrect === true) {
      correct++
      subjectStats[subject].correct++
    } else {
      incorrect++
      subjectStats[subject].incorrect++

      mistakes.push({
        subject,
        question: String(
          result.question || ''
        ),
        answeredAt: result.answeredAt || null,
      })
    }
  })

  return {
    total: recentResults.length,
    correct,
    incorrect,
    rate:
      recentResults.length > 0
        ? Math.round(
            (correct / recentResults.length) * 100
          )
        : 0,
    subjectStats,
    mistakes,
  }
}

// ===================================
// 34. 学習状況レポート
// ===================================

function createLearningReport(memory) {
  const overall = getOverallStats(memory)
  const subjects = getNormalizedSubjectStats(memory)

  if (overall.total === 0) {
    return (
      'まだ学習記録がないみたい！🌱\n\n' +
      '問題を解いていくと、ここに学習状況が記録されるよ！'
    )
  }

  const subjectText = subjects.length > 0
    ? subjects
        .map(
          (item) =>
            `・${item.name}：${item.rate}%` +
            `（${item.correct}/${item.total}問）`
        )
        .join('\n')
    : 'まだ教科別の記録がないよ。'

  const recent = getRecentLearningAnalysis(memory)

  return (
    `📊 これまでの学習状況だよ！🌱\n\n` +
    `【全体の成績】\n` +
    `・回答数：${overall.total}問\n` +
    `・正解数：${overall.correct}問\n` +
    `・不正解数：${overall.incorrect}問\n` +
    `・正答率：${overall.rate}%\n\n` +
    `【教科別の成績】\n` +
    `${subjectText}\n\n` +
    `【最近の学習状況】\n` +
    `・直近${recent.total}問の正答率：${recent.rate}%\n` +
    `・正解：${recent.correct}問\n` +
    `・不正解：${recent.incorrect}問`
  )
}

// ===================================
// 35. 苦手教科レポート
// ===================================

function createWeaknessReport(memory) {
  const weakSubjects = getWeakSubjects(memory)
  const recent = getRecentLearningAnalysis(memory)

  if (weakSubjects.length === 0) {
    return (
      'まだ苦手教科を判断するためのデータが十分ではないよ！🌱\n\n' +
      '各教科で3問以上解いていくと、正答率をもとに復習の優先順位を判断できるよ。'
    )
  }

  const weakest = weakSubjects[0]

  const weakDetails = weakSubjects
    .slice(0, 5)
    .map(
      (item, index) =>
        `${index + 1}. ${item.name}\n` +
        `   正答率：${item.rate}%\n` +
        `   正解数：${item.correct}/${item.total}問`
    )
    .join('\n\n')

  const recentMistakes = recent.mistakes
    .slice(-3)
    .reverse()

  const recentMistakeText =
    recentMistakes.length > 0
      ? recentMistakes
          .map(
            (item) =>
              `・${item.subject}：${item.question || '問題文の記録なし'}`
          )
          .join('\n')
      : '直近の記録では不正解がないよ！'

  return (
    `🔎 学習記録から苦手分野を分析したよ！\n\n` +
    `【最も復習をおすすめする教科】\n` +
    `${weakest.name}\n` +
    `正答率：${weakest.rate}%\n` +
    `正解数：${weakest.correct}/${weakest.total}問\n\n` +
    `【教科別の復習優先順位】\n` +
    `${weakDetails}\n\n` +
    `【最近間違えた問題】\n` +
    `${recentMistakeText}\n\n` +
    `まずは${weakest.name}を中心に復習してみよう！🌱`
  )
}

// ===================================
// 36. 特定教科の学習レポート
// ===================================

function createSubjectReport(memory, subject) {
  const stats = getSubjectStats(memory, subject)

  if (!stats) {
    return (
      `「${subject}」の学習記録はまだ見つからなかったよ。\n\n` +
      'その教科の問題を解いてみよう！'
    )
  }

  let detailText = ''

  if (
    stats.name === '数学' &&
    Array.isArray(stats.details)
  ) {
    detailText =
      '\n\n【数学の内訳】\n' +
      stats.details
        .map(
          (item) =>
            `・${item.name}：${item.rate}%` +
            `（${item.correct}/${item.total}問）`
        )
        .join('\n')
  }

  return (
    `📘 ${stats.name}の学習分析だよ！\n\n` +
    `・回答数：${stats.total}問\n` +
    `・正解数：${stats.correct}問\n` +
    `・不正解数：${stats.incorrect}問\n` +
    `・正答率：${stats.rate}%` +
    detailText
  )
}

// ===================================
// 37. 最近の学習傾向レポート
// ===================================

function createRecentLearningReport(memory) {
  const recent = getRecentLearningAnalysis(memory)

  if (recent.total === 0) {
    return (
      'まだ最近の学習履歴がないよ！\n' +
      '問題を解くと、直近の成績を分析できるようになるよ。'
    )
  }

  const subjectText = Object.entries(
    recent.subjectStats
  )
    .map(([subject, stats]) => {
      const rate =
        stats.total > 0
          ? Math.round(
              (stats.correct / stats.total) * 100
            )
          : 0

      return (
        `・${subject}：正答率${rate}%` +
        `（${stats.correct}/${stats.total}問）`
      )
    })
    .join('\n')

  return (
    `📈 最近の学習傾向だよ！\n\n` +
    `【直近${recent.total}問】\n` +
    `・正解：${recent.correct}問\n` +
    `・不正解：${recent.incorrect}問\n` +
    `・正答率：${recent.rate}%\n\n` +
    `【教科別】\n` +
    `${subjectText || 'まだ教科別の記録がないよ。'}`
  )
}

// ===================================
// 38. 学習アドバイスを生成
// ===================================

function createPersonalizedStudyAdvice(memory) {
  const overall = getOverallStats(memory)
  const weakSubjects = getWeakSubjects(memory)
  const recent = getRecentLearningAnalysis(memory)

  if (overall.total === 0) {
    return (
      'まずは少しずつ問題を解いて、今の理解度を確認してみよう！🌱\n\n' +
      '学習記録が増えると、StudyAIが得意・苦手を分析して、復習方法を提案できるようになるよ。'
    )
  }

  const advice = []

  if (weakSubjects.length > 0) {
    const weakest = weakSubjects[0]

    advice.push(
      `① ${weakest.name}の復習を優先しよう。\n` +
      `現在の正答率は${weakest.rate}%だから、` +
      'まずは基本問題で理解を確認してみよう。'
    )
  }

  if (recent.total >= 5 && recent.rate < overall.rate) {
    advice.push(
      '② 最近の正答率が累計の正答率より低くなっているよ。\n' +
      '新しい範囲を急いで進めるより、直近で間違えた問題をもう一度確認してみよう。'
    )
  } else if (overall.rate >= 80) {
    advice.push(
      '② 全体の正答率は良好だよ！\n' +
      '基礎の確認を続けながら、少しずつ応用問題にも挑戦してみよう。'
    )
  } else {
    advice.push(
      '② 間違えた問題の解説を読み、なぜその答えになるのかを説明できるか確認してみよう。'
    )
  }

  advice.push(
    '③ 一度間違えた問題は、少し時間を空けてからもう一度解くと、理解できているか確認しやすいよ。'
  )

  return (
    `🌱 学習記録をもとに、勉強方法を提案するね！\n\n` +
    advice.join('\n\n')
  )
}

// ===================================
// 39. 長期記憶の状態を取得
// ===================================

export function analyzeLongTermMemory(memory) {
  const normalizedMemory = normalizeMemory(memory)

  return {
    overall: getOverallStats(normalizedMemory),

    subjects: getNormalizedSubjectStats(
      normalizedMemory
    ),

    weakSubjects: getWeakSubjects(
      normalizedMemory
    ),

    recent: getRecentLearningAnalysis(
      normalizedMemory
    ),
  }
}

// ===================================
// 40. 学習分析・回答生成
// ===================================

// 追加質問に対して、直前の会話を参照した回答を組み立てる。
// 外部AIに依存せず、直前の説明を再掲・要約して会話のつながりを保つ。
function createFollowUpResponse(message, messages = []) {
  const conversation = createConversationContext(messages)
  const previousAnswer = String(
    conversation.lastAssistantMessage || ''
  ).trim()
  const previousQuestion = String(
    conversation.lastUserMessage || ''
  ).trim()
  const text = compactText(message)

  if (!previousAnswer) {
    return (
      'もちろん！🌱 前の話の続きとして答えるよ。\n\n' +
      'どの話題についての追加質問か、もう一度キーワードを送ってね！'
    )
  }

  if (containsAny(text, ['もう一度', 'もう一回', '繰り返して', '同じ説明'])) {
    return (
      'もちろん！直前の説明をもう一度載せるね。🌱\n\n' +
      previousAnswer
    )
  }

  if (containsAny(text, ['つまり', '要するに', 'まとめて', '簡単に言うと'])) {
    const sentences = previousAnswer
      .split(/(?<=[。！？!?])\s*|\n+/)
      .map((part) => part.trim())
      .filter(Boolean)
    const summary = sentences.slice(0, 3).join('\n')

    return (
      '直前の説明を短くまとめるね！🌱\n\n' +
      (summary || previousAnswer.slice(0, 500))
    )
  }

  const contextLabel = previousQuestion
    ? `直前の「${previousQuestion.slice(0, 100)}」という質問`
    : '直前の話'

  const answerExcerpt = previousAnswer.length > 900
    ? `${previousAnswer.slice(0, 900)}…`
    : previousAnswer

  return (
    `もちろん！🌱 ${contextLabel}の続きだね。\n\n` +
    'まず、直前の説明を踏まえて確認するね。\n\n' +
    `【直前の説明】\n${answerExcerpt}\n\n` +
    'この内容のどの部分を深掘りしたいか、用語や一文を指定してくれれば、そこに絞って説明するよ！'
  )
}

function generateResponseDraft(message, context = {}) {
  const messages =
    context.messages ||
    context.conversationMessages ||
    []

  const intent = analyzeConversationIntent(
    message,
    messages
  )

  const subject =
    context.subject || detectSubject(message)

  const memory = normalizeMemory(
    context.longTermMemory
  )

  const overall = getOverallStats(memory)

  // 保存済みの学習方針を回答の組み立てに利用する。
  const personalKnowledge = Array.isArray(context.personalKnowledge)
    ? context.personalKnowledge
    : []

  const prefersBasicsThenExamples = personalKnowledge.some((item) =>
    /最初に基本を説明|基本を説明して.*具体例|基本.*具体例/.test(
      String(item?.content || '')
    )
  )

  const explanationTopic = (() => {
    const text = compactText(message)

    if (containsAny(text, ['不定積分', '積分定数', '原始関数'])) {
      return 'indefinite_integral'
    }

    if (containsAny(text, ['定積分', '積分区間', '上端', '下端'])) {
      return 'definite_integral'
    }

    if (containsAny(text, ['積分', '面積を求める', '面積'])) {
      return 'integration'
    }

    if (containsAny(text, ['微分係数', '接線の傾き', '導関数', '微分'])) {
      return 'differentiation'
    }

    if (containsAny(text, ['免疫', '抗体', '抗原', 'b細胞', 't細胞', '形質細胞'])) {
      return 'immune_system'
    }

    if (containsAny(text, ['細胞', '細胞膜', '細胞核', 'ミトコンドリア'])) {
      return 'cell_biology'
    }

    if (containsAny(text, [
      '東南アジア', '季節風', 'モンスーン', '熱帯雨林気候',
      '熱帯モンスーン気候', '稲作', 'プランテーション',
      'マングローブ', 'メコン川', '赤道付近の気候',
    ])) {
      return 'southeast_asia_geography'
    }

    if (containsAny(text, [
      '気候', '地形', '農業', '工業', '人口', '貿易',
      '地理', '大陸', '海流', '降水量', '乾燥帯',
    ])) {
      return 'geography_general'
    }

    if (containsAny(text, ['遺伝', 'dna', '遺伝子', '染色体'])) {
      return 'genetics'
    }

    if (text.includes('二次関数')) return 'quadratic_function'
    if (text.includes('一次関数')) return 'linear_function'
    return null
  })()

  switch (intent) {
    case 'empty':
      return '質問を入力してね！🌱'

    case 'greeting':
      if (overall.total > 0) {
        return (
          'こんにちは！🌱 今日も一緒に勉強しよう！\n\n' +
          `これまでに${overall.total}問解いて、` +
          `正答率は${overall.rate}%だよ！\n` +
          '今日も少しずつ頑張ろう！'
        )
      }

      return (
        'こんにちは！🌱 今日も一緒に勉強しよう！\n' +
        '勉強の質問や苦手分野の相談など、何でも聞いてね！'
      )

    case 'explain':
      if (explanationTopic === 'southeast_asia_geography') {
        return (
          '## 東南アジアの気候と農業\n\n' +
          '東南アジアは赤道に近い地域が多く、一年を通して気温が高い熱帯の地域が広がっているよ。雨の降り方には季節による違いがあり、農業や人々の暮らしに大きく関係しているんだ。\n\n' +
          '### 1. 季節風（モンスーン）とは？\n' +
          '季節風は、季節によって風向きが変わる風のことだよ。東南アジアでは、海から湿った空気が吹き込む時期に雨が多くなり、地域によって雨季と乾季が生まれるよ。\n\n' +
          '### 2. 農業との関係\n' +
          '・雨季：雨や川の水を利用しやすく、稲作がさかんになる地域が多いよ。\n' +
          '・乾季：雨が少なくなるため、水をためたり、灌漑設備を使ったりする工夫が重要になるよ。\n' +
          '・高温多雨の気候：米のほか、天然ゴムや油やしなど、熱帯の気候を生かした作物も栽培されているよ。\n\n' +
          '### 3. 人々の生活への影響\n' +
          '雨季には洪水や道路の冠水が起こることがあり、住居や交通、農作業の時期に影響するよ。一方で、雨水や川の水は農業や生活に欠かせない大切な水資源でもあるんだ。\n\n' +
          '### 具体例\n' +
          'メコン川流域では、雨季に水量が増えることを利用した稲作が行われているよ。地域によって雨季・乾季の時期や影響は異なるので、東南アジア全体が同じ気候というわけではない点にも注意しよう。\n\n' +
          '### 覚えておこう\n' +
          '季節風による雨季と乾季の変化は、稲作などの農業、水の利用、洪水への備えと深く結びついているよ。'
        )
      }

      if (explanationTopic === 'geography_general') {
        return (
          '## 地理の基本を整理しよう\n\n' +
          '地理では、地域の自然環境（気候・地形）と、人々の生活や産業（農業・工業・貿易など）の結びつきを考えることが大切だよ。\n\n' +
          '### 考える順番\n' +
          '① どの地域の話かを確認する。\n' +
          '② 気候や地形など、自然環境の特徴を整理する。\n' +
          '③ その環境が農業・工業・人口・暮らしにどう影響するかを考える。\n\n' +
          '知りたい地域や用語を指定してくれれば、その内容に合わせて具体例も説明するよ。'
        )
      }

      if (explanationTopic === 'immune_system') {
        return (
          '## 免疫の基本\n\n' +
          '免疫は、体内に入ってきた病原体などの異物を見分け、排除して体を守るしくみだよ。\n\n' +
          '### 1. 抗原と抗体\n' +
          '・抗原：免疫反応を引き起こす異物の目印となる物質。\n' +
          '・抗体：特定の抗原に結びつくタンパク質。抗原に結合して、異物の排除を助けるよ。\n\n' +
          '### 2. 抗体をつくる細胞\n' +
          '抗原を認識したB細胞は活性化し、形質細胞へ分化する。形質細胞が抗体を大量につくって分泌するよ。\n\n' +
          '### 3. 具体的な流れ\n' +
          '① 病原体などの抗原が体内に入る。\n' +
          '② B細胞がその抗原を認識し、活性化する。\n' +
          '③ B細胞の一部が形質細胞になる。\n' +
          '④ 形質細胞が抗体をつくり、抗原に結合する。\n\n' +
          '### 覚えておこう\n' +
          '抗体を実際につくるのはB細胞そのものではなく、B細胞から分化した形質細胞だよ。'
        )
      }

      if (explanationTopic === 'cell_biology') {
        return (
          '## 細胞の基本\n\n' +
          '細胞は生物の体をつくる基本単位だよ。細胞膜が内外を分け、細胞質にはさまざまな細胞小器官があるよ。\n\n' +
          '具体的な細胞小器官や働きを知りたい場合は、名称を指定してくれれば順番に説明するね。'
        )
      }

      if (explanationTopic === 'genetics') {
        return (
          '## 遺伝の基本\n\n' +
          '遺伝は、親のもつ遺伝情報が子に受け継がれることだよ。DNAの一部にあたる遺伝子には、体の特徴などに関係する情報が含まれているよ。\n\n' +
          '染色体はDNAとタンパク質などからできていて、遺伝情報を細胞内にまとめているよ。'
        )
      }

      if (explanationTopic === 'differentiation') {
        return (
          '## 微分の基本\n\n' +
          '微分は、関数の値がその瞬間にどれくらいの割合で変化しているかを調べる計算だよ。グラフでは、その点における接線の傾きを表すよ。\n\n' +
          '### まず押さえる公式\n' +
          '・定数の微分は 0\n' +
          '・x^n の微分は n x^(n-1)\n' +
          '・足し算・引き算は、それぞれの項を別々に微分できる\n\n' +
          '### 具体例\n' +
          'y = x^3 + 2x^2 - 5x + 4 のとき、項ごとに微分するよ。\n' +
          'x^3 → 3x^2、2x^2 → 4x、-5x → -5、4 → 0。\n' +
          'したがって y\' = 3x^2 + 4x - 5 になるよ。\n\n' +
          '### 解くときの確認ポイント\n' +
          '① それぞれの項を分ける。\n' +
          '② x の指数を係数に掛ける。\n' +
          '③ 指数を1つ小さくする。\n' +
          '④ 定数だけの項は 0 にする。'
        )
      }

      if (explanationTopic === 'integration' || explanationTopic === 'indefinite_integral') {
        return (
          '## 不定積分の基本\n\n' +
          '不定積分は、微分すると元の関数になる関数を探す計算だよ。微分の逆向きの操作と考えると理解しやすいよ。\n\n' +
          '### まず押さえる公式\n' +
          '・x^n の不定積分は x^(n+1)/(n+1) + C（n ≠ -1）\n' +
          '・定数 a の不定積分は ax + C\n' +
          '・C は積分定数で、必ず最後に付けるよ。\n\n' +
          '### 具体例\n' +
          '∫(3x^2 + 4x - 5) dx を項ごとに積分すると、\n' +
          'x^3 + 2x^2 - 5x + C になるよ。\n\n' +
          '### 解くときの確認ポイント\n' +
          '① x の指数を1つ大きくする。\n' +
          '② その新しい指数で係数を割る。\n' +
          '③ 各項を積分する。\n' +
          '④ 最後に + C を忘れない。\n\n' +
          '※ x^(-1) の積分はこの公式の例外で、∫(1/x) dx = log|x| + C だよ。'
        )
      }

      if (explanationTopic === 'definite_integral') {
        return (
          '## 定積分の基本\n\n' +
          '定積分は、区間の下端から上端までの変化を数値として求める計算だよ。関数がx軸より上にある部分は正、下にある部分は負として扱うよ。\n\n' +
          '### 計算の手順\n' +
          '① まず f(x) の原始関数 F(x) を求める。\n' +
          '② 上端の値を代入して F(上端) を計算する。\n' +
          '③ 下端の値を代入して F(下端) を計算する。\n' +
          '④ F(上端) - F(下端) を計算する。\n\n' +
          '### 具体例\n' +
          '∫₀² 2x dx では、原始関数は x^2。\n' +
          '上端を代入すると 2^2 = 4、下端を代入すると 0^2 = 0。\n' +
          'したがって 4 - 0 = 4 だよ。\n\n' +
          '### 間違えやすいポイント\n' +
          '・上端から下端を引く順番を逆にしない。\n' +
          '・定積分の計算結果と、図形としての面積は符号の扱いが異なる場合があるよ。'
        )
      }

      if (explanationTopic === 'quadratic_function') {
        const explanation =
          '## 二次関数の基本\n\n' +
          '二次関数は、y=ax²+bx+c（a≠0）の形で表される関数だよ。\n' +
          'グラフは放物線になり、aが正なら上に開き、負なら下に開くよ。\n\n' +
          '### 具体例\n' +
          'たとえば y=2x² では、x=1のとき y=2、x=2のとき y=8になる。\n' +
          'xの値を2乗してから2をかけるのがポイントだよ。\n\n' +
          '### 覚えておこう\n' +
          '・x²の項がある\n・グラフは放物線\n・aの符号で開く向きが決まる'

        return prefersBasicsThenExamples
          ? explanation + '\n\n保存した学習方針に合わせて、基本の説明のあとに具体例を示したよ。'
          : explanation
      }

      if (explanationTopic === 'linear_function') {
        return (
          '## 一次関数の基本\n\n' +
          '一次関数は y=ax+b の形で表される関数だよ。aは傾き、bは切片を表すよ。\n\n' +
          '### 具体例\n' +
          'たとえば y=2x+3 では、傾きは2、切片は3。x=1を代入すると y=5になるよ。'
        )
      }

      return (
        `${subject ? `「${subject}」について、` : ''}` +
        '説明したい単元や用語をもう少し具体的に教えてね。\n' +
        '内容に合わせて、基本から具体例まで順番に説明するよ！'
      )

    case 'question':
      return (
        `${subject ? `「${subject}」の` : ''}` +
        '問題を出すね！🌱\n' +
        '登録されている問題から探してみるよ！'
      )

    case 'weakness':
      return createWeaknessReport(memory)

    case 'study_advice':
      return createPersonalizedStudyAdvice(memory)

    case 'analysis':
      if (subject) {
        return createSubjectReport(memory, subject)
      }

      if (
        containsAny(message, [
          '最近',
          '直近',
          'このごろ',
          'この頃',
          '最近の傾向',
        ])
      ) {
        return createRecentLearningReport(memory)
      }

      return createLearningReport(memory)

    case 'follow_up':
      return createFollowUpResponse(message, messages)

    default:
      return (
        'なるほど！🌱\n' +
        'もう少し詳しく教えてくれる？\n' +
        '質問の内容に合わせて、できるだけわかりやすく答えるよ！'
      )
  }
}

// ===================================
// 41. 回答の自己評価・安全な改善
// ===================================

export function evaluateResponseQuality(answer, message = '') {
  const text = String(answer ?? '')
  const issues = []
  const normalizedMessage = compactText(message)

  if (!text.trim()) {
    issues.push('empty_response')
  }

  if (/\\n/.test(text)) {
    issues.push('literal_newline_escape')
  }

  const openingParentheses = (text.match(/[（(]/g) || []).length
  const closingParentheses = (text.match(/[）)]/g) || []).length

  if (openingParentheses !== closingParentheses) {
    issues.push('unbalanced_parentheses')
  }

  const isExplanation =
    isExplanationRequest(message) ||
    normalizedMessage.includes('解説') ||
    normalizedMessage.includes('説明')

  if (
    isExplanation &&
    text.length > 80 &&
    !containsAny(text, ['具体例', '例えば', 'たとえば', '手順', 'ポイント'])
  ) {
    issues.push('explanation_may_need_example_or_steps')
  }

  if (
    containsAny(normalizedMessage, ['微分']) &&
    !containsAny(text, ['微分', '導関数', '接線'])
  ) {
    issues.push('derivative_topic_not_addressed')
  }

  if (
    containsAny(normalizedMessage, ['不定積分', '定積分', '積分']) &&
    !containsAny(text, ['積分', '原始関数'])
  ) {
    issues.push('integral_topic_not_addressed')
  }

  const score = Math.max(0, 100 - issues.length * 15)

  return {
    score,
    passed: issues.length === 0,
    issues,
    checkedAt: new Date().toISOString(),
  }
}

export function reviewAndImproveResponse(answer, message = '') {
  let improved = String(answer ?? '')

  // 画面に文字として出てしまう改行記号を実際の改行へ戻す。
    improved = improved.replace(/\\n/g, '\n')
  improved = improved.replace(/\\r\\n/g, '\n')
  improved = improved.trim()

  // 回答を直した後の状態で品質を再確認する。
  const evaluation = evaluateResponseQuality(improved, message)

  if (evaluation.issues.length > 0) {
    console.info('🌱 StudyAI 回答の自己評価:', evaluation)
  }

  return improved
}

export function generateResponse(message, context = {}) {
  const draft = generateResponseDraft(message, context)
  return reviewAndImproveResponse(draft, message)
}

// ===================================
// 42. 外部から使える解析機能一覧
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

  analyzeLongTermMemory,
  evaluateResponseQuality,
  reviewAndImproveResponse,
  generateResponse,
}
