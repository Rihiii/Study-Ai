
import './App.css'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Auth from './Auth'
import QuestionRegister from './QuestionRegister'
import QuestionList from './QuestionList'
import StudyMode from './StudyMode'
import BulkQuestionRegister from './BulkQuestionRegister'

// 下部ナビゲーション
function BottomNav({ page, setPage }) {
  return (
    <nav className="bottom-nav">
      <button
        className={`nav-item ${page === 'home' ? 'active' : ''}`}
        onClick={() => setPage('home')}
      >
        <span>⌂</span>
        <small>ホーム</small>
      </button>

      <button
        className={`nav-item ${page === 'list' ? 'active' : ''}`}
        onClick={() => setPage('list')}
      >
        <span>📚</span>
        <small>問題</small>
      </button>

      <button
        className={`nav-item ${page === 'study' ? 'active' : ''}`}
        onClick={() => setPage('study')}
      >
        <span>🧠</span>
        <small>暗記</small>
      </button>

      <button
        className={`nav-item ${page === 'mypage' ? 'active' : ''}`}
        onClick={() => setPage('mypage')}
      >
        <span>👤</span>
        <small>マイページ</small>
      </button>
    </nav>
  )
}

// マイページ
function MyPage({ questions, onBack, user, onLogout }) {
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
            <strong>{questions.length}<span>問</span></strong>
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
          <p>問題はあなたのアカウントに保存されています！</p>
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
        <span className="menu-description">アカウントからログアウトする</span>
        <span className="menu-arrow">›</span>
      </button>
    </main>
  )
}

