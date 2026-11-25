
import { useState } from 'react'
import './QuestionList.css'

function QuestionList({
  questions,
  questionProgress = {},
  onToggleManualReview,
  onBack,
  onDelete,
  onEdit,
}) {
  const [selectedCategory, setSelectedCategory] =
    useState('すべて')
  const [selectedChapter, setSelectedChapter] =
    useState('すべて')

  const [expandedId, setExpandedId] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [editData, setEditData] = useState(null)
  const [saving, setSaving] = useState(false)

  // 一括削除用
  const [selectedIds, setSelectedIds] = useState([])
  const [deleting, setDeleting] = useState(false)

  // 復習チェック保存中の問題ID
  const [manualSavingIds, setManualSavingIds] =
    useState([])

  const categories = [
    '現代の国語',
    '言語文化',
    '英コミュ',
    '論評',
    '数1',
    '数A',
    '生物',
    '物理',
    '地理',
    '歴史',
    '情報',
  ]

  // 問題IDを取得
  const getQuestionId = (item) => {
    return String(item.cloudId || item.id || '')
  }

  // 問題の学習進捗を取得
  const getProgress = (item) => {
    const questionId = getQuestionId(item)

    return (
      questionProgress?.[questionId] || {
        wrong_count: 0,
        weakness_score: 0,
        consecutive_correct: 0,
        mastered: false,
        manual_review: false,
        last_answered_at: null,
        last_asked_at: null,
      }
    )
  }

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

  // 選択中の教科に属する章だけを抽出
  const availableChapters = [
    ...new Set(
      questions
        .filter((item) =>
          selectedCategory === 'すべて'
            ? true
            : item.category === selectedCategory
        )
        .map((item) => item.chapter)
        .filter((chapter) =>
          typeof chapter === 'string' &&
          chapter.trim() !== '' &&
          chapter !== '未分類'
        )
    ),
  ].sort((a, b) => a.localeCompare(b, 'ja'))

  // 教科・章の両方で問題を絞り込む
  const filteredQuestions = questions.filter((item) => {
    const matchesCategory =
      selectedCategory === 'すべて' ||
      item.category === selectedCategory

    const matchesChapter =
      selectedChapter === 'すべて' ||
      item.chapter === selectedChapter

    return matchesCategory && matchesChapter
  })

  // 表示中の問題がすべて選択されているか
  const allSelected =
    filteredQuestions.length > 0 &&
    filteredQuestions.every((item) =>
      selectedIds.includes(item.id)
    )

  // 選択数
  const selectedCount = selectedIds.length

  // 個別選択
  const toggleSelect = (id) => {
    if (deleting || saving) return

    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((itemId) => itemId !== id)
        : [...prev, id]
    )
  }

  // 表示中の問題をすべて選択・解除
  const toggleSelectAll = () => {
    if (deleting || saving) return

    const visibleIds = filteredQuestions.map(
      (item) => item.id
    )

    if (allSelected) {
      setSelectedIds((prev) =>
        prev.filter((id) => !visibleIds.includes(id))
      )
    } else {
      setSelectedIds((prev) =>
        [...new Set([...prev, ...visibleIds])]
      )
    }
  }

  // 選択解除
  const clearSelection = () => {
    if (deleting) return
    setSelectedIds([])
  }

  // 選択した問題をまとめて削除
  const handleBulkDelete = async () => {
    if (deleting || selectedIds.length === 0) return

    const targets = questions.filter((item) =>
      selectedIds.includes(item.id)
    )

    if (targets.length === 0) {
      setSelectedIds([])
      return
    }

    const confirmed = window.confirm(
      `選択した${targets.length}問を削除しますか？\n\nこの操作は元に戻せません。`
    )

    if (!confirmed) return

    setDeleting(true)

    let successCount = 0
    const failedIds = []

    try {
      for (const item of targets) {
        try {
          const result = await onDelete(item.id)

          if (result === false) {
            failedIds.push(item.id)
          } else {
            successCount++
          }
        } catch (error) {
          console.error(
            '問題の削除に失敗:',
            item.question,
            error
          )

          failedIds.push(item.id)
        }
      }

      setSelectedIds(failedIds)

      if (failedIds.length === 0) {
        setExpandedId(null)
        setEditingId(null)
        setEditData(null)

        alert(`🎉 ${successCount}問を削除しました！`)
      } else {
        alert(
          `${successCount}問を削除しました。\n` +
          `${failedIds.length}問は削除できませんでした。\n` +
          '残った問題を確認してください。'
        )
      }
    } finally {
      setDeleting(false)
    }
  }

  // 復習チェックの切り替え
  const handleToggleManualReview = async (
    item,
    checked
  ) => {
    if (
      !onToggleManualReview ||
      manualSavingIds.includes(item.id)
    ) {
      return
    }

    const questionId = getQuestionId(item)

    setManualSavingIds((prev) => [
      ...prev,
      item.id,
    ])

    try {
      const result = await onToggleManualReview(
        questionId,
        checked
      )

      if (result === false) {
        alert('復習チェックを保存できませんでした。')
      }
    } catch (error) {
      console.error(
        '復習チェックの保存に失敗:',
        error
      )

      alert(
        '復習チェックを保存できませんでした: ' +
        (error?.message || '原因不明')
      )
    } finally {
      setManualSavingIds((prev) =>
        prev.filter((id) => id !== item.id)
      )
    }
  }

  const getTypeLabel = (type) => {
    if (type === 'single') return '単一選択'
    if (type === 'multiple') return '複数選択'
    if (type === 'ordering') return '語群並べ替え'
    if (type === 'explain') return '説明せよ問題'
    return '記述問題'
  }

  const getCorrectAnswer = (item) => {
    if (item.type === 'written' || item.type === 'explain' || !item.type) {
      return item.answer
    }

    if (item.type === 'ordering') {
      return (item.correctOrder || []).join(' → ')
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
      chapter: item.chapter || '',
      options: [...(item.options || [])],
      correctAnswers: [...(item.correctAnswers || [])],
      explanation: item.explanation || '',
      answer: item.answer || '',
      requiredKeywords: Array.isArray(item.requiredKeywords) ? item.requiredKeywords : [],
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
          answerIndex > index
            ? answerIndex - 1
            : answerIndex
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

  // 編集内容を保存
  const saveEditing = async () => {
    if (!editData.question?.trim()) {
      alert('問題文を入力してね！')
      return
    }

    if (!editData.category) {
      alert('カテゴリーを選んでね！')
      return
    }

    if (
      !['easy', 'normal', 'hard'].includes(
        editData.difficulty
      )
    ) {
      alert('難易度を選んでね！')
      return
    }

    if (editData.type === 'written' || editData.type === 'explain') {
      if (!editData.answer?.trim()) {
        alert('答えを入力してね！')
        return
      }
      if (editData.type === 'explain' && !(editData.requiredKeywords || []).some((item) => String(item).trim())) {
        alert('必須キーワードを1つ以上入力してね！')
        return
      }
    } else {
      if (editData.options.length < 2) {
        alert('選択肢を2つ以上用意してね！')
        return
      }

      if (
        editData.options.some(
          (option) => !option.trim()
        )
      ) {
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
        chapter: (editData.chapter || '').trim(),
        answer: (editData.answer || '').trim(),
        explanation: (
          editData.explanation || ''
        ).trim(),
        difficulty: editData.difficulty || 'normal',
      })

      alert('問題を編集して保存したよ！🎉')
      cancelEditing()
    } catch (error) {
      alert(
        '編集を保存できませんでした: ' +
        (error?.message || '原因不明')
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="list-page">
      <header className="list-header">
        <button
          onClick={onBack}
          className="list-back"
        >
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
        <h3>教科カテゴリー</h3>

        <div className="category-scroll">
          {['すべて', ...categories].map(
            (category) => (
              <button
                key={category}
                type="button"
                className={
                  selectedCategory === category
                    ? 'category-chip active'
                    : 'category-chip'
                }
                onClick={() => {
                  setSelectedCategory(category)
                  setSelectedChapter('すべて')
                }}
              >
                {category}
              </button>
            )
          )}
        </div>

        <h3 className="chapter-filter-title">章</h3>

        <div className="category-scroll chapter-category-scroll">
          {['すべて', ...availableChapters].map((chapter) => (
            <button
              key={chapter}
              type="button"
              className={
                selectedChapter === chapter
                  ? 'category-chip active'
                  : 'category-chip'
              }
              onClick={() => setSelectedChapter(chapter)}
            >
              {chapter}
            </button>
          ))}
        </div>

        {availableChapters.length === 0 && (
          <p className="chapter-filter-empty">
            この教科には章が登録されていない問題があります。
          </p>
        )}
      </section>

      <section className="question-list-section">
        <div className="list-section-heading">
          <h3>問題リスト</h3>
          <span>{filteredQuestions.length}問</span>
        </div>

        {/* 一括選択・一括削除エリア */}
        {filteredQuestions.length > 0 && (
          <div
            className="question-list-bulk-select"
            style={{
              background: '#f0f7f2',
              border: '1px solid #dcebe0',
              borderRadius: '16px',
              padding: '14px',
              marginBottom: '16px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '9px',
                  fontWeight: 'bold',
                  color: '#294b38',
                  cursor: 'pointer',
                  fontSize: '14px',
                }}
              >
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  disabled={deleting || saving}
                  style={{
                    width: '20px',
                    height: '20px',
                    accentColor: '#269b68',
                  }}
                />

                {allSelected
                  ? '表示中の問題をすべて解除'
                  : '表示中の問題をすべて選択'}
              </label>

              <span
                style={{
                  color: '#269b68',
                  fontWeight: 'bold',
                  fontSize: '13px',
                }}
              >
                {selectedCount}問選択中
              </span>
            </div>

            {selectedCount > 0 && (
              <div
                style={{
                  display: 'flex',
                  gap: '9px',
                  marginTop: '13px',
                }}
              >
                <button
                  type="button"
                  onClick={clearSelection}
                  disabled={deleting}
                  style={{
                    flex: 1,
                    border: '1px solid #cbdcd0',
                    borderRadius: '11px',
                    padding: '12px',
                    background: 'white',
                    color: '#405448',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                  }}
                >
                  選択解除
                </button>

                <button
                  type="button"
                  onClick={handleBulkDelete}
                  disabled={deleting || saving}
                  style={{
                    flex: 1,
                    border: 'none',
                    borderRadius: '11px',
                    padding: '12px',
                    background: '#dc5555',
                    color: 'white',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    opacity: deleting ? 0.6 : 1,
                  }}
                >
                  {deleting
                    ? '削除中...'
                    : `🗑 ${selectedCount}問をまとめて削除`}
                </button>
              </div>
            )}
          </div>
        )}

        {filteredQuestions.length === 0 ? (
          <div className="list-empty">
            <span>🌱</span>
            <h3>まだ問題がないよ！</h3>
            <p>
              問題を登録するとここに表示されるよ。
            </p>
          </div>
        ) : (
          filteredQuestions.map((item) => {
            const progress = getProgress(item)
            const manualReview = Boolean(
              progress.manual_review
            )

            const isManualSaving =
              manualSavingIds.includes(item.id)

            return (
              <article
                className="question-item"
                key={item.id}
              >
                {/* 問題の選択チェックボックス */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 14px 0',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(item.id)}
                    onChange={() =>
                      toggleSelect(item.id)
                    }
                    disabled={deleting || saving}
                    aria-label={`${item.question}を選択`}
                    style={{
                      width: '20px',
                      height: '20px',
                      accentColor: '#269b68',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  />

                  <span
                    style={{
                      color: '#718078',
                      fontSize: '12px',
                    }}
                  >
                    {selectedIds.includes(item.id)
                      ? '選択中'
                      : '削除する場合は選択'}
                  </span>
                </div>

                {/* 復習チェック */}
                <div
                  className="question-list-review-toggle"
                  style={{
                    padding: '10px 14px',
                    background: manualReview
                      ? '#e8f6ed'
                      : 'transparent',
                    borderRadius: '10px',
                    margin: '8px 12px 0',
                  }}
                >
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '9px',
                      color: manualReview
                        ? '#21834f'
                        : '#66766c',
                      fontSize: '13px',
                      fontWeight: 'bold',
                      cursor: onToggleManualReview
                        ? 'pointer'
                        : 'default',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={manualReview}
                      disabled={
                        !onToggleManualReview ||
                        isManualSaving ||
                        deleting
                      }
                      onChange={(e) =>
                        handleToggleManualReview(
                          item,
                          e.target.checked
                        )
                      }
                      style={{
                        width: '19px',
                        height: '19px',
                        accentColor: '#269b68',
                      }}
                    />

                    {isManualSaving
                      ? '保存中...'
                      : manualReview
                        ? '⭐ 復習リストに登録済み'
                        : '☆ 復習リストに追加'}
                  </label>
                </div>

                <button
                  className="question-item-main"
                  onClick={() => {
                    if (editingId === item.id) return

                    setExpandedId(
                      expandedId === item.id
                        ? null
                        : item.id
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

                  {item.chapter && (
                    <p
                      style={{
                        margin: '7px 0 0',
                        color: '#269b68',
                        fontSize: '12px',
                        fontWeight: 'bold',
                      }}
                    >
                      📖 {item.chapter}
                    </p>
                  )}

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
                            changeField(
                              'question',
                              e.target.value
                            )
                          }
                          rows={4}
                        />

                        <label>カテゴリー</label>

                        <select
                          value={editData.category || ''}
                          onChange={(e) =>
                            changeField(
                              'category',
                              e.target.value
                            )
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
                            !categories.includes(
                              editData.category
                            ) && (
                              <option
                                value={editData.category}
                              >
                                {editData.category}
                              </option>
                            )}
                        </select>

                        <label>章・単元</label>

                        <input
                          type="text"
                          value={editData.chapter || ''}
                          onChange={(e) =>
                            changeField(
                              'chapter',
                              e.target.value
                            )
                          }
                          placeholder="例：ホルモン、免疫、二次関数"
                        />

                        <label>難易度</label>

                        <select
                          value={
                            editData.difficulty || 'normal'
                          }
                          onChange={(e) =>
                            changeField(
                              'difficulty',
                              e.target.value
                            )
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
                                type === 'written' || type === 'explain'
                                  ? prev.answer || ''
                                  : '',
                              requiredKeywords: type === 'explain' ? (prev.requiredKeywords || []) : [],
                              options:
                                type === 'written' || type === 'explain'
                                  ? []
                                  : prev.options.length >= 2
                                    ? prev.options
                                    : ['', ''],
                              correctAnswers:
                                type === 'written' || type === 'explain'
                                  ? []
                                  : prev.correctAnswers,
                            }))
                          }}
                        >
                          <option value="written">
                            記述問題
                          </option>
                          <option value="explain">
                            説明せよ問題
                          </option>

                          <option value="single">
                            単一選択
                          </option>

                          <option value="multiple">
                            複数選択
                          </option>
                        </select>

                        {editData.type === 'written' || editData.type === 'explain' ? (
                          <>
                            <label>{editData.type === 'explain' ? '模範解答' : '答え'}</label>

                            <textarea
                              value={editData.answer || ''}
                              onChange={(e) =>
                                changeField(
                                  'answer',
                                  e.target.value
                                )
                              }
                              rows={3}
                            />
                            {editData.type === 'explain' && (
                              <>
                                <label>必須キーワード（1行に1つ）</label>
                                <textarea
                                  value={(editData.requiredKeywords || []).join('\n')}
                                  onChange={(e) => changeField('requiredKeywords', e.target.value.split(/[\n,、]/).map((item) => item.trim()).filter(Boolean))}
                                  rows={4}
                                  placeholder={'光エネルギー\n二酸化炭素\n水\n養分'}
                                />
                              </>
                            )}
                          </>
                        ) : (
                          <>
                            <label>
                              選択肢（正解にチェック）
                            </label>

                            {editData.options.map(
                              (option, index) => (
                                <div
                                  className="edit-option-row"
                                  key={index}
                                >
                                  <input
                                    type="checkbox"
                                    checked={editData.correctAnswers.includes(
                                      index
                                    )}
                                    onChange={() =>
                                      toggleCorrectAnswer(index)
                                    }
                                  />

                                  <input
                                    type="text"
                                    value={option}
                                    placeholder={`選択肢 ${index + 1}`}
                                    onChange={(e) =>
                                      changeOption(
                                        index,
                                        e.target.value
                                      )
                                    }
                                  />

                                  <button
                                    type="button"
                                    onClick={() =>
                                      removeOption(index)
                                    }
                                  >
                                    削除
                                  </button>
                                </div>
                              )
                            )}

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
                            changeField(
                              'explanation',
                              e.target.value
                            )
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
                            {saving
                              ? '保存中...'
                              : '変更を保存'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <strong>難易度</strong>

                        <p>
                          {getDifficultyLabel(
                            item.difficulty
                          )}
                        </p>

                        <strong>章・単元</strong>

                        <p>
                          {item.chapter || '未設定'}
                        </p>

                        <strong>学習状況</strong>

                        <p>
                          間違えた回数：
                          {progress.wrong_count || 0}回
                        </p>

                        <p>
                          苦手スコア：
                          {progress.weakness_score || 0}
                        </p>

                        <p>
                          連続正解：
                          {progress.consecutive_correct || 0}回
                        </p>

                        <p>
                          {progress.mastered
                            ? '🏆 習得済み'
                            : '📘 学習中'}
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

                        <p>
                          {getCorrectAnswer(item)}
                        </p>

                        {item.explanation && (
                          <>
                            <strong>💡 解説</strong>
                            <p>{item.explanation}</p>
                          </>
                        )}

                        <button
                          type="button"
                          className="question-edit-button"
                          onClick={() =>
                            startEditing(item)
                          }
                        >
                          ✏️ この問題を編集
                        </button>

                        <button
                          type="button"
                          className="question-delete"
                          onClick={async () => {
                            if (
                              window.confirm(
                                'この問題を削除する？'
                              )
                            ) {
                              try {
                                const result =
                                  await onDelete(item.id)

                                if (result === false) {
                                  alert(
                                    '問題を削除できませんでした。'
                                  )
                                  return
                                }

                                setSelectedIds((prev) =>
                                  prev.filter(
                                    (id) => id !== item.id
                                  )
                                )

                                setExpandedId(null)
                              } catch (error) {
                                console.error(error)

                                alert(
                                  '問題を削除できませんでした。'
                                )
                              }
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
            )
          })
        )}
      </section>
    </main>
  )
}

export default QuestionList
