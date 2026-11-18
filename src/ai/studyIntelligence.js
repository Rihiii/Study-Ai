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
  const safeRecords = Array.isArray(records) ? records : []
  const subjects = {}
  const topics = {}
  const recent = safeRecords.slice(-30)

  recent.forEach((record) => {
    const subject = String(record?.subject || record?.category || '未分類')
    const correct = record?.is_correct === true || record?.isCorrect === true
    if (!subjects[subject]) subjects[subject] = { total: 0, correct: 0 }
    subjects[subject].total += 1
    if (correct) subjects[subject].correct += 1

    if (!correct) {
      const terms = extractTerms(record?.question || record?.question_text || '')
      terms.forEach((term) => {
        if (!topics[term]) topics[term] = { mistakes: 0, subject }
        topics[term].mistakes += 1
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
      }
    }
  })

  const subjectResults = Object.entries(subjects).map(([subject, stats]) => ({
    subject,
    total: stats.total,
    correct: stats.correct,
    incorrect: Math.max(0, stats.total - stats.correct),
    accuracy: stats.total ? Math.round(stats.correct / stats.total * 100) : 0,
  })).filter((item) => item.total > 0)
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total)

  const recentHalf = recent.slice(-15)
  const previousHalf = recent.slice(-30, -15)
  const accuracy = (items) => items.length
    ? Math.round(items.filter((item) => item?.is_correct === true || item?.isCorrect === true).length / items.length * 100)
    : null

  return {
    totalRecorded: Math.max(asNumber(safeMemory.totalAnswered), recent.length),
    totalCorrect: asNumber(safeMemory.totalCorrect),
    subjects: subjectResults,
    weakSubjects: subjectResults.filter((item) => item.total >= 3).slice(0, 5),
    weakTopics: Object.entries(topics)
      .map(([topic, stats]) => ({ topic, ...stats }))
      .sort((a, b) => b.mistakes - a.mistakes)
      .slice(0, 10),
    recentAccuracy: accuracy(recentHalf),
    previousAccuracy: accuracy(previousHalf),
    trend: accuracy(recentHalf) === null || accuracy(previousHalf) === null
      ? 'insufficient-data'
      : accuracy(recentHalf) > accuracy(previousHalf) ? 'improving'
        : accuracy(recentHalf) < accuracy(previousHalf) ? 'declining' : 'stable',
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
  if (profile.trend === 'declining') recommendations.push('直近で間違えた問題を解き直し、解説を確認する')
  if (profile.weakTopics.length) recommendations.push(`「${profile.weakTopics[0].topic}」に関係する問題を重点的に解く`)
  if (bank.missingExplanations > 0) recommendations.push('解説が登録されていない問題の解説を補う')
  if (!recommendations.length) recommendations.push('教科を分けて学習記録を増やすと、より細かく分析できる')
  const lines = [
    '🧠 StudyAI 学習インテリジェンスレポート',
    '',
    '【学習状況】',
    `・記録された回答数：${profile.totalRecorded}問`,
    profile.recentAccuracy === null
      ? '・直近の正答率：記録不足'
      : `・直近15件の正答率：${profile.recentAccuracy}%`,
    profile.trend === 'improving' ? '・最近の傾向：上向き 📈'
      : profile.trend === 'declining' ? '・最近の傾向：復習を増やすとよさそう'
        : profile.trend === 'stable' ? '・最近の傾向：安定'
          : '・最近の傾向：比較できる記録がまだ少ない',
    '',
    '【優先して復習したい教科】',
    profile.weakSubjects.length
      ? profile.weakSubjects.map((item) => `・${item.subject}：${item.accuracy}%（${item.total}問中）`).join('\n')
      : '・判定に必要な記録がまだありません（各教科3問以上が目安）',
    '',
    '【間違いから見つかったキーワード】',
    profile.weakTopics.length
      ? profile.weakTopics.slice(0, 6).map((item) => `・${item.topic}（${item.mistakes}回）`).join('\n')
      : '・まだ十分な間違い記録がありません',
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
    '※このレポートは保存済みの学習記録と登録問題を集計したものだよ。記録が少ない場合は推定を控えているよ。',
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
