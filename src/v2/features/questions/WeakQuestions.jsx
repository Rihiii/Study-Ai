
import './WeakQuestions.css'

function WeakQuestions({ questions = [], onBack, onStartPractice }) {
  const getQuestionText = (question) => {
    return (
      question.question ||
      question.text ||
      question.title ||
      '問題文を確認できません'
    )
  }

  const getWrongCount = (question) => {
    return Number(
      question.wrongCount ??
      question.wrong_count ??
      0
    )
  }

  const getWeaknessScore = (question) => {
    return Number(
      question.weaknessScore ??
      question.weakness_score ??
      0
    )
  }

  const getConsecutiveCorrect = (question) => {
    return Number(
      question.consecutiveCorrect ??
      question.consecutive_correct ??
      0
    )
  }

  const getCategory = (question) => {
    return (
      question.category ||
      question.subject ||
      'カテゴリー未設定'
    )
  }

  const getChapter = (question) => {
    return question.chapter || ''
  }

  const getWeaknessLabel = (score) => {
    if (score >= 5) return '重点復習'
    if (score >= 3) return '苦手'
    if (score >= 1) return '復習中'
    return '克服済み'
  }

  const getWeaknessClass = (score) => {
    if (score >= 5) return 'weak-level-high'
    if (score >= 3) return 'weak-level-medium'
    if (score >= 1) return 'weak-level-low'
    return 'weak-level-cleared'
  }

  const totalWrongCount = questions.reduce(
    (total, question) =>
      total + getWrongCount(question),
    0
  )

  const totalWeaknessScore = questions.reduce(
    (total, question) =>
      total + getWeaknessScore(question),
    0
  )

  return (
    <main className="main-content weak-page">

      {/* ヘッダー */}
      <section className="welcome-card">
        <div className="welcome-text">
          <span className="welcome-label">
            WEAK QUESTIONS
          </span>

          <h2>苦手問題</h2>

          <p>
            間違えた問題を復習して、苦手を克服しよう！
          </p>
        </div>

        <div className="welcome-icon">📕</div>
      </section>

      <button
        type="button"
        className="show-answer-button"
        onClick={onStartPractice}
        disabled={questions.length === 0}
        style={{
          width: '100%',
          margin: '16px 0 20px',
          padding: '17px 20px',
          border: 'none',
          borderRadius: '16px',
          background: questions.length > 0 ? 'linear-gradient(135deg, #15945b, #32bd7b)' : '#b8c5bd',
          color: '#fff',
          fontSize: '16px',
          fontWeight: 800,
          boxShadow: '0 8px 20px rgba(24, 150, 91, .18)',
          cursor: questions.length > 0 ? 'pointer' : 'not-allowed',
        }}
      >
        🧠 苦手問題だけを解く
        <span style={{ display: 'block', marginTop: '4px', fontSize: '12px', fontWeight: 500, opacity: .92 }}>
          カテゴリー・章を選んで集中復習
        </span>
      </button>

      {/* 統計 */}
      <section className="stats">

        <div className="stat-card">
          <span className="stat-icon">📝</span>

          <div>
            <p>復習が必要な問題</p>
            <strong>
              {questions.length}
              <span>問</span>
            </strong>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-icon">❌</span>

          <div>
            <p>累計の間違い</p>
            <strong>
              {totalWrongCount}
              <span>回</span>
            </strong>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-icon">🧠</span>

          <div>
            <p>現在の苦手度合計</p>
            <strong>
              {totalWeaknessScore}
              <span>ポイント</span>
            </strong>
          </div>
        </div>

      </section>

      {/* 復習リスト */}
      <section className="weak-list-section">

        <div className="section-heading">
          <div>
            <span className="eyebrow">
              REVIEW LIST
            </span>

            <h3>復習する問題</h3>
          </div>
        </div>

        {questions.length === 0 ? (
          <div className="weak-empty">
            <div>🎉</div>

            <h3>
              苦手問題はまだありません！
            </h3>

            <p>
              問題を解いて、復習が必要な問題を見つけよう。
            </p>
          </div>
        ) : (
          <div className="weak-list">

            {questions.map((question, index) => {
              const wrongCount = getWrongCount(question)
              const weaknessScore = getWeaknessScore(question)
              const consecutiveCorrect =
                getConsecutiveCorrect(question)

              const category = getCategory(question)
              const chapter = getChapter(question)

              return (
                <article
                  className="weak-question-card"
                  key={
                    question.cloudId ||
                    question.id ||
                    index
                  }
                >

                  {/* 問題番号と苦手度 */}
                  <div className="weak-card-top">

                    <span className="weak-number">
                      #{index + 1}
                    </span>

                    <span className="weak-count">
                      {wrongCount}回間違い
                    </span>

                  </div>

                  {/* 問題文 */}
                  <h3>
                    {getQuestionText(question)}
                  </h3>

                  {/* カテゴリー・単元 */}
                  <p className="weak-category">
                    📚 {category}
                    {chapter ? ` / ${chapter}` : ''}
                  </p>

                  {/* 苦手度 */}
                  <div className="weak-progress-info">

                    <div className="weak-progress-heading">
                      <span>現在の苦手度</span>

                      <strong
                        className={getWeaknessClass(weaknessScore)}
                      >
                        {getWeaknessLabel(weaknessScore)}
                      </strong>
                    </div>

                    <div className="weak-progress-bar">
                      <div
                        className="weak-progress-fill"
                        style={{
                          width: `${Math.min(
                            weaknessScore * 10,
                            100
                          )}%`,
                        }}
                      />
                    </div>

                    <p className="weak-score-text">
                      苦手度：{weaknessScore}ポイント
                    </p>

                  </div>

                  {/* 学習状況 */}
                  <div className="weak-learning-info">

                    <div>
                      <span>🔥 連続正解</span>
                      <strong>
                        {consecutiveCorrect}回
                      </strong>
                    </div>

                    <div>
                      <span>📊 累計ミス</span>
                      <strong>
                        {wrongCount}回
                      </strong>
                    </div>

                  </div>

                  {question.manualReview && (
                    <p className="weak-manual-label">
                      📌 手動チェック済み
                    </p>
                  )}

                </article>
              )
            })}

          </div>
        )}

      </section>

      {/* ホームに戻る */}
      <button
        type="button"
        className="menu-card register"
        onClick={onBack}
      >
        <span className="menu-icon">🏠</span>

        <span className="menu-title">
          ホームに戻る
        </span>

        <span className="menu-description">
          学習メニューに戻る
        </span>

        <span className="menu-arrow">›</span>
      </button>

    </main>
  )
}

export default WeakQuestions
