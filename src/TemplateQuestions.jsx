
import { useState } from 'react'
import templateQuestions from './templateQuestionData'

function TemplateQuestions({
  onBack,
  onSave,
  questions = [],
}) {
  const [selectedCategory, setSelectedCategory] = useState('すべて')
  const [selectedQuestion, setSelectedQuestion] = useState(null)
  const [saving, setSaving] = useState(false)
  const [addedIds, setAddedIds] = useState([])

  // カテゴリー一覧
  const categories = [
    'すべて',
    ...new Set(
      templateQuestions.map((q) => q.category)
    ),
  ]

  // カテゴリーで問題を絞り込む
  const filteredQuestions =
    selectedCategory === 'すべて'
      ? templateQuestions
      : templateQuestions.filter(
          (q) => q.category === selectedCategory
        )

  // 追加済みか確認
  const isAdded = (id) => {
    return (
      addedIds.includes(id) ||
      questions.some((q) => q.templateId === id)
    )
  }

  // 自分の問題集に追加
  const handleAdd = async () => {
    if (!selectedQuestion || saving) return

    if (isAdded(selectedQuestion.id)) {
      alert('この問題はすでに追加されています！')
      return
    }

    setSaving(true)

    try {
      const newQuestion = {
        ...selectedQuestion,
        id: Date.now(),
        templateId: selectedQuestion.id,
      }

      await onSave(newQuestion)

      setAddedIds((prev) => [
        ...prev,
        selectedQuestion.id,
      ])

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

  return (
    <main
      style={{
        padding: '20px',
        paddingBottom: '100px',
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
                key={category}
                onClick={() =>
                  setSelectedCategory(category)
                }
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

          {/* 問題一覧 */}
          <h3>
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
              display: 'grid',
              gap: '12px',
            }}
          >
            {filteredQuestions.map((q, index) => (
              <button
                type="button"
                key={q.id}
                onClick={() => setSelectedQuestion(q)}
                style={{
                  textAlign: 'left',
                  background: 'white',
                  border: '1px solid #e2ebe5',
                  borderRadius: '16px',
                  padding: '17px',
                  cursor: 'pointer',
                  boxShadow: '0 3px 10px rgba(0,0,0,0.04)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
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
                    {q.type === 'written'
                      ? '✏️ 記述'
                      : '🔘 選択'}
                  </span>
                </div>

                <strong
                  style={{
                    display: 'block',
                    color: '#263b30',
                    lineHeight: 1.6,
                  }}
                >
                  {index + 1}. {q.question}
                </strong>

                <div
                  style={{
                    textAlign: 'right',
                    color: '#269b68',
                    marginTop: '10px',
                    fontWeight: 'bold',
                  }}
                >
                  詳細を見る ›
                </div>

                {isAdded(q.id) && (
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
              </button>
            ))}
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
