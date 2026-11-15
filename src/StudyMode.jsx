
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import './StudyMode.css'

const QUESTION_COUNTS = [5, 10, 20, 30, 50, 100]

const EMPTY_ANSWER = {
  userAnswer: '',
  selectedOptions: [],
  checked: false,
}

function shuffle(array) {
  const result = [...array]

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }

  return result
}

function StudyMode({ questions, userId, onBack }) {
  const storageKey = `study-progress-${userId}`

  // 前回の学習状態を読み込む
  const [savedProgress] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })

  const [questionCount, setQuestionCount] = useState(
    savedProgress?.questionCount ?? 10
  )

  const [category, setCategory] = useState(
    savedProgress?.category ?? 'すべて'
  )

  const [format, setFormat] = useState(
    savedProgress?.format ?? 'all'
  )

  const [studyQuestions, setStudyQuestions] = useState(
    savedProgress?.studyQuestions ?? []
  )

  const [currentIndex, setCurrentIndex] = useState(
    savedProgress?.currentIndex ?? 0
  )

  // ★ 問題ごとに回答を保存する
  // 古い保存データにも対応
  const [answersByQuestion, setAnswersByQuestion] = useState(() => {
    if (savedProgress?.answersByQuestion) {
      return savedProgress.answersByQuestion
    }

    // 以前のバージョンの保存データを引き継ぐ
    if (savedProgress?.studyQuestions?.length > 0) {
      const oldIndex = savedProgress.currentIndex ?? 0

      return {
        [oldIndex]: {
          userAnswer: savedProgress.userAnswer ?? '',
          selectedOptions: savedProgress.selectedOptions ?? [],
          checked: savedProgress.checked ?? false,
        },
      }
    }

    return {}
  })

  const [saving, setSaving] = useState(false)

  const [finished, setFinished] = useState(
    savedProgress?.finished ?? false
  )

  const [correctCount, setCorrectCount] = useState(
    savedProgress?.correctCount ?? 0
  )

  // 現在の問題の回答を取得
  const currentAnswer =
    answersByQuestion[currentIndex] || EMPTY_ANSWER

  const userAnswer = currentAnswer.userAnswer
  const selectedOptions = currentAnswer.selectedOptions
  const checked = currentAnswer.checked

  // 学習状態を自動保存
  useEffect(() => {
    if (!userId) return

    const progress = {
      questionCount,
      category,
      format,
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
      console.error('学習状態の保存に失敗:', error)
    }
  }, [
    storageKey,
    userId,
    questionCount,
    category,
    format,
    studyQuestions,
    currentIndex,
    answersByQuestion,
    finished,
    correctCount,
  ])

  const categories = [
    ...new Set(questions.map((q) => q.category || '未分類')),
  ]

  const availableQuestions = questions.filter((q) => {
    const questionCategory = q.category || '未分類'
    const questionType = q.type || 'written'

    const categoryMatch =
      category === 'すべて' || questionCategory === category

    const formatMatch =
      format === 'all' ||
      (format === 'written' && questionType === 'written') ||
      (format === 'choice' && questionType !== 'written')

    return categoryMatch && formatMatch
  })

  const currentQuestion = studyQuestions[currentIndex]
  const type = currentQuestion?.type || 'written'

  // 正誤判定
  const isCorrect = (() => {
    if (!currentQuestion) return false

    if (type === 'written') {
      return (
        userAnswer.trim().replace(/\s/g, '') ===
        (currentQuestion.answer || '').trim().replace(/\s/g, '')
      )
    }

    const correct = [
      ...(currentQuestion.correctAnswers || []),
    ].sort((a, b) => a - b)

    const selected = [...selectedOptions].sort((a, b) => a - b)

    return (
      correct.length === selected.length &&
      correct.every((value, index) => value === selected[index])
    )
  })()

  // 学習開始
  const startStudy = () => {
    const selected = shuffle(availableQuestions).slice(
      0,
      questionCount
    )

    if (selected.length === 0) {
      alert('この条件に合う問題がありません。')
      return
    }

    setStudyQuestions(selected)
    setCurrentIndex(0)

    // 新しい学習セットなので回答を初期化
    setAnswersByQuestion({})

    setCorrectCount(0)
    setFinished(false)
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

  // 答え合わせ
  const handleCheck = async () => {
    if (checked || saving) return

    if (!userId) {
      alert('ログイン情報を確認できませんでした。')
      return
    }

    setSaving(true)

    const { error } = await supabase
      .from('study_records')
      .insert({
        user_id: userId,
        question_id: currentQuestion.cloudId || null,
        is_correct: isCorrect,
      })

    setSaving(false)

    if (error) {
      console.error('学習記録の保存に失敗:', error.message)
      alert('学習記録を保存できませんでした: ' + error.message)
      return
    }

    // ★ 現在の問題だけに正誤判定を保存
    setAnswersByQuestion((prev) => ({
      ...prev,
      [currentIndex]: {
        ...(prev[currentIndex] || EMPTY_ANSWER),
        checked: true,
      },
    }))

    if (isCorrect) {
      setCorrectCount((prev) => prev + 1)
    }
  }

  // 問題移動
  // ★ 回答をリセットしない！
  const changeQuestion = (index) => {
    setCurrentIndex(index)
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
        ? selectedOptions.filter((item) => item !== index)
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

  // 問題がない場合
  if (questions.length === 0) {
    return (
      <main className="study-page">
        <button className="study-back" onClick={onBack}>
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
          <button className="study-back" onClick={onBack}>
            ← 戻る
          </button>
          <span>🌱 Study Mode</span>
        </header>

        <section className="study-card">
          <p className="study-label">STUDY SETTINGS</p>
          <h2>今日の暗記メニュー</h2>
          <p>自分に合った学習内容を選ぼう！</p>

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

          <div className="study-input-area">
            <p>🏷️ 問題カテゴリー</p>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="すべて">すべてのカテゴリー</option>

              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="study-input-area">
            <p>✏️ 問題の種類</p>

            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              <option value="all">すべて</option>
              <option value="written">記述式</option>
              <option value="choice">選択式</option>
            </select>
          </div>

          <p>
            この条件で解ける問題：
            <strong>{availableQuestions.length}問</strong>
          </p>

          {availableQuestions.length > 0 &&
            availableQuestions.length < questionCount && (
              <p>
                ※問題数が足りないため、
                {availableQuestions.length}問出題します。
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
    const percentage = Math.round((correctCount / total) * 100)

    return (
      <main className="study-page">
        <header className="study-header">
          <button className="study-back" onClick={onBack}>
            ← ホームへ
          </button>

          <span>🎉 STUDY RESULT</span>
        </header>

        <section className="study-card">
          <p className="study-label">RESULT</p>
          <h2>お疲れさま！</h2>

          <div className="study-result correct">
            <h3>今回の学習結果</h3>

            <strong>
              {correctCount} / {total} 問正解
            </strong>

            <p>正答率：{percentage}%</p>
          </div>

          <button
            className="show-answer-button"
            onClick={() => {
              setStudyQuestions([])
              setFinished(false)
            }}
          >
            もう一度学習する
          </button>

          <button className="study-back" onClick={onBack}>
            ホームに戻る
          </button>
        </section>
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

      <section className="study-progress">
        <span>
          問題 {currentIndex + 1} / {studyQuestions.length}
        </span>

        <div className="study-progress-bar">
          <div
            className="study-progress-fill"
            style={{
              width: `${
                ((currentIndex + 1) / studyQuestions.length) * 100
              }%`,
            }}
          />
        </div>
      </section>

      <section className="study-card">
        <span className="study-category">
          {currentQuestion.category || '未分類'}
        </span>

        <p className="study-label">QUESTION</p>

        <h2>{currentQuestion.question}</h2>

        {type === 'written' ? (
          <div className="study-input-area">
            <p>あなたの答え</p>

            <textarea
              value={userAnswer}
              onChange={(e) => handleAnswerChange(e.target.value)}
              placeholder="ここに答えを入力しよう！"
              disabled={checked}
            />
          </div>
        ) : (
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

                  const correct = (
                    currentQuestion.correctAnswers || []
                  ).includes(index)

                  let className = 'study-option'

                  if (selected) className += ' selected'

                  if (checked && correct) {
                    className += ' correct-option-result'
                  }

                  if (checked && selected && !correct) {
                    className += ' incorrect-option-result'
                  }

                  return (
                    <button
                      type="button"
                      key={index}
                      className={className}
                      onClick={() => toggleOption(index)}
                      disabled={checked}
                    >
                      {type === 'single' ? '◯' : '□'} {option}

                      {checked && correct ? ' ✓' : ''}
                    </button>
                  )
                }
              )}
            </div>
          </div>
        )}

        {!checked ? (
          <button
            className="show-answer-button"
            onClick={handleCheck}
            disabled={
              saving ||
              (type === 'written'
                ? !userAnswer.trim()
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
            <h3>{isCorrect ? '🎉 正解！' : 'もう少し！'}</h3>

            <p>正しい答え</p>

            {type === 'written' ? (
              <strong>{currentQuestion.answer}</strong>
            ) : (
              <strong>
                {(currentQuestion.correctAnswers || [])
                  .map((index) => currentQuestion.options[index])
                  .join('、')}
              </strong>
            )}
          </div>
        )}
      </section>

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
