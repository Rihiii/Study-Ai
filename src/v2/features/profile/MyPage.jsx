import { useEffect, useState } from 'react'

export default function MyPage({
  questions,
  onBack,
  user,
  onLogout,
  dailyGoal,
  onSaveGoal,
  studyTheme,
  onToggleStudyTheme,
}) {
  const [goalInput, setGoalInput] = useState(String(dailyGoal))
  const [savingGoal, setSavingGoal] = useState(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- synchronize the editable field when the server-owned goal changes.
    setGoalInput(String(dailyGoal)
  }, [dailyGoal])

  const handleGoalSave = async () => {
    const value = Number(goalInput)

    if (!Number.isInteger(value) || value < 1 || value > 10000) {
      alert('目標は1〜10000の整数で入力してね。')
      return
    }

    setSavingGoal(true)

    try {
      const success = await onSaveGoal(value)

      if (success) {
        alert('目標問題数を保存したよ！')
      }
    } finally {
      setSavingGoal(false)
    }
  }

  return (
    <main className="main-content">
      <section className="welcome-card">
        <div className="welcome-text">
          <span className="welcome-label">MY PAGE</span>
          <h2>マイページ</h2>
          <p>自分の学習情報を確認しよう！</p>
        </div>
        <div className="welcome-icon">👤</div>
      </section>

      <section className="tip-card theme-setting-card">
        <span className="tip-icon">🎨</span>
        <div className="theme-setting-content">
          <strong>画面テーマ</strong>
          <p>StudyAI全体の表示モードを切り替えます。</p>
          <div className="theme-switch-row">
            <div className="theme-choice-group" role="group" aria-label="画面テーマ">
              <button
                type="button"
                className={`theme-choice-button ${studyTheme === 'light' ? 'selected' : ''}`}
                aria-pressed={studyTheme === 'light'}
                onClick={() => onToggleStudyTheme('light')}
              >
                ☀️ 白モード
              </button>
              <button
                type="button"
                className={`theme-choice-button ${studyTheme === 'dark' ? 'selected' : ''}`}
                aria-pressed={studyTheme === 'dark'}
                onClick={() => onToggleStudyTheme('dark')}
              >
                🌙 黒モード
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="stats">
        <div className="stat-card">
          <span className="stat-icon">📚</span>
          <div>
            <p>登録した問題</p>
            <strong>
              {questions.length}
              <span>問</span>
            </strong>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-icon">🌱</span>
          <div>
            <p>アカウント</p>
            <strong>登録済み</strong>
          </div>
        </div>
      </section>

      <section className="tip-card">
        <span className="tip-icon">🎯</span>
        <div>
          <strong>1日の目標問題数</strong>
          <p>自分に合った目標を設定しよう！</p>

          <div
            style={{
              display: 'flex',
              gap: '8px',
              alignItems: 'center',
              marginTop: '12px',
            }}
          >
            <input
              type="number"
              min="1"
              max="10000"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              style={{
                width: '100px',
                padding: '10px',
                borderRadius: '10px',
                border: '1px solid #ccc',
                fontSize: '16px',
              }}
            />

            <span>問 / 日</span>

            <button
              type="button"
              onClick={handleGoalSave}
              disabled={savingGoal}
              style={{
                padding: '10px 14px',
                border: 'none',
                borderRadius: '10px',
                background: '#269b68',
                color: 'white',
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              {savingGoal ? '保存中...' : '保存'}
            </button>
          </div>
        </div>
      </section>

      <section className="tip-card">
        <span className="tip-icon">✉️</span>
        <div>
          <strong>登録メールアドレス</strong>
          <p>{user?.email}</p>
        </div>
      </section>

      <section className="tip-card">
        <span className="tip-icon">☁️</span>
        <div>
          <strong>クラウド保存</strong>
          <p>
            問題と学習設定はあなたのアカウントに保存されています！
          </p>
        </div>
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

      <button
        type="button"
        className="menu-card register"
        onClick={onLogout}
      >
        <span className="menu-icon">🚪</span>
        <span className="menu-title">ログアウト</span>
        <span className="menu-description">
          アカウントからログアウトする
        </span>
        <span className="menu-arrow">›</span>
      </button>
    </main>
  )
}

// ===================================
// AI報告（ホストアカウント専用）
// ===================================
