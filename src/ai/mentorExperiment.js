import { analyzeIntent } from './aiEngine'

export const DEFAULT_INTENT_BENCHMARK_DATA = {
  train: [
    { text: '数学の問題を5問出して', label: 'question' },
    { text: '歴史の小テストを作って', label: 'question' },
    { text: '生物の練習問題を出題して', label: 'question' },
    { text: 'こんにちは', label: 'greeting' },
    { text: 'おはようございます', label: 'greeting' },
    { text: 'こんばんは、よろしく', label: 'greeting' },
    { text: '自分の苦手分野を教えて', label: 'weakness' },
    { text: '間違えやすいところを分析して', label: 'weakness' },
    { text: '弱点を復習したい', label: 'weakness' },
    { text: '今までの学習履歴を分析して', label: 'analysis' },
    { text: '教科別の正答率を見せて', label: 'analysis' },
    { text: '何問解いたか確認したい', label: 'analysis' },
    { text: '効率のよい暗記方法を教えて', label: 'study_advice' },
    { text: '勉強に集中するコツは？', label: 'study_advice' },
    { text: '英単語の覚え方を知りたい', label: 'study_advice' },
    { text: '光合成の仕組みを説明して', label: 'explain' },
    { text: 'なぜ月は光って見えるの？', label: 'explain' },
    { text: '免疫の意味を詳しく教えて', label: 'explain' },
    { text: '今日は少し疲れた', label: 'general' },
    { text: 'ありがとう、助かったよ', label: 'general' },
    { text: 'ちょっと相談したいことがある', label: 'general' },
  ],
  test: [
    { text: '数学Ⅰの確認テストに挑戦したい', label: 'question' },
    { text: '地理の演習を3問お願い', label: 'question' },
    { text: 'やあ！', label: 'greeting' },
    { text: '自分が不得意な単元を知りたい', label: 'weakness' },
    { text: '最近の成績を教科ごとに見たい', label: 'analysis' },
    { text: '復習を効率化する勉強法は？', label: 'study_advice' },
    { text: '腎臓で尿が作られる流れは？', label: 'explain' },
    { text: '今日はいい天気だね', label: 'general' },
  ],
}

const normalize = (value) => String(value ?? '')
  .normalize('NFKC')
  .toLowerCase()
  .replace(/[！!？?。、,.「」『』（）()【】［］\u005B\u005D{}・：:；;]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()

function features(value) {
  const text = normalize(value).replace(/\s/g, '')
  const result = new Map()
  if (!text) return result

  // Japanese-friendly character bigrams/trigrams: deterministic local vector features.
  for (let size = 2; size <= 3; size += 1) {
    for (let i = 0; i <= text.length - size; i += 1) {
      const token = text.slice(i, i + size)
      result.set(token, (result.get(token) || 0) + 1)
    }
  }
  return result
}

function dotCosine(a, b) {
  let dot = 0
  let normA = 0
  let normB = 0
  for (const value of a.values()) normA += value * value
  for (const value of b.values()) normB += value * value
  if (!normA || !normB) return 0
  for (const [key, value] of a) dot += value * (b.get(key) || 0)
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

function trainTfidfCentroids(rows) {
  const docs = rows.map((row) => features(row.text))
  const documentFrequency = new Map()
  docs.forEach((doc) => {
    doc.forEach((_, token) => documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1))
  })

  const idf = new Map()
  documentFrequency.forEach((count, token) => {
    idf.set(token, Math.log(1 + rows.length / (1 + count)) + 1)
  })

  const classVectors = new Map()
  docs.forEach((doc, index) => {
    const label = rows[index].label
    if (!classVectors.has(label)) classVectors.set(label, [])
    const vector = new Map()
    doc.forEach((count, token) => vector.set(token, (1 + Math.log(count)) * (idf.get(token) || 1)))
    classVectors.get(label).push(vector)
  })

  const centroids = new Map()
  classVectors.forEach((vectors, label) => {
    const centroid = new Map()
    vectors.forEach((vector) => vector.forEach((value, token) => {
      centroid.set(token, (centroid.get(token) || 0) + value / vectors.length)
    }))
    centroids.set(label, centroid)
  })

  return { centroids, idf, dimensions: documentFrequency.size }
}

function predictTfidf(model, text) {
  const raw = features(text)
  const vector = new Map()
  raw.forEach((count, token) => {
    const weight = model.idf.get(token)
    if (weight) vector.set(token, (1 + Math.log(count)) * weight)
  })
  let bestLabel = 'general'
  let bestScore = -1
  model.centroids.forEach((centroid, label) => {
    const score = dotCosine(vector, centroid)
    if (score > bestScore) {
      bestScore = score
      bestLabel = label
    }
  })
  return bestLabel
}

function percentile(values, fraction) {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)]
}

