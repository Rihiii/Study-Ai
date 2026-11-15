
import { useState } from 'react'
import './QuestionList.css'

function QuestionList({ questions, onBack, onDelete, onEdit }) {
  const [selectedCategory, setSelectedCategory] = useState('すべて')
  const [expandedId, setExpandedId] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [editData, setEditData] = useState(null)
  const [saving, setSaving] = useState(false)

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

  // 難易度の表示名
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

  const filteredQuestions = selectedCategory === 'すべて'
    ? questions
    : questions.filter((item) => item.category === selectedCategory)

  const getTypeLabel = (type) => {
    if (type === 'single') return '単一選択'
    if (type === 'multiple') return '複数選択'
    return '記述問題'
  }

  const getCorrectAnswer = (item) => {
    if (item.type === 'written' || !item.type) {
      return item.answer
    }

    return (item.correctAnswers || [])
      .map((index) => item.options?.[index])
      .filter(Boolean)
      .join('、')
  }

  const startEditing = (item) => {
    setEditingId(item.id)

    setEditData({
      ...item,
      type: item.type || 'written',
      difficulty: item.difficulty || 'normal',
      options: [...(item.options || [])],
      correctAnswers: [...(item.correctAnswers || [])],
      explanation: item.explanation || '',
      answer: item.answer || '',
    })
  }

  const cancelEditing = () => {
    setEditingId(null)
    setEditData(null)
  }

  const changeField = (field, value) => {
    setEditData((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  const changeOption = (index, value) => {
    setEditData((prev) => {
      const options = [...prev.options]
      options[index] = value

      return {
        ...prev,
        options,
      }
    })
  }

  const addOption = () => {
    setEditData((prev) => ({
      ...prev,
      options: [...prev.options, ''],
    }))
  }

  const removeOption = (index) => {
    setEditData((prev) => ({
      ...prev,
      options: prev.options.filter((_, i) => i !== index),
      correctAnswers: prev.correctAnswers
        .filter((answerIndex) => answerIndex !== index)
        .map((answerIndex) =>
          answerIndex > index ? answerIndex - 1 : answerIndex
        ),
    }))
  }

  const toggleCorrectAnswer = (index) => {
    setEditData((prev) => {
      const current = prev.correctAnswers || []
      const exists = current.includes(index)

      let next

      if (prev.type === 'single') {
        next = exists ? [] : [index]
      } else {
        next = exists
          ? current.filter((value) => value !== index)
          : [...current, index]
      }

      return {
        ...prev,
        correctAnswers: next,
      }
    })
  }

  const saveEditing = async () => {
    if (!editData.question?.trim()) {
      alert('問題文を入力してね！')
      return
    }

    if (!editData.category) {
      alert('カテゴリーを選んでね！')
      return
    }

    if (!['easy', 'normal', 'hard'].includes(editData.difficulty)) {
      alert('難易度を選んでね！')
      return
    }

    if (editData.type === 'written') {
      if (!editData.answer?.trim()) {
        alert('答えを入力してね！')
        return
      }
    } else {
      if (editData.options.length < 2) {
        alert('選択肢を2つ以上用意してね！')
        return
      }

      if (editData.options.some((option) => !option.trim())) {
        alert('空欄の選択肢があるよ！')
        return
      }

      if (editData.correctAnswers.length === 0) {
        alert('正解を1つ以上選んでね！')
        return
      }

      if (
        editData.type === 'single' &&
        editData.correctAnswers.length !== 1
      ) {
        alert('正解は1つだけ選んでね！')
        return
      }
    }

    setSaving(true)

    try {
      await onEdit(editingId, {
        ...editData,
        question: editData.question.trim(),
        answer: (editData.answer || '').trim(),
        explanation: (editData.explanation || '').trim(),
        difficulty: editData.difficulty || 'normal',
      })

      alert('問題を編集して保存したよ！🎉')
      cancelEditing()
    } catch (error) {
      alert('編集を保存できませんでした: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="list-page">
      <header className="list-header">
        <button onClick={onBack} className="list-back">
          ←
        </button>

        <h2>問題一覧</h2>

        <span className="list-count">
          {questions.length}問
        </span>
      </header>

      <section className="list-intro">
        <span>📚</span>

        <div>
          <small>MY QUESTION BOOK</small>
          <h2>登録した問題</h2>
          <p>自分だけの問題集を確認しよう！</p>
        </div>
      </section>

      <section className="list-category-section">
        <h3>カテゴリー</h3>

        <div className="category-scroll">
          {['すべて', ...categories].map((category) => (
            <button
              key={category}
              className={
                selectedCategory === category
                  ? 'category-chip active'
                  : 'category-chip'
              }
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>
      </section>

      <section className="question-list-section">
        <div className="list-section-heading">
          <h3>問題リスト</h3>
          <span>{filteredQuestions.length}問</span>
        </div>

        {filteredQuestions.length === 0 ? (
          <div className="list-empty">
            <span>🌱</span>
            <h3>まだ問題がないよ！</h3>
            <p>問題を登録するとここに表示されるよ。</p>
          </div>
        ) : (
          filteredQuestions.map((item) => (
            <article className="question-item" key={item.id}>
              <button
                className="question-item-main"
                onClick={() => {
                  if (editingId === item.id) return

                  setExpandedId(
                    expandedId === item.id ? null : item.id
                  )
                }}
              >
                <div className="question-item-top">
                  <span className="question-category">
                    {item.category || '未分類'}
                  </span>

                  <span className="question-type">
                    {getTypeLabel(item.type)}
                  </span>

                  <span className="question-difficulty">
                    {getDifficultyLabel(item.difficulty)}
                  </span>
                </div>

                <p className="question-item-text">
                  {item.question}
                </p>

                <span className="question-expand">
                  {expandedId === item.id
                    ? '閉じる ▲'
                    : '答えを見る ▼'}
                </span>
              </button>

              {expandedId === item.id && (
                <div className="question-answer-area">
                  {editingId === item.id && editData ? (
                    <div className="question-edit-form">
                      <h3>✏️ 問題を編集</h3>

                      <label>問題文</label>

                      <textarea
                        value={editData.question}
                        onChange={(e) =>
                          changeField('question', e.target.value)
                        }
                        rows={4}
                      />

                      <label>カテゴリー</label>

                      <select
                        value={editData.category || ''}
                        onChange={(e) =>
                          changeField('category', e.target.value)
                        }
                      >
                        <option value="">
                          選択してください
                        </option>

                        {categories.map((category) => (
                          <option
                            key={category}
                            value={category}
                          >
                            {category}
                          </option>
                        ))}

                        {editData.category &&
                          !categories.includes(editData.category) && (
                            <option value={editData.category}>
                              {editData.category}
                            </option>
                          )}
                      </select>

                      <label>難易度</label>

                      <select
                        value={editData.difficulty || 'normal'}
                        onChange={(e) =>
                          changeField('difficulty', e.target.value)
                        }
                      >
                        <option value="easy">
                          🟢 簡単
                        </option>

                        <option value="normal">
                          🟡 普通
                        </option>

                        <option value="hard">
                          🔴 難しい
                        </option>
                      </select>

                      <label>問題形式</label>

                      <select
                        value={editData.type}
                        onChange={(e) => {
                          const type = e.target.value

                          setEditData((prev) => ({
                            ...prev,
                            type,

                            answer:
                              type === 'written'
                                ? prev.answer || ''
                                : '',

                            options:
                              type === 'written'
                                ? []
                                : prev.options.length >= 2
                                  ? prev.options
                                  : ['', ''],

                            correctAnswers:
                              type === 'written'
                                ? []
                                : prev.correctAnswers,
                          }))
                        }}
                      >
                        <option value="written">
                          記述問題
                        </option>

                        <option value="single">
                          単一選択
                        </option>

                        <option value="multiple">
                          複数選択
                        </option>
                      </select>

                      {editData.type === 'written' ? (
                        <>
                          <label>答え</label>

                          <textarea
                            value={editData.answer || ''}
                            onChange={(e) =>
                              changeField('answer', e.target.value)
                            }
                            rows={3}
                          />
                        </>
                      ) : (
                        <>
                          <label>
                            選択肢（正解にチェック）
                          </label>

                          {editData.options.map((option, index) => (
                            <div
                              className="edit-option-row"
                              key={index}
                            >
                              <input
                                type="checkbox"
                                checked={editData.correctAnswers.includes(index)}
                                onChange={() =>
                                  toggleCorrectAnswer(index)
                                }
                              />

                              <input
                                type="text"
                                value={option}
                                placeholder={`選択肢 ${index + 1}`}
                                onChange={(e) =>
                                  changeOption(index, e.target.value)
                                }
                              />

                              <button
                                type="button"
                                onClick={() => removeOption(index)}
                              >
                                削除
                              </button>
                            </div>
                          ))}

                          <button
                            type="button"
                            className="edit-add-option"
                            onClick={addOption}
                          >
                            ＋ 選択肢を追加
                          </button>
                        </>
                      )}

                      <label>💡 解説（任意）</label>

                      <textarea
                        value={editData.explanation || ''}
                        onChange={(e) =>
                          changeField('explanation', e.target.value)
                        }
                        rows={5}
                        placeholder="答えの理由や解き方、覚えておきたいポイントを書いてね。"
                      />

                      <div className="edit-action-row">
                        <button
                          type="button"
                          className="edit-cancel"
                          onClick={cancelEditing}
                          disabled={saving}
                        >
                          キャンセル
                        </button>

                        <button
                          type="button"
                          className="edit-save"
                          onClick={saveEditing}
                          disabled={saving}
                        >
                          {saving ? '保存中...' : '変更を保存'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <strong>難易度</strong>
                      <p>
                        {getDifficultyLabel(item.difficulty)}
                      </p>

                      {item.type === 'single' ||
                      item.type === 'multiple' ? (
                        <>
                          <strong>選択肢</strong>

                          <ul>
                            {(item.options || []).map(
                              (option, index) => (
                                <li key={index}>
                                  {option}

                                  {(item.correctAnswers || []).includes(
                                    index
                                  ) && ' ✓ 正解'}
                                </li>
                              )
                            )}
                          </ul>
                        </>
                      ) : null}

                      <strong>正しい答え</strong>
                      <p>{getCorrectAnswer(item)}</p>

                      {item.explanation && (
                        <>
                          <strong>💡 解説</strong>
                          <p>{item.explanation}</p>
                        </>
                      )}

                      <button
                        type="button"
                        className="question-edit-button"
                        onClick={() => startEditing(item)}
                      >
                        ✏️ この問題を編集
                      </button>

                      <button
                        type="button"
                        className="question-delete"
                        onClick={() => {
                          if (
                            window.confirm('この問題を削除する？')
                          ) {
                            onDelete(item.id)
                            setExpandedId(null)
                          }
                        }}
                      >
                        🗑 この問題を削除
                      </button>
                    </>
                  )}
                </div>
              )}
            </article>
          ))
        )}
      </section>
    </main>
  )
}

export default QuestionList
