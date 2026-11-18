// StudyAI rule-based intelligence layer (no external/local model required).
// It analyzes existing learning records and registered questions only.

const asNumber = (value) => {
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : 0
}

const normalize = (value) => String(value ?? '')
  .normalize('NFKC')
  .toLowerCase()
  .replace(/[！!？?。、,.「」『』（）()【】・：:；;]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()

const getSubject = (question) => String(
  question?.subject || question?.category || '未分類'
)

const getQuestionText = (question) => [
  question?.question,
  question?.answer,
  question?.explanation,
  ...(Array.isArray(question?.options) ? question.options : []),
].map((value) => String(value ?? '')).join(' ')

const extractTerms = (value) => {
  const text = normalize(value)
  const terms = text.match(/[一-龯々ぁ-ゖァ-ヺー]{2,}|[a-z0-9]{2,}/g) || []
  const stop = new Set(['問題', '教えて', 'ください', 'について', 'そして', 'また', 'こと', 'もの', 'これ', 'それ'])
  return [...new Set(terms.filter((term) => !stop.has(term)))].slice(0, 40)
}

export function analyzeLearningProfile(memory = {}, records = []) {
  const safeMemory = memory && typeof memory === 'object' ? memory : {}
  const safeRecords = (Array.isArray(records) ? records : [])
    .map((record, index) => ({ ...record, __index: index }))
    .sort((a, b) => {
      const aTime = Date.parse(a?.created_at || a?.answeredAt || '') || 0
      const bTime = Date.parse(b?.created_at || b?.answeredAt || '') || 0
      if (aTime && bTime && aTime !== bTime) return aTime - bTime
      return a.__index - b.__index
    })

  const subjects = {}
  const difficulties = {}
  const questionTypes = {}
  const topics = {}
  const questionStats = new Map()

  const getTopicLabels = (record) => {
    const question = record?.questionData || record
    const detailedLabels = [
      question?.topic,
      question?.unit,
      question?.subCategory,
      question?.sub_category,
      ...(Array.isArray(question?.tags) ? question.tags : []),
      ...(Array.isArray(question?.keywords) ? question.keywords : []),
    ]
      .flat()
      .map((value) => String(value ?? '').trim())
      .filter(Boolean)

    // 「第4章：〇〇」のような章タイトルは、細かな単元名と二重集計しない。
    const sourceLabels = detailedLabels.length
      ? detailedLabels
      : [question?.chapter].filter(Boolean)

    const labels = sourceLabels.flatMap((value) =>
      String(value)
        .replace(/^第\s*[0-9０-９一二三四五六七八九十]+\s*章\s*[:：]?\s*/, '')
        .split(/[・、,，/／|｜]+/)
        .map((part) => part.trim())
        .filter(Boolean)
    )

    const unique = new Map()
    labels.forEach((label) => {
      const key = normalize(label)
      if (key && !unique.has(key)) unique.set(key, label)
    })

    if (unique.size) return [...unique.values()].slice(0, 8)
    return extractTerms(record?.question || record?.question_text || question?.question || '').slice(0, 8)
  }

  safeRecords.forEach((record) => {
    const subject = String(record?.subject || record?.category || '未分類')
    const correct = record?.is_correct === true || record?.isCorrect === true
    if (!subjects[subject]) subjects[subject] = { total: 0, correct: 0, incorrect: 0 }
    subjects[subject].total += 1
    if (correct) subjects[subject].correct += 1
    else subjects[subject].incorrect += 1

    const questionData = record?.questionData || record
    const difficulty = String(record?.difficulty || questionData?.difficulty || '未設定')
    const questionType = String(record?.type || questionData?.type || '未設定')
    if (!difficulties[difficulty]) difficulties[difficulty] = { total: 0, correct: 0 }
    if (!questionTypes[questionType]) questionTypes[questionType] = { total: 0, correct: 0 }
    difficulties[difficulty].total += 1
    questionTypes[questionType].total += 1
    if (correct) {
      difficulties[difficulty].correct += 1
      questionTypes[questionType].correct += 1
    }

    const questionId = String(
      record?.question_id ?? record?.questionId ??
      record?.questionData?.cloudId ?? record?.questionData?.id ?? ''
    )
    if (questionId) {
      if (!questionStats.has(questionId)) {
        questionStats.set(questionId, {
          questionId,
          question: '',
          subject,
          difficulty: '未設定',
          type: '未設定',
          total: 0,
          correct: 0,
          incorrect: 0,
          recentIncorrect: 0,
          lastAnsweredAt: null,
        })
      }
      const stats = questionStats.get(questionId)
      const resolvedQuestion = record?.questionData || {}
      const resolvedText = String(
        record?.question ||
        record?.question_text ||
        resolvedQuestion?.question ||
        ''
      ).trim()

      // 同じ問題の最初の記録に問題データがなくても、
      // 後続の記録で紐付けられたら問題文などを補完する。
      if (!stats.question && resolvedText) stats.question = resolvedText
      if (stats.subject === '未分類' && subject !== '未分類') stats.subject = subject
      if (stats.difficulty === '未設定') {
        stats.difficulty = String(record?.difficulty || resolvedQuestion?.difficulty || '未設定')
      }
      if (stats.type === '未設定') {
        stats.type = String(record?.type || resolvedQuestion?.type || '未設定')
      }
      stats.total += 1
      if (correct) stats.correct += 1
      else stats.incorrect += 1
      const timestamp = record?.created_at || record?.answeredAt || null
      if (timestamp) stats.lastAnsweredAt = timestamp
    }

    if (!correct) {
      getTopicLabels(record).forEach((topic) => {
        const key = normalize(topic)
        if (!key) return
        if (!topics[key]) topics[key] = { topic, mistakes: 0, subject, total: 0 }
        topics[key].mistakes += 1
        topics[key].total += 1
      })
    }
  })

  const memorySubjects = safeMemory.subjectStats && typeof safeMemory.subjectStats === 'object'
    ? safeMemory.subjectStats : {}

  Object.entries(memorySubjects).forEach(([subject, stats]) => {
    if (!subjects[subject]) {
      subjects[subject] = {
        total: asNumber(stats?.total),
        correct: asNumber(stats?.correct),
        incorrect: Math.max(0, asNumber(stats?.total) - asNumber(stats?.correct)),
      }
    }
  })

  const subjectResults = Object.entries(subjects).map(([subject, stats]) => {
    const accuracy = stats.total ? Math.round(stats.correct / stats.total * 100) : 0
    return {
      subject,
      total: stats.total,
      correct: stats.correct,
      incorrect: Math.max(0, stats.total - stats.correct),
      accuracy,
      mastery: stats.total < 3 ? 'insufficient'
        : accuracy >= 85 ? 'mastered'
          : accuracy >= 60 ? 'developing' : 'needs-review',
    }
  }).filter((item) => item.total > 0)
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total)

  const summarizeBreakdown = (source) => Object.entries(source).map(([name, stats]) => ({
    name,
    total: stats.total,
    correct: stats.correct,
    accuracy: stats.total ? Math.round(stats.correct / stats.total * 100) : 0,
  })).sort((a, b) => a.accuracy - b.accuracy || b.total - a.total)

  const difficultyStats = summarizeBreakdown(difficulties)
  const questionTypeStats = summarizeBreakdown(questionTypes)

  const recent = safeRecords.slice(-30)
  const recentHalf = recent.slice(-15)
  const previousHalf = recent.slice(-30, -15)
  const accuracy = (items) => items.length
    ? Math.round(items.filter((item) => item?.is_correct === true || item?.isCorrect === true).length / items.length * 100)
    : null

  const recentWrongIds = new Set(
    recent.slice(-10)
      .filter((item) => !(item?.is_correct === true || item?.isCorrect === true))
      .map((item) => String(item?.question_id ?? item?.questionId ?? ''))
      .filter(Boolean)
  )

  const questionResults = [...questionStats.values()].map((item) => {
    const rate = item.total ? Math.round(item.correct / item.total * 100) : 0
    const recentWrong = recentWrongIds.has(item.questionId)
    const priority = (item.incorrect * 12) +
      (item.total >= 2 && rate < 70 ? 20 : 0) +
      (recentWrong ? 15 : 0) +
      (item.total >= 3 && rate >= 85 ? -12 : 0)
    return { ...item, accuracy: rate, recentWrong, reviewPriority: Math.max(0, priority) }
  }).sort((a, b) => b.reviewPriority - a.reviewPriority)

  const recentAccuracy = accuracy(recentHalf)
  const previousAccuracy = accuracy(previousHalf)
  const totalRecorded = Math.max(asNumber(safeMemory.totalAnswered), safeRecords.length)

  return {
    totalRecorded,
    totalCorrect: safeRecords.length
      ? safeRecords.filter((item) => item?.is_correct === true || item?.isCorrect === true).length
      : asNumber(safeMemory.totalCorrect),
    subjects: subjectResults,
    weakSubjects: subjectResults.filter((item) => item.total >= 3 && item.accuracy < 80).slice(0, 5),
    difficultyStats,
    questionTypeStats,
    weakTopics: Object.values(topics)
      .sort((a, b) => b.mistakes - a.mistakes || a.topic.localeCompare(b.topic))
      .slice(0, 10),
    weakQuestions: questionResults.filter((item) => item.incorrect > 0).slice(0, 10),
    reviewQueue: questionResults.filter((item) => item.reviewPriority > 0).slice(0, 8),
    repeatedMistakes: questionResults.filter((item) => item.incorrect >= 2).slice(0, 5),
    recentAccuracy,
    previousAccuracy,
    recentCount: recent.length,
    trend: recentAccuracy === null || previousAccuracy === null
      ? 'insufficient-data'
      : recentAccuracy > previousAccuracy ? 'improving'
        : recentAccuracy < previousAccuracy ? 'declining' : 'stable',
    confidence: safeRecords.length >= 20 ? 'high'
      : safeRecords.length >= 8 ? 'medium' : 'low',
  }
}

