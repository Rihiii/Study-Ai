
/**
 * StudyAI Knowledge Base
 * STEP 6：日本語検索・関連度分析 強化版
 */

// ===================================
// 文字列の正規化
// ===================================
function normalize(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[！!？?。、,.「」『』（）()\u005B\u005D{}「」・：:；;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// ===================================
// 不要な言葉
// ===================================
const STOP_WORDS = [
  'について',
  '教えてください',
  '説明してください',
  '解説してください',
  'お願いします',
  '教えて',
  '説明して',
  '解説して',
  '知りたい',
  'わからない',
  '分からない',
  'もう少し',
  '詳しく',
  'ください',
  'お願い',
  '問題を',
  '問題',
  '出して',
  '出題',
  '練習',
  'したい',
  '勉強',
  'とは',
  'ですか',
  'ますか',
  'する',
  'ある',
  'いる',
  'これ',
  'それ',
  'あれ',
  'なに',
  '何',
  'の',
  'を',
  'が',
  'は',
  'に',
  'で',
  'と',
  'も',
]

// ===================================
// 日本語の単語を抽出
// ===================================
function tokenize(text) {
  const normalized = normalize(text)

  if (!normalized) return []

  let tokens = []

  // 日本語対応の形態素分割を利用
  if (
    typeof Intl !== 'undefined' &&
    typeof Intl.Segmenter === 'function'
  ) {
    const segmenter = new Intl.Segmenter('ja', {
      granularity: 'word',
    })

    tokens = [...segmenter.segment(normalized)]
      .filter((item) => item.isWordLike)
      .map((item) => item.segment)
  } else {
    // 対応環境でない場合は文字の組み合わせで検索
    const compact = normalized.replace(/\s/g, '')

    for (let i = 0; i < compact.length - 1; i++) {
      tokens.push(compact.slice(i, i + 2))
    }

    if (compact.length === 1) {
      tokens.push(compact)
    }
  }

  return tokens.filter((token) => {
    if (!token) return false

    if (STOP_WORDS.includes(token)) return false

    if (token.length === 1 && !/[0-9a-z]/i.test(token)) {
      return false
    }

    return true
  })
}

// ===================================
// キーワード抽出
// ===================================
function extractKeywords(text) {
  const normalized = normalize(text)

  let cleaned = normalized

  STOP_WORDS.forEach((word) => {
    cleaned = cleaned.replaceAll(word, ' ')
  })

  const tokens = tokenize(cleaned)

  // 重複を除去
  return [...new Set(tokens)]
}

// ===================================
// 配列や文字列を安全に文字列化
// ===================================
function toText(value) {
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === 'object' && item !== null) {
        return [
          item.text,
          item.label,
          item.value,
        ].filter(Boolean).join(' ')
      }

      return String(item ?? '')
    }).join(' ')
  }

  if (typeof value === 'object' && value !== null) {
    return [
      value.text,
      value.label,
      value.value,
    ].filter(Boolean).join(' ')
  }

  return String(value ?? '')
}

// ===================================
// 知識データの作成
// ===================================
export function createKnowledgeBase(questions = []) {
  if (!Array.isArray(questions)) return []

  return questions.map((question, index) => {
    const options = Array.isArray(question.options)
      ? question.options.map((option) => toText(option))
      : []

    const subject =
      question.subject ||
      question.category ||
      '未分類'

    const questionText = toText(question.question)
    const answerText = toText(question.answer)
    const explanationText = toText(question.explanation)

    const searchText = [
      subject,
      questionText,
      answerText,
      explanationText,
      ...options,
    ].join(' ')

    return {
      id: String(
        question.cloudId ||
        question.id ||
        index
      ),

      subject,

      question: questionText,
      answer: answerText,
      explanation: explanationText,

      options,

      correctAnswers: Array.isArray(question.correctAnswers)
        ? question.correctAnswers
        : [],

      type: question.type || 'written',

      keywords: extractKeywords(searchText),

      normalizedText: normalize(searchText),
    }
  })
}

// ===================================
// 関連度の計算
// ===================================
function calculateRelevance(item, keywords, fullQuery) {
  if (!keywords.length) {
    return {
      score: 0,
      matchedCount: 0,
      matchRate: 0,
    }
  }

  const question = normalize(item.question)
  const answer = normalize(item.answer)
  const explanation = normalize(item.explanation)
  const subject = normalize(item.subject)
  const options = normalize((item.options || []).join(' '))

  const fields = [
    {
      text: question,
      weight: 10,
    },
    {
      text: answer,
      weight: 6,
    },
    {
      text: explanation,
      weight: 5,
    },
    {
      text: subject,
      weight: 8,
    },
    {
      text: options,
      weight: 3,
    },
  ]

  let score = 0
  let matchedCount = 0

  const matchedKeywords = new Set()

  keywords.forEach((keyword) => {
    let bestWeight = 0

    fields.forEach((field) => {
      if (field.text.includes(keyword)) {
        bestWeight = Math.max(
          bestWeight,
          field.weight
        )
      }
    })

    if (bestWeight > 0) {
      score += bestWeight
      matchedCount++
      matchedKeywords.add(keyword)
    }
  })

  // 問題文そのものとの一致
  if (question.includes(fullQuery)) {
    score += 25
  }

  // 教科・分野が一致したら加点
  if (subject && fullQuery.includes(subject)) {
    score += 12
  }

  // 複数のキーワードが一致したら加点
  if (matchedCount >= 2) {
    score += matchedCount * 4
  }

  // 一致率
  const matchRate = matchedCount / keywords.length

  score += Math.round(matchRate * 15)

  return {
    score,
    matchedCount,
    matchRate,
    matchedKeywords: [...matchedKeywords],
  }
}