function measure(fn, rows, rounds = 20) {
  const durations = []
  for (let round = 0; round < rounds; round += 1) {
    rows.forEach((row) => {
      const start = globalThis.performance?.now?.() ?? Date.now()
      fn(row.text)
      const end = globalThis.performance?.now?.() ?? Date.now()
      durations.push(Math.max(0, end - start))
    })
  }
  return {
    averageMs: durations.length ? durations.reduce((sum, value) => sum + value, 0) / durations.length : 0,
    p95Ms: percentile(durations, 0.95),
  }
}

function evaluate(rows, predict) {
  const perLabel = {}
  let correct = 0
  rows.forEach((row) => {
    const predicted = predict(row.text)
    const passed = predicted === row.label
    if (passed) correct += 1
    if (!perLabel[row.label]) perLabel[row.label] = { total: 0, correct: 0 }
    perLabel[row.label].total += 1
    if (passed) perLabel[row.label].correct += 1
  })
  return {
    correct,
    total: rows.length,
    accuracy: rows.length ? correct / rows.length : 0,
    perLabel: Object.fromEntries(Object.entries(perLabel).map(([label, value]) => [
      label,
      { ...value, accuracy: value.total ? value.correct / value.total : 0 },
    ])),
  }
}

export function runIntentRoutingBenchmark(dataset) {
  const train = Array.isArray(dataset?.train) ? dataset.train : []
  const test = Array.isArray(dataset?.test) ? dataset.test : []
  if (train.length < 4 || test.length < 4) {
    throw new Error('学習データと評価データをそれぞれ4件以上用意してください。')
  }
  const valid = [...train, ...test].every((row) =>
    row && typeof row.text === 'string' && row.text.trim() && typeof row.label === 'string' && row.label.trim()
  )
  if (!valid) throw new Error('各データは { "text": "質問文", "label": "分類名" } の形式にしてください。')

  const allowedLabels = new Set(train.map((row) => row.label))
  const unknown = test.find((row) => !allowedLabels.has(row.label))
  if (unknown) throw new Error('評価データに学習データ側にない分類名があります: ' + unknown.label)

  const model = trainTfidfCentroids(train)
  const baselinePredict = (text) => analyzeIntent(text)
  const candidatePredict = (text) => predictTfidf(model, text)
  const baseline = evaluate(test, baselinePredict)
  const candidate = evaluate(test, candidatePredict)
  const baselineTiming = measure(baselinePredict, test)
  const candidateTiming = measure(candidatePredict, test)
  const baselineAccuracy = baseline.accuracy
  const candidateAccuracy = candidate.accuracy
  const accuracyGainPoints = (candidateAccuracy - baselineAccuracy) * 100
  const latencyRatio = baselineTiming.averageMs > 0
    ? candidateTiming.averageMs / baselineTiming.averageMs
    : null
  const passed = accuracyGainPoints >= 5 &&
    candidateTiming.averageMs <= 200 &&
    (latencyRatio == null || latencyRatio <= 2)

  return {
    engine: 'local-character-ngram-tfidf-centroid',
    note: 'これは外部モデルやSentence-BERTではなく、文字n-gram TF-IDFによるローカル分類PoCです。埋め込みモデルの効果を証明する結果ではありません。',
    dataset: { trainCount: train.length, testCount: test.length, labels: [...allowedLabels] },
    baseline: { ...baseline, timing: baselineTiming },
    candidate: { ...candidate, timing: candidateTiming, vectorDimensions: model.dimensions },
    comparison: {
      accuracyGainPoints,
      latencyRatio,
      passedThresholds: passed,
      minimumSampleNotice: test.length < 100 ? '評価データが100件未満のため、統計的な結論は出せません。' : '件数条件は満たしていますが、別データでの再現確認が必要です。',
    },
    completedAt: new Date().toISOString(),
  }
}
