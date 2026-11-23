
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import './StudyMode.css'
import { gradeExplanationAnswer } from './ai/explanationGrader'
import { isWrittenAnswerCorrect, isCalculationAnswerCorrect } from './ai/aiEngine'
import { playSuccessSound } from './ai/successSound'

const MAX_QUESTION_COUNT = 300
const QUESTION_COUNTS = [5, 10, 20, 30, 50, 100, 150, 200, 250, MAX_QUESTION_COUNT]

const EMPTY_ANSWER = {
  userAnswer: '',
  userAnswerParts: [],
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
function shuffleQuestionOptions(question) {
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

function getQuestionKey(question) {
  if (!question) return ''

  return String(
    question.cloudId ||
    question.id ||
    (question.question ? `text:${question.question}` : '')
  )
}

function getAnswerCorrectness(question, answer) {
  if (typeof answer?.isCorrect === 'boolean') return answer.isCorrect
  if (!question || !answer) return false

  const type = question.type || 'written'

  if (type === 'written') {
    if (Array.isArray(question.answerParts) && question.answerParts.length > 1) {
      const parts = Array.isArray(answer.userAnswerParts) ? answer.userAnswerParts : []
      return question.answerParts.every((expected, index) => {
        const actual = parts[index] || ''
        return actual.trim() !== '' && (isWrittenAnswerCorrect(actual, expected) || isCalculationAnswerCorrect(actual, expected))
      })
    }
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

function StudyDonutChart({ title, description, segments, total, centerLabel }) {
  const segmentTotal = segments.reduce((sum, segment) => sum + segment.value, 0)
  let accumulated = 0
  const gradientStops = segments
    .filter((segment) => segment.value > 0 && segmentTotal > 0)
    .map((segment) => {
      const start = (accumulated / segmentTotal) * 100
      accumulated += segment.value
      const end = (accumulated / segmentTotal) * 100
      return `${segment.color} ${start}% ${end}%`
    })
  const ringBackground = gradientStops.length > 0
    ? `conic-gradient(${gradientStops.join(', ')})`
    : '#edf3ee'

  return (
    <section className="study-donut-card">
      <div className="study-donut-heading">
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>

      <div className="study-donut-content">
        <div
          className="study-donut-visual"
          role="img"
          aria-label={`${title}: ${segments.map((segment) => `${segment.label} ${segment.value}件`).join('、')}`}
        >
          <div
            className="study-donut-ring"
            style={{ background: ringBackground }}
            aria-hidden="true"
          >
            <div className="study-donut-center">
              <strong>{total}</strong>
              <span>{centerLabel}</span>
            </div>
          </div>
        </div>

        <ul className="study-donut-legend">
          {segments.map((segment) => (
            <li key={segment.label}>
              <span
                className="study-donut-dot"
                style={{ background: segment.color }}
              />
              <span className="study-donut-legend-label">{segment.label}</span>
              <strong>{segment.value}</strong>
              <small>
                {segmentTotal > 0
                  ? `${Math.round((segment.value / segmentTotal) * 100)}%`
                  : '0%'}
              </small>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function StudyResultQuestionList({ title, items, emptyText, tone = 'neutral' }) {
  return (
    <section className={`study-result-insight-card tone-${tone}`}>
      <div className="study-result-insight-heading">
        <h3>{title}</h3>
        <span>{items.length}問</span>
      </div>
      {items.length > 0 ? (
        <ul>
          {items.map((item) => (
            <li key={item.key}>
              <span className="study-result-question-number">
                Q{item.index + 1}
              </span>
              <span>{item.question.question || '問題文なし'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="study-result-empty-text">{emptyText}</p>
      )}
    </section>
  )
}

function getDifficultyLabel(difficulty) {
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
function getProgress(question, questionProgress) {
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
function getPriority(question, questionProgress) {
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
function createPrioritizedQuestions(
  questions,
  questionProgress,
  count
) {
  const groups = {
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
  }

  questions.forEach((question) => {
    const priority = getPriority(
      question,
      questionProgress
    )

    // 習得済みの問題も候補から除外せず、最後の優先グループへ入れる。
    // 苦手問題を先に出すだけで、指定した出題数は可能な限り満たす。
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
  groups[4] = shuffle(groups[4])

  const prioritized = [
    ...groups[0],
    ...groups[1],
    ...groups[2],
    ...groups[3],
    ...groups[4],
  ]

  return prioritized.slice(0, count)
}

function StudyMode({
  questions,
  questionProgress = {},
  userId,
  onBack,
  onAnswerSaved,
  onQuestionAsked,
  onToggleManualReview,
  weakOnly = false,
  onCurrentQuestionChange,
  onLastAnsweredQuestionChange,
  onIncompleteChange,
  onAskAIHint,
}) {
  const storageKey = `study-progress-${userId}${weakOnly ? '-weak' : ''}`

  // 前回の学習状態を読み込む
  const [savedProgress] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })

  // 保存済みセッションの問題が現在も存在するか確認
  const restoredStudyQuestions = (() => {
    const savedQuestions = savedProgress?.studyQuestions

    if (!Array.isArray(savedQuestions) || savedQuestions.length === 0) {
      return []
    }

    const currentQuestionKeys = new Set(
      questions.map((question) => getQuestionKey(question))
    )

    const allQuestionsExist = savedQuestions.every((question) =>
      currentQuestionKeys.has(getQuestionKey(question))
    )

    return allQuestionsExist ? savedQuestions : []
  })()

  const canRestoreSession =
    restoredStudyQuestions.length > 0

  const [questionCount, setQuestionCount] = useState(() => {
    const savedCount = Number(savedProgress?.questionCount ?? 10)
    return Number.isFinite(savedCount)
      ? Math.max(5, Math.min(MAX_QUESTION_COUNT, savedCount))
      : 10
  })

  const [category, setCategory] = useState(
    savedProgress?.category ?? 'すべて'
  )

  const [chapter, setChapter] = useState(
    savedProgress?.chapter ?? 'すべて'
  )

  const [format, setFormat] = useState(
    savedProgress?.format ?? 'all'
  )

  const [difficulty, setDifficulty] = useState(
    savedProgress?.difficulty ?? 'all'
  )

  const [studyQuestions, setStudyQuestions] = useState(
    canRestoreSession ? restoredStudyQuestions : []
  )

  const [currentIndex, setCurrentIndex] = useState(
    canRestoreSession
      ? Math.min(
          savedProgress?.currentIndex ?? 0,
          restoredStudyQuestions.length - 1
        )
      : 0
  )

  // 問題ごとに回答を保存
  const [answersByQuestion, setAnswersByQuestion] = useState(
    () => {
      if (
        canRestoreSession &&
        savedProgress?.answersByQuestion
      ) {
        return savedProgress.answersByQuestion
      }

      // 以前のバージョンの保存データを引き継ぐ
      if (
        canRestoreSession &&
        savedProgress?.studyQuestions?.length > 0
      ) {
        const oldIndex = savedProgress.currentIndex ?? 0

        return {
          [oldIndex]: {
            userAnswer: savedProgress.userAnswer ?? '',
            selectedOptions:
              savedProgress.selectedOptions ?? [],
            checked: savedProgress.checked ?? false,
            recordSaved: savedProgress.checked ?? false,
          },
        }
      }

      return {}
    }
  )

  const [saving, setSaving] = useState(false)
  const [activeAnswerPartIndex, setActiveAnswerPartIndex] = useState(0)
  const activeAnswerInputRef = useRef(null)
  const pendingAnswerCaretRef = useRef(null)
  const [manualReviewSaving, setManualReviewSaving] = useState(false)

  const [finished, setFinished] = useState(
    canRestoreSession
      ? savedProgress?.finished ?? false
      : false
  )

  const [correctCount, setCorrectCount] = useState(
    canRestoreSession
      ? savedProgress?.correctCount ?? 0
      : 0
  )

  // 現在の問題の回答
  const currentAnswer =
    answersByQuestion[currentIndex] || EMPTY_ANSWER

  const userAnswer = currentAnswer.userAnswer
  const userAnswerParts = Array.isArray(currentAnswer.userAnswerParts) ? currentAnswer.userAnswerParts : []
  const selectedOptions = currentAnswer.selectedOptions
  const checked = currentAnswer.checked

  // 学習状態を自動保存
  useEffect(() => {
    if (!userId) return

    const progress = {
      questionCount,
      category,
      chapter,
      format,
      difficulty,
      studyQuestions,
      currentIndex,
      answersByQuestion,
      finished,
      correctCount,
    }

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(progress)
      )
    } catch (error) {
      console.error(
        '学習状態の保存に失敗:',
        error
      )
    }
  }, [
    storageKey,
    userId,
    questionCount,
    category,
    chapter,
    format,
    difficulty,
    studyQuestions,
    currentIndex,
    answersByQuestion,
    finished,
    correctCount,
  ])

  // 未完了の通常暗記セッションをナビゲーション通知として保持する。
  // 画面を離れても通知を残し、最後まで解き終えたときだけ消す。
  useEffect(() => {
    if (weakOnly || !userId) {
      onIncompleteChange?.(false)
      return
    }

    const isIncomplete = studyQuestions.length > 0 && !finished
    const reminderKey = `study-incomplete-${userId}`

    try {
      if (isIncomplete) {
        localStorage.setItem(reminderKey, '1')
      } else {
        localStorage.removeItem(reminderKey)
      }
    } catch (error) {
      console.error('暗記モードの未完了状態を保存できませんでした:', error)
    }

    onIncompleteChange?.(isIncomplete)
  }, [weakOnly, userId, studyQuestions.length, finished, onIncompleteChange])

  // 登録済みカテゴリー
  const categories = [
    ...new Set(
      questions.map((q) => q.category || '未分類')
    ),
  ]

  // 選択した教科に属する章だけを取得（問題一覧と同じ仕様）
  const chapters = [
    ...new Set(
      questions
        .filter((q) => {
          const questionCategory = q.category || '未分類'

          return (
            category === 'すべて' ||
            questionCategory === category
          )
        })
        .map((q) => (typeof q.chapter === 'string' ? q.chapter.trim() : ''))
        .filter((item) => item && item !== '未分類')
    ),
  ].sort((a, b) => a.localeCompare(b, 'ja'))

  // 出題可能な問題を絞り込む
  const availableQuestions = questions.filter((q) => {
    const questionCategory = q.category || '未分類'
    const questionType = q.type || 'written'
    const questionChapter = q.chapter || ''

    const categoryMatch =
      category === 'すべて' ||
      questionCategory === category

    const chapterMatch =
      chapter === 'すべて' ||
      questionChapter === chapter

    const formatMatch =
      format === 'all' ||
      (format === 'written' && questionType === 'written') ||
      (format === 'explain' && questionType === 'explain') ||
      (format === 'choice' && questionType !== 'written' && questionType !== 'explain' && questionType !== 'ordering') ||
      (format === 'ordering' && questionType === 'ordering')

    const questionDifficulty =
      q.difficulty || 'normal'

    const difficultyMatch =
      difficulty === 'all' ||
      questionDifficulty === difficulty

    const priority = getPriority(
      q,
      questionProgress
    )

    // 苦手度・手動チェックは出題順にのみ反映し、習得済みも候補に残す。
    return (
      categoryMatch &&
      chapterMatch &&
      formatMatch &&
      difficultyMatch
    )
  })

  const currentQuestion = studyQuestions[currentIndex]

  // 現在の出題内容を画面遷移より先にアプリ全体へ共有する。
  // useLayoutEffectにして、AIチャットへ移動した直後でもcurrent問題がnullにならないようにする。
  useLayoutEffect(() => {
    if (!onCurrentQuestionChange) return

    const questionText = typeof currentQuestion?.question === 'string'
      ? currentQuestion.question
      : typeof currentQuestion?.prompt === 'string'
        ? currentQuestion.prompt
        : typeof currentQuestion?.text === 'string'
          ? currentQuestion.text
          : ''

    const sharedCurrentQuestion = currentQuestion && questionText.trim() ? {
      ...currentQuestion,
      id: String(currentQuestion.cloudId || currentQuestion.id || ''),
      cloudId: String(currentQuestion.cloudId || currentQuestion.id || ''),
      question: questionText,
      category: String(currentQuestion.category || '未分類'),
      chapter: String(currentQuestion.chapter || ''),
      type: String(currentQuestion.type || 'written'),
      difficulty: String(currentQuestion.difficulty || 'normal'),
      options: Array.isArray(currentQuestion.options) ? currentQuestion.options : [],
      answer: String(currentQuestion.answer || ''),
      explanation: String(currentQuestion.explanation || ''),
      hostOnly: currentQuestion.hostOnly === true,
      isHostOnly: currentQuestion.hostOnly === true || currentQuestion.isHostOnly === true,
      templateId: currentQuestion.templateId || null,
      unit: currentQuestion.unit || '',
      savedAt: Date.now(),
    } : null

    try {
      const storageKey = `studyai-active-question-${userId}`
      if (sharedCurrentQuestion?.question) {
        localStorage.setItem(storageKey, JSON.stringify(sharedCurrentQuestion))
      } else {
        localStorage.removeItem(storageKey)
      }
    } catch (storageError) {
      console.warn('現在の学習問題を端末内に共有できませんでした:', storageError)
    }

    onCurrentQuestionChange(sharedCurrentQuestion)
  }, [currentQuestion, onCurrentQuestionChange, userId])

  const type = currentQuestion?.type || 'written'
  const orderedItems = type === 'ordering'
    ? (Array.isArray(currentAnswer.orderedItems) ? currentAnswer.orderedItems : [])
    : []

  const explanationGrade = type === 'explain'
    ? gradeExplanationAnswer(currentQuestion, userAnswer)
    : null

  // AIの採点結果があれば優先し、なければ従来のローカル判定を使う。
  const displayedExplanationGrade =
    currentAnswer.geminiExplanationGrade || explanationGrade

  // 正誤判定
  const isCorrect = (() => {
    if (!currentQuestion) return false

    if (type === 'written') {
      // 記述問題はAIの意味採点が完了していれば、その結果を画面の正誤表示にも必ず反映する。
      // ローカル完全一致判定だけを使うと、AIが正解と認めた言い換えでも「もう少し！」と表示される。
      if (typeof currentAnswer.geminiExplanationGrade?.isCorrect === 'boolean') {
        return currentAnswer.geminiExplanationGrade.isCorrect
      }

      if (Array.isArray(currentQuestion.answerParts) && currentQuestion.answerParts.length > 1) {
        return currentQuestion.answerParts.every((expected, index) => {
          const actual = userAnswerParts[index] || ''
          return actual.trim() !== '' && (isWrittenAnswerCorrect(actual, expected) || isCalculationAnswerCorrect(actual, expected))
        })
      }
      return (
        isWrittenAnswerCorrect(userAnswer, currentQuestion.answer) ||
        isCalculationAnswerCorrect(userAnswer, currentQuestion.answer)
      )
    }

    if (type === 'explain') {
      return (
        currentAnswer.geminiExplanationGrade?.isCorrect ??
        explanationGrade?.isCorrect
      ) === true
    }

    if (type === 'ordering') {
      const correctOrder = currentQuestion.correctOrder || []
      return correctOrder.length === orderedItems.length &&
        correctOrder.every((item, index) => item === orderedItems[index])
    }

    const correct = [...(currentQuestion.correctAnswers || [])].sort((a, b) => a - b)
    const selected = [...selectedOptions].sort((a, b) => a - b)
    return correct.length === selected.length &&
      correct.every((value, index) => value === selected[index])
  })()

  // 出題日時の記録
  const recordQuestionAsked = async (question) => {
    if (!question || !onQuestionAsked) return

    try {
      await onQuestionAsked(question)
    } catch (error) {
      console.error(
        '出題日時の保存に失敗:',
        error
      )
    }
  }

  // 学習開始
  const startStudy = async () => {
    const selected = weakOnly
      ? [...availableQuestions]
          .sort((a, b) => {
            const progressA = getProgress(a, questionProgress)
            const progressB = getProgress(b, questionProgress)
            if (Boolean(progressA.manual_review) !== Boolean(progressB.manual_review)) {
              return progressA.manual_review ? -1 : 1
            }
            return Number(progressB.weakness_score || 0) - Number(progressA.weakness_score || 0)
          })
          .slice(0, questionCount)
      : createPrioritizedQuestions(
          availableQuestions,
          questionProgress,
          questionCount
        )

    if (selected.length === 0) {
      alert('この条件に合う問題がありません。')
      return
    }

    // 選択問題は出題セッションごとに選択肢をシャッフルする。
    // 正解番号も同時に変換するため、採点結果は元の正解と一致する。
    // studyQuestionsに保存されるので、再描画・途中再開時には順番を維持する。
    const questionsForSession = selected.map(
      (question) => shuffleQuestionOptions(question)
    )

    setStudyQuestions(questionsForSession)
    setCurrentIndex(0)
    setAnswersByQuestion({})
    setCorrectCount(0)
    setFinished(false)

    // 最初の問題の出題日時を記録
    await recordQuestionAsked(selected[0])
  }

  // 現在の問題を復習リストに追加・解除
  const currentQuestionId = String(
    currentQuestion?.cloudId || currentQuestion?.id || ''
  )
  const currentProgress = getProgress(
    currentQuestion,
    questionProgress
  )
  const isManualReview = Boolean(currentProgress.manual_review)

  const handleToggleCurrentManualReview = async (checked) => {
    if (
      manualReviewSaving ||
      !currentQuestionId ||
      !onToggleManualReview
    ) {
      return
    }

    setManualReviewSaving(true)

    try {
      const result = await onToggleManualReview(
        currentQuestionId,
        checked
      )

      if (result === false) {
        alert('復習チェックを保存できませんでした。')
      }
    } catch (error) {
      console.error('復習チェックの更新に失敗:', error)
      alert('復習チェックを保存できませんでした。')
    } finally {
      setManualReviewSaving(false)
    }
  }

  // 記述回答を保存
  const handleAnswerChange = (value) => {
    setAnswersByQuestion((prev) => ({
      ...prev,
      [currentIndex]: {
        ...(prev[currentIndex] || EMPTY_ANSWER),
        userAnswer: value,
      },
    }))
  }

  const handleAnswerPartChange = (partIndex, value) => {
    setAnswersByQuestion((prev) => {
      const current = prev[currentIndex] || EMPTY_ANSWER
      const parts = Array.isArray(current.userAnswerParts) ? [...current.userAnswerParts] : []
      parts[partIndex] = value
      return { ...prev, [currentIndex]: { ...current, userAnswerParts: parts } }
    })
  }

  const insertPhysicsSymbol = (symbol) => {
    const isMultipart = Array.isArray(currentQuestion?.answerParts) && currentQuestion.answerParts.length > 1
    const currentValue = isMultipart
      ? (userAnswerParts[activeAnswerPartIndex] || '')
      : (userAnswer || '')
    const input = activeAnswerInputRef.current
    const selectionStart = typeof input?.selectionStart === 'number'
      ? input.selectionStart
      : currentValue.length
    const selectionEnd = typeof input?.selectionEnd === 'number'
      ? input.selectionEnd
      : selectionStart

    const before = currentValue.slice(0, selectionStart)
    const after = currentValue.slice(selectionEnd)
    let insertedText = symbol
    let nextCaret = selectionStart + symbol.length

    // 分数キーは「□/□」という文字を追加せず、
    // 入力済みの式を分子にして分母の位置へカーソルを移動する。
    if (symbol === '□/□') {
      insertedText = `(${before})/()`
      nextCaret = insertedText.length - 1
    }

    // 分数ショートカットでは、入力済みの式全体を分子として包む。
    // before を先に連結すると同じ式が二重に挿入されるため、専用の値を使う。
    const nextValue = symbol === '□/□'
      ? insertedText
      : before + insertedText + after
    pendingAnswerCaretRef.current = nextCaret

    if (isMultipart) {
      handleAnswerPartChange(activeAnswerPartIndex, nextValue)
    } else {
      handleAnswerChange(nextValue)
    }
  }

  useLayoutEffect(() => {
    const caret = pendingAnswerCaretRef.current
    const input = activeAnswerInputRef.current
    if (caret === null || !input) return

    input.focus()
    input.setSelectionRange(caret, caret)
    pendingAnswerCaretRef.current = null
  }, [userAnswer, userAnswerParts])

  // 答え合わせ
  const handleCheck = async (forceBlank = false) => {
    if (checked || saving || !currentQuestion) return

    if (!userId) {
      alert('ログイン情報を確認できませんでした。')
      return
    }

    setSaving(true)

    try {
      const checkedUserAnswer = forceBlank ? '' : userAnswer
      const checkedUserAnswerParts = forceBlank ? [] : userAnswerParts
      const checkedSelectedOptions = forceBlank ? [] : selectedOptions
      const checkedOrderedItems = forceBlank ? [] : orderedItems
      let finalIsCorrect = forceBlank ? false : isCorrect
      let finalExplanationGrade = forceBlank
        ? null
        : (currentAnswer.geminiExplanationGrade || explanationGrade)
      let geminiDiagnostic = null

      // 説明問題は毎回、記述問題はローカル判定で不正解だった場合に限り、
      // Gemini / Cloudflare AIで意味・本質を再評価する。完全一致しない正しい表現も認める。
      if (
        !forceBlank &&
        (type === 'explain' || (type === 'written' && !isCorrect && (userAnswer.trim() || userAnswerParts.some((part) => String(part || '').trim()))))
      ) {
        geminiDiagnostic = {
          questionType: String(currentQuestion?.type ?? 'undefined'),
          isExplanation: true,
          branchEntered: true,
          invocationStarted: true,
          invocationCompleted: false,
          resultValid: false,
          outcome: 'invoking',
          recordedAt: new Date().toISOString(),
          invocationStartedAt: new Date().toISOString(),
        }

        console.info('[StudyAI診断] StudyModeから交互AI説明問題採点を開始')

        try {
          const { data: reviewResult, error: reviewError } =
            await supabase.functions.invoke(
              'studyai-gemini-assistant',
              {
                body: {
                  mode: type === 'written' ? 'written_grade' : 'explanation_grade',
                  question: String(currentQuestion.question || '').slice(0, 1800),
                  referenceAnswer: Array.isArray(currentQuestion.answerParts) && currentQuestion.answerParts.length > 1
                    ? JSON.stringify(currentQuestion.answerParts)
                    : String(currentQuestion.answer || '').slice(0, 1800),
                  explanation: String(currentQuestion.explanation || '').slice(0, 1800),
                  requiredKeywords: Array.isArray(currentQuestion.requiredKeywords)
                    ? currentQuestion.requiredKeywords
                    : (explanationGrade?.missingKeywords || []),
                  userAnswer: Array.isArray(currentQuestion.answerParts) && currentQuestion.answerParts.length > 1
                    ? JSON.stringify(userAnswerParts)
                    : String(userAnswer || '').trim().slice(0, 3000),
                },
              }
            )

          geminiDiagnostic = {
            ...geminiDiagnostic,
            invocationCompleted: true,
            invocationCompletedAt: new Date().toISOString(),
            responseSuccess: reviewResult?.success === true,
            responseHasBooleanGrade: typeof reviewResult?.isCorrect === 'boolean',
          }

          if (reviewError) throw reviewError

          if (
            reviewResult?.success === true &&
            typeof reviewResult.isCorrect === 'boolean'
          ) {
            finalIsCorrect = reviewResult.isCorrect
            finalExplanationGrade = {
              ...(explanationGrade || {}),
              isCorrect: reviewResult.isCorrect,
              aiReviewed: true,
              reviewedBy: reviewResult.reviewedBy || 'unknown',
              preferredProvider: reviewResult.preferredProvider || 'unknown',
              reason: reviewResult.reason || explanationGrade?.reason || '',
              missingKeywords: Array.isArray(reviewResult.missingKeywords)
                ? reviewResult.missingKeywords
                : (explanationGrade?.missingKeywords || []),
              understoodPoints: reviewResult.understoodPoints || '',
              feedback: reviewResult.feedback || '',
              aiExplanation: reviewResult.explanation || '',
              improvedAnswer: reviewResult.improvedAnswer || '',
              confidence: reviewResult.confidence || '',
            }

            geminiDiagnostic = {
              ...geminiDiagnostic,
              resultValid: true,
              outcome: 'ai_success',
              provider: reviewResult.reviewedBy || 'unknown',
            }

            console.info('[StudyAI診断] StudyModeのAI採点に成功', {
              isCorrect: reviewResult.isCorrect,
              confidence: reviewResult.confidence || null,
            })
          } else {
            throw new Error('AIから有効な採点結果が返されませんでした。')
          }
        } catch (reviewError) {
          finalIsCorrect = explanationGrade?.isCorrect === true
          finalExplanationGrade = {
            ...(explanationGrade || {}),
            aiReviewed: false,
            aiError: String(reviewError?.message || reviewError || 'Unknown error').slice(0, 240),
          }

          geminiDiagnostic = {
            ...geminiDiagnostic,
            outcome: 'ai_fallback',
            errorName: String(reviewError?.name || 'Error').slice(0, 80),
            errorMessage: String(reviewError?.message || reviewError || 'Unknown error').slice(0, 240),
            errorStatus: reviewError?.status || null,
          }

          console.error('StudyModeのAI採点に失敗。ローカル判定へ戻します:', {
            message: reviewError?.message || String(reviewError),
            status: reviewError?.status || null,
          })
        }
      }

      // 学習記録がまだ保存されていない場合のみ登録
      if (forceBlank || !currentAnswer.recordSaved) {
        const { error } = await supabase
          .from('study_records')
          .insert({
            user_id: userId,
            question_id: currentQuestion.cloudId || null,
            is_correct: finalIsCorrect,
            // 説明問題はAI呼び出し診断も含めて回答時点の状態を保存する。
            question_snapshot: type === 'explain'
              ? {
                  ...currentQuestion,
                  _studyAiGeminiDiagnostics: geminiDiagnostic,
                }
              : currentQuestion,
          })

        if (error) {
          console.error(
            '学習記録の保存に失敗:',
            error.message
          )

          alert(
            '学習記録を保存できませんでした: ' +
            error.message
          )

          return
        }
      }

      // 学習記録とAI採点結果を保存済み状態にする。
      // 進捗保存に失敗して再試行しても、AI採点や記録登録を重複させない。
      setAnswersByQuestion((prev) => ({
        ...prev,
        [currentIndex]: {
          ...(prev[currentIndex] || EMPTY_ANSWER),
          ...(forceBlank ? { userAnswer: '', userAnswerParts: [], selectedOptions: [], orderedItems: [] } : {}),
          recordSaved: true,
          geminiExplanationGrade: finalExplanationGrade,
        },
      }))

      // App.jsx側に正誤結果を通知
      if (onAnswerSaved) {
        const result = await onAnswerSaved(
          currentQuestion,
          finalIsCorrect
        )

        // falseが返った場合は進捗保存失敗として扱う
        if (result === false) {
          alert(
            '学習記録は保存されましたが、学習進捗の保存に失敗しました。もう一度答え合わせを押して再試行してください。'
          )
          return
        }
      }

      // 直近で答え合わせした問題と回答をAIチャットへ共有する。
      if (onLastAnsweredQuestionChange) {
        onLastAnsweredQuestionChange({
          id: String(currentQuestion.cloudId || currentQuestion.id || ''),
          question: String(currentQuestion.question || ''),
          category: String(currentQuestion.category || '未分類'),
          chapter: String(currentQuestion.chapter || ''),
          type: String(currentQuestion.type || 'written'),
          difficulty: String(currentQuestion.difficulty || 'normal'),
          options: Array.isArray(currentQuestion.options) ? currentQuestion.options : [],
          answer: String(currentQuestion.answer || ''),
          explanation: String(currentQuestion.explanation || ''),
          userAnswer: checkedUserAnswer,
          selectedAnswers: Array.isArray(checkedSelectedOptions)
            ? checkedSelectedOptions.map((index) => currentQuestion.options?.[index] ?? String(index + 1))
            : [],
          orderedAnswer: Array.isArray(checkedOrderedItems) ? checkedOrderedItems : [],
          isCorrect: finalIsCorrect === true,
          answeredAt: new Date().toISOString(),
        })
      }

      // 回答済みにする
      setAnswersByQuestion((prev) => ({
        ...prev,
        [currentIndex]: {
          ...(prev[currentIndex] || EMPTY_ANSWER),
          ...(forceBlank ? { userAnswer: '', userAnswerParts: [], selectedOptions: [], orderedItems: [] } : {}),
          checked: true,
          recordSaved: true,
          geminiExplanationGrade: finalExplanationGrade,
          isCorrect: finalIsCorrect,
        },
      }))

      if (finalIsCorrect) {
        playSuccessSound()
        setCorrectCount((prev) => prev + 1)
      }
    } catch (error) {
      console.error('答え合わせエラー:', error)

      alert(
        'エラーが発生しました: ' +
        (error?.message || '原因不明')
      )
    } finally {
      setSaving(false)
    }
  }

  // 問題移動
  const changeQuestion = async (index) => {
    if (
      index < 0 ||
      index >= studyQuestions.length
    ) {
      return
    }

    setCurrentIndex(index)

    const nextQuestion = studyQuestions[index]

    if (nextQuestion) {
      await recordQuestionAsked(nextQuestion)
    }
  }

  const nextQuestion = () => {
    if (currentIndex + 1 >= studyQuestions.length) {
      setFinished(true)
      return
    }

    changeQuestion(currentIndex + 1)
  }

  const previousQuestion = () => {
    if (currentIndex > 0) {
      changeQuestion(currentIndex - 1)
    }
  }

  // 選択肢の切り替え
  const toggleOption = (index) => {
    if (checked) return

    let newOptions

    if (type === 'single') {
      newOptions = [index]
    } else {
      newOptions = selectedOptions.includes(index)
        ? selectedOptions.filter(
            (item) => item !== index
          )
        : [...selectedOptions, index]
    }

    setAnswersByQuestion((prev) => ({
      ...prev,
      [currentIndex]: {
        ...(prev[currentIndex] || EMPTY_ANSWER),
        selectedOptions: newOptions,
      },
    }))
  }

  // 並べ替え問題：語群から解答欄へ追加
  const addOrderingItem = (item, targetIndex = orderedItems.length) => {
    if (checked || orderedItems.includes(item)) return
    const nextItems = [...orderedItems]
    nextItems.splice(Math.max(0, Math.min(targetIndex, nextItems.length)), 0, item)
    setAnswersByQuestion((prev) => ({
      ...prev,
      [currentIndex]: { ...(prev[currentIndex] || EMPTY_ANSWER), orderedItems: nextItems },
    }))
  }

  // 並べ替え問題：解答欄内の項目を移動
  const moveOrderingItem = (fromIndex, toIndex) => {
    if (checked || fromIndex < 0 || toIndex < 0 ||
      fromIndex >= orderedItems.length || toIndex >= orderedItems.length ||
      fromIndex === toIndex) return
    const nextItems = [...orderedItems]
    const [movedItem] = nextItems.splice(fromIndex, 1)
    nextItems.splice(toIndex, 0, movedItem)
    setAnswersByQuestion((prev) => ({
      ...prev,
      [currentIndex]: { ...(prev[currentIndex] || EMPTY_ANSWER), orderedItems: nextItems },
    }))
  }

  const removeOrderingItem = (item) => {
    if (checked) return
    setAnswersByQuestion((prev) => ({
      ...prev,
      [currentIndex]: {
        ...(prev[currentIndex] || EMPTY_ANSWER),
        orderedItems: orderedItems.filter((value) => value !== item),
      },
    }))
  }

  // 学習セッションを終了して設定に戻る
  const returnToSettings = () => {
    setStudyQuestions([])
    setCurrentIndex(0)
    setAnswersByQuestion({})
    setFinished(false)
    setCorrectCount(0)
  }

  // 問題がない場合
  if (questions.length === 0) {
    return (
      <main className="study-page">
        <button
          className="study-back"
          onClick={onBack}
        >
          ← 戻る
        </button>

        <div className="study-empty">
          <h2>まだ問題がないよ！📚</h2>
          <p>まずは問題を登録してみよう。</p>
        </div>
      </main>
    )
  }

  // 学習設定画面
  if (studyQuestions.length === 0) {
    return (
      <main className="study-page">
        <header className="study-header">
          <button
            className="study-back"
            onClick={onBack}
          >
            ← 戻る
          </button>

          <span>{weakOnly ? "🎯 Weak Practice" : "🌱 Study Mode"}</span>
        </header>

        <section className="study-card">
          <p className="study-label">
            STUDY SETTINGS
          </p>

          <h2>{weakOnly ? '苦手問題を復習しよう！' : '今日の暗記メニュー'}</h2>
          <p>自分に合った学習内容を選ぼう！</p>

          {/* 出題数 */}
          <div className="study-input-area">
            <p>📚 何問解く？</p>

            <div className="study-options">
              {QUESTION_COUNTS.map((count) => (
                <button
                  key={count}
                  type="button"
                  className={
                    questionCount === count
                      ? 'study-option selected'
                      : 'study-option'
                  }
                  onClick={() => setQuestionCount(count)}
                >
                  {count}問
                </button>
              ))}
            </div>
          </div>

          {/* カテゴリー */}
          <div className="study-input-area">
            <p>🏷️ 問題カテゴリー</p>

            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value)
                setChapter('すべて')
              }}
            >
              <option value="すべて">
                すべてのカテゴリー
              </option>

              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          {/* 章・単元 */}
          <div className="study-input-area">
            <p>📖 章・単元</p>

            <select
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
            >
              <option value="すべて">
                すべての章・単元
              </option>

              {chapters.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            {chapters.length === 0 && (
              <small>
                ※章・単元が登録された問題はまだありません。
              </small>
            )}
          </div>

          {/* 問題形式 */}
          <div className="study-input-area">
            <p>✏️ 問題の種類</p>

            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              <option value="all">すべて</option>
              <option value="written">記述式</option>
              <option value="explain">説明せよ問題</option>
              <option value="choice">選択式</option>
              <option value="ordering">並べ替え問題</option>
            </select>
          </div>

          {/* 難易度 */}
          <div className="study-input-area">
            <p>🎯 問題の難易度</p>

            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
            >
              <option value="all">
                すべての難易度
              </option>

              <option value="easy">
                🟢 簡単な問題
              </option>

              <option value="normal">
                🟡 普通の問題
              </option>

              <option value="hard">
                🔴 難しい問題
              </option>
            </select>
          </div>

          {/* 出題可能数 */}
          <div className="study-available-count">
            <p>
              この条件で解ける問題：
              <strong>
                {availableQuestions.length}問
              </strong>
            </p>
          </div>

          {availableQuestions.length > 0 &&
            availableQuestions.length < questionCount && (
              <p className="study-help">
                ※問題数が足りないため、
                {availableQuestions.length}問出題します。
              </p>
            )}

          {availableQuestions.length === 0 && (
            <p className="study-help">
              ※この条件に合う問題はまだ登録されていないよ。
              習得済みの問題しかない場合は、復習チェックを付けると再出題できます。
            </p>
          )}

          <button
            className="show-answer-button"
            onClick={startStudy}
            disabled={availableQuestions.length === 0}
          >
            学習スタート！ 🚀
          </button>
        </section>
      </main>
    )
  }

  // 結果画面
  if (finished) {
    const total = studyQuestions.length
    const resultItems = studyQuestions.map((question, index) => {
      const answer = answersByQuestion[index] || EMPTY_ANSWER
      const progress = getProgress(question, questionProgress)
      return {
        key: getQuestionKey(question) || `question-${index}`,
        index,
        question,
        checked: Boolean(answer.checked),
        isCorrect: answer.checked
          ? getAnswerCorrectness(question, answer)
          : false,
        progress,
      }
    })

    const answeredItems = resultItems.filter((item) => item.checked)
    const correctItems = answeredItems.filter((item) => item.isCorrect)
    const incorrectItems = answeredItems.filter((item) => !item.isCorrect)
    const unansweredItems = resultItems.filter((item) => !item.checked)
    const percentage = answeredItems.length > 0
      ? Math.round((correctItems.length / answeredItems.length) * 100)
      : 0

    // 出題順に隣接する2問以上の正解・不正解を連続記録として分類する。
    const correctStreakKeys = new Set()
    const incorrectStreakKeys = new Set()
    let streakIndex = 0

    while (streakIndex < resultItems.length) {
      const current = resultItems[streakIndex]
      if (!current.checked) {
        streakIndex += 1
        continue
      }

      const outcome = current.isCorrect
      let streakEnd = streakIndex + 1
      while (
        streakEnd < resultItems.length &&
        resultItems[streakEnd].checked &&
        resultItems[streakEnd].isCorrect === outcome
      ) {
        streakEnd += 1
      }

      if (streakEnd - streakIndex >= 2) {
        for (let index = streakIndex; index < streakEnd; index += 1) {
          if (outcome) {
            correctStreakKeys.add(resultItems[index].key)
          } else {
            incorrectStreakKeys.add(resultItems[index].key)
          }
        }
      }

      streakIndex = streakEnd
    }

    const correctStreakItems = resultItems.filter((item) =>
      correctStreakKeys.has(item.key)
    )
    const incorrectStreakItems = resultItems.filter((item) =>
      incorrectStreakKeys.has(item.key)
    )
    const streakOtherCount = Math.max(
      0,
      answeredItems.length - correctStreakItems.length - incorrectStreakItems.length
    )

    const focusWeaknessItems = resultItems.filter((item) =>
      item.progress.manual_review ||
      Number(item.progress.weakness_score || 0) >= 3
    )
    const reviewWeaknessItems = resultItems.filter((item) =>
      !item.progress.manual_review &&
      Number(item.progress.weakness_score || 0) > 0 &&
      Number(item.progress.weakness_score || 0) < 3
    )
    const noWeaknessItems = resultItems.filter((item) =>
      !item.progress.manual_review &&
      Number(item.progress.weakness_score || 0) === 0
    )

    const overallSegments = [
      { label: '正解', value: correctItems.length, color: '#32a96b' },
      { label: '不正解', value: incorrectItems.length, color: '#ed7777' },
      { label: '未回答', value: unansweredItems.length, color: '#cbd5d0' },
    ]
    const streakSegments = [
      { label: '連続正解', value: correctStreakItems.length, color: '#32a96b' },
      { label: '2問以上連続不正解', value: incorrectStreakItems.length, color: '#ed7777' },
      { label: 'その他', value: streakOtherCount, color: '#a7b5ac' },
    ]
    const weaknessSegments = [
      { label: '重点復習', value: focusWeaknessItems.length, color: '#e69a48' },
      { label: '復習中', value: reviewWeaknessItems.length, color: '#e8c85a' },
      { label: '苦手なし', value: noWeaknessItems.length, color: '#32a96b' },
    ]

    return (
      <main className="study-page study-result-page">
        <header className="study-header">
          <button
            className="study-back"
            onClick={onBack}
          >
            ← ホームへ
          </button>
          <span>🎉 STUDY RESULT</span>
        </header>

        <section className="study-card study-final-card">
          <div className="study-result-hero">
            <p className="study-label">SESSION COMPLETE</p>
            <h2>お疲れさま！</h2>
            <div className="study-score-summary">
              <strong>{correctItems.length}<small> / {total} 問</small></strong>
              <span>正答率 {percentage}%</span>
            </div>
            <p className="study-result-subline">
              {answeredItems.length}問回答・{incorrectItems.length}問不正解・{unansweredItems.length}問未回答
            </p>
          </div>

          <div className="study-result-chart-grid">
            <StudyDonutChart
              title="今回の正答状況"
              description="正解・不正解・未回答の割合"
              segments={overallSegments}
              total={total}
              centerLabel="出題数"
            />
            <StudyDonutChart
              title="連続正解・不正解"
              description="出題順で2問以上続いた回答"
              segments={streakSegments}
              total={answeredItems.length}
              centerLabel="回答数"
            />
            <StudyDonutChart
              title="苦手度の内訳"
              description="保存されている苦手スコアを集計"
              segments={weaknessSegments}
              total={total}
              centerLabel="出題数"
            />
          </div>

          <div className="study-result-insights">
            <StudyResultQuestionList
              title="🔥 連続正解できた問題"
              items={correctStreakItems}
              emptyText="今回は2問以上の連続正解はありません。次は記録更新を目指そう！"
              tone="success"
            />
            <StudyResultQuestionList
              title="🧩 2問以上連続で不正解だった問題"
              items={incorrectStreakItems}
              emptyText="連続不正解はありません。いい調子！"
              tone="warning"
            />
            <StudyResultQuestionList
              title="🎯 重点的に復習したい問題"
              items={focusWeaknessItems}
              emptyText="重点復習に該当する問題はありません。"
              tone="focus"
            />
            <StudyResultQuestionList
              title="📘 復習中の問題"
              items={reviewWeaknessItems}
              emptyText="復習中の問題はありません。"
              tone="review"
            />
          </div>

          <div className="study-result-actions">
            <button
              className="show-answer-button"
              onClick={returnToSettings}
            >
              もう一度学習する
            </button>
            <button
              className="study-back"
              onClick={onBack}
            >
              ホームに戻る
            </button>
          </div>
        </section>
      </main>
    )
  }

  // 問題が取得できない場合
  if (!currentQuestion) {
    return (
      <main className="study-page">
        <p>問題を読み込めませんでした。</p>

        <button
          className="study-back"
          onClick={returnToSettings}
        >
          設定に戻る
        </button>
      </main>
    )
  }

  // 問題画面
  return (
    <main className="study-page">
      <header className="study-header">
        <button
          className="study-back"
          onClick={() => setStudyQuestions([])}
        >
          ← 設定に戻る
        </button>

        <span>🌱 Study Mode</span>
      </header>

      {/* 進捗 */}
      <section className="study-progress">
        <span>
          問題 {currentIndex + 1} / {studyQuestions.length}
        </span>

        <div className="study-progress-bar">
          <div
            className="study-progress-fill"
            style={{
              width: `${
                ((currentIndex + 1) /
                  studyQuestions.length) * 100
              }%`,
            }}
          />
        </div>
      </section>

      <section className="study-card">

        {/* カテゴリー・章・難易度 */}
        <div className="study-question-info">
          <span className="study-category">
            {currentQuestion.category || '未分類'}
          </span>

          {currentQuestion.chapter && (
            <span className="study-category">
              📖 {currentQuestion.chapter}
            </span>
          )}

          <span
            className={`study-difficulty difficulty-${
              currentQuestion.difficulty || 'normal'
            }`}
          >
            {getDifficultyLabel(
              currentQuestion.difficulty || 'normal'
            )}
          </span>
        </div>

        {/* 復習リストへのチェック */}
        <div
          className="study-manual-review"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            margin: '16px 0 8px',
            padding: '12px 14px',
            borderRadius: '12px',
            background: isManualReview ? '#e8f6ed' : '#f5f8f5',
            border: isManualReview
              ? '1px solid #b8e2c5'
              : '1px solid #e3eee4',
          }}
        >
          <input
            id="study-manual-review-checkbox"
            type="checkbox"
            checked={isManualReview}
            onChange={(event) =>
              handleToggleCurrentManualReview(event.target.checked)
            }
            disabled={manualReviewSaving || !onToggleManualReview}
            style={{
              width: '20px',
              height: '20px',
              accentColor: '#269b68',
              cursor: manualReviewSaving ? 'wait' : 'pointer',
              flexShrink: 0,
            }}
          />
          <label
            htmlFor="study-manual-review-checkbox"
            style={{
              color: isManualReview ? '#21834f' : '#66766c',
              fontSize: '13px',
              fontWeight: 'bold',
              cursor: manualReviewSaving ? 'wait' : 'pointer',
            }}
          >
            {manualReviewSaving
              ? '保存中...'
              : isManualReview
                ? '⭐ 復習リストに登録済み'
                : '☆ 復習リストに追加'}
          </label>
        </div>

        <p className="study-label">
          QUESTION
        </p>

        <h2>{currentQuestion.question}</h2>

        {/* 問題画像 */}
        {currentQuestion.imageUrl && (
          <div className="study-question-image">
            <img
              src={currentQuestion.imageUrl}
              alt="問題に関連する画像"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
            />

            {currentQuestion.imageCaption && (
              <p>{currentQuestion.imageCaption}</p>
            )}
          </div>
        )}

        {/* 記述問題 */}
        {type === 'written' || type === 'explain' ? (
          <div className="study-input-area">
            <p>{type === 'explain' ? '説明を文章で入力しよう' : 'あなたの答え'}</p>
            {type === 'written' && Array.isArray(currentQuestion.answerParts) && currentQuestion.answerParts.length > 1 ? (
              <div className="study-multipart-answers">
                {currentQuestion.answerParts.map((_, index) => (
                  <label key={index} className="study-answer-part">
                    <span>解答欄 {index + 1}</span>
                    <input type="text" inputMode="text" autoCapitalize="off" spellCheck={false} value={userAnswerParts[index] || ''}
                      ref={(element) => { if (index === activeAnswerPartIndex) activeAnswerInputRef.current = element }}
                      onFocus={() => { setActiveAnswerPartIndex(index); activeAnswerInputRef.current = document.activeElement }}
                      onChange={(e) => handleAnswerPartChange(index, e.target.value)}
                      placeholder={`答え ${index + 1} を入力`} disabled={checked} />
                    {checked && !currentAnswer.geminiExplanationGrade?.aiReviewed && (
                      <small style={{ color: (userAnswerParts[index] || '').trim() && (isWrittenAnswerCorrect(userAnswerParts[index], currentQuestion.answerParts[index]) || isCalculationAnswerCorrect(userAnswerParts[index], currentQuestion.answerParts[index])) ? '#21834f' : '#c34a4a', fontWeight: 700 }}>
                        {(userAnswerParts[index] || '').trim() && (isWrittenAnswerCorrect(userAnswerParts[index], currentQuestion.answerParts[index]) || isCalculationAnswerCorrect(userAnswerParts[index], currentQuestion.answerParts[index]))
                          ? '✓ 正解'
                          : `✕ 正しい答え：${currentQuestion.answerParts[index]}`}
                      </small>
                    )}
                  </label>
                ))}
              </div>
            ) : (
              <textarea ref={activeAnswerInputRef} value={userAnswer} onChange={(e) => handleAnswerChange(e.target.value)}
                placeholder="ここに答えを入力しよう！" disabled={checked} />
            )}
            {type === 'written' && currentQuestion.category === '物理' && !checked && (
              <div className="study-physics-symbols" aria-label="物理記号入力">
                {['V₀','L₀','v₀','Q₀','Q₁','Q₂','Q₃','W','Q','Δ','α','β','η','⁰','¹','²','³','⁴','⁵','⁶','⁷','⁸','⁹','⁻¹','⁻²','×','÷','±','≈','√','π','□/□','/','°C','K','Pa','J','m/s','m/s²'].map((symbol) => (
                  <button key={symbol} type="button" onClick={() => insertPhysicsSymbol(symbol)}>{symbol}</button>
                ))}
              </div>
            )}
          </div>
        ) : type === 'ordering' ? (
          /* 語群からドラッグして順番を並べ替える問題 */
          <div className="study-input-area study-ordering-area">
            <p>語群をドラッグして、正しい順番に並べよう！</p>

            <div className="study-ordering-section">
              <h3>解答欄（上から順番に並べる）</h3>
              <div
                className="study-ordering-answer"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  const payload = event.dataTransfer.getData('text/plain')
                  if (payload.startsWith('bank:')) addOrderingItem(payload.slice(5))
                }}
              >
                {orderedItems.length === 0 && (
                  <p className="study-ordering-empty">ここに語群を移動してね</p>
                )}
                {orderedItems.map((item, index) => (
                  <div
                    key={item}
                    className="study-ordering-item"
                    draggable={!checked}
                    onDragStart={(event) => {
                      event.dataTransfer.setData('text/plain', 'answer:' + index)
                      event.dataTransfer.effectAllowed = 'move'
                    }}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault()
                      event.stopPropagation()
                      const payload = event.dataTransfer.getData('text/plain')
                      if (payload.startsWith('bank:')) {
                        addOrderingItem(payload.slice(5), index)
                      } else if (payload.startsWith('answer:')) {
                        moveOrderingItem(Number(payload.slice(7)), index)
                      }
                    }}
                  >
                    <span className="study-ordering-number">{index + 1}</span>
                    <span className="study-ordering-text">{item}</span>
                    {!checked && (
                      <div className="study-ordering-controls">
                        <button type="button" aria-label="上へ移動" disabled={index === 0}
                          onClick={() => moveOrderingItem(index, index - 1)}>↑</button>
                        <button type="button" aria-label="下へ移動" disabled={index === orderedItems.length - 1}
                          onClick={() => moveOrderingItem(index, index + 1)}>↓</button>
                        <button type="button" aria-label="語群に戻す"
                          onClick={() => removeOrderingItem(item)}>×</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="study-ordering-section">
              <h3>語群（タップまたはドラッグして追加）</h3>
              <div className="study-ordering-bank">
                {(currentQuestion.options || [])
                  .filter((item) => !orderedItems.includes(item))
                  .map((item) => (
                    <button
                      type="button"
                      key={item}
                      className="study-ordering-chip"
                      draggable={!checked}
                      onDragStart={(event) => {
                        event.dataTransfer.setData('text/plain', 'bank:' + item)
                        event.dataTransfer.effectAllowed = 'move'
                      }}
                      onClick={() => addOrderingItem(item)}
                      disabled={checked}
                    >
                      <span aria-hidden="true">⠿</span> {item}
                      <span className="study-ordering-add">＋</span>
                    </button>
                  ))}
                {(currentQuestion.options || []).every((item) => orderedItems.includes(item)) && (
                  <p className="study-ordering-complete">すべての語群を並べたよ！</p>
                )}
              </div>
            </div>
            <p className="study-ordering-hint">
              ※スマホでは語群をタップして追加し、↑↓ボタンで順番を調整できるよ。
            </p>
          </div>
        ) : (
          /* 選択問題 */
          <div className="study-input-area">
            <p>
              {type === 'single'
                ? '正しいものを1つ選んでね'
                : '正しいものをすべて選んでね'}
            </p>

            <div className="study-options">
              {(currentQuestion.options || []).map(
                (option, index) => {
                  const selected = selectedOptions.includes(index)
                  const correct = (currentQuestion.correctAnswers || []).includes(index)
                  let className = 'study-option'
                  if (selected) className += ' selected'
                  if (checked && correct) className += ' correct-option-result'
                  if (checked && selected && !correct) className += ' incorrect-option-result'

                  return (
                    <button type="button" key={index} className={className}
                      onClick={() => toggleOption(index)} disabled={checked}>
                      {type === 'single' ? '◯' : '□'} {option}
                      {checked && correct ? ' ✓' : ''}
                    </button>
                  )
                }
              )}
            </div>
          </div>
        )}

        {!checked && (
          <button
            type="button"
            className="study-dont-know-button"
            onClick={() => handleCheck(true)}
            disabled={saving}
          >
            <span aria-hidden="true">○</span>
            わからない
          </button>
        )}

        {/* 答え合わせ */}
        {!checked ? (
          <button
            className="show-answer-button"
            onClick={() => handleCheck(false)}
            disabled={
              saving ||
              (type === 'written' || type === 'explain'
                ? (Array.isArray(currentQuestion.answerParts) && currentQuestion.answerParts.length > 1 ? currentQuestion.answerParts.some((_, index) => !(userAnswerParts[index] || '').trim()) : !userAnswer.trim())
                : type === 'ordering'
                  ? orderedItems.length !== (currentQuestion.options || []).length
                  : selectedOptions.length === 0)
            }
          >
            {saving ? '記録中...' : '答え合わせ'}
          </button>
        ) : (
          <div
            className={`study-result ${
              isCorrect ? 'correct' : 'incorrect'
            }`}
          >
            <h3>
              {isCorrect ? '🎉 正解！' : 'もう少し！'}
            </h3>

            <p>正しい答え</p>

            {type === 'written' || type === 'explain' ? (
              <strong>{Array.isArray(currentQuestion.answerParts) && currentQuestion.answerParts.length > 1 ? currentQuestion.answerParts.map((part, index) => `解答${index + 1}：${part}`).join(' ／ ') : currentQuestion.answer}</strong>
            ) : type === 'ordering' ? (
              <strong>{(currentQuestion.correctOrder || []).join(' → ')}</strong>
            ) : (
              <strong>
                {(currentQuestion.correctAnswers || [])
                  .map((index) => currentQuestion.options[index])
                  .join('、')}
              </strong>
            )}

            {(type === 'explain' || displayedExplanationGrade?.aiReviewed) && displayedExplanationGrade && (
              <div className="study-explanation">
                <h4>解説</h4>

                {displayedExplanationGrade.aiReviewed && displayedExplanationGrade.reviewedBy && (
                  <small className="study-ai-review-provider">
                    採点AI：{displayedExplanationGrade.reviewedBy === 'cloudflare' ? 'Cloudflare AI' : 'Gemini'}
                  </small>
                )}

                {displayedExplanationGrade.understoodPoints && (
                  <>
                    <strong>理解できていた点</strong>
                    <p>{displayedExplanationGrade.understoodPoints}</p>
                  </>
                )}

                {displayedExplanationGrade.reason && (
                  <>
                    <strong>判定理由</strong>
                    <p>{displayedExplanationGrade.reason}</p>
                  </>
                )}

                {Array.isArray(displayedExplanationGrade.missingKeywords) &&
                  displayedExplanationGrade.missingKeywords.length > 0 && (
                    <p>
                      不足していたキーワード：
                      {displayedExplanationGrade.missingKeywords.join('、')}
                    </p>
                  )}

                {displayedExplanationGrade.aiExplanation && (
                  <>
                    <strong>詳しい解説</strong>
                    <p>{displayedExplanationGrade.aiExplanation}</p>
                  </>
                )}

                {displayedExplanationGrade.improvedAnswer && (
                  <>
                    <strong>解答例</strong>
                    <p>{displayedExplanationGrade.improvedAnswer}</p>
                  </>
                )}

                {!displayedExplanationGrade.aiReviewed &&
                  displayedExplanationGrade.aiError && (
                    <small>
                      Gemini・Cloudflare AIに接続できなかったため、従来のキーワード判定を使用しました。
                    </small>
                  )}
              </div>
            )}

            {/* 解説 */}
            {currentQuestion.explanation && (
              <div className="study-explanation">
                <h4>💡 解説</h4>
                <p>{currentQuestion.explanation}</p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 前後の問題 */}
      <div className="study-navigation">
        <button
          onClick={previousQuestion}
          disabled={currentIndex === 0}
        >
          ← 前の問題
        </button>

        <button
          onClick={nextQuestion}
          disabled={!checked}
        >
          {currentIndex === studyQuestions.length - 1
            ? '結果を見る →'
            : '次の問題 →'}
        </button>
      </div>
    </main>
  )
}

export default StudyMode