// ===================================
// 検索エンジン
// ===================================
function performSearch(knowledge, keyword, limit = 10) {
  if (!Array.isArray(knowledge)) return []

  const fullQuery = normalize(keyword)
  const keywords = extractKeywords(keyword)

  if (!fullQuery || !keywords.length) {
    return []
  }

  return knowledge
    .map((item) => {
      const result = calculateRelevance(
        item,
        keywords,
        fullQuery
      )

      return {
        ...item,

        relevanceScore: result.score,
        matchedCount: result.matchedCount,
        matchRate: result.matchRate,
        matchedKeywords: result.matchedKeywords,
      }
    })

    .filter((item) => item.relevanceScore > 0)

    .sort((a, b) => {
      // まず関連度
      if (b.relevanceScore !== a.relevanceScore) {
        return b.relevanceScore - a.relevanceScore
      }

      // 次に一致率
      if (b.matchRate !== a.matchRate) {
        return b.matchRate - a.matchRate
      }

      // 最後に一致した単語数
      return b.matchedCount - a.matchedCount
    })

    .slice(0, Math.max(0, limit))
}

// ===================================
// 関連知識を検索
// ===================================
export function searchKnowledge(knowledge, keyword) {
  return performSearch(
    knowledge,
    keyword,
    20
  )
}

// ===================================
// 詳細検索
// ===================================
export function searchKnowledgeDetailed(
  knowledge,
  keyword,
  limit = 10
) {
  return performSearch(
    knowledge,
    keyword,
    limit
  )
}

// ===================================
// 検索結果の信頼度
// ===================================
export function getSearchConfidence(result) {
  if (!result || !result.relevanceScore) {
    return 'low'
  }

  if (
    result.matchRate >= 0.7 &&
    result.matchedCount >= 2
  ) {
    return 'high'
  }

  if (result.matchRate >= 0.4) {
    return 'medium'
  }

  return 'low'
}

// ===================================
// 知識データ全体を分析
// ===================================
export function analyzeKnowledge(knowledge = []) {
  if (!Array.isArray(knowledge)) {
    knowledge = []
  }

  const subjects = {}

  let writtenQuestions = 0
  let choiceQuestions = 0
  let missingExplanations = 0
  let missingAnswers = 0

  knowledge.forEach((item) => {
    const subject = item.subject || '未分類'

    subjects[subject] =
      (subjects[subject] || 0) + 1

    if (
      item.type === 'written' ||
      !item.options?.length
    ) {
      writtenQuestions++
    } else {
      choiceQuestions++
    }

    if (!String(item.explanation ?? '').trim()) {
      missingExplanations++
    }

    if (!String(item.answer ?? '').trim()) {
      missingAnswers++
    }
  })

  const totalQuestions = knowledge.length

  const explanationCoverage =
    totalQuestions === 0
      ? 0
      : Math.round(
          ((totalQuestions - missingExplanations) /
            totalQuestions) * 100
        )

  return {
    totalQuestions,
    subjects,
    writtenQuestions,
    choiceQuestions,
    missingExplanations,
    missingAnswers,
    explanationCoverage,
  }
}

// ===================================
// 学習履歴の分析
// ===================================
export function analyzePerformance(
  questions = [],
  records = []
) {
  if (
    !Array.isArray(questions) ||
    !Array.isArray(records)
  ) {
    return []
  }

  const questionMap = new Map(
    questions.map((question) => [
      String(question.cloudId || question.id),
      question,
    ])
  )

  const subjects = {}

  records.forEach((record) => {
    const question = questionMap.get(
      String(record.question_id)
    )

    if (!question) return

    const category = question.category || '未分類'

    if (!subjects[category]) {
      subjects[category] = {
        total: 0,
        correct: 0,
        incorrect: 0,
        accuracy: 0,
        status: 'データ不足',
      }
    }

    subjects[category].total++

    if (record.is_correct === true) {
      subjects[category].correct++
    } else {
      subjects[category].incorrect++
    }
  })

  Object.values(subjects).forEach((subject) => {
    subject.accuracy = Math.round(
      (subject.correct / subject.total) * 100
    )

    if (subject.total < 3) {
      subject.status = 'データ不足'
    } else if (subject.accuracy < 50) {
      subject.status = '重点的に復習'
    } else if (subject.accuracy < 75) {
      subject.status = 'もう少し'
    } else {
      subject.status = '順調'
    }
  })

  return Object.entries(subjects)
    .map(([category, stats]) => ({
      category,
      ...stats,
    }))
    .sort((a, b) => a.accuracy - b.accuracy)
}

// ===================================
// 苦手分野の抽出
// ===================================
export function findWeakSubjects(questions, records) {
  return analyzePerformance(questions, records)
    .filter((subject) =>
      subject.status === '重点的に復習' ||
      subject.status === 'もう少し'
    )
}

// ===================================
// 統計情報
// ===================================
export function getKnowledgeStats(knowledge = []) {
  const analysis = analyzeKnowledge(knowledge)

  return {
    total: analysis.totalQuestions,
    subjects: analysis.subjects,
    explanationCoverage: analysis.explanationCoverage,
    written: analysis.writtenQuestions,
    choice: analysis.choiceQuestions,
  }
}
