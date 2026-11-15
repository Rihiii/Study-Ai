
import './App.css'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

import Auth from './Auth'
import QuestionRegister from './QuestionRegister'
import QuestionList from './QuestionList'
import StudyMode from './StudyMode'
import BulkQuestionRegister from './BulkQuestionRegister'
import WeakQuestions from './WeakQuestions'
import ChatAI from './ChatAI'
import TemplateQuestions from './TemplateQuestions'

// ===================================
// コンポーネント読み込み確認
// ===================================
console.log('StudyAI コンポーネント確認:', {
  Auth: {
    type: typeof Auth,
    isArray: Array.isArray(Auth),
  },
  QuestionRegister: {
    type: typeof QuestionRegister,
    isArray: Array.isArray(QuestionRegister),
  },
  QuestionList: {
    type: typeof QuestionList,
    isArray: Array.isArray(QuestionList),
  },
  StudyMode: {
    type: typeof StudyMode,
    isArray: Array.isArray(StudyMode),
  },
  BulkQuestionRegister: {
    type: typeof BulkQuestionRegister,
    isArray: Array.isArray(BulkQuestionRegister),
  },
  WeakQuestions: {
    type: typeof WeakQuestions,
    isArray: Array.isArray(WeakQuestions),
  },
  ChatAI: {
    type: typeof ChatAI,
    isArray: Array.isArray(ChatAI),
  },
  TemplateQuestions: {
    type: typeof TemplateQuestions,
    isArray: Array.isArray(TemplateQuestions),
  },
})

// ===================================
// 下部ナビゲーション
// ===================================
function BottomNav({ page, navigateTo }) {
  return (
    <nav className="bottom-nav">
      <button
        className={`nav-item ${page === 'home' ? 'active' : ''}`}
        onClick={() => navigateTo('home')}
      >
        <span>⌂</span>
        <small>ホーム</small>
      </button>

      <button
        className={`nav-item ${page === 'list' ? 'active' : ''}`}
        onClick={() => navigateTo('list')}
      >
        <span>📚</span>
        <small>問題</small>
      </button>

      <button
        className={`nav-item ${page === 'study' ? 'active' : ''}`}
        onClick={() => navigateTo('study')}
      >
        <span>🧠</span>
        <small>暗記</small>
      </button>

      <button
        className={`nav-item ${page === 'weak' ? 'active' : ''}`}
        onClick={() => navigateTo('weak')}
      >
        <span>📕</span>
        <small>苦手</small>
      </button>

      <button
        className={`nav-item ${page === 'mypage' ? 'active' : ''}`}
        onClick={() => navigateTo('mypage')}
      >
        <span>👤</span>
        <small>マイページ</small>
      </button>
    </nav>
  )
}

