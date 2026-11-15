
/**
 * StudyAI Knowledge Base
 * StudyAI独自の知識管理・分析システム
 */

// 文字列を安全に扱う
function normalize(value) {
  return String(value ?? '').trim().toLowerCase()
}

// 問題データをAI用の知識に変換する
export function createKnowledgeBase(questions = []) {
  return questions.map((question, index) => ({
    id: question.id || question.cloudId || index,

    subject: question.subject || question.category || '未分類',

    question: question.question || '',

    answer: question.answer || '',

    explanation: question.explanation || '',

    options: Array.isArray(question.options)
      ? question.options
      : [],

    correctAnswers: Array.isArray(question.correctAnswers)
      ? question.correctAnswers
      : [],

    type: question.type || 'written',
  }))
}

// キーワードから関連する知識を検索する
export function searchKnowledge(knowledge, keyword) {
  const searchWord = normalize(keyword)

  if (!searchWord) return []

  return knowledge
    .map((item) => {
      const content = normalize([
        item.subject,
        item.question,
        item.answer,
        item.explanation,
        ...item.options,
      ].join(' '))

      const score = content.includes(searchWord) ? 1 : 0

      return { item, score }
    })
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((result) => result.item)
}

// 知識データ全体を分析する
export function analyzeKnowledge(knowledge) {
  const subjects = {}

  let writtenQuestions = 0
  let choiceQuestions = 0
  let missingExplanations = 0
  let missingAnswers = 0

  knowledge.forEach((item) => {
    const subject = item.subject || '未分類'

    subjects[subject] = (subjects[subject] || 0) + 1

    if (item.type === 'written' || item.options.length === 0) {
      writtenQuestions++
    } else {
      choiceQuestions++
    }

    if (!item.explanation.trim()) {
      missingExplanations++
    }

    if (!String(item.answer ?? '').trim()) {
      missingAnswers++
    }
  })

  const totalQuestions = knowledge.length

  const explanationCoverage = totalQuestions === 0
    ? 0
    : Math.round(
        ((totalQuestions - missingExplanations) / totalQuestions) * 100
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

// 学習履歴から教科・分野ごとの正答率を分析する
export function analyzePerformance(questions, records) {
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

    // 対応する問題が見つからない場合はスキップ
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

    subjects[category].total += 1

    if (record.is_correct) {
      subjects[category].correct += 1
    } else {
      subjects[category].incorrect += 1
    }
  })

  Object.values(subjects).forEach((subject) => {
    subject.accuracy = Math.round(
      (subject.correct / subject.total) * 100
    )

    // 3回以上解いた分野だけ評価する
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
