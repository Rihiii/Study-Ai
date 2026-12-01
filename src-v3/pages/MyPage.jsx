import { useEffect, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { studySettingsRepository } from '../data/studySettingsRepository.js'

export default function MyPage({ userId, userEmail, onBack, onSignOut }) {
  const [dailyGoal, setDailyGoal] = useState('20')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    studySettingsRepository.getDailyGoal(userId)
      .then((goal) => {
        if (active) setDailyGoal(String(goal))
      })
      .catch((reason) => {
        if (active) setError(reason?.message || '学習目標を読み込めませんでした。')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [userId])

  const saveGoal = async (event) => {
    event.preventDefault()
    const numericGoal = Number(dailyGoal)
    if (!Number.isInteger(numericGoal) || numericGoal < 1 || numericGoal > 10000) {
      setError('目標は1〜10000問の整数で入力してください。')
      setMessage('')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')
    try {
      const saved = await studySettingsRepository.saveDailyGoal(userId, numericGoal)
      setDailyGoal(String(saved.daily_goal))
      setMessage('1日の学習目標を保存しました。')
    } catch (reason) {
      setError(reason?.message || '学習目標を保存できませんでした。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="v3-mypage">
      <header className="v3-mypage-header">
        <button type="button" className="v3-mypage-back" onClick={onBack} aria-label="ホームへ戻る">
          <Icon name="arrow" size={19} />
        </button>
        <div>
          <span className="v3-section-kicker">YOUR ACCOUNT</span>
          <h1>マイページ</h1>
        </div>
      </header>

      <section className="v3-mypage-profile">
        <span className="v3-mypage-avatar"><Icon name="user" size={25} /></span>
        <div className="v3-mypage-profile-copy">
          <strong>StudyAI アカウント</strong>
          <span>{userEmail || 'メールアドレス未設定'}</span>
        </div>
      </section>

      <section className="v3-mypage-section">
        <div className="v3-mypage-section-heading">
          <span className="v3-mypage-section-icon"><Icon name="target" size={19} /></span>
          <div><h2>毎日の学習目標</h2><p>ホーム画面の目標表示にも反映されます。</p></div>
        </div>
        <form className="v3-mypage-goal-form" onSubmit={saveGoal}>
          <label htmlFor="v3-daily-goal">1日に解く問題数</label>
          <div className="v3-mypage-goal-control">
            <input
              id="v3-daily-goal"
              type="number"
              inputMode="numeric"
              min="1"
              max="10000"
              step="1"
              value={dailyGoal}
              onChange={(event) => setDailyGoal(event.target.value)}
              disabled={loading || saving}
            />
            <span>問 / 日</span>
          </div>
          <button type="submit" className="v3-mypage-save" disabled={loading || saving}>
            {saving ? '保存しています…' : loading ? '読み込み中…' : '目標を保存'}
          </button>
        </form>
        {message && <p className="v3-mypage-feedback is-success" role="status">{message}</p>}
        {error && <p className="v3-mypage-feedback is-error" role="alert">{error}</p>}
      </section>

      <section className="v3-mypage-section v3-mypage-account-section">
        <div className="v3-mypage-section-heading">
          <span className="v3-mypage-section-icon"><Icon name="shield" size={19} /></span>
          <div><h2>アカウント</h2><p>この端末のStudyAIからログアウトします。</p></div>
        </div>
        <button type="button" className="v3-mypage-signout" onClick={onSignOut}>
          ログアウト <Icon name="log-out" size={17} />
        </button>
      </section>
    </section>
  )
}