// Rank only registered questions. Weak subjects and previously missed questions
// receive priority; already-correct questions are not permanently excluded.
export function rankAdaptiveQuestions(questions = [], records = [], limit = 10) {
  const safeQuestions = Array.isArray(questions) ? questions : []
  const safeRecords = Array.isArray(records) ? records : []
  const history = new Map()

  safeRecords.forEach((record) => {
    const key = String(record?.question_id ?? record?.questionId ?? '')
    if (!key) return
    if (!history.has(key)) history.set(key, { total: 0, correct: 0 })
    const item = history.get(key)
    item.total += 1
    if (record?.is_correct === true || record?.isCorrect === true) item.correct += 1
  })

  return safeQuestions.map((question, index) => {
    const keys = [question?.cloudId, question?.id].filter((value) => value != null).map(String)
    const stats = keys.map((key) => history.get(key)).find(Boolean)
    const accuracy = stats?.total ? stats.correct / stats.total : null
    const weaknessScore = stats
      ? (1 - accuracy) * 60 + Math.min(stats.total, 5) * 2
      : 12
    const missingExplanation = String(question?.explanation ?? '').trim() ? 0 : 3
    return { question, index, score: weaknessScore + missingExplanation }
  }).sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, Math.max(0, limit))
    .map((item) => item.question)
}

