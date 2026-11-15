
/**
 * StudyAI Knowledge Base
 * 検索精度強化版
 */

// ===================================
// 文字列の正規化
// ===================================
function normalize(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[！!？?。、,.「」『』（）()\[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// ===================================
// 不要な言葉
// ===================================
const STOP_WORDS = [
  'について', '教えてください', '説明してください',
  '解説してください', 'お願いします', '教えて',
  '説明して', '解説して', '知りたい',
  'わからない', '分からない', 'もう少し',
  '詳しく', 'ください', 'お願い',
  '問題を', '問題', '出して', '出題',
  '練習', 'したい', '勉強', 'とは',
  'ですか', 'ますか', 'する', 'ある',
  'いる', 'これ', 'それ', 'あれ',
  'なに', '何', 'の', 'を', 'が',
  'は', 'に', 'で', 'と', 'も',
]

// ===================================
// キーワード抽出
// ===================================
function extractKeywords(text) {
  let cleaned = normalize(text)

  STOP_WORDS.forEach((word) => {
    cleaned = cleaned.replaceAll(word, ' ')
  })

  return [...new Set(
    cleaned
      .split(/[\s　]+/)
      .filter((word) => word.length >= 2)
  )]
}

// ===================================
// 知識データの作成
// ===================================
export function createKnowledgeBase(questions = []) {
  if (!Array.isArray(questions)) return []

  return questions.map((question, index) => {
    const options = Array.isArray(question.options)
      ? question.options
      : []

    const subject =
      question.subject ||
      question.category ||
      '未分類'

    const searchText = [
      subject,
      question.question,
      question.answer,
      question.explanation,
      ...options,
    ].join(' ')

    return {
      id: String(
        question.cloudId ||
        question.id ||
        index
      ),

      subject,
      question: question.question || '',
      answer: question.answer || '',
      explanation: question.explanation || '',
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
  if (!keywords.length) return 0

  const question = normalize(item.question)
  const answer = normalize(item.answer)
  const explanation = normalize(item.explanation)
  const subject = normalize(item.subject)
  const options = normalize(item.options.join(' '))
  const allText = normalize([
    question,
    answer,
    explanation,
    subject,
    options,
  ].join(' '))

  let score = 0
  let matchedCount = 0

  keywords.forEach((keyword) => {
    let matched = false

    if (question.includes(keyword)) {
      score += 8
      matched = true
    }

    if (answer.includes(keyword)) {
      score += 5
      matched = true
    }

    if (explanation.includes(keyword)) {
      score += 4
      matched = true
    }

    if (subject.includes(keyword)) {
      score += 5
      matched = true
    }

    if (options.includes(keyword)) {
      score += 3
      matched = true
    }

    if (matched) matchedCount++
  })

  // 質問文全体との一致
  if (question.includes(fullQuery)) {
    score += 15
  }

  // 複数のキーワードが一致した場合に加点
  if (matchedCount >= 2) {
    score += matchedCount * 3
  }

  // キーワードの一致率
  const matchRate = matchedCount / keywords.length

  score += Math.round(matchRate * 10)

  return {
    score,
    matchedCount,
    matchRate,
  }
}

// ===================================
// 検索エンジン
// ===================================
function performSearch(knowledge, keyword, limit = 10) {
  if (!Array.isArray(knowledge)) return []

  const fullQuery = normalize(keyword)
  const keywords = extractKeywords(keyword)

  if (!fullQuery || !keywords.length) return []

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
      }
    })
    .filter((item) => item.relevanceScore > 0)
    .sort((a, b) => {
      if (b.relevanceScore !== a.relevanceScore) {
        return b.relevanceScore - a.relevanceScore
      }

      return b.matchRate - a.matchRate
    })
    .slice(0, limit)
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

  if (result.matchRate >= 0.7 && result.matchedCount >= 2) {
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
  if (!Array.isArray(questions) || !Array.isArray(records)) {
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
