export const normalizeText = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ \u3000\t\n\r]/g, '')

export const normalizeAnswer = (value) => normalizeText(value).trim()

export const createChatSessionId = () => {
  try {
    return globalThis.crypto?.randomUUID?.() || `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  } catch {
    return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  }
}

export const getChatSessionTitle = (messages = []) => {
  const firstUserMessage = messages.find((message) => message.role === 'user')
  const title = String(firstUserMessage?.text || '').replace(/\s+/g, ' ').trim()
  return title ? (title.length > 34 ? `${title.slice(0, 34)}…` : title) : '新しいチャット'
}

export const formatChatSessionDate = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (sameDay) return '今日'
  if (date.toDateString() === yesterday.toDateString()) return '昨日'
  return `${date.getMonth() + 1}/${date.getDate()}`
}

// 勉強と関係のない下品な言葉・性的な表現は通常処理に渡さない。
// NFKC正規化により、全角英数字などの表記揺れもある程度吸収する。
// 空白や一部の区切り記号を除いた文字列も確認し、崩した表記にも対応する。
// 性教育・生物など、学習目的が明確な質問は通常どおり扱う。
export const isInappropriateOffTopicMessage = (message) => {
  const text = normalizeText(message)
  const compactText = text.replace(/[・.,，。!！?？…〜~_＊*\-]/g, '')

  const educationalContext =
    /性教育|生殖|受精|妊娠|避妊|性感染症|性に関する学習|性的同意|保健の授業/.test(text)

  if (educationalContext) return false

  const inappropriatePatterns = [
    // 排泄物に関する下品な表現
    /うんこ|ウンコ|うんち|ウンチ|うんちっち|うんぴ|くそ|クソ/,
    // 性器などを指す俗称・表記揺れ
    /ちんちん|ちんこ|ちんぽ|チンチン|チンコ|チンポ|おちんちん|おちんこ|まんこ|マンコ|おっぱい|乳首/,
    // 性的な話題・行為を表す表現
    /下ネタ|エロい|エロ|えっち|エッチ|セックス|フェラ|クンニ|自慰|オナニー|シコシコ|ポルノ|アダルト動画|av女優|av男優|hentai|porn/,
    // 数字で表される俗語。単独の数字列として現れる場合に限定する。
    /(?:^|[^0-9])4545(?:$|[^0-9])/,
    // 成人向けネットミーム・俗語。一般的な単語の誤検出を避け、固有の語句を中心に判定する。
    /野獣先輩|田所浩二|真夏の夜の淫夢|淫夢語録|淫夢ネタ|いいよこいよ|やりますねぇ|まずうちさぁ|胸にかけて胸に|こ↑こ↓|810先輩/,
    // 数字のネットミームは、数字単独または「先輩」などとの組み合わせに限定する。
    /(?:^|[^0-9])114514(?:$|[^0-9])/,
  ]

  return inappropriatePatterns.some((pattern) =>
    pattern.test(text) || pattern.test(compactText)
  )
}

export const MATH_CATEGORIES = [
  '数1',
  '数2',
  '数3',
  '数a',
  '数b',
  '数c',
]

export const createEmptyMemory = () => ({
  totalAnswered: 0,
  totalCorrect: 0,
  subjectStats: {},
  recentResults: [],
  updatedAt: null,
})

export const normalizeLongTermMemory = (value) => {
  let memory = value

  if (typeof memory === 'string') {
    try {
      memory = JSON.parse(memory)
    } catch {
      return createEmptyMemory()
    }
  }

  if (
    !memory ||
    typeof memory !== 'object' ||
    Array.isArray(memory)
  ) {
    return createEmptyMemory()
  }

  const subjectStats =
    memory.subjectStats &&
    typeof memory.subjectStats === 'object' &&
    !Array.isArray(memory.subjectStats)
      ? memory.subjectStats
      : {}

  const recentResults = Array.isArray(
    memory.recentResults
  )
    ? memory.recentResults.slice(-50)
    : []

  return {
    ...createEmptyMemory(),
    ...memory,
    totalAnswered: Math.max(
      0,
      Number(memory.totalAnswered) || 0
    ),
    totalCorrect: Math.max(
      0,
      Number(memory.totalCorrect) || 0
    ),
    subjectStats,
    recentResults,
  }
}

export const normalizeCategory = (value) => {
  const text = normalizeText(value)

  const aliases = {
    '数一': '数1',
    '数学1': '数1',
    '数i': '数1',
    '数学i': '数1',
    '数学a': '数a',
    '数a': '数a',
    '数二': '数2',
    '数学2': '数2',
    '数ii': '数2',
    '数学ii': '数2',
    '数三': '数3',
    '数学3': '数3',
    '数iii': '数3',
    '数学iii': '数3',
    '数学b': '数b',
    '数b': '数b',
    '数学c': '数c',
    '数c': '数c',
    '現代文': '現代の国語',
    '英語コミュニケーション': '英コミュ',
    '英コミュ': '英コミュ',
    '論評': '論評',
    '日本史': '歴史',
    '世界史': '歴史',
    '英文法': '英語',
    '生物基礎': '生物',
    '物理基礎': '物理',
    '化学基礎': '化学',
    '情報1': '情報',
    '情報i': '情報',
  }

  return aliases[text] || text
}

export const getQuestionKey = (question, index = '') =>
  String(
    question?.cloudId ??
    question?.id ??
    question?.question ??
    index
  )

export const shuffleQuestions = (items) => {
  const shuffled = [...items]

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))

    ;[shuffled[i], shuffled[j]] = [
      shuffled[j],
      shuffled[i],
    ]
  }

  return shuffled
}

// ===================================
// 2. 出題リクエスト判定
// ===================================

export const isQuestionCommand = (message) => {
  const text = normalizeText(message)

  const questionWords = [
    '問題',
    'クイズ',
    '出題',
    '練習',
    'テスト',
  ]

  const actionWords = [
    '出して',
    'だして',
    'ください',
    'ちょうだい',
    '作って',
    'つくって',
    '作成して',
    '解きたい',
    'やりたい',
    '挑戦したい',
    'お願い',
    'おねがい',
    '欲しい',
    'ほしい',
    'だせ',
    '出せ',
    'だして',
    '出題しろ',
    '出題して',
  ]

  const hasQuestionWord = questionWords.some(
    (word) => text.includes(normalizeText(word))
  )

  const hasActionWord = actionWords.some(
    (word) => text.includes(normalizeText(word))
  )

  return hasQuestionWord && hasActionWord
}

// ===================================
// 3. 最近の学習傾向リクエスト判定
// ===================================

export const isLearningTrendRequest = (message) => {
  const text = normalizeText(message)

  const trendWords = [
    '最近の学習傾向',
    '学習傾向',
    '最近の勉強傾向',
    '最近の学習状況',
    '最近の勉強状況',
    '最近どんな問題',
    '最近何を勉強',
    '最近の成績',
    '学習の傾向',
    '勉強の傾向',
    '直近の学習',
    '直近の勉強',
    '直近の成績',
    '最近の学習結果',
    '最近の勉強結果',
  ]

  return trendWords.some((word) =>
    text.includes(normalizeText(word))
  )
}

// ===================================
// 4. 苦手分野の復習出題リクエスト判定
// ===================================

export const isWeaknessReviewRequest = (message) => {
  const text = normalizeText(message)

  const keywords = [
    '苦手分野の復習問題',
    '苦手な分野の復習問題',
    '弱点の復習問題',
    '苦手な教科の問題',
    '苦手分野を復習',
    '弱点を復習',
    '苦手なところを復習',
    '間違えた問題を復習',
    '苦手な問題を出して',
    '弱点の問題を出して',
  ]

  return keywords.some((word) =>
    text.includes(normalizeText(word))
  )
}

// ===================================
// 5. 出題数取得
// ===================================

export const getRequestedQuestionCount = (
  message,
  defaultCount = 3
) => {
  const text = normalizeText(message)

  const digitMatch = text.match(/(\d{1,3})\+?問/)

  if (digitMatch) {
    return Math.min(
      50,
      Math.max(1, Number(digitMatch[1]))
    )
  }

  const kanjiDigits = {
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

  const kanjiMatch = text.match(
    /([一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])問/
  )

  if (!kanjiMatch) return defaultCount

  const numberText = kanjiMatch[1]

  let count

  if (numberText.includes('十')) {
    const [tens, ones] = numberText.split('十')

    count =
      (tens ? kanjiDigits[tens] : 1) * 10 +
      (ones ? kanjiDigits[ones] : 0)
  } else {
    count = kanjiDigits[numberText]
  }

  return Math.min(
    50,
    Math.max(1, count || defaultCount)
  )
}
