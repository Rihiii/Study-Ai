import { useEffect, useState } from 'react'
import AppShell from './app/AppShell.jsx'
import HomePage from './pages/HomePage.jsx'
import PlaceholderPage from './pages/PlaceholderPage.jsx'
import AIQuestionGeneratorPage from './pages/AIQuestionGeneratorPage.jsx'
import AIChatPage from './pages/AIChatPage.jsx'
import QuestionLibraryPage from './pages/QuestionLibraryPage.jsx'
import StudyPage from './pages/StudyPage.jsx'
import MyPage from './pages/MyPage.jsx'
import TemplateLibraryPage from './pages/TemplateLibraryPage.jsx'
import AuthPage from './pages/AuthPage.jsx'
import { authRepository } from './data/authRepository.js'
import { isSupabaseConfigured } from './data/supabaseClient.js'
import { hasIncompleteReminder } from './platform/studySessionStorage.js'

const ROUTES = {
  home: { title: 'ホーム', description: '今日の学習を始めよう。' },
  list: { title: '問題一覧', description: '登録した問題の検索・編集・管理を行います。' },
  study: { title: '暗記モード', description: '最大300問、苦手優先、章・形式・難易度の条件で学習します。' },
  weak: { title: '苦手問題', description: '復習チェックと苦手スコアを使って復習します。' },
  ai: { title: 'AIチャット', description: '学習中の問題・学習履歴・長期メモリと連携します。' },
  register: { title: '問題登録', description: '記述・説明・選択・並べ替え問題を登録します。' },
  bulk: { title: '一括登録', description: '複数の問題をまとめて登録します。' },
  templates: { title: 'テンプレ問題', description: 'V1の785問を参照し、選択して自分の問題集へ追加します。' },
  aiGenerate: { title: 'AI問題生成', description: '写真・PDF・テキスト資料から問題を生成します。' },
  mypage: { title: 'マイページ', description: '学習目標・テーマ・アカウント設定を管理します。' },
}

const NAV_PAGES = ['home', 'list', 'study', 'weak', 'ai']

export default function App() {
  const [authState, setAuthState] = useState(() => ({
    status: isSupabaseConfigured ? 'loading' : 'unconfigured',
    session: null,
    error: '',
  }))
  const [page, setPage] = useState('home')
  const [hasIncompleteStudy, setHasIncompleteStudy] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined
    let active = true

    authRepository.getSession()
      .then((session) => {
        if (active) setAuthState({ status: 'ready', session, error: '' })
      })
      .catch((error) => {
        if (active) setAuthState({ status: 'error', session: null, error: error?.message || 'ログイン状態を確認できませんでした。' })
      })

    const unsubscribe = authRepository.subscribe((_event, session) => {
      if (active) setAuthState({ status: 'ready', session, error: '' })
    })

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  useEffect(() => {
    if (!authState.session?.user?.id) {
      setHasIncompleteStudy(false)
      return
    }
    setHasIncompleteStudy(hasIncompleteReminder(window.localStorage, authState.session.user.id))
  }, [authState.session?.user?.id])

  const navigateTo = (nextPage) => {
    if (ROUTES[nextPage]) setPage(nextPage)
  }

  const handleSignOut = async () => {
    try {
      await authRepository.signOut()
      setPage('home')
    } catch (error) {
      setAuthState((current) => ({
        ...current,
        error: error?.message || 'ログアウトできませんでした。',
      }))
    }
  }

  if (authState.status === 'loading') {
    return (
      <main className="v3-auth-page">
        <section className="v3-auth-card v3-auth-loading">
          <div className="v3-auth-brand-mark"><span>SA</span></div>
          <h1>StudyAI</h1>
          <p>ログイン状態を確認しています。</p>
        </section>
      </main>
    )
  }

  if (authState.status === 'unconfigured') {
    return <AuthPage configured={false} />
  }

  if (!authState.session) {
    return <AuthPage configured initialMessage={authState.error} />
  }

  const route = ROUTES[page] || ROUTES.home
  const isMainTab = NAV_PAGES.includes(page)

  return (
    <AppShell
      activePage={isMainTab ? page : null}
      onNavigate={navigateTo}
      isDark={page === 'ai'}
      hasIncompleteStudy={hasIncompleteStudy}
      userId={authState.session.user.id}
      userEmail={authState.session.user.email || ''}
      onSignOut={handleSignOut}
    >
      {page === 'home' ? (
        <HomePage onNavigate={navigateTo} userId={authState.session.user.id} />
      ) : ['list', 'register', 'bulk'].includes(page) ? (
        <QuestionLibraryPage
          key="question-library"
          userId={authState.session.user.id}
          mode={page}
          onBack={() => setPage('home')}
          onNavigate={navigateTo}
        />
      ) : page === 'study' || page === 'weak' ? (
        <StudyPage
          key={page}
          userId={authState.session.user.id}
          weakOnly={page === 'weak'}
          onBack={() => setPage('home')}
          onIncompleteChange={setHasIncompleteStudy}
        />
      ) : page === 'ai' ? (
        <AIChatPage userId={authState.session.user.id} onBack={() => setPage('home')} />
      ) : page === 'templates' ? (
        <TemplateLibraryPage userId={authState.session.user.id} onBack={() => setPage('home')} />
      ) : page === 'mypage' ? (
        <MyPage
          userId={authState.session.user.id}
          userEmail={authState.session.user.email || ''}
          onBack={() => setPage('home')}
          onSignOut={handleSignOut}
        />
      ) : page === 'aiGenerate' ? (
        <AIQuestionGeneratorPage
          userId={authState.session.user.id}
          onBack={() => setPage('home')}
        />
      ) : (
        <PlaceholderPage
          title={route.title}
          description={route.description}
          onBack={() => setPage('home')}
          isDark={page === 'ai'}
        />
      )}
    </AppShell>
  )
}
