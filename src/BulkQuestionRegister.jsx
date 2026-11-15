
import { useState } from 'react'
import './BulkQuestionRegister.css'

const categories = [
  '現代の国語',
  '言語文化',
  '数1',
  '数A',
  '生物',
  '物理',
  '地理',
  '歴史',
  '情報',
]

const emptyForm = {
  question: '',
  type: 'written',
  difficulty: 'normal',
  answer: '',
  options: ['', '', '', ''],
  correctAnswers: [],
  explanation: '',
}

function BulkQuestionRegister({ onSave, onBack }) {
  const [category, setCategory] = useState('')
  const [form, setForm] = useState({ ...emptyForm })
  const [questions, setQuestions] = useState([])
  const [editingIndex, setEditingIndex] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const updateForm = (key, value) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }))
    setError('')
  }

  const updateOption = (index, value) => {
    setForm((prev) => ({
      ...prev,
      options: prev.options.map((item, i) =>
        i === index ? value : item
      ),
    }))
    setError('')
  }

  const toggleCorrectAnswer = (index) => {
    setForm((prev) => {
      const exists = prev.correctAnswers.includes(index)

      let nextAnswers = exists
        ? prev.correctAnswers.filter((item) => item !== index)
        : prev.type === 'single'
          ? [index]
          : [...prev.correctAnswers, index]

      return {
        ...prev,
        correctAnswers: nextAnswers,
      }
    })

    setError('')
  }

  // ===================================
  // 難易度の表示
  // ===================================
  const getDifficultyLabel = (difficulty) => {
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

  // ===================================
  // 入力内容をチェックして問題データを作る
  // ===================================
  const createQuestion = () => {
    if (!category) {
      setError('カテゴリーを選んでね！')
      return null
    }

    if (!form.question.trim()) {
      setError('問題文を入力してね！')
      return null
    }

    if (!['easy', 'normal', 'hard'].includes(form.difficulty)) {
      setError('難易度を選んでね！')
      return null
    }

    if (form.type === 'written' && !form.answer.trim()) {
      setError('答えを入力してね！')
      return null
    }

    if (form.type !== 'written') {
      if (form.options.some((option) => !option.trim())) {
        setError('4つの選択肢をすべて入力してね！')
        return null
      }

      if (form.correctAnswers.length === 0) {
        setError('正解の選択肢を選んでね！')
        return null
      }

      if (
        form.type === 'single' &&
        form.correctAnswers.length !== 1
      ) {
        setError('正解は1つだけ選んでね！')
        return null
      }
    }

    return {
      id: Date.now() + Math.random(),
      question: form.question.trim(),
      category,
      type: form.type,
      difficulty: form.difficulty,
      answer: form.type === 'written'
        ? form.answer.trim()
        : form.options[form.correctAnswers[0]].trim(),
      options: form.type === 'written'
        ? []
        : form.options.map((option) => option.trim()),
      correctAnswers: form.type === 'written'
        ? []
        : [...form.correctAnswers],
      explanation: form.explanation.trim(),
    }
  }

  // ===================================
  // 問題を一時リストに追加、または編集内容を更新
  // ===================================
  const addQuestion = (e) => {
    e.preventDefault()
    setError('')

    const newQuestion = createQuestion()

    if (!newQuestion) return

    if (editingIndex !== null) {
      setQuestions((prev) =>
        prev.map((item, index) =>
          index === editingIndex
            ? {
                ...newQuestion,
                id: item.id,
              }
            : item
        )
      )

      setEditingIndex(null)
    } else {
      setQuestions((prev) => [
        ...prev,
        newQuestion,
      ])
    }

    setForm({ ...emptyForm })
  }

  // ===================================
  // 作成済み問題を編集
  // ===================================
  const editQuestion = (index) => {
    const item = questions[index]

    setCategory(item.category || '')

    setForm({
      question: item.question || '',
      type: item.type || 'written',
      difficulty: item.difficulty || 'normal',
      answer: item.type === 'written'
        ? item.answer || ''
        : '',
      options: item.type === 'written'
        ? ['', '', '', '']
        : [...(item.options || ['', '', '', ''])],
      correctAnswers: [...(item.correctAnswers || [])],
      explanation: item.explanation || '',
    })

    setEditingIndex(index)
    setError('')

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  // ===================================
  // 編集をキャンセル
  // ===================================
  const cancelEdit = () => {
    setEditingIndex(null)
    setForm({ ...emptyForm })
    setCategory('')
    setError('')
  }

  // ===================================
  // 問題を削除
  // ===================================
  const deleteQuestion = (index) => {
    if (!window.confirm('この問題を削除する？')) return

    setQuestions((prev) =>
      prev.filter((_, i) => i !== index)
    )

    if (editingIndex === index) {
      cancelEdit()
    } else if (
      editingIndex !== null &&
      editingIndex > index
    ) {
      setEditingIndex((prev) => prev - 1)
    }
  }

  // ===================================
  // すべての問題を本登録
  // ===================================
  const registerAll = async () => {
    if (questions.length === 0) {
      setError('先に問題を作成してね！')
      return
    }

    if (editingIndex !== null) {
      setError('編集中の問題を先に保存してね！')
      return
    }

    if (saving) return

    setSaving(true)
    setError('')

    try {
      // 全問題をまとめてSupabaseに保存
      await onSave(questions)

      alert(`${questions.length}問をまとめて登録したよ！🎉`)

      setQuestions([])
      setForm({ ...emptyForm })
      setCategory('')
      setEditingIndex(null)
      setError('')
    } catch (error) {
      console.error('一括登録エラー:', error)

      setError(
        '登録に失敗しました: ' +
        (error?.message || '原因不明のエラー')
      )
    } finally {
      setSaving(false)
    }
  }

  // ===================================
  // 問題形式の名前
  // ===================================
  const typeName = (type) => {
    if (type === 'written') return '記述'
    if (type === 'single') return '単一選択'
    return '複数選択'
  }

  return (
    <main className="bulk-page">

      <header className="bulk-header">
        <button
          type="button"
          onClick={onBack}
        >
          ←
        </button>

        <h2>📋 まとめて登録</h2>
      </header>

      <section className="bulk-intro">
        <h2>問題をまとめて作ろう！</h2>
        <p>
          1問ずつ作って、最後にまとめて登録できるよ。
        </p>
      </section>

      <section className="bulk-form">

        <div className="bulk-progress">
          <span>作成した問題</span>
          <strong>{questions.length} 問</strong>
        </div>

        <div className="bulk-count-bar">
          <div
            className="bulk-count-fill"
            style={{
              width: `${Math.min(questions.length * 10, 100)}%`,
            }}
          />
        </div>

        <form onSubmit={addQuestion}>

          {/* カテゴリー */}
          <div className="bulk-form-section">
            <label>カテゴリー</label>

            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value)
                setError('')
              }}
            >
              <option value="">
                カテゴリーを選択
              </option>

              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          {/* 難易度 */}
          <div className="bulk-form-section">
            <label>難易度</label>

            <p className="bulk-help">
              この問題の難しさを設定してね。
            </p>

            <div className="bulk-type-buttons">
              <button
                type="button"
                className={
                  form.difficulty === 'easy'
                    ? 'selected'
                    : ''
                }
                onClick={() =>
                  updateForm('difficulty', 'easy')
                }
              >
                🟢 簡単
              </button>

              <button
                type="button"
                className={
                  form.difficulty === 'normal'
                    ? 'selected'
                    : ''
                }
                onClick={() =>
                  updateForm('difficulty', 'normal')
                }
              >
                🟡 普通
              </button>

              <button
                type="button"
                className={
                  form.difficulty === 'hard'
                    ? 'selected'
                    : ''
                }
                onClick={() =>
                  updateForm('difficulty', 'hard')
                }
              >
                🔴 難しい
              </button>
            </div>
          </div>

          {/* 問題の種類 */}
          <div className="bulk-form-section">
            <label>問題の種類</label>

            <div className="bulk-type-buttons">
              <button
                type="button"
                className={
                  form.type === 'written'
                    ? 'selected'
                    : ''
                }
                onClick={() => {
                  setForm((prev) => ({
                    ...prev,
                    type: 'written',
                    correctAnswers: [],
                  }))
                  setError('')
                }}
              >
                ✏️ 記述
              </button>

              <button
                type="button"
                className={
                  form.type === 'single'
                    ? 'selected'
                    : ''
                }
                onClick={() => {
                  setForm((prev) => ({
                    ...prev,
                    type: 'single',
                    correctAnswers: [],
                  }))
                  setError('')
                }}
              >
                🔘 単一選択
              </button>

              <button
                type="button"
                className={
                  form.type === 'multiple'
                    ? 'selected'
                    : ''
                }
                onClick={() => {
                  setForm((prev) => ({
                    ...prev,
                    type: 'multiple',
                    correctAnswers: [],
                  }))
                  setError('')
                }}
              >
                ☑️ 複数選択
              </button>
            </div>
          </div>

          {/* 問題文 */}
          <div className="bulk-form-section">
            <label>問題文</label>

            <textarea
              value={form.question}
              onChange={(e) =>
                updateForm('question', e.target.value)
              }
              placeholder="問題文を入力してね"
            />

            <p className="bulk-help">
              専門用語には、かんたんな補足説明を付けると分かりやすくなるよ。
            </p>
          </div>

          {/* 記述問題 */}
          {form.type === 'written' ? (
            <div className="bulk-form-section">
              <label>答え</label>

              <textarea
                value={form.answer}
                onChange={(e) =>
                  updateForm('answer', e.target.value)
                }
                placeholder="答えを入力してね"
              />
            </div>
          ) : (
            /* 選択問題 */
            <div className="bulk-form-section">
              <label>選択肢</label>

              <p className="bulk-help">
                {form.type === 'single'
                  ? '正解を1つ選んでね'
                  : '正解をすべて選んでね'}
              </p>

              {form.options.map((option, index) => (
                <div
                  className="bulk-option-row"
                  key={index}
                >
                  <input
                    value={option}
                    onChange={(e) =>
                      updateOption(index, e.target.value)
                    }
                    placeholder={`選択肢 ${index + 1}`}
                  />

                  <label className="bulk-correct-option">
                    <input
                      type="checkbox"
                      checked={form.correctAnswers.includes(index)}
                      onChange={() =>
                        toggleCorrectAnswer(index)
                      }
                    />

                    正解
                  </label>
                </div>
              ))}
            </div>
          )}

          {/* 解説 */}
          <div className="bulk-form-section">
            <label>💡 解説（任意）</label>

            <p className="bulk-help">
              なぜその答えになるのか、解き方やポイントを書いてね。
            </p>

            <textarea
              value={form.explanation}
              onChange={(e) =>
                updateForm('explanation', e.target.value)
              }
              placeholder="例：まず公式に数字を代入します。その後、順番に計算すると答えが求められます。"
            />
          </div>

          {error && (
            <p className="bulk-error">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="bulk-add-button"
          >
            {editingIndex !== null
              ? '✓ 編集内容を保存'
              : '＋ この問題を追加'}
          </button>

          {editingIndex !== null && (
            <button
              type="button"
              className="bulk-cancel-button"
              onClick={cancelEdit}
            >
              編集をキャンセル
            </button>
          )}

        </form>

        {/* ===================================
            作成済み問題一覧
        =================================== */}
        <section className="bulk-question-list">

          <div className="bulk-list-heading">
            <h3>作成した問題</h3>
            <span>{questions.length}問</span>
          </div>

          {questions.length === 0 ? (
            <div className="bulk-empty">
              <span>📝</span>
              <p>まだ問題がないよ。</p>
              <small>
                上から1問目を作ってみよう！
              </small>
            </div>
          ) : (
            questions.map((item, index) => (
              <div
                className="bulk-question-item"
                key={item.id}
              >
                <div className="bulk-question-top">
                  <strong>
                    問題 {index + 1}
                  </strong>

                  <span className="bulk-type-label">
                    {typeName(item.type)}
                  </span>
                </div>

                <p className="bulk-question-text">
                  {item.question}
                </p>

                <small>
                  {item.category}
                </small>

                <p className="bulk-help">
                  難易度：
                  {getDifficultyLabel(item.difficulty)}
                </p>

                {item.explanation && (
                  <p className="bulk-help">
                    💡 解説あり
                  </p>
                )}

                <div className="bulk-item-actions">
                  <button
                    type="button"
                    onClick={() => editQuestion(index)}
                  >
                    ✏️ 編集
                  </button>

                  <button
                    type="button"
                    className="bulk-delete-button"
                    onClick={() => deleteQuestion(index)}
                  >
                    🗑 削除
                  </button>
                </div>
              </div>
            ))
          )}

        </section>

        {/* ===================================
            一括登録ボタン
        =================================== */}
        <button
          type="button"
          className="bulk-submit-button"
          onClick={registerAll}
          disabled={
            questions.length === 0 ||
            editingIndex !== null ||
            saving
          }
        >
          {saving
            ? '☁️ 登録中...'
            : `✓ ${questions.length}問をまとめて登録！`}
        </button>

        <p className="bulk-submit-note">
          ※ここを押すまでは、問題一覧には登録されません。
        </p>

      </section>
    </main>
  )
}

export default BulkQuestionRegister