// ===================================
// マイページ
// ===================================
function MyPage({
  questions,
  onBack,
  user,
  onLogout,
  dailyGoal,
  onSaveGoal,
}) {
  const [goalInput, setGoalInput] = useState(String(dailyGoal))
  const [savingGoal, setSavingGoal] = useState(false)

  useEffect(() => {
    setGoalInput(String(dailyGoal))
  }, [dailyGoal])

  const handleGoalSave = async () => {
    const value = Number(goalInput)

    if (!Number.isInteger(value) || value < 1 || value > 10000) {
      alert('目標は1〜10000の整数で入力してね。')
      return
    }

    setSavingGoal(true)

    const success = await onSaveGoal(value)

    setSavingGoal(false)

    if (success) {
      alert('目標問題数を保存したよ！')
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
        <span className="menu-description">
          学習メニューに戻る
        </span>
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
// メインアプリ
// ===================================
function App() {
  // ---------------------------------
  // ページ管理
  // ---------------------------------
  const [page, setPage] = useState('home')
  const [slideDirection, setSlideDirection] = useState('right')

  const navigateTo = (nextPage) => {
    const pageOrder = {
      home: 0,
      list: 1,
      study: 2,
      weak: 3,
      mypage: 4,
      register: 5,
      bulk: 6,
      ai: 7,
      templates: 8,
    }

    if (nextPage === page) return

    setSlideDirection(
      (pageOrder[nextPage] ?? 0) >= (pageOrder[page] ?? 0)
        ? 'right'
        : 'left'
    )

    setPage(nextPage)
  }

  // ---------------------------------
  // 基本データ
  // ---------------------------------
  const [session, setSession] = useState(null)
  const [authChecked, setAuthChecked] = useState(false)

  const [questions, setQuestions] = useState([])
  const [loadingQuestions, setLoadingQuestions] = useState(true)

  // 苦手問題
  const [weakQuestions, setWeakQuestions] = useState([])

  // 学習履歴
  const [studyRecords, setStudyRecords] = useState([])

  // 学習履歴更新通知
  const [studyRecordsVersion, setStudyRecordsVersion] = useState(0)

  // 今日の学習データ
  const [todayStats, setTodayStats] = useState({
    total: 0,
    correct: 0,
  })

  // 1日の目標
  const [dailyGoal, setDailyGoal] = useState(20)

  // ===================================
  // ログイン状態の確認
  // ===================================
  useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return

      if (error) {
        console.error(
          'ログイン状態の確認に失敗:',
          error.message
        )
      }

      setSession(data?.session ?? null)
      setAuthChecked(true)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      setAuthChecked(true)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // ===================================
  // 問題をクラウドから読み込む
  // ===================================
  useEffect(() => {
    const userId = session?.user?.id

    if (!userId) {
      setQuestions([])
      setLoadingQuestions(false)
      return
    }

    let cancelled = false

    const loadQuestions = async () => {
      setLoadingQuestions(true)

      const { data, error } = await supabase
        .from('questions')
        .select('id, question_data')
        .order('created_at', { ascending: true })

      if (cancelled) return

      if (error) {
        console.error(
          '問題の読み込みに失敗:',
          error.message
        )

        alert(
          '問題を読み込めませんでした: ' +
          error.message
        )

        setQuestions([])
      } else {
        setQuestions(
          (data || []).map((row) => ({
            ...row.question_data,
            cloudId: row.id,
          }))
        )
      }

      setLoadingQuestions(false)
    }

    loadQuestions()

    return () => {
      cancelled = true
    }
  }, [session?.user?.id])

  // ===================================
  // 今日の学習データと目標を読み込む
  // ===================================
  useEffect(() => {
    const userId = session?.user?.id

    if (!userId) {
      setTodayStats({
        total: 0,
        correct: 0,
      })

      setDailyGoal(20)
      return
    }

    let cancelled = false

    const loadStudyData = async () => {
      const start = new Date()
      start.setHours(0, 0, 0, 0)

      const end = new Date(start)
      end.setDate(end.getDate() + 1)

      const {
        data: records,
        error: recordsError,
      } = await supabase
        .from('study_records')
        .select('is_correct, created_at')
        .eq('user_id', userId)
        .gte('created_at', start.toISOString())
        .lt('created_at', end.toISOString())

      if (cancelled) return

      if (recordsError) {
        console.error(
          '学習記録の取得に失敗:',
          recordsError.message
        )
      } else {
        const todayRecords = records || []

        const total = todayRecords.length

        const correct = todayRecords.filter(
          (record) => record.is_correct
        ).length

        setTodayStats({
          total,
          correct,
        })
      }

      const {
        data: settings,
        error: settingsError,
      } = await supabase
        .from('study_settings')
        .select('daily_goal')
        .eq('user_id', userId)
        .maybeSingle()

      if (cancelled) return

      if (settingsError) {
        console.error(
          '学習設定の取得に失敗:',
          settingsError.message
        )
        return
      }

      if (settings) {
        setDailyGoal(settings.daily_goal)
      } else {
        const { error: insertError } = await supabase
          .from('study_settings')
          .upsert({
            user_id: userId,
            daily_goal: 20,
          })

        if (cancelled) return

        if (insertError) {
          console.error(
            '初期設定の保存に失敗:',
            insertError.message
          )
        } else {
          setDailyGoal(20)
        }
      }
    }

    loadStudyData()

    return () => {
      cancelled = true
    }
  }, [
    session?.user?.id,
    page,
    studyRecordsVersion,
  ])

  // ===================================
  // 苦手問題と学習履歴を読み込む
  // ===================================
  useEffect(() => {
    const userId = session?.user?.id

    if (!userId) {
      setWeakQuestions([])
      setStudyRecords([])
      return
    }

    let cancelled = false

    const loadWeakQuestions = async () => {
      const { data, error } = await supabase
        .from('study_records')
        .select('question_id, is_correct, created_at')
        .eq('user_id', userId)
        .not('question_id', 'is', null)
        .order('created_at', { ascending: true })

      if (cancelled) return

      if (error) {
        console.error(
          '学習履歴の取得に失敗:',
          error.message
        )

        setStudyRecords([])
        setWeakQuestions([])
        return
      }

      const records = data || []

      // AI分析用の学習履歴
      setStudyRecords(records)

      // 問題ごとの間違い回数を集計
      const counts = {}

      records.forEach((record) => {
        const id = record.question_id

        if (!counts[id]) {
          counts[id] = {
            wrong: 0,
            total: 0,
          }
        }

        counts[id].total += 1

        if (record.is_correct) {
          counts[id].wrong = Math.max(
            0,
            counts[id].wrong - 1
          )
        } else {
          counts[id].wrong += 1
        }
      })

      const result = questions
        .map((question) => {
          const stats = counts[question.cloudId]

          return {
            ...question,
            wrongCount: stats?.wrong || 0,
            totalAttempts: stats?.total || 0,
          }
        })
        .filter((question) => question.wrongCount > 0)
        .sort((a, b) => b.wrongCount - a.wrongCount)

      setWeakQuestions(result)
    }

    loadWeakQuestions()

    return () => {
      cancelled = true
    }
  }, [
    session?.user?.id,
    questions,
    page,
    studyRecordsVersion,
  ])

  // ===================================
  // 目標問題数を保存
  // ===================================
  const handleSaveGoal = async (value) => {
    const userId = session?.user?.id

    if (!userId) {
      alert('ログイン情報を確認できませんでした。')
      return false
    }

    const { error } = await supabase
      .from('study_settings')
      .upsert(
        {
          user_id: userId,
          daily_goal: value,
        },
        {
          onConflict: 'user_id',
        }
      )

    if (error) {
      console.error(
        '目標の保存に失敗:',
        error.message
      )

      alert(
        '目標を保存できませんでした: ' +
        error.message
      )

      return false
    }

    setDailyGoal(value)

    return true
  }

  // ===================================
  // 新しい問題をクラウドに保存
  // ===================================
  const handleSave = async (newQuestions) => {
    const questionList = Array.isArray(newQuestions)
      ? newQuestions
      : [newQuestions]

    if (questionList.length === 0) return []

    if (!session?.user?.id) {
      throw new Error(
        'ログイン状態を確認できませんでした。'
      )
    }

    const rows = questionList.map((question) => ({
      user_id: session.user.id,
      question_data: question,
    }))

    const {
      data,
      error,
    } = await supabase
      .from('questions')
      .insert(rows)
      .select('id, question_data')

    if (error) throw error

    const savedQuestions = (data || []).map((row) => ({
      ...row.question_data,
      cloudId: row.id,
    }))

    setQuestions((prev) => [
      ...prev,
      ...savedQuestions,
    ])

    return savedQuestions
  }

  // ===================================
  // 編集した問題をクラウドに保存
  // ===================================
  const handleEdit = async (questionId, updatedQuestion) => {
    const target = questions.find(
      (item) => item.id === questionId
    )

    if (!target?.cloudId) {
      throw new Error(
        '編集する問題を確認できませんでした。'
      )
    }

    const {
      cloudId,
      ...questionData
    } = updatedQuestion

    const { error } = await supabase
      .from('questions')
      .update({
        question_data: questionData,
      })
      .eq('id', target.cloudId)

    if (error) throw error

    setQuestions((prev) =>
      prev.map((item) =>
        item.id === questionId
          ? {
              ...questionData,
              cloudId: target.cloudId,
            }
          : item
      )
    )
  }

  // ===================================
  // 問題をクラウドから削除
  // ===================================
  const handleDelete = async (questionId) => {
    const target = questions.find(
      (item) => item.id === questionId
    )

    if (!target?.cloudId) {
      alert('削除する問題を確認できませんでした。')
      return
    }

    const { error } = await supabase
      .from('questions')
      .delete()
      .eq('id', target.cloudId)

    if (error) {
      alert(
        '削除できませんでした: ' +
        error.message
      )
      return
    }

    setQuestions((prev) =>
      prev.filter((item) => item.id !== questionId)
    )
  }

  // ===================================
  // ログアウト
  // ===================================
  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut()

    if (error) {
      alert(
        'ログアウトできませんでした: ' +
        error.message
      )
      return
    }

    setQuestions([])
    setWeakQuestions([])
    setStudyRecords([])

    setTodayStats({
      total: 0,
      correct: 0,
    })

    setDailyGoal(20)

    navigateTo('home')

    alert('ログアウトしました！')
  }

  // ===================================
  // 認証確認中
  // ===================================
  if (!authChecked) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h1>StudyAI</h1>
          <p>読み込み中...</p>
        </div>
      </div>
    )
  }

  // ===================================
  // ログインしていない場合
  // ===================================
  if (!session) {
    return (
      <Auth
        onLogin={async () => {
          const { data } = await supabase.auth.getSession()
          setSession(data.session)
        }}
      />
    )
  }

  // ===================================
  // 問題読み込み中
  // ===================================
  if (loadingQuestions) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h1>StudyAI</h1>
          <p>☁️ 問題を読み込んでいます...</p>
        </div>
      </div>
    )
  }

  // ===================================
  // 今日の正答率
  // ===================================
  const accuracy = todayStats.total > 0
    ? Math.round(
        (todayStats.correct / todayStats.total) * 100
      )
    : 0

  // ===================================
  // 今日の目標達成率
  // ===================================
  const goalPercentage = dailyGoal > 0
    ? Math.min(
        Math.round(
          (todayStats.total / dailyGoal) * 100
        ),
        100
      )
    : 0

  // ===================================
  // ページの中身を決定
  // ===================================
  let pageContent = null

  // ---------------------------------
  // テンプレ問題
  // ---------------------------------
  if (page === 'templates') {
    pageContent = (
      <TemplateQuestions
        questions={questions}
        onBack={() => navigateTo('home')}
        onSave={handleSave}
      />
    )
  }

  // ---------------------------------
  // AIアシスタント
  // ---------------------------------
  else if (page === 'ai') {
    pageContent = (
      <ChatAI
        questions={questions}
        studyRecords={studyRecords}
        userId={session.user.id}
        onStudyRecordSaved={() => {
          setStudyRecordsVersion((prev) => prev + 1)
        }}
        onBack={() => navigateTo('home')}
      />
    )
  }

  // ---------------------------------
  // 問題登録
  // ---------------------------------
  else if (page === 'register') {
    pageContent = (
      <QuestionRegister
        onBack={() => navigateTo('home')}
        onSave={handleSave}
      />
    )
  }

  // ---------------------------------
  // まとめて登録
  // ---------------------------------
  else if (page === 'bulk') {
    pageContent = (
      <BulkQuestionRegister
        onBack={() => navigateTo('home')}
        onSave={handleSave}
      />
    )
  }

  // ---------------------------------
  // 問題一覧
  // ---------------------------------
  else if (page === 'list') {
    pageContent = (
      <QuestionList
        questions={questions}
        onBack={() => navigateTo('home')}
        onDelete={handleDelete}
        onEdit={handleEdit}
      />
    )
  }

  // ---------------------------------
  // 学習モード
  // ---------------------------------
  else if (page === 'study') {
    pageContent = (
      <StudyMode
        questions={questions}
        userId={session.user.id}
        onBack={() => navigateTo('home')}
        onAnswerSaved={(isCorrect) => {
          setTodayStats((prev) => ({
            total: prev.total + 1,
            correct: prev.correct + (isCorrect ? 1 : 0),
          }))
        }}
      />
    )
  }

  // ---------------------------------
  // 苦手問題
  // ---------------------------------
  else if (page === 'weak') {
    pageContent = (
      <WeakQuestions
        questions={weakQuestions}
        onBack={() => navigateTo('home')}
      />
    )
  }

  // ---------------------------------
  // マイページ
  // ---------------------------------
  else if (page === 'mypage') {
    pageContent = (
      <MyPage
        questions={questions}
        user={session.user}
        onBack={() => navigateTo('home')}
        onLogout={handleLogout}
        dailyGoal={dailyGoal}
        onSaveGoal={handleSaveGoal}
      />
    )
  }

  // ---------------------------------
  // ホーム画面
  // ---------------------------------
  else {
    pageContent = (
      <>
        <header className="header">
          <div className="logo">
            <div className="logo-icon">✦</div>

            <div>
              <h1>Study AI</h1>
              <p>LEVEL UP!!</p>
            </div>
          </div>

          <button
            className="profile-button"
            onClick={() => navigateTo('mypage')}
          >
            👤
          </button>
        </header>

        <main className="main-content">
          {/* ウェルカムカード */}
          <section className="welcome-card">
            <div className="welcome-text">
              <span className="welcome-label">
                WELCOME STUDENT!!
              </span>

              <h2>
                今日も一歩ずつ、
                <br />
                学習を進めよう。
              </h2>

              <p>
                自分のペースで大丈夫！いや、甘えんな
              </p>
            </div>

            <div className="welcome-icon">🌱</div>
          </section>

          {/* 今日の学習目標 */}
          <section className="goal-card">
            <div className="section-heading">
              <div>
                <span className="eyebrow">
                  YOUR PROGRESS
                </span>

                <h3>今日の学習目標</h3>
              </div>

              <span className="goal-tag">
                目標 {dailyGoal}問
              </span>
            </div>

            <div className="progress-info">
              <strong>
                {todayStats.total}
                <span> / {dailyGoal} 問</span>
              </strong>

              <span className="progress-percent">
                {goalPercentage}%
              </span>
            </div>

            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${goalPercentage}%`,
                }}
              />
            </div>

            <p className="goal-message">
              {todayStats.total >= dailyGoal
                ? '🎉 今日の目標達成！すばらしい！'
                : todayStats.total === 0
                  ? '今日の学習を始めてみよう！'
                  : 'いい調子！このまま続けよう ✨'}
            </p>
          </section>

          {/* 学習統計 */}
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
              <span className="stat-icon">🎯</span>

              <div>
                <p>今日の正答率</p>

                <strong>
                  {accuracy}
                  <span>%</span>
                </strong>
              </div>
            </div>
          </section>

          {/* 学習メニュー */}
          <section className="menu-section">
            <div className="section-heading menu-heading">
              <div>
                <span className="eyebrow">
                  LEARNING MENU
                </span>

                <h3>学習メニュー</h3>
              </div>

              <span className="menu-note">
                何から始める？
              </span>
            </div>

            <div className="menu-grid">
              {/* 問題登録 */}
              <button
                className="menu-card register"
                onClick={() => navigateTo('register')}
              >
                <span className="menu-icon">✏️</span>
                <span className="menu-title">
                  問題を登録
                </span>
                <span className="menu-description">
                  自分の問題を追加する
                </span>
                <span className="menu-arrow">›</span>
              </button>

              {/* まとめて登録 */}
              <button
                className="menu-card register"
                onClick={() => navigateTo('bulk')}
              >
                <span className="menu-icon">📋</span>
                <span className="menu-title">
                  まとめて登録
                </span>
                <span className="menu-description">
                  複数の問題を一気に追加
                </span>
                <span className="menu-arrow">›</span>
              </button>

              {/* 暗記 */}
              <button
                className="menu-card memorize"
                onClick={() => navigateTo('study')}
              >
                <span className="menu-icon">🧠</span>
                <span className="menu-title">
                  暗記する
                </span>
                <span className="menu-description">
                  登録した問題を解く
                </span>
                <span className="menu-arrow">›</span>
              </button>

              {/* 問題一覧 */}
              <button
                className="menu-card question-list"
                onClick={() => navigateTo('list')}
              >
                <span className="menu-icon">📖</span>
                <span className="menu-title">
                  問題一覧
                </span>
                <span className="menu-description">
                  登録した問題を確認
                </span>
                <span className="menu-arrow">›</span>
              </button>

              {/* 苦手分野 */}
              <button
                className="menu-card question-list"
                onClick={() => navigateTo('weak')}
              >
                <span className="menu-icon">📕</span>
                <span className="menu-title">
                  苦手分野
                </span>
                <span className="menu-description">
                  間違えた問題を復習する
                </span>
                <span className="menu-arrow">›</span>
              </button>

              {/* テンプレ問題 */}
              <button
                className="menu-card question-list"
                onClick={() => navigateTo('templates')}
              >
                <span className="menu-icon">📚</span>
                <span className="menu-title">
                  テンプレ問題
                </span>
                <span className="menu-description">
                  収録された問題を追加する
                </span>
                <span className="menu-arrow">›</span>
              </button>

              {/* AIアシスタント */}
              <button
                className="menu-card ai-menu"
                onClick={() => navigateTo('ai')}
              >
                <span className="menu-icon">✨</span>
                <span className="menu-title">
                  AIアシスタント
                </span>
                <span className="menu-description">
                  AIに質問・相談する
                </span>
                <span className="menu-arrow">›</span>
              </button>
            </div>
          </section>

          {/* 学習のヒント */}
          <section className="tip-card">
            <span className="tip-icon">💡</span>

            <div>
              <strong>STUDY TIP</strong>

              <p>
                毎日少しずつ続けることが、理解への近道！
              </p>
            </div>
          </section>
        </main>
      </>
    )
  }

  // ===================================
  // 画面表示
  // ===================================
  return (
    <>
      <div
        className={`app ${
          page === 'ai'
            ? 'ai-page'
            : page === 'home'
              ? 'home-page'
              : 'page-shell'
        }`}
      >
        <div
          key={page}
          className={`page-transition slide-${slideDirection}`}
        >
          {pageContent}
        </div>
      </div>

      {/* AI画面以外では下部ナビゲーションを表示 */}
      {page !== 'ai' && (
        <BottomNav
          page={page}
          navigateTo={navigateTo}
        />
      )}
    </>
  )
}

export default App
