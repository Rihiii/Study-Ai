
import './WeakQuestions.css'

function WeakQuestions({ questions, onBack }) {
  return (
    <main className="main-content weak-page">
      <section className="welcome-card">
        <div className="welcome-text">
          <span className="welcome-label">WEAK QUESTIONS</span>
          <h2>苦手問題</h2>
          <p>間違えた問題を復習して、苦手を克服しよう！</p>
        </div>
        <div className="welcome-icon">📕</div>
      </section>

      <section className="stats">
        <div className="stat-card">
          <span className="stat-icon">📝</span>
          <div>
            <p>苦手な問題</p>
            <strong>{questions.length}<span>問</span></strong>
          </div>
        </div>
      </section>

      <section className="weak-list-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">REVIEW LIST</span>
            <h3>復習する問題</h3>
          </div>
        </div>

        {questions.length === 0 ? (
          <div className="weak-empty">
            <div>🎉</div>
            <h3>苦手問題はまだありません！</h3>
            <p>問題を解いて、復習が必要な問題を見つけよう。</p>
          </div>
        ) : (
          <div className="weak-list">
            {questions.map((question, index) => (
              <article
                className="weak-question-card"
                key={question.cloudId || index}
              >
                <div className="weak-card-top">
                  <span className="weak-number">
                    #{index + 1}
                  </span>
                  <span className="weak-count">
                    {question.wrongCount}回間違い
                  </span>
                </div>

                <h3>
                  {question.question ||
                    question.text ||
                    question.title ||
                    '問題文を確認できません'}
                </h3>

                <p className="weak-category">
                  {question.category || question.subject || 'カテゴリー未設定'}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <button
        type="button"
        className="menu-card register"
        onClick={onBack}
      >
        <span className="menu-icon">🏠</span>
        <span className="menu-title">ホームに戻る</span>
        <span className="menu-description">学習メニューに戻る</span>
        <span className="menu-arrow">›</span>
      </button>
    </main>
  )
}

export default WeakQuestions
