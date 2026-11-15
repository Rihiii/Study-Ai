
/**
 * StudyAI 独自AIエンジン
 * STEP 5-B：質問理解・会話分析エンジン 完全強化版
 */

// ===================================
// 文章を正規化
// ===================================
function normalizeText(message) {
  return String(message ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/[！!？?。、,.「」『』（）()【】]/g, ' ')
    .replace(/\s+/g, ' ')
}

// ===================================
// キーワード判定
// ===================================
function containsAny(text, keywords) {
  return keywords.some((keyword) => text.includes(keyword))
}

// ===================================
// 問題を出したい意図を判定
// ===================================
function isQuestionRequest(text) {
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

  // 「数学の問題」など、問題に関する表現があるか
  const hasQuestionWord = containsAny(text, questionWords)

  // 「出して」「お願い」などの依頼表現があるか
  const hasActionWord = containsAny(text, actionWords)

  if (hasQuestionWord && hasActionWord) {
    return true
  }

  // 「問題出題して」などの表現
  if (
    containsAny(text, [
      '出題して',
      '問題出題',
      'クイズして',
      'テストして',
      '問題を解く',
      '問題解きたい',
    ])
  ) {
    return true
  }

  return false
}

// ===================================
// 質問の意図を分析
// ===================================
export function analyzeIntent(message) {
  const text = normalizeText(message)

  if (!text) return 'empty'

  // 問題を出す
  // 最初に判定することで他の意図との衝突を防ぐ
  if (isQuestionRequest(text)) {
    return 'question'
  }

  // あいさつ
  if (
    containsAny(text, [
      'こんにちは',
      'おはよう',
      'こんばんは',
      '初めまして',
      'やあ',
      'お疲れ',
    ])
  ) {
    return 'greeting'
  }

  // 苦手分野・弱点
  if (
    containsAny(text, [
      '苦手',
      '弱点',
      'できない分野',
      '間違えやすい',
      '苦手なところ',
      '弱いところ',
      '不得意',
    ])
  ) {
    return 'weakness'
  }

  // 学習状況・データ分析
  if (
      containsAny(text, [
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
  ])
  ) {
    return 'analysis'
  }

  // 勉強方法
  if (
    containsAny(text, [
      '勉強方法',
      '勉強法',
      '学習方法',
      '暗記方法',
      '覚え方',
      '集中する方法',
      '勉強のコツ',
      '復習方法',
      '効率よく勉強',
    ])
  ) {
    return 'study_advice'
  }

  // 詳しい説明・解説
  if (
    containsAny(text, [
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
    ])
  ) {
    return 'explain'
  }

  return 'general'
}

// ===================================
// 追加質問の判定
// ===================================
export function isFollowUpQuestion(message) {
  const text = normalizeText(message)

  return containsAny(text, [
    'それは',
    'それって',
    'つまり',
    'もう少し',
    'もっと詳しく',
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
  ])
}

// ===================================
// 会話の補助情報を作成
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
    .find((message) => message.role === 'user')?.text || ''

  const lastAssistantMessage = [...recentMessages]
    .reverse()
    .find((message) =>
      message.role === 'ai' ||
      message.role === 'assistant'
    )?.text || ''

  return {
    recentMessages,
    lastUserMessage,
    lastAssistantMessage,
    hasConversation: recentMessages.length > 1,
  }
}