function App() {
  const [page, setPage] = useState('home')
  const [session, setSession] = useState(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [questions, setQuestions] = useState([])
  const [loadingQuestions, setLoadingQuestions] = useState(true)

  // ログイン状態の確認
  useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return

      if (error) {
        console.error('ログイン状態の確認に失敗:', error.message)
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

  // 問題をクラウドから読み込む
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
        console.error('問題の読み込みに失敗:', error.message)
        alert('問題を読み込めませんでした: ' + error.message)
        setQuestions([])
      } else {
        setQuestions(
          data.map((row) => ({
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

  // 新しい問題をクラウドに保存
  const handleSave = async (newQuestions) => {
    const questionList = Array.isArray(newQuestions)
      ? newQuestions
      : [newQuestions]

    if (questionList.length === 0) return

    if (!session?.user?.id) {
      throw new Error('ログイン状態を確認できませんでした。')
    }

    const rows = questionList.map((question) => ({
      user_id: session.user.id,
      question_data: question,
    }))

    const { data, error } = await supabase
      .from('questions')
      .insert(rows)
      .select('id, question_data')

    if (error) throw error

    const savedQuestions = data.map((row) => ({
      ...row.question_data,
      cloudId: row.id,
    }))

    setQuestions((prev) => [...prev, ...savedQuestions])

    return savedQuestions
  }

  // 編集した問題をクラウドに保存
  const handleEdit = async (questionId, updatedQuestion) => {
    const target = questions.find((item) => item.id === questionId)

    if (!target?.cloudId) {
      throw new Error('編集する問題を確認できませんでした。')
    }

    const { cloudId, ...questionData } = updatedQuestion

    const { error } = await supabase
      .from('questions')
      .update({ question_data: questionData })
      .eq('id', target.cloudId)

    if (error) throw error

    setQuestions((prev) =>
      prev.map((item) =>
        item.id === questionId
          ? { ...questionData, cloudId: target.cloudId }
          : item
      )
    )
  }

  // 問題をクラウドから削除
  const handleDelete = async (questionId) => {
    const target = questions.find((item) => item.id === questionId)

    if (!target?.cloudId) {
      alert('削除する問題を確認できませんでした。')
      return
    }

    const { error } = await supabase
      .from('questions')
      .delete()
      .eq('id', target.cloudId)

    if (error) {
      alert('削除できませんでした: ' + error.message)
      return
    }

    setQuestions((prev) =>
      prev.filter((item) => item.id !== questionId)
    )
  }

  // ログアウト
  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut()

    if (error) {
      alert('ログアウトできませんでした: ' + error.message)
      return
    }

    setQuestions([])
    setPage('home')
    alert('ログアウトしました！')
  }

  // 認証確認中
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

  // ログインしていない場合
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

  // 問題読み込み中
  if (loadingQuestions) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h1>StudyAI</h1>
          <p>☁️ 問題を読み込んでいるよ...</p>
        </div>
      </div>
    )
  }

  // ページの中身を決定
  let pageContent = null

  if (page === 'register') {
    pageContent = (
      <QuestionRegister
        onBack={() => setPage('home')}
        onSave={handleSave}
      />
    )
  } else if (page === 'bulk') {
    pageContent = (
      <BulkQuestionRegister
        onBack={() => setPage('home')}
        onSave={handleSave}
      />
    )
  } else if (page === 'list') {
    pageContent = (
      <QuestionList
        questions={questions}
        onBack={() => setPage('home')}
        onDelete={handleDelete}
        onEdit={handleEdit}
      />
    )
  } else if (page === 'study') {
    pageContent = (
      <StudyMode
        questions={questions}
        onBack={() => setPage('home')}
      />
    )
  } else if (page === 'mypage') {
    pageContent = (
      <MyPage
        questions={questions}
        user={session.user}
        onBack={() => setPage('home')}
        onLogout={handleLogout}
      />
    )
  } else {
    // ホーム画面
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
            onClick={() => setPage('mypage')}
          >
            👤
          </button>
        </header>

        <main className="main-content">
          <section className="welcome-card">
            <div className="welcome-text">
              <span className="welcome-label">WELCOME STUDENT!!</span>
              <h2>
                今日も一歩ずつ、
                <br />
                学習を進めよう。
              </h2>
              <p>自分のペースで大丈夫！いや、甘えんな</p>
            </div>

            <div className="welcome-icon">🌱</div>
          </section>

          <section className="goal-card">
            <div className="section-heading">
              <div>
                <span className="eyebrow">YOUR PROGRESS</span>
                <h3>今日の学習目標</h3>
              </div>
              <span className="goal-tag">目標 20問</span>
            </div>

            <div className="progress-info">
              <strong>12<span> / 20 問</span></strong>
              <span className="progress-percent">60%</span>
            </div>

            <div className="progress-track">
              <div className="progress-fill" />
            </div>

            <p className="goal-message">
              いい調子！このまま続けよう ✨
            </p>
          </section>

          <section className="stats">
            <div className="stat-card">
              <span className="stat-icon">📚</span>
              <div>
                <p>登録した問題</p>
                <strong>{questions.length}<span>問</span></strong>
              </div>
            </div>

            <div className="stat-card">
              <span className="stat-icon">🎯</span>
              <div>
                <p>今日の正答率</p>
                <strong>78<span>%</span></strong>
              </div>
            </div>
          </section>

          <section className="menu-section">
            <div className="section-heading menu-heading">
              <div>
                <span className="eyebrow">LEARNING MENU</span>
                <h3>学習メニュー</h3>
              </div>
              <span className="menu-note">何から始める？</span>
            </div>

            <div className="menu-grid">
              <button
                className="menu-card register"
                onClick={() => setPage('register')}
              >
                <span className="menu-icon">✏️</span>
                <span className="menu-title">問題を登録</span>
                <span className="menu-description">
                  自分の問題を追加する
                </span>
                <span className="menu-arrow">›</span>
              </button>

              <button
                className="menu-card register"
                onClick={() => setPage('bulk')}
              >
                <span className="menu-icon">📋</span>
                <span className="menu-title">まとめて登録</span>
                <span className="menu-description">
                  複数の問題を一気に追加
                </span>
                <span className="menu-arrow">›</span>
              </button>

              <button
                className="menu-card memorize"
                onClick={() => setPage('study')}
              >
                <span className="menu-icon">🧠</span>
                <span className="menu-title">暗記する</span>
                <span className="menu-description">
                  登録した問題を解く
                </span>
                <span className="menu-arrow">›</span>
              </button>

              <button
                className="menu-card question-list"
                onClick={() => setPage('list')}
              >
                <span className="menu-icon">📖</span>
                <span className="menu-title">問題一覧</span>
                <span className="menu-description">
                  登録した問題を確認
                </span>
                <span className="menu-arrow">›</span>
              </button>

              <button className="menu-card ai-menu">
                <span className="menu-icon">✨</span>
                <span className="menu-title">AI問題生成</span>
                <span className="menu-description">
                  AIが問題を作成する
                </span>
                <span className="menu-arrow">›</span>
              </button>
            </div>
          </section>

          <section className="tip-card">
            <span className="tip-icon">💡</span>
            <div>
              <strong>STUDY TIP</strong>
              <p>毎日少しずつ続けることが、理解への近道！</p>
            </div>
          </section>
        </main>
      </>
    )
  }

  // 下部ナビゲーションはアニメーション付きページの外に配置
  return (
    <>
      <div className={`app ${page === 'home' ? 'home-page' : 'page-shell'}`}>
        {pageContent}
      </div>

      <BottomNav page={page} setPage={setPage} />
    </>
  )
}

export default App
