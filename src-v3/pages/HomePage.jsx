import { useEffect, useMemo, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { questionRepository } from '../data/questionRepository.js'
import { studyRecordRepository } from '../data/studyRecordRepository.js'
import { studySettingsRepository } from '../data/studySettingsRepository.js'

const ACTIONS = [
  { id: 'register', label: '問題を登録', detail: '1問ずつ作成', icon: 'plus' },
  { id: 'bulk', label: 'まとめて登録', detail: '複数問を一度に', icon: 'book' },
  { id: 'study', label: '暗記モード', detail: '今日の学習を始める', icon: 'brain' },
  { id: 'list', label: '問題一覧', detail: '登録した問題を管理', icon: 'book' },
  { id: 'weak', label: '苦手問題', detail: '復習したい問題を確認', icon: 'chart' },
  { id: 'templates', label: 'テンプレ問題', detail: '収録問題を追加', icon: 'sparkles' },
  { id: 'aiGenerate', label: 'AI問題生成', detail: '資料から問題を作成', icon: 'sparkles' },
  { id: 'ai', label: 'AIチャット', detail: '学習の質問・解説', icon: 'brain' },
  { id: 'mypage', label: 'マイページ', detail: '目標・テーマ・設定', icon: 'chart' },
]

function japanDate(value) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(value))
}

export default function HomePage({ onNavigate, userId }) {
  const [stats, setStats] = useState({ total: 0, today: 0, correct: 0, goal: 20, recent: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      questionRepository.listForUser(userId),
      studyRecordRepository.listForUser(userId),
      studySettingsRepository.getDailyGoal(userId),
    ]).then(([questions, records, goal]) => {
      if (!active) return
      const today = japanDate(new Date())
      const todayRecords = records.filter(record => record.created_at && japanDate(record.created_at) === today)
      const correct = records.filter(record => record.is_correct === true).length
      const recent = [...records].reverse().slice(0, 3)
      setStats({
        total: questions.length,
        today: todayRecords.length,
        correct: records.length ? Math.round(correct / records.length * 100) : 0,
        goal,
        recent,
      })
    }).catch(err => { if (active) setError(err?.message || '学習状況を読み込めませんでした。') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [userId])

  const goalPercent = useMemo(() => Math.min(100, Math.round(stats.today / Math.max(1, stats.goal) * 100)), [stats.today, stats.goal])

  return (
    <div className="v3-home-page">
      <header className="v3-home-header">
        <div className="v3-brand-mark"><Icon name="sparkles" size={20} /></div>
        <div><p className="v3-eyebrow">YOUR PERSONAL LEARNING SPACE</p><h1>StudyAI</h1></div>
      </header>

      <section className="v3-welcome-card">
        <div className="v3-welcome-copy">
          <span className="v3-section-kicker">STUDY SESSION</span>
          <h2>今日の学習を始めよう。</h2>
          <p>問題・学習履歴・AIサポートをひとつにつなぐ学習スペース。</p>
        </div>
        <button type="button" className="v3-primary-button" onClick={() => onNavigate('study')}>学習を始める <Icon name="arrow" size={18} /></button>
      </section>

      <section className="v3-dashboard-section">
        <div className="v3-section-heading"><div><span className="v3-section-kicker">YOUR PROGRESS</span><h2>今日の学習状況</h2></div></div>
        {loading ? <p className="v3-dashboard-loading">学習データを読み込んでいます…</p> : <>
          <div className="v3-dashboard-stats">
            <article className="v3-dashboard-stat"><span>今日解いた問題</span><strong>{stats.today}<small>問</small></strong></article>
            <article className="v3-dashboard-stat"><span>登録問題</span><strong>{stats.total}<small>問</small></strong></article>
            <article className="v3-dashboard-stat"><span>累計正答率</span><strong>{stats.correct}<small>%</small></strong></article>
          </div>
          <article className="v3-goal-card">
            <div><span>DAILY GOAL</span><strong>{stats.today} / {stats.goal}問</strong></div>
            <div className="v3-goal-track"><span style={{ width: goalPercent + '%' }} /></div>
            <small>{goalPercent >= 100 ? '今日の目標を達成しました！' : '目標まであと' + Math.max(0, stats.goal - stats.today) + '問'}</small>
          </article>
        </>}
        {error && <p className="v3-dashboard-error" role="alert">{error}</p>}
      </section>

      <div className="v3-section-heading"><div><span className="v3-section-kicker">QUICK ACCESS</span><h2>学習メニュー</h2></div></div>
      <section className="v3-action-grid" aria-label="学習メニュー">
        {ACTIONS.map(action => <button type="button" className="v3-action-card" key={action.id} onClick={() => onNavigate(action.id)}>
          <span className="v3-action-icon"><Icon name={action.icon} size={21} /></span>
          <span className="v3-action-copy"><strong>{action.label}</strong><small>{action.detail}</small></span>
          <span className="v3-action-arrow"><Icon name="arrow" size={16} /></span>
        </button>)}
      </section>
    </div>
  )
}