export function analyzeQuestionBank(questions = []) {
  const safe = Array.isArray(questions) ? questions : []
  const subjects = {}
  const difficulties = {}
  const seen = new Set()
  let duplicateCount = 0
  let missingAnswers = 0
  let missingExplanations = 0

  safe.forEach((question) => {
    const subject = getSubject(question)
    subjects[subject] = (subjects[subject] || 0) + 1
    const difficulty = String(question?.difficulty || '未設定')
    difficulties[difficulty] = (difficulties[difficulty] || 0) + 1
    const signature = normalize(question?.question)
    if (signature && seen.has(signature)) duplicateCount += 1
    if (signature) seen.add(signature)
    if (!String(question?.answer ?? '').trim() && !(Array.isArray(question?.correctAnswers) && question.correctAnswers.length) && !String(question?.correctOrder ?? '').trim()) missingAnswers += 1
    if (!String(question?.explanation ?? '').trim()) missingExplanations += 1
  })

  return {
    total: safe.length,
    subjects,
    difficulties,
    duplicateCount,
    missingAnswers,
    missingExplanations,
    explanationRate: safe.length ? Math.round((safe.length - missingExplanations) / safe.length * 100) : 0,
  }
}

export function createStudyIntelligenceReport({ memory = {}, records = [], questions = [] } = {}) {
  const profile = analyzeLearningProfile(memory, records)
  const bank = analyzeQuestionBank(questions)
  const recommendations = []

  if (profile.weakSubjects.length) recommendations.push(`${profile.weakSubjects[0].subject}を優先して復習する`)
  if (profile.weakTopics.length) recommendations.push(`「${profile.weakTopics[0].topic}」に関係する知識を確認する`)
  if (profile.repeatedMistakes.length) recommendations.push('複数回間違えた問題を、解説を見ずにもう一度解く')
  if (profile.trend === 'declining') recommendations.push('直近で間違えた問題を優先して復習する')
  if (profile.reviewQueue.length) recommendations.push('復習優先度の高い問題から取り組む')
  if (bank.missingExplanations > 0) recommendations.push('解説が登録されていない問題の解説を補う')
  if (!recommendations.length) recommendations.push('教科・単元を分けて学習記録を増やすと、さらに細かく分析できる')

  const masteryLabels = {
    mastered: '定着傾向',
    developing: '習得途中',
    'needs-review': '復習優先',
    insufficient: '記録不足',
  }
  const subjectLines = profile.subjects.length
    ? profile.subjects.map((item) => `・${item.subject}：${item.accuracy}%（${item.correct}/${item.total}問／${masteryLabels[item.mastery]}）`).join('\n')
    : '・まだ十分な学習記録がありません'

  const topicLines = profile.weakTopics.length
    ? profile.weakTopics.slice(0, 6).map((item) => `・${item.topic}：不正解に関連した回数 ${item.mistakes}回`).join('\n')
    : '・単元を特定できる記録がまだありません'

  const difficultyLines = profile.difficultyStats.length
    ? profile.difficultyStats.map((item) => `・${item.name}：正答率${item.accuracy}%（${item.total}問）`).join('\n')
    : '・難易度データがありません'

  const typeLines = profile.questionTypeStats.length
    ? profile.questionTypeStats.map((item) => `・${item.name}：正答率${item.accuracy}%（${item.total}問）`).join('\n')
    : '・問題形式データがありません'

  // 問題文を取得できたものだけ表示し、内部IDやUUIDは画面に出さない。
  const visibleReviewQuestions = profile.reviewQueue
    .filter((item) => String(item.question || '').trim())

  const questionLines = visibleReviewQuestions.length
    ? visibleReviewQuestions.slice(0, 5).map((item) =>
        `・${item.question}（${item.subject}／正答率${item.accuracy}%／${item.total}回回答）`
      ).join('\n')
    : profile.reviewQueue.length
      ? '・問題データとの紐づけを確認できない記録があります。問題一覧を再読み込みしてね。'
      : '・優先して復習する問題はまだ特定できません'

  const visibleRepeatedMistakes = profile.repeatedMistakes
    .filter((item) => String(item.question || '').trim())

  const repeatedLines = visibleRepeatedMistakes.length
    ? visibleRepeatedMistakes.map((item) =>
        `・${item.question}：${item.incorrect}回間違い`
      ).join('\n')
    : profile.repeatedMistakes.length
      ? '・繰り返し間違えた記録はあるけれど、問題文を取得できないものがあります。'
      : '・同じ問題で繰り返し間違えた記録はまだありません'

  const confidenceText = profile.confidence === 'high' ? '十分な記録があります'
    : profile.confidence === 'medium' ? '傾向を見始められる記録があります'
      : 'まだ記録が少ないため、分析は暫定的です'

  const lines = [
    '🧠 StudyAI 学習インテリジェンスレポート',
    '',
    '【学習データの信頼度】',
    `・${confidenceText}（分析対象：${profile.totalRecorded}問）`,
    '',
    '【全体の学習状況】',
    `・正解数：${profile.totalCorrect}問`,
    profile.recentAccuracy === null
      ? '・直近の正答率：記録不足'
      : `・直近${Math.min(profile.recentCount, 15)}問の正答率：${profile.recentAccuracy}%`,
    profile.trend === 'improving' ? '・最近の傾向：上向き 📈'
      : profile.trend === 'declining' ? '・最近の傾向：復習を増やすとよさそう'
        : profile.trend === 'stable' ? '・最近の傾向：安定'
          : '・最近の傾向：比較できる記録がまだ少ない',
    '',
    '【教科別の理解度】',
    subjectLines,
    '',
    '【苦手な単元・キーワード】',
    topicLines,
    '',
    '【難易度別の理解度】',
    difficultyLines,
    '',
    '【問題形式別の理解度】',
    typeLines,
    '',
    '【復習優先度の高い問題】',
    questionLines,
    '',
    '【繰り返し間違えている問題】',
    repeatedLines,
    '',
    '【問題データベース】',
    `・登録問題：${bank.total}問`,
    `・解説登録率：${bank.explanationRate}%`,
    `・解説なし：${bank.missingExplanations}問`,
    `・正解未登録：${bank.missingAnswers}問`,
    `・重複の可能性：${bank.duplicateCount}問`,
    '',
    '【StudyAIからの次の一手】',
    ...recommendations.map((item) => `・${item}`),
    '',
    '※正誤記録から分かる範囲で分析しているよ。回答内容そのものが保存されていない場合、「知識不足」「うっかり」などの原因までは断定しないよ。',
  ]

  return { profile, bank, recommendations, text: lines.join(String.fromCharCode(10)) }
}

export function buildEvidencePlan(query, knowledge = [], limit = 5) {
  const terms = extractTerms(query)
  const results = (Array.isArray(knowledge) ? knowledge : []).map((item) => {
    const haystack = normalize(getQuestionText(item))
    const matched = terms.filter((term) => haystack.includes(normalize(term)))
    return { item, matchedTerms: matched, score: matched.length / Math.max(terms.length, 1) }
  }).filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)

  return {
    query: String(query ?? ''),
    evidence: results,
    confidence: results.length === 0 ? 'none'
      : results[0].score >= 0.6 ? 'high'
        : results[0].score >= 0.3 ? 'medium' : 'low',
    shouldDiscloseInsufficientEvidence: results.length === 0 || results[0].score < 0.3,
  }
}
