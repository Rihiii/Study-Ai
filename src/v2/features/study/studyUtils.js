import { gradeExplanationAnswer } from '../../../ai/explanationGrader.js'
import { isWrittenAnswerCorrect, isCalculationAnswerCorrect } from '../../../ai/aiEngine.js'

export const EMPTY_ANSWER = {
  userAnswer: '',
  selectedOptions: [],
  orderedItems: [],
  checked: false,
  recordSaved: false,
  geminiExplanationGrade: null,
  isCorrect: null,
}

function shuffle(array) {
  const result = [...array]

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }

  return result
}

// 出題セッション用に選択肢を並べ替え、正解番号も新しい位置に合わせる。
// 元のテンプレート問題・登録問題のデータは変更しない。
export function shuffleQuestionOptions(question) {
  if (
    !question ||
    !Array.isArray(question.options) ||
    question.options.length < 2
  ) {
    return question
  }

  if (question.type === 'ordering') {
    return { ...question, options: shuffle(question.options) }
  }

  if (question.type !== 'single' && question.type !== 'multiple') {
    return question
  }

  const originalCorrectAnswers = new Set(
    Array.isArray(question.correctAnswers)
      ? question.correctAnswers
      : []
  )

  const shuffledOptions = shuffle(
    question.options.map((option, originalIndex) => ({
      option,
      originalIndex,
    }))
  )

  const nextCorrectAnswers = []

  shuffledOptions.forEach((item, newIndex) => {
    if (originalCorrectAnswers.has(item.originalIndex)) {
      nextCorrectAnswers.push(newIndex)
    }
  })

  return {
    ...question,
    options: shuffledOptions.map((item) => item.option),
    correctAnswers: nextCorrectAnswers,
  }
}

export function getQuestionKey(question) {
  if (!question) return ''

  return String(
    question.cloudId ||
    question.id ||
    (question.question ? `text:${question.question}` : '')
  )
}

export function getAnswerCorrectness(question, answer) {
  if (typeof answer?.isCorrect === 'boolean') return answer.isCorrect
  if (!question || !answer) return false

  const type = question.type || 'written'

  if (type === 'written') {
    return (
      isWrittenAnswerCorrect(answer.userAnswer || '', question.answer) ||
      isCalculationAnswerCorrect(answer.userAnswer || '', question.answer)
    )
  }

  if (type === 'explain') {
    if (typeof answer.geminiExplanationGrade?.isCorrect === 'boolean') {
      return answer.geminiExplanationGrade.isCorrect
    }
    return gradeExplanationAnswer(question, answer.userAnswer || '')?.isCorrect === true
  }

  if (type === 'ordering') {
    const correctOrder = question.correctOrder || []
    const orderedItems = answer.orderedItems || []
    return correctOrder.length === orderedItems.length &&
      correctOrder.every((item, index) => item === orderedItems[index])
  }

  const correct = [...(question.correctAnswers || [])].sort((a, b) => a - b)
  const selected = [...(answer.selectedOptions || [])].sort((a, b) => a - b)
  return correct.length === selected.length &&
    correct.every((value, index) => value === selected[index])
}

export function getDifficultyLabel(difficulty) {
  switch (difficulty) {
    case 'easy':
      return '🟢 簡単'
    case 'hard':
      return '🔴 難しい'
    case 'normal':
    default:
      return '🟡 普通'
  }
}

// 問題の進捗情報を取得
export function getProgress(question, questionProgress) {
  const questionId = getQuestionKey(question)

  return questionProgress?.[questionId] || {
    wrong_count: 0,
    weakness_score: 0,
    consecutive_correct: 0,
    mastered: false,
    manual_review: false,
    last_answered_at: null,
    last_asked_at: null,
  }
}

// 出題優先度を判定
export function getPriority(question, questionProgress) {
  const progress = getProgress(
    question,
    questionProgress
  )

  // 手動チェックは最優先
  if (progress.manual_review) {
    return 0
  }

  // 習得済みは通常出題から除外
  if (progress.mastered) {
    return 4
  }

  // 苦手スコアがある問題
  if ((progress.weakness_score || 0) > 0) {
    return 1
  }

  // 未挑戦の問題
  const neverAttempted =
    !progress.last_answered_at &&
    (progress.wrong_count || 0) === 0 &&
    (progress.consecutive_correct || 0) === 0

  if (neverAttempted) {
    return 2
  }

  // 通常問題
  return 3
}

// 優先度ごとに問題を分類して出題順を作成
export function createPrioritizedQuestions(
  questions,
  questionProgress,
  count
) {
  const groups = {
    0: [],
    1: [],
    2: [],
    3: [],
  }

  questions.forEach((question) => {
    const priority = getPriority(
      question,
      questionProgress
    )

    // 習得済みは手動チェックがない限り除外
    if (priority === 4) return

    groups[priority].push(question)
  })

  // 手動チェック問題はランダム順
  groups[0] = shuffle(groups[0])

  // 苦手問題は苦手スコアが高い順
  groups[1].sort((a, b) => {
    const scoreA = getProgress(
      a,
      questionProgress
    ).weakness_score || 0

    const scoreB = getProgress(
      b,
      questionProgress
    ).weakness_score || 0

    if (scoreA !== scoreB) {
      return scoreB - scoreA
    }

    return Math.random() - 0.5
  })

  // 未挑戦問題と通常問題はランダム
  groups[2] = shuffle(groups[2])
  groups[3] = shuffle(groups[3])

  const prioritized = [
    ...groups[0],
    ...groups[1],
    ...groups[2],
    ...groups[3],
  ]

  return prioritized.slice(0, count)
}
