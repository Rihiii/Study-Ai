import { useState } from 'react'
import AppShell from './app/AppShell.jsx'
import HomePage from './pages/HomePage.jsx'
import PlaceholderPage from './pages/PlaceholderPage.jsx'

const ROUTES = {
  home: {
    title: 'ホーム',
    description: '今日の学習を始めよう。',
  },
  list: {
    title: '問題一覧',
    description: '登録した問題の検索・編集・管理を行います。',
  },
  study: {
    title: '暗記モード',
    description: '最大300問、苦手優先、章・形式・難易度の条件で学習します。',
  },
  weak: {
    title: '苦手問題',
    description: '復習チェックと苦手スコアを使って復習します。',
  },
  ai: {
    title: 'AIチャット',
    description: '学習中の問題・学習履歴・長期メモリと連携します。',
  },
  register: {
    title: '問題登録',
    description: '記述・説明・選択・並べ替え問題を登録します。',
  },
  bulk: {
    title: '一括登録',
    description: '複数の問題をまとめて登録します。',
  },
  templates: {
    title: 'テンプレ問題',
    description: 'V1の785問を参照し、選択して自分の問題集へ追加します。',
  },
  aiGenerate: {
    title: 'AI問題生成',
    description: '写真・PDF・テキスト資料から問題を生成します。',
  },
  pythonLab: {
    title: 'Python Lab',
    description: '隔離されたPython実行環境で学習用コードを動かします。',
  },
  mypage: {
    title: 'マイページ',
    description: '学習目標・テーマ・アカウント設定を管理します。',
  },
}

const NAV_PAGES = ['home', 'list', 'study', 'weak', 'ai']

export default function App() {
  const [page, setPage] = useState('home')
  const route = ROUTES[page] || ROUTES.home
  const isMainTab = NAV_PAGES.includes(page)

  const navigateTo = (nextPage) => {
    if (ROUTES[nextPage]) setPage(nextPage)
  }

  return (
    <AppShell
      activePage={isMainTab ? page : null}
      onNavigate={navigateTo}
      isDark={page === 'ai'}
      hasIncompleteStudy={false}
    >
      {page === 'home' ? (
        <HomePage onNavigate={navigateTo} />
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