// ===================================
// 会話の流れを考慮した意図分析
// ===================================
export function analyzeConversationIntent(message, messages = []) {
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
// 教科を判定
// ===================================
export function detectSubject(message) {
  const text = normalizeText(message)

  const subjects = [
    {
      name: '数学',
      keywords: ['数学', '数1', '数a', '数学i', '数学a'],
    },
    {
      name: '国語',
      keywords: ['国語', '現代文', '古文', '漢文'],
    },
    {
      name: '英語',
      keywords: ['英語', '英文法', '英単語'],
    },
    {
      name: '理科',
      keywords: ['理科', '生物', '物理', '化学'],
    },
    {
      name: '地理',
      keywords: ['地理'],
    },
    {
      name: '歴史',
      keywords: ['歴史', '日本史', '世界史'],
    },
    {
      name: '情報',
      keywords: ['情報'],
    },
  ]

  const matched = subjects.find((subject) =>
    containsAny(text, subject.keywords)
  )

  return matched ? matched.name : null
}

// ===================================
// 難易度を判定
// ===================================
export function detectDifficulty(message) {
  const text = normalizeText(message)

  if (
    containsAny(text, [
      '難しい',
      '難問',
      '高難易度',
      '応用問題',
      '上級',
      '難しめ',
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
    ])
  ) {
    return 'easy'
  }

  return null
}

// ===================================
// 意図ごとの回答を生成
// ===================================

// ===================================
// 意図ごとの回答を生成（長期記憶対応版）
// ===================================
export function generateResponse(message, context = {}) {
  const intent = analyzeIntent(message)

  const subject = context.subject || detectSubject(message)

  const subjectText = subject
    ? `「${subject}」について、`
    : ''

  // 長期記憶を取得
  const memory = context.longTermMemory || {}

  const totalAnswered = Number(memory.totalAnswered || 0)
  const totalCorrect = Number(memory.totalCorrect || 0)

  const overallRate = totalAnswered > 0
    ? Math.round((totalCorrect / totalAnswered) * 100)
    : 0

  const subjectStats = memory.subjectStats || {}

  // 教科別の成績を文章にする
  const getSubjectReport = () => {
    const entries = Object.entries(subjectStats)

    if (entries.length === 0) {
      return 'まだ教科別の学習記録がないよ！問題を解いて記録を増やしていこう！'
    }

    return entries.map(([name, stats]) => {
      const total = Number(stats.total || 0)
      const correct = Number(stats.correct || 0)

      const rate = total > 0
        ? Math.round((correct / total) * 100)
        : 0

      return `${name}：${total}問中${correct}問正解（正答率${rate}%）`
    }).join('\n')
  }

  // 指定された教科の成績
  const getSelectedSubjectReport = () => {
    if (!subject) return null

    const stats = subjectStats[subject]

    if (!stats) {
      return `「${subject}」の学習記録はまだないよ！`
    }

    const total = Number(stats.total || 0)
    const correct = Number(stats.correct || 0)

    const rate = total > 0
      ? Math.round((correct / total) * 100)
      : 0

    return (
      `「${subject}」の学習記録だよ！🌱\n` +
      `解いた問題：${total}問\n` +
      `正解数：${correct}問\n` +
      `正答率：${rate}%`
    )
  }

  // 苦手教科を分析
  const getWeaknessReport = () => {
    const entries = Object.entries(subjectStats)
      .filter(([, stats]) => Number(stats.total || 0) >= 3)
      .map(([name, stats]) => ({
        name,
        total: Number(stats.total || 0),
        correct: Number(stats.correct || 0),
        rate: Math.round(
          (Number(stats.correct || 0) /
            Number(stats.total || 1)) * 100
        ),
      }))
      .sort((a, b) => a.rate - b.rate)

    if (entries.length === 0) {
      return (
        'まだ十分な学習データがないよ！\n' +
        '各教科で3問以上解くと、苦手教科を分析できるようになるよ！'
      )
    }

    const weakest = entries[0]

    return (
      `学習記録から分析したよ！🌱\n\n` +
      `現在、一番復習をおすすめする教科は「${weakest.name}」だよ。\n` +
      `正答率：${weakest.rate}%（${weakest.correct}/${weakest.total}問）\n\n` +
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

    default:
      return (
        'なるほど！🌱\n' +
        'もう少し詳しく教えてくれる？\n' +
        '質問の内容に合わせて、できるだけわかりやすく答えるよ！'
      )
  }
}

