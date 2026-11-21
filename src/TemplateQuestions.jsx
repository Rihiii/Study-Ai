
import { useState } from 'react'
import templateQuestions from './templateQuestionData'

// 難易度の表示設定
const getDifficultyInfo = (difficulty) => {
  const settings = {
    easy: {
      label: '🟢 簡単',
      background: '#e8f7ed',
      color: '#269b68',
    },
    normal: {
      label: '🟡 普通',
      background: '#fff6df',
      color: '#a87816',
    },
    hard: {
      label: '🔴 難しい',
      background: '#ffeded',
      color: '#d65353',
    },
  }

  const normalizedDifficulty = {
    basic: 'easy',
    standard: 'normal',
    advanced: 'hard',
  }[difficulty] || difficulty

  return settings[normalizedDifficulty] || settings.normal
}

function TemplateQuestions({
  onBack,
  onSave,
  questions = [],
  isHostAccount = false,
}) {
  // ホスト専用テンプレはホストアカウントでのみ表示する。
  const visibleTemplateQuestions = templateQuestions.filter(
    (question) => !question.hostOnly || isHostAccount
  )
  const [selectedCategory, setSelectedCategory] = useState('すべて')
  const [selectedQuestion, setSelectedQuestion] = useState(null)
  const [saving, setSaving] = useState(false)
  const [addedIds, setAddedIds] = useState([])
  const [selectedIds, setSelectedIds] = useState([])

  // カテゴリー一覧
  const categories = [
    'すべて',
    ...new Set(
      visibleTemplateQuestions.map((q) => q.category)
    ),
  ]

  // カテゴリーで問題を絞り込む
  const filteredQuestions =
    selectedCategory === 'すべて'
      ? visibleTemplateQuestions
      : visibleTemplateQuestions.filter(
          (q) => q.category === selectedCategory
        )

  // 追加済みか確認
  const isAdded = (id) => {
    return (
      addedIds.includes(id) ||
      questions.some((q) => q.templateId === id)
    )
  }

  // 現在選択されている問題数
  const selectedCount = selectedIds.filter(
    (id) => !isAdded(id)
  ).length

  // 未追加の表示中の問題
  const availableQuestions = filteredQuestions.filter(
    (q) => !isAdded(q.id)
  )

  // 表示中の問題がすべて選択されているか
  const allSelected =
    availableQuestions.length > 0 &&
    availableQuestions.every(
      (q) => selectedIds.includes(q.id)
    )

  // 個別選択・解除
  const toggleSelect = (id) => {
    if (isAdded(id) || saving) return

    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id)
      }

      return [...prev, id]
    })
  }

  // すべて選択・すべて解除
  const toggleSelectAll = () => {
    if (saving) return

    if (allSelected) {
      const visibleIds = availableQuestions.map(
        (q) => q.id
      )

      setSelectedIds((prev) =>
        prev.filter((id) => !visibleIds.includes(id))
      )
    } else {
      const visibleIds = availableQuestions.map(
        (q) => q.id
      )

      setSelectedIds((prev) =>
        [...new Set([...prev, ...visibleIds])]
      )
    }
  }

  // すべての選択を解除
  const clearSelection = () => {
    if (saving) return
    setSelectedIds([])
  }

  // 問題を1問追加する共通処理
  const saveOneQuestion = async (question) => {
    const newQuestion = {
      ...question,
      id: Date.now() + Math.random(),
      templateId: question.id,
      difficulty: question.difficulty || 'normal',
    }

    await onSave(newQuestion)

    setAddedIds((prev) =>
      prev.includes(question.id)
        ? prev
        : [...prev, question.id]
    )
  }

  // 個別追加
  const handleAdd = async () => {
    if (!selectedQuestion || saving) return

    if (isAdded(selectedQuestion.id)) {
      alert('この問題はすでに追加されています！')
      return
    }

    setSaving(true)

    try {
      await saveOneQuestion(selectedQuestion)

      alert('自分の問題集に追加したよ！🎉')
    } catch (error) {
      console.error('テンプレ問題の追加に失敗:', error)

      alert(
        '追加に失敗しました: ' +
        (error?.message || '不明なエラー')
      )
    } finally {
      setSaving(false)
    }
  }

  // 選択した問題を一括追加
  const handleAddSelected = async () => {
    if (saving || selectedCount === 0) return

    const targets = visibleTemplateQuestions.filter(
      (q) =>
        selectedIds.includes(q.id) &&
        !isAdded(q.id)
    )

    if (targets.length === 0) {
      alert('追加できる問題がありません。')
      return
    }

    const confirmAdd = window.confirm(
      `${targets.length}問を自分の問題集に追加しますか？`
    )

    if (!confirmAdd) return

    setSaving(true)

    let successCount = 0
    let failedQuestion = null

    try {
      for (const question of targets) {
        try {
          await saveOneQuestion(question)
          successCount++

          setSelectedIds((prev) =>
            prev.filter((id) => id !== question.id)
          )
        } catch (error) {
          console.error(
            '問題の追加に失敗:',
            question.question,
            error
          )

          failedQuestion = question
          break
        }
      }

      if (failedQuestion) {
        alert(
          `${successCount}問を追加しました。\n` +
          `「${failedQuestion.question}」の追加に失敗しました。\n` +
          '残りの問題は選択状態のままです。'
        )
      } else {
        alert(
          `🎉 ${successCount}問を追加しました！`
        )
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <main
      className="template-questions-page"
      style={{
        padding: '20px',
        paddingBottom: '120px',
        maxWidth: '700px',
        margin: '0 auto',
      }}
    >
      {/* ヘッダー */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '24px',
        }}
      >
        <button
          type="button"
          onClick={onBack}
          style={{
            border: 'none',
            background: '#e8f5ec',
            borderRadius: '12px',
            padding: '10px 15px',
            fontSize: '20px',
            cursor: 'pointer',
          }}
        >
          ←
        </button>

        <div>
          <span
            style={{
              color: '#269b68',
              fontSize: '12px',
              fontWeight: 'bold',
            }}
          >
            TEMPLATE QUESTIONS
          </span>

          <h2 style={{ margin: '3px 0' }}>
            テンプレ問題
          </h2>
        </div>
      </header>

      {/* 説明カード */}
      <section
        className="template-intro-card"
        style={{
          background: '#e8f7ed',
          borderRadius: '20px',
          padding: '20px',
          marginBottom: '24px',
        }}
      >
        <div style={{ fontSize: '30px' }}>
          📚
        </div>

        <h3 style={{ margin: '8px 0' }}>
          みんなの学習をサポート！
        </h3>

        <p
          style={{
            margin: 0,
            color: '#557060',
            fontSize: '14px',
            lineHeight: 1.6,
          }}
        >
          収録された問題から好きな問題を選んで、
          自分の問題集に追加しよう！
        </p>
      </section>

      {!selectedQuestion ? (
        <>
          {/* カテゴリー */}
          <h3>カテゴリー</h3>

          <div
            style={{
              display: 'flex',
              gap: '8px',
              flexWrap: 'wrap',
              marginBottom: '24px',
            }}
          >
            {categories.map((category) => (
              <button
                type="button"
                className={`template-category-button ${selectedCategory === category ? 'active' : ''}`}
                key={category}
                onClick={() => {
                  setSelectedCategory(category)
                }}
                style={{
                  border: 'none',
                  borderRadius: '20px',
                  padding: '10px 16px',
                  background:
                    selectedCategory === category
                      ? '#269b68'
                      : '#edf2ef',
                  color:
                    selectedCategory === category
                      ? 'white'
                      : '#405448',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                }}
              >
                {category}
              </button>
            ))}
          </div>

          {/* 問題一覧ヘッダー */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              marginBottom: '14px',
              flexWrap: 'wrap',
            }}
          >
            <h3 style={{ margin: 0 }}>
              問題一覧
              <span
                style={{
                  color: '#269b68',
                  fontSize: '14px',
                  marginLeft: '8px',
                }}
              >
                {filteredQuestions.length}問
              </span>
            </h3>

            <div
              style={{
                display: 'flex',
                gap: '7px',
                alignItems: 'center',
              }}
            >
              <button
                type="button"
                className="template-select-all-button"
                onClick={toggleSelectAll}
                disabled={
                  saving ||
                  availableQuestions.length === 0
                }
                style={{
                  border: 'none',
                  borderRadius: '10px',
                  padding: '9px 11px',
                  background: '#edf2ef',
                  color: '#405448',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  fontSize: '12px',
                  whiteSpace: 'nowrap',
                }}
              >
                {allSelected
                  ? '✓ すべて解除'
                  : '☑ すべて選択'}
              </button>

              <button
                type="button"
                className="template-add-selected-button"
                onClick={handleAddSelected}
                disabled={saving || selectedCount === 0}
                style={{
                  border: 'none',
                  borderRadius: '10px',
                  padding: '9px 11px',
                  background:
                    selectedCount > 0 && !saving
                      ? '#269b68'
                      : '#aab8af',
                  color: 'white',
                  fontWeight: 'bold',
                  cursor:
                    selectedCount > 0 && !saving
                      ? 'pointer'
                      : 'not-allowed',
                  fontSize: '12px',
                  whiteSpace: 'nowrap',
                }}
              >
                {saving
                  ? '追加中...'
                  : `＋ ${selectedCount}問追加`}
              </button>
            </div>
          </div>

          {/* 選択状態 */}
          <div
            className="template-selection-summary"
            style={{
              background: '#f0f7f2',
              borderRadius: '12px',
              padding: '13px 15px',
              marginBottom: '16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <span
              style={{
                color: '#405448',
                fontSize: '14px',
                fontWeight: 'bold',
              }}
            >
              選択中：{selectedCount}問
            </span>

            <button
              type="button"
              onClick={clearSelection}
              disabled={saving || selectedIds.length === 0}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#269b68',
                fontWeight: 'bold',
                cursor: 'pointer',
                fontSize: '13px',
              }}
            >
              選択をクリア
            </button>
          </div>

          {/* 問題一覧 */}
          <div
            style={{
              display: 'grid',
              gap: '12px',
            }}
          >
            {filteredQuestions.map((q, index) => {
              const added = isAdded(q.id)
              const checked = selectedIds.includes(q.id)
              const difficulty = getDifficultyInfo(
                q.difficulty
              )

              return (
                <div
                  key={q.id}
                  className={`template-question-card ${checked ? 'selected' : ''} ${added ? 'added' : ''}`}
                  style={{
                    background: checked
                      ? '#f0faf3'
                      : 'white',
                    border: checked
                      ? '2px solid #269b68'
                      : '1px solid #e2ebe5',
                    borderRadius: '16px',
                    padding: '15px',
                    boxShadow:
                      '0 3px 10px rgba(0,0,0,0.04)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '12px',
                    }}
                  >
                    {/* チェックボックス */}
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={added || saving}
                      onChange={() => toggleSelect(q.id)}
                      aria-label={`${q.question}を選択`}
                      style={{
                        width: '21px',
                        height: '21px',
                        marginTop: '4px',
                        accentColor: '#269b68',
                        cursor: added
                          ? 'not-allowed'
                          : 'pointer',
                        flexShrink: 0,
                      }}
                    />

                    {/* 問題情報 */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '8px',
                          flexWrap: 'wrap',
                          marginBottom: '10px',
                        }}
                      >
                        <span
                          style={{
                            color: '#269b68',
                            fontSize: '12px',
                            fontWeight: 'bold',
                          }}
                        >
                          {q.category}
                        </span>

                        <span
                          style={{
                            color: '#888',
                            fontSize: '12px',
                          }}
                        >
                          {q.type === 'explain'
                            ? '🧠 説明せよ'
                            : q.type === 'written'
                              ? '✏️ 記述'
                              : q.type === 'ordering'
                                ? '↕️ 並べ替え'
                                : '🔘 選択'}
                        </span>
                      </div>

                      {/* 難易度 */}
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          background: difficulty.background,
                          color: difficulty.color,
                          borderRadius: '20px',
                          padding: '5px 10px',
                          fontSize: '11px',
                          fontWeight: 'bold',
                          marginBottom: '10px',
                        }}
                      >
                        {difficulty.label}
                      </div>

                      <strong
                        style={{
                          display: 'block',
                          color: '#263b30',
                          lineHeight: 1.6,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {index + 1}. {q.question}
                      </strong>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginTop: '12px',
                          gap: '8px',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedQuestion(q)
                          }
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: '#269b68',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            padding: '5px 0',
                          }}
                        >
                          詳細を見る ›
                        </button>

                        {added && (
                          <span
                            style={{
                              color: '#269b68',
                              fontSize: '12px',
                              fontWeight: 'bold',
                            }}
                          >
                            ✓ 追加済み
                          </span>
                        )}

                        {!added && checked && (
                          <span
                            style={{
                              color: '#269b68',
                              fontSize: '12px',
                              fontWeight: 'bold',
                            }}
                          >
                            ✓ 選択中
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {filteredQuestions.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                color: '#888',
                padding: '30px 10px',
              }}
            >
              このカテゴリーにはまだ問題がありません。
            </p>
          )}

          {/* 一括追加ボタン */}
          <div
            className="template-sticky-add"
            style={{
              position: 'sticky',
              bottom: '12px',
              marginTop: '24px',
              background: 'white',
              borderRadius: '18px',
              padding: '14px',
              boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
              zIndex: 5,
            }}
          >
            <div
              style={{
                textAlign: 'center',
                color: '#405448',
                fontSize: '13px',
                fontWeight: 'bold',
                marginBottom: '10px',
              }}
            >
              {selectedCount}問選択中
            </div>

            <button
              type="button"
              onClick={handleAddSelected}
              disabled={saving || selectedCount === 0}
              style={{
                width: '100%',
                padding: '16px',
                border: 'none',
                borderRadius: '14px',
                background:
                  selectedCount > 0 && !saving
                    ? '#269b68'
                    : '#aab8af',
                color: 'white',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor:
                  selectedCount > 0 && !saving
                    ? 'pointer'
                    : 'not-allowed',
              }}
            >
              {saving
                ? '追加中...'
                : `＋ 選択した${selectedCount}問をまとめて追加`}
            </button>
          </div>
        </>
      ) : (
        /* 問題詳細 */
        <section>
          <button
            type="button"
            onClick={() => setSelectedQuestion(null)}
            style={{
              border: 'none',
              background: 'transparent',
              color: '#269b68',
              fontWeight: 'bold',
              fontSize: '15px',
              padding: '8px 0',
              cursor: 'pointer',
            }}
          >
            ← 問題一覧に戻る
          </button>

          <div
            className="template-question-detail-card"
            style={{
              background: 'white',
              border: '1px solid #e2ebe5',
              borderRadius: '20px',
              padding: '20px',
              marginTop: '12px',
            }}
          >
            <span
              style={{
                color: '#269b68',
                fontWeight: 'bold',
                fontSize: '13px',
              }}
            >
              {selectedQuestion.category}
            </span>

            {/* 詳細画面の難易度 */}
            {(() => {
              const difficulty = getDifficultyInfo(
                selectedQuestion.difficulty
              )

              return (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    background: difficulty.background,
                    color: difficulty.color,
                    borderRadius: '20px',
                    padding: '7px 12px',
                    fontSize: '12px',
                    fontWeight: 'bold',
                    marginTop: '12px',
                  }}
                >
                  難易度：{difficulty.label}
                </div>
              )
            })()}

            <h2
              style={{
                fontSize: '20px',
                lineHeight: 1.7,
                marginTop: '15px',
                color: '#26352D',
                fontWeight: '700',
              }}
            >
              {selectedQuestion.question}
            </h2>

            {/* 選択肢 */}
            {selectedQuestion.type !== 'written' &&
              (selectedQuestion.options || []).length > 0 && (
                <div
                  style={{
                    display: 'grid',
                    gap: '10px',
                    marginTop: '20px',
                  }}
                >
                  {selectedQuestion.options.map(
                    (option, index) => (
                      <div
                        key={index}
                        style={{
                          padding: '13px',
                          background: '#f3f7f4',
                          borderRadius: '12px',
                        }}
                      >
                        {index + 1}. {option}
                      </div>
                    )
                  )}
                </div>
              )}

            {/* 正解 */}
            <div
              className="template-answer-box"
              style={{
                background: '#e8f7ed',
                borderRadius: '14px',
                padding: '16px',
                marginTop: '24px',
              }}
            >
              <strong>✅ 正解</strong>

              <p style={{ marginBottom: 0 }}>
                {selectedQuestion.answer}
              </p>
            </div>

            {/* 解説 */}
            <div
              className="template-explanation-box"
              style={{
                background: '#fff8e8',
                borderRadius: '14px',
                padding: '16px',
                marginTop: '14px',
              }}
            >
              <strong>💡 解説</strong>

              <p
                style={{
                  marginBottom: 0,
                  lineHeight: 1.7,
                }}
              >
                {selectedQuestion.explanation ||
                  '解説はありません。'}
              </p>
            </div>

            {/* 問題追加ボタン */}
            <button
              type="button"
              onClick={handleAdd}
              disabled={
                saving || isAdded(selectedQuestion.id)
              }
              style={{
                width: '100%',
                marginTop: '24px',
                padding: '16px',
                border: 'none',
                borderRadius: '14px',
                background: isAdded(selectedQuestion.id)
                  ? '#aab8af'
                  : '#269b68',
                color: 'white',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              {saving
                ? '追加中...'
                : isAdded(selectedQuestion.id)
                  ? '✓ 追加済み'
                  : '＋ 自分の問題集に追加'}
            </button>
          </div>
        </section>
      )}
    </main>
  )
}

export default TemplateQuestions
