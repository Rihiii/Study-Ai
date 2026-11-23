
import './App.css'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from './supabase'

import Auth from './Auth'
import QuestionRegister from './QuestionRegister'
import QuestionList from './QuestionList'
import StudyMode from './StudyMode'
import BulkQuestionRegister from './BulkQuestionRegister'
import AIQuestionGenerator from './AIQuestionGenerator'
import WeakQuestions from './WeakQuestions'
import ChatAI from './ChatAI'
import TemplateQuestions from './TemplateQuestions'
import PythonLab from './PythonLab'
import CapabilityDevelopmentCenter from './components/CapabilityDevelopmentCenter'
import GeminiUsagePage from './components/GeminiUsagePage'
import StudyIcon from './components/StudyIcon'
import { analyzeImprovementObservations, buildImprovementProposal } from './ai/selfImprovement'
import {
  analyzeJavaScript,
  buildFileGenerationPrompt,
  getJavaScriptSyntaxCatalog,
  runCodeGenerationSelfTests,
  validateGeneratedCode,
  generateImprovementCodeCandidate,
} from './ai/codeGeneration'
import { analyzeSourceFile, analyzeProjectSources } from './ai/codeUnderstanding'
import { buildDevelopmentReasoningReport, validateDevelopmentReasoningReport, runDevelopmentReasoningSelfTests } from './ai/developmentReasoning'

const HOST_ACCOUNT_EMAIL = '23j116@kaetsuariake.ed.jp'

// ===================================
// コンポーネント読み込み確認
// ===================================
console.log('StudyAI コンポーネント確認:', {
  Auth: typeof Auth,
  QuestionRegister: typeof QuestionRegister,
  QuestionList: typeof QuestionList,
  StudyMode: typeof StudyMode,
  BulkQuestionRegister: typeof BulkQuestionRegister,
  AIQuestionGenerator: typeof AIQuestionGenerator,
  WeakQuestions: typeof WeakQuestions,
  ChatAI: typeof ChatAI,
  TemplateQuestions: typeof TemplateQuestions,
})

// ===================================
// 学習進捗の初期値
// ===================================
const createEmptyProgress = (questionId) => ({
  question_id: String(questionId),
  wrong_count: 0,
  weakness_score: 0,
  consecutive_correct: 0,
  mastered: false,
  manual_review: false,
  last_answered_at: null,
  last_asked_at: null,
})

// ===================================
// 問題IDを統一して取得
// ===================================
const getQuestionCloudId = (question) => {
  return String(
    question?.cloudId ??
    question?.id ??
    ''
  )
}

// ===================================
// 苦手問題一覧を作成
// ===================================
const buildWeakQuestions = (questions, progressMap, history = []) => {
  const historyCounts = {}

  history.forEach((record) => {
    const id = String(record.question_id)
    historyCounts[id] = (historyCounts[id] || 0) + 1
  })

  return questions
    .map((question) => {
      const id = getQuestionCloudId(question)

      const progress =
        progressMap[id] || createEmptyProgress(id)

      return {
        ...question,
        wrongCount: Number(progress.wrong_count || 0),
        weaknessScore: Number(progress.weakness_score || 0),
        consecutiveCorrect: Number(
          progress.consecutive_correct || 0
        ),
        totalAttempts: historyCounts[id] || 0,
        manualReview: Boolean(progress.manual_review),
        mastered: Boolean(progress.mastered),
      }
    })
    .filter(
      (question) =>
        question.weaknessScore > 0 ||
        question.manualReview
    )
    .sort((a, b) => {
      if (a.manualReview !== b.manualReview) {
        return a.manualReview ? -1 : 1
      }

      return b.weaknessScore - a.weaknessScore
    })
}

// ===================================
// 下部ナビゲーション
// ===================================
function BottomNav({ page, navigateTo, showStudyReminder = false }) {
  const tabs = [
    { id: 'home', icon: 'home', label: 'ホーム' },
    { id: 'list', icon: 'books', label: '問題' },
    { id: 'study', icon: 'brain', label: '暗記' },
    { id: 'weak', icon: 'chart', label: '苦手' },
    { id: 'ai', icon: 'sparkle', label: 'AIチャット' },
  ]
  const navRef = useRef(null)
  const glassRef = useRef(null)
  const pointerRef = useRef(null)
  const pointerStartRef = useRef(null)
  const draggingRef = useRef(false)
  const suppressClickRef = useRef(false)
  const [isDragging, setIsDragging] = useState(false)
  const [isPressed, setIsPressed] = useState(false)
  const activeIndex = tabs.findIndex((tab) => tab.id === page)

  const [isAutoHidden, setIsAutoHidden] = useState(false)

  // AIチャット画面だけでナビゲーションを自動収納する。
  // ナビゲーションはdocument.bodyへPortal描画されるため、
  // CSS側では#rootを前提にせずbody直下を対象にする。
  useEffect(() => {
    if (page !== 'ai') {
      setIsAutoHidden(false)
      return undefined
    }

    let idleTimer = null
    let touchStart = null
    let previousTapAt = 0

    const hideNavigation = () => setIsAutoHidden(true)
    const showNavigation = () => setIsAutoHidden(false)

    const scheduleAutoHide = () => {
      if (idleTimer) window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(hideNavigation, 4500)
    }

    const handlePointerDown = (event) => {
      if (event.target?.closest?.('.chat-input-area')) {
        if (idleTimer) window.clearTimeout(idleTimer)
        hideNavigation()
        return
      }

      if (!event.target?.closest?.('.bottom-nav')) {
        scheduleAutoHide()
      }
    }

    const handleKeyDown = () => {
      const inputIsFocused = Boolean(
        document.activeElement?.closest?.('.chat-input-area')
      )
      if (inputIsFocused) {
        if (idleTimer) window.clearTimeout(idleTimer)
        hideNavigation()
      } else {
        scheduleAutoHide()
      }
    }

    const handleChatFocusIn = (event) => {
      if (!event.target?.closest?.('.chat-input-area')) return
      if (idleTimer) window.clearTimeout(idleTimer)
      hideNavigation()
    }

    const handleChatFocusOut = (event) => {
      if (!event.target?.closest?.('.chat-input-area')) return
      window.setTimeout(() => {
        if (!document.activeElement?.closest?.('.chat-input-area')) {
          showNavigation()
          scheduleAutoHide()
        }
      }, 80)
    }

    // 下方向スワイプでもAIナビを収納する。ナビ自体のドラッグ操作は除外する。
    // 短いタップの判定は従来どおり画面下部のダブルタップ再表示に利用する。
    const handleTouchStart = (event) => {
      const touch = event.touches?.[0]
      if (!touch) return
      const viewportHeight = window.visualViewport?.height || window.innerHeight
      const isBottomArea = touch.clientY >= viewportHeight - 90
      touchStart = {
        x: touch.clientX,
        y: touch.clientY,
        startedAt: Date.now(),
        isBottomArea,
        startedOnNav: Boolean(event.target?.closest?.('.bottom-nav')),
      }
    }

    const handleTouchEnd = (event) => {
      if (!touchStart) return
      const touch = event.changedTouches?.[0]
      const start = touchStart
      touchStart = null
      if (!touch) return

      const deltaX = touch.clientX - start.x
      const deltaY = touch.clientY - start.y
      const moved = Math.hypot(deltaX, deltaY)
      const elapsed = Date.now() - start.startedAt

      // 少し下になぞるだけでも収納する。横方向のタブ切替ドラッグは除外する。
      // ナビゲーションバー上からの下スワイプも収納ジェスチャーとして受け付ける。
      if (
        deltaY >= 20 &&
        deltaY > Math.abs(deltaX) &&
        elapsed <= 1200
      ) {
        previousTapAt = 0
        if (idleTimer) window.clearTimeout(idleTimer)
        hideNavigation()
        return
      }

      // 画面下端から上へスワイプすると、収納したナビを再表示する。
      if (
        start.isBottomArea &&
        deltaY <= -20 &&
        Math.abs(deltaY) > Math.abs(deltaX) &&
        elapsed <= 1200
      ) {
        previousTapAt = 0
        showNavigation()
        scheduleAutoHide()
        return
      }

      // ダブルタップ再表示も従来どおり残す。
      if (!start.isBottomArea || moved > 14 || elapsed > 350) return

      const now = Date.now()
      if (now - previousTapAt <= 360) {
        previousTapAt = 0
        showNavigation()
        scheduleAutoHide()
      } else {
        previousTapAt = now
      }
    }

    const handleTouchCancel = () => {
      touchStart = null
      previousTapAt = 0
    }

    document.addEventListener('pointerdown', handlePointerDown, true)
    document.addEventListener('keydown', handleKeyDown, true)
    document.addEventListener('focusin', handleChatFocusIn, true)
    document.addEventListener('focusout', handleChatFocusOut, true)
    window.addEventListener('touchstart', handleTouchStart, { passive: true })
    window.addEventListener('touchend', handleTouchEnd, { passive: true })
    window.addEventListener('touchcancel', handleTouchCancel, { passive: true })

    scheduleAutoHide()

    return () => {
      if (idleTimer) window.clearTimeout(idleTimer)
      document.removeEventListener('pointerdown', handlePointerDown, true)
      document.removeEventListener('keydown', handleKeyDown, true)
      document.removeEventListener('focusin', handleChatFocusIn, true)
      document.removeEventListener('focusout', handleChatFocusOut, true)
      window.removeEventListener('touchstart', handleTouchStart)
      window.removeEventListener('touchend', handleTouchEnd)
      window.removeEventListener('touchcancel', handleTouchCancel)
    }
  }, [page])


  // 実際のボタンのレイアウト位置・幅を使い、選択ガラスをぴったり重ねる。
  // 固定値から幅を推測しないため、端末幅やsafe-areaによるズレを防ぐ。
  const syncGlassToIndex = (index) => {
    const nav = navRef.current
    const glass = glassRef.current
    const items = nav?.querySelectorAll('.nav-item')
    const item = items?.[index]
    if (!nav || !glass || !item) return

    glass.style.width = `${item.offsetWidth}px`
    glass.style.transform = `translate3d(${item.offsetLeft}px, 0, 0)`
  }

  useLayoutEffect(() => {
    if (draggingRef.current || isDragging || activeIndex < 0) return
    syncGlassToIndex(activeIndex)

    const handleResize = () => syncGlassToIndex(activeIndex)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [activeIndex, isDragging])

  const getPosition = (clientX) => {
    const nav = navRef.current
    const glass = glassRef.current
    const items = nav?.querySelectorAll('.nav-item')
    if (!nav || !glass || !items?.length) return null

    const navRect = nav.getBoundingClientRect()
    const scaleX = nav.offsetWidth ? navRect.width / nav.offsetWidth : 1
    const localX = (clientX - navRect.left) / (scaleX || 1) - nav.clientLeft
    const firstItem = items[0]
    const lastItem = items[items.length - 1]
    if (!firstItem || !lastItem) return null

    let index = 0
    let nearestDistance = Number.POSITIVE_INFINITY
    items.forEach((item, itemIndex) => {
      const center = item.offsetLeft + item.offsetWidth / 2
      const distance = Math.abs(localX - center)
      if (distance < nearestDistance) {
        nearestDistance = distance
        index = itemIndex
      }
    })

    // 選択中のタブ自身の幅を使い、最後のタブの右端を絶対に越えない。
    const selectedItem = items[index]
    const itemWidth = selectedItem?.offsetWidth || firstItem.offsetWidth
    if (!itemWidth) return null

    const minX = firstItem.offsetLeft
    const maxX = Math.max(
      minX,
      lastItem.offsetLeft + lastItem.offsetWidth - itemWidth
    )
    const x = Math.max(minX, Math.min(maxX, localX - itemWidth / 2))
    return { x, index, itemWidth }
  }

  const handlePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    pointerRef.current = event.pointerId
    pointerStartRef.current = { x: event.clientX, y: event.clientY }
    setIsPressed(true)
    draggingRef.current = false
    // 通常のタップではPointer Captureを使わない。
    // captureするとクリックがnav側へ retarget される環境があるため、
    // 横ドラッグが成立した瞬間だけcaptureして誤タップを防ぐ。
  }

  const handlePointerMove = (event) => {
    if (pointerRef.current !== event.pointerId) return
    const start = pointerStartRef.current
    if (!start) return
    const deltaX = event.clientX - start.x
    const deltaY = event.clientY - start.y
    if (!draggingRef.current && Math.abs(deltaX) >= 7 && Math.abs(deltaX) > Math.abs(deltaY) * 1.3) {
      draggingRef.current = true
      setIsDragging(true)
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        // Pointer capture is unavailable in some embedded browsers.
      }
      const initial = getPosition(start.x)
      if (initial && glassRef.current) {
        glassRef.current.style.width = `${initial.itemWidth}px`
        glassRef.current.style.transform = `translate3d(${initial.x}px, 0, 0)`
      }
    }
    if (!draggingRef.current) return

    const position = getPosition(event.clientX)
    if (!position) return
    if (glassRef.current) {
      glassRef.current.style.width = `${position.itemWidth}px`
      glassRef.current.style.transform = `translate3d(${position.x}px, 0, 0)`
    }
    // ドラッグ中は選択インジケーターだけを追従させ、
    // ページの切り替えは指を離した finishPointer 内で確定する。
  }

  const finishPointer = (event) => {
    if (pointerRef.current !== event.pointerId) return
    if (draggingRef.current) {
      suppressClickRef.current = true
      const position = getPosition(event.clientX)
      if (position && tabs[position.index].id !== page) {
        navigateTo(tabs[position.index].id)
      }
    }
    pointerRef.current = null
    pointerStartRef.current = null
    draggingRef.current = false
    setIsDragging(false)
    setIsPressed(false)
  }

  const handleClickCapture = (event) => {
    if (!suppressClickRef.current) return
    suppressClickRef.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <nav
      ref={navRef}
      className={`bottom-nav ${page === 'ai' ? 'ai-dark-nav' : ''} ${page === 'ai' && isAutoHidden ? 'ai-nav-auto-hidden' : ''} ${isPressed ? 'is-pressed' : ''} ${isDragging ? 'is-dragging' : ''}`}
      aria-label="メインナビゲーション"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
      onClickCapture={handleClickCapture}
    >
      {activeIndex >= 0 && (
        <span
          ref={glassRef}
          className="nav-selection-glass"
          aria-hidden="true"
        />
      )}
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`nav-item ${page === tab.id ? 'active' : ''} ${tab.id === 'study' && showStudyReminder ? 'has-study-reminder' : ''}`}
          onClick={() => navigateTo(tab.id)}
          aria-current={page === tab.id ? 'page' : undefined}
        >
          <span className="nav-item-icon">
            <StudyIcon name={tab.icon} variant="nav" />
            {tab.id === 'study' && showStudyReminder && (
              <span className="study-reminder-dot" aria-label="暗記の続きがあります" />
            )}
          </span>
          <small>{tab.label}</small>
        </button>
      ))}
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
  studyTheme,
  onToggleStudyTheme,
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
function AiReportsPage({ reports, loading, error, onBack, onRefresh }) {
  return (
    <main className="main-content ai-reports-page">
      <section className="ai-reports-heading">
        <div>
          <span className="welcome-label">HOST TOOLS</span>
          <h2>AI報告</h2>
          <p>AIがまだ対応できなかったフレーズを確認できます。</p>
        </div>
        <span className="ai-reports-icon">✦</span>
      </section>

      <div className="ai-reports-actions">
        <button type="button" className="ai-reports-back" onClick={onBack}>
          ← ホームに戻る
        </button>
        <button type="button" className="ai-reports-refresh" onClick={onRefresh}>
          ↻ 更新
        </button>
      </div>

      {loading ? (
        <section className="ai-reports-state">AI報告を読み込んでいます...</section>
      ) : error ? (
        <section className="ai-reports-state ai-reports-error">
          読み込みに失敗しました。Supabaseのテーブル設定と権限を確認してください。
          <p>{error}</p>
        </section>
      ) : reports.length === 0 ? (
        <section className="ai-reports-state">
          <span>🌙</span>
          <strong>まだAI報告はありません</strong>
          <p>新しい未対応フレーズが届くと、ここに表示されます。</p>
        </section>
      ) : (
        <section className="ai-reports-list">
          <div className="ai-reports-count">受信した報告：{reports.length}件</div>
          {reports.map((report) => (
            <article className="ai-report-card" key={report.id}>
              <div className="ai-report-card-top">
                <span className="ai-report-label">未対応フレーズ</span>
                <time dateTime={report.created_at}>
                  {new Date(report.created_at).toLocaleString('ja-JP')}
                </time>
              </div>
              <p className="ai-report-phrase">{report.phrase}</p>
              <div className="ai-report-sender">
                送信元：{report.sender_email || 'メールアドレス非公開'}
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  )
}

// ===================================
// 自己改善分析（ホストアカウント専用）
// ===================================
function SelfImprovementPage({ userId, onBack }) {
  const [observations, setObservations] = useState([])
  const [proposals, setProposals] = useState([])
  const [codeDrafts, setCodeDrafts] = useState([])
  const [activeProposal, setActiveProposal] = useState(null)
  const [selectedCodePath, setSelectedCodePath] = useState('')
  const [proposedCode, setProposedCode] = useState('')
  const [savingCodeDraft, setSavingCodeDraft] = useState(false)
  const [codeDraftError, setCodeDraftError] = useState('')
  const [codeAnalysis, setCodeAnalysis] = useState(null)
  const [codeAnalysisError, setCodeAnalysisError] = useState('')
  const [codeCandidateInfo, setCodeCandidateInfo] = useState(null)
  const [generatingCodeCandidate, setGeneratingCodeCandidate] = useState(false)
  const [understandingFilePath, setUnderstandingFilePath] = useState('src/App.jsx')
  const [understandingSource, setUnderstandingSource] = useState('')
  const [understandingProjectJson, setUnderstandingProjectJson] = useState('')
  const [understandingReport, setUnderstandingReport] = useState(null)
  const [understandingError, setUnderstandingError] = useState('')
  const [understandingLoading, setUnderstandingLoading] = useState(false)
  const [developmentReasoningReport, setDevelopmentReasoningReport] = useState(null)
  const [developmentReasoningTests, setDevelopmentReasoningTests] = useState(null)
  const [developmentReasoningError, setDevelopmentReasoningError] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [proposalError, setProposalError] = useState('')
  const [savingSignal, setSavingSignal] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (!userId) return
    let cancelled = false

    const loadData = async () => {
      setLoading(true)
      setError('')
      setProposalError('')

      const [observationResult, proposalResult, codeDraftResult] = await Promise.all([
        // ホスト専用ページで、全ユーザーの非機密な診断シグナルを集計する。
        // 生の会話本文はこのテーブルに保存していない。
        supabase.from('ai_improvement_observations')
          .select('id, signal_type, priority, title, summary, metrics, status, created_at')
          .order('created_at', { ascending: false }).limit(2000),
        supabase.from('ai_improvement_proposals')
          .select('id, signal_type, title, priority, impact_score, confidence, risk_level, risk_reason, target_files, summary, implementation_plan, test_plan, code_generation_prompt, status, created_at')
          .eq('user_id', userId).order('created_at', { ascending: false }).limit(100),
        supabase.from('ai_improvement_code_drafts')
          .select('id, proposal_id, file_path, proposed_code, validation_status, validation_report, status, created_at')
          .eq('user_id', userId).order('created_at', { ascending: false }).limit(100),
      ])

      if (cancelled) return
      const loadedObservations = observationResult.data || []
      const loadedProposals = proposalResult.data || []

      if (observationResult.error) {
        console.error('自己改善データの読み込みに失敗:', observationResult.error)
        setError(observationResult.error.message)
        setObservations([])
      } else {
        setObservations(loadedObservations)
      }
      if (proposalResult.error) {
        console.error('改善案の読み込みに失敗:', proposalResult.error)
        setProposalError(proposalResult.error.message)
        setProposals([])
      } else {
        setProposals(loadedProposals)
      }
      if (codeDraftResult.error) {
        console.error('コード案の読み込みに失敗:', codeDraftResult.error)
        setCodeDraftError(codeDraftResult.error.message)
        setCodeDrafts([])
      } else {
        setCodeDrafts(codeDraftResult.data || [])
        setCodeDraftError('')
      }

      // 改善候補から、まだ存在しない提案を自動作成する。
      // 既存のdraft/approved提案は再作成せず、GitHubのコードは変更しない。
      if (!observationResult.error && !proposalResult.error) {
        const groups = analyzeImprovementObservations(loadedObservations)
        const automaticallyCreated = []

        for (const group of groups) {
          const alreadyExists = loadedProposals.some((proposal) =>
            proposal.signal_type === group.signalType
          )
          if (alreadyExists) continue

          const draft = buildImprovementProposal(group)
          if (!draft) continue

          const { data: createdProposal, error: createError } = await supabase
            .from('ai_improvement_proposals')
            .insert({
              user_id: userId,
              signal_type: draft.signalType,
              title: draft.title,
              priority: draft.priority,
              impact_score: draft.impactScore,
              confidence: draft.confidence,
              risk_level: draft.riskLevel,
              risk_reason: draft.riskReason,
              target_files: draft.targetFiles,
              summary: draft.summary,
              implementation_plan: draft.implementationPlan,
              test_plan: draft.testPlan,
              code_generation_prompt: draft.codeGenerationPrompt,
              status: 'draft',
            })
            .select('id, signal_type, title, priority, impact_score, confidence, risk_level, risk_reason, target_files, summary, implementation_plan, test_plan, code_generation_prompt, status, created_at')
            .single()

          if (cancelled) return
          if (createError) {
            console.warn('改善案の自動作成をスキップ:', createError.message)
            continue
          }

          if (createdProposal) {
            automaticallyCreated.push(createdProposal)
            loadedProposals.push(createdProposal)
          }
        }

        if (automaticallyCreated.length > 0 && !cancelled) {
          setProposals([...automaticallyCreated, ...(proposalResult.data || [])])
          console.info('🌱 改善案を自動生成しました。', { count: automaticallyCreated.length })
        }
      }

      setLoading(false)
    }

    loadData()
    return () => { cancelled = true }
  }, [userId, refreshKey])

  const analysis = analyzeImprovementObservations(observations)
  const highPriorityTotal = analysis.reduce((total, item) => total + item.highCount, 0)

  const handleGenerateProposal = async (group) => {
    if (!userId || savingSignal) return
    const existing = proposals.find((proposal) =>
      proposal.signal_type === group.signalType &&
      ['draft', 'approved'].includes(proposal.status)
    )
    if (existing) {
      alert('この種類の改善案はすでに保存されています。下の一覧を確認してね。')
      return
    }

    const draft = buildImprovementProposal(group)
    if (!draft) {
      alert('この改善候補に対応する改善案を作成できませんでした。')
      return
    }

    setSavingSignal(group.signalType)
    setProposalError('')
    const { data, error: insertError } = await supabase
      .from('ai_improvement_proposals')
      .insert({
        user_id: userId,
        signal_type: draft.signalType,
        title: draft.title,
        priority: draft.priority,
        impact_score: draft.impactScore,
        confidence: draft.confidence,
        risk_level: draft.riskLevel,
        risk_reason: draft.riskReason,
        target_files: draft.targetFiles,
        summary: draft.summary,
        implementation_plan: draft.implementationPlan,
        test_plan: draft.testPlan,
        code_generation_prompt: draft.codeGenerationPrompt,
        status: 'draft',
      })
      .select('id, signal_type, title, priority, impact_score, confidence, risk_level, risk_reason, target_files, summary, implementation_plan, test_plan, code_generation_prompt, status, created_at')
      .single()

    if (insertError) {
      console.error('改善案の保存に失敗:', insertError)
      setProposalError(insertError.message)
      alert('改善案を保存できませんでした。SQLテーブルの作成状態を確認してね。')
    } else {
      setProposals((current) => [data, ...current])
    }
    setSavingSignal('')
  }


  const handleUnderstandSource = () => {
    setUnderstandingLoading(true)
    setUnderstandingError('')
    setUnderstandingReport(null)
    try {
      let report
      if (understandingProjectJson.trim()) {
        report = analyzeProjectSources(JSON.parse(understandingProjectJson))
      } else {
        const fileReport = analyzeSourceFile({ path: understandingFilePath, source: understandingSource })
        report = {
          valid: true, fileCount: 1, totalLines: fileReport.lineCount,
          totalFunctions: fileReport.functions.length, totalImports: fileReport.imports.length,
          totalExports: fileReport.exports.length, dependencyEdges: [], unresolvedLocalImports: [],
          centralFiles: [{ path: fileReport.path, role: fileReport.role, imports: fileReport.imports.length, importedBy: 0, dependencies: fileReport.imports.filter((x) => x.source.startsWith('.')).length, functions: fileReport.functions.length, exports: fileReport.exports.length }],
          files: [fileReport],
          limitations: ['ASTに基づく静的解析であり、コードを実行していません。','1ファイル解析では他ファイルとの依存関係を照合できません。','ファイルの役割はパス名と構文特徴からの推定です。'],
        }
      }
      setUnderstandingReport(report)
      setDevelopmentReasoningError('')
      setDevelopmentReasoningReport(buildDevelopmentReasoningReport(report))
      setDevelopmentReasoningTests(runDevelopmentReasoningSelfTests())
    } catch (error) {
      setUnderstandingError(error.message || 'コード理解に失敗しました。')
    } finally {
      setUnderstandingLoading(false)
    }
  }

  const handleStartCodeGeneration = (proposal) => {
    if (proposal.status !== 'approved') {
      alert('先に改善案の「実装準備を承認」を行ってね。')
      return
    }
    const paths = Array.isArray(proposal.target_files) ? proposal.target_files : []
    if (!paths.length) return alert('対象ファイルが登録されていません。')
    setActiveProposal(proposal)
    setSelectedCodePath(paths[0])
    setProposedCode('')
    setCodeCandidateInfo(null)
    setCodeDraftError('')
  }

  const handleGenerateCodeCandidate = () => {
    if (!activeProposal) return
    setGeneratingCodeCandidate(true)
    setCodeAnalysis(null)
    setCodeAnalysisError('')
    try {
      const candidate = generateImprovementCodeCandidate(activeProposal, selectedCodePath)
      setProposedCode(candidate.code)
      setCodeCandidateInfo(candidate)
      alert('コード候補を自動生成しました！既存ファイルへはまだ統合されていません。')
    } catch (generationError) {
      setCodeCandidateInfo(null)
      setCodeAnalysisError(generationError.message || 'コード候補の生成に失敗しました。')
    } finally {
      setGeneratingCodeCandidate(false)
    }
  }

  const handleAnalyzeCodeDraft = () => {
    if (!proposedCode.trim()) {
      setCodeAnalysis(null)
      setCodeAnalysisError('先にコードを貼り付けてね。')
      return
    }

    try {
      const analysisResult = analyzeJavaScript(proposedCode, {
        filePath: selectedCodePath,
      })
      const selfTestResult = runCodeGenerationSelfTests()
      setCodeAnalysis({
        analysis: analysisResult,
        selfTests: selfTestResult,
      })
      setCodeAnalysisError('')
    } catch (analysisError) {
      setCodeAnalysis(null)
      setCodeAnalysisError(analysisError.message || '構文解析に失敗しました。')
    }
  }

  const handleSaveCodeDraft = async () => {
    if (!activeProposal || !userId || savingCodeDraft) return
    const validation = validateGeneratedCode({
      filePath: selectedCodePath,
      proposedCode,
      allowedPaths: activeProposal.target_files || [],
    })
    if (!validation.valid) {
      alert('コード案を保存できません。\\n' + validation.blockingIssues.join('\\n'))
      return
    }
    setSavingCodeDraft(true)
    setCodeDraftError('')
    const { data, error: insertError } = await supabase
      .from('ai_improvement_code_drafts')
      .insert({
        user_id: userId,
        proposal_id: activeProposal.id,
        file_path: selectedCodePath,
        proposed_code: proposedCode,
        validation_status: validation.status,
        validation_report: validation,
        status: 'draft',
      })
      .select('id, proposal_id, file_path, proposed_code, validation_status, validation_report, status, created_at')
      .single()
    if (insertError) {
      console.error('コード案の保存に失敗:', insertError)
      setCodeDraftError(insertError.message)
      alert('コード案を保存できませんでした。コード案保存用のSQLが実行済みか確認してね。')
    } else {
      setCodeDrafts((current) => [data, ...current])
      setProposedCode('')
      alert('コード案を保存したよ！まだ元のファイルには反映されていません。')
    }
    setSavingCodeDraft(false)
  }

  const handleCodeDraftStatus = async (draft, nextStatus) => {
    const labels = { reviewed: '確認済み', approved: 'コード案を承認', rejected: '却下' }
    if (!window.confirm('このコード案を「' + labels[nextStatus] + '」にしますか？\\n\\nGitHubのファイルは変更されません。')) return
    const { error: updateError } = await supabase
      .from('ai_improvement_code_drafts')
      .update({ status: nextStatus })
      .eq('id', draft.id)
      .eq('user_id', userId)
    if (updateError) {
      alert('状態を更新できませんでした: ' + updateError.message)
      return
    }
    setCodeDrafts((current) => current.map((item) =>
      item.id === draft.id ? { ...item, status: nextStatus } : item
    ))
  }

  const handleProposalStatus = async (proposal, nextStatus) => {
    const label = nextStatus === 'approved' ? '実装準備を承認' : '却下'
    if (!window.confirm(`「${proposal.title}」を「${label}」にしますか？\n\nこの操作でコードは変更されません。`)) return

    const { error: updateError } = await supabase
      .from('ai_improvement_proposals')
      .update({ status: nextStatus })
      .eq('id', proposal.id)
      .eq('user_id', userId)

    if (updateError) {
      console.error('改善案の状態更新に失敗:', updateError)
      alert('状態を更新できませんでした: ' + updateError.message)
      return
    }
    setProposals((current) => current.map((item) =>
      item.id === proposal.id ? { ...item, status: nextStatus } : item
    ))

    // 承認された改善案から、対応する補助コード候補を自動生成して保存する。
    // これは統合前の断片であり、既存ファイルやGitHubへは適用しない。
    if (nextStatus === 'approved') {
      const hasDraft = codeDrafts.some((draft) => draft.proposal_id === proposal.id)
      if (!hasDraft) {
        try {
          const approvedProposal = { ...proposal, status: 'approved' }
          const targetPath = Array.isArray(proposal.target_files) ? proposal.target_files[0] : ''
          if (!targetPath) throw new Error('改善案に対象ファイルがありません。')

          const candidate = generateImprovementCodeCandidate(approvedProposal, targetPath)
          const validationReport = {
            valid: true,
            status: 'caution',
            blockingIssues: [],
            warnings: [candidate.warning],
            mode: candidate.mode,
            functionName: candidate.functionName,
            integrationNotes: candidate.integrationNotes,
            note: '補助コード断片の生成確認です。既存ファイルへの統合・ビルド・実機テストは未実施です。',
          }

          const { data: savedDraft, error: draftError } = await supabase
            .from('ai_improvement_code_drafts')
            .insert({
              user_id: userId,
              proposal_id: proposal.id,
              file_path: targetPath,
              proposed_code: candidate.code,
              validation_status: 'caution',
              validation_report: validationReport,
              status: 'draft',
            })
            .select('id, proposal_id, file_path, proposed_code, validation_status, validation_report, status, created_at')
            .single()

          if (draftError) throw draftError
          if (savedDraft) setCodeDrafts((current) => [savedDraft, ...current])
        } catch (generationError) {
          console.warn('承認後のコード候補自動生成をスキップ:', generationError)
          setCodeDraftError(generationError.message || 'コード候補の自動生成に失敗しました。')
        }
      }
    }
  }

  const statusLabel = {
    draft: '確認待ち',
    approved: '実装準備を承認済み',
    rejected: '却下',
    applied: '実装済み',
  }

  return (
    <main className="main-content ai-reports-page self-improvement-page">
      <section className="ai-reports-heading">
        <div>
          <span className="welcome-label">自動学習・自己改善システム</span>
          <h2>改善案の評価・コード生成</h2>
          <p>改善案を評価し、承認された案からファイル別の修正版コードを作成・検証します。</p>
        </div>
        <span className="ai-reports-icon">🧠</span>
      </section>

      <div className="ai-reports-actions">
        <button type="button" className="ai-reports-back" onClick={onBack}>← ホームに戻る</button>
        <button type="button" className="ai-reports-refresh" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading || Boolean(savingSignal)}>
          {loading ? '読込中...' : '↻ 分析を更新'}
        </button>
      </div>

      {loading ? (
        <section className="ai-reports-state">改善データを読み込んでいます...</section>
      ) : error ? (
        <section className="ai-reports-state ai-reports-error">診断データを読み込めませんでした。<p>{error}</p></section>
      ) : (
        <>
          <section className="self-improvement-stats">
            <article><span>検出した改善候補</span><strong>{observations.length}<small>件</small></strong></article>
            <article><span>優先度：高</span><strong>{highPriorityTotal}<small>件</small></strong></article>
            <article><span>保存した改善案</span><strong>{proposals.length}<small>件</small></strong></article>
          </section>

          <CapabilityDevelopmentCenter
            proposals={proposals}
            codeDrafts={codeDrafts}
            userId={userId}
            onApproveDraft={(draft) => handleCodeDraftStatus(draft, 'approved')}
          />

          {proposalError && <section className="self-improvement-warning">改善案データの確認・保存に問題があります。<p>{proposalError}</p><small>改善候補の集計は引き続き表示しています。</small></section>}

          {analysis.length === 0 ? (
            <section className="ai-reports-state"><span>🌿</span><strong>まだ分析できる改善候補がありません</strong><p>AIが改善候補を検出すると、ここに評価結果が表示されます。</p></section>
          ) : (
            <section className="self-improvement-list">
              <h3>改善候補の評価</h3>
              {analysis.map((item) => {
                const alreadyCreated = proposals.some((proposal) =>
                  proposal.signal_type === item.signalType && ['draft', 'approved'].includes(proposal.status)
                )
                const draft = buildImprovementProposal(item)
                return (
                  <article className="self-improvement-card" key={item.signalType}>
                    <div className="self-improvement-card-top">
                      <span className={`self-improvement-priority ${item.recommendationPriority}`}>
                        {item.recommendationPriority === 'high' ? '優先度：高' : item.recommendationPriority === 'medium' ? '優先度：中' : '優先度：通常'}
                      </span>
                      <strong>{item.count}件検出</strong>
                    </div>
                    <h4>{item.label}</h4>
                    <p>{item.cause}</p>
                    <div className="self-improvement-action"><strong>期待する効果</strong><p>{draft?.summary || item.action}</p></div>
                    <div className="self-improvement-evaluation">
                      <span>影響度スコア<strong>{draft?.impactScore ?? 0}/100</strong></span>
                      <span>リスク<strong>{draft?.riskLevel === 'high' ? '高' : draft?.riskLevel === 'medium' ? '中' : '低'}</strong></span>
                      <span>評価信頼度<strong>{draft?.confidence === 'high' ? '高' : draft?.confidence === 'medium' ? '中' : '低'}</strong></span>
                    </div>
                    <div className="self-improvement-meta">高優先度 {item.highCount}件 ・ 未解決 {item.openCount}件{item.latestAt ? ` ・ 最終検出 ${new Date(item.latestAt).toLocaleString('ja-JP')}` : ''}</div>
                    <div className="self-improvement-targets">対象候補：{draft?.targetFiles.join(' / ')}</div>
                    <button type="button" className="self-improvement-generate" onClick={() => handleGenerateProposal(item)} disabled={alreadyCreated || Boolean(savingSignal)}>
                      {savingSignal === item.signalType ? '作成・保存中...' : alreadyCreated ? '改善案を作成済み' : '修正案・コード生成仕様書を作成'}
                    </button>
                  </article>
                )
              })}
            </section>
          )}

          <section className="self-improvement-proposals">
            <h3>保存した修正案</h3>
            {proposals.length === 0 ? (
              <p className="self-improvement-empty">まだ修正案はありません。上のボタンから作成できます。</p>
            ) : proposals.map((proposal) => (
              <article className="self-improvement-proposal" key={proposal.id}>
                <div className="self-improvement-card-top">
                  <span className={`self-improvement-priority ${proposal.priority}`}>優先度：{proposal.priority === 'high' ? '高' : proposal.priority === 'medium' ? '中' : '通常'}</span>
                  <strong>{statusLabel[proposal.status] || proposal.status}</strong>
                </div>
                <h4>{proposal.title}</h4>
                <p>{proposal.summary}</p>
                <div className="self-improvement-detail">
                  <strong>対象ファイル</strong><p>{(proposal.target_files || []).join(' / ')}</p>
                  <strong>リスク評価：{proposal.risk_level === 'high' ? '高' : proposal.risk_level === 'medium' ? '中' : '低'}</strong><p>{proposal.risk_reason}</p>
                  <strong>実装計画</strong><ol>{(proposal.implementation_plan || []).map((step, index) => <li key={index}>{step}</li>)}</ol>
                  <strong>確認テスト</strong><ul>{(proposal.test_plan || []).map((test, index) => <li key={index}>{test}</li>)}</ul>
                </div>
                <details className="self-improvement-code-prompt">
                  <summary>コード生成仕様書を表示</summary>
                  <pre>{proposal.code_generation_prompt}</pre>
                  <button type="button" onClick={() => {
                    if (!navigator.clipboard?.writeText) {
                      alert('コピー機能が使えません。仕様書を長押ししてコピーしてね。')
                      return
                    }
                    navigator.clipboard.writeText(proposal.code_generation_prompt)
                      .then(() => alert('仕様書をコピーしました。'))
                      .catch(() => alert('コピーできませんでした。長押ししてコピーしてね。'))
                  }}>仕様書をコピー</button>
                </details>
                {proposal.status === 'draft' && (
                  <div className="self-improvement-review-actions">
                    <button type="button" onClick={() => handleProposalStatus(proposal, 'approved')}>実装準備を承認</button>
                    <button type="button" onClick={() => handleProposalStatus(proposal, 'rejected')}>却下</button>
                  </div>
                )}
                {proposal.status === 'approved' && <p className="self-improvement-approved-note">承認済み。コード変更はまだ行われていません。</p>}
              </article>
            ))}
          </section>


          <section className="self-improvement-code-understanding">
            <h3>既存コード理解エンジン</h3>
            <p>JavaScript / JSXを実行せずに解析し、関数・クラス・Hooks・import / export・呼び出し・ファイル依存関係を整理します。</p>
            <label htmlFor="understanding-file-path">ファイルパス</label>
            <input id="understanding-file-path" value={understandingFilePath} onChange={(event) => setUnderstandingFilePath(event.target.value)} placeholder="src/App.jsx" />
            <label htmlFor="understanding-source">解析するソースコード（1ファイル）</label>
            <textarea id="understanding-source" value={understandingSource} onChange={(event) => { setUnderstandingSource(event.target.value); setUnderstandingProjectJson(''); setUnderstandingReport(null) }} placeholder="既存ファイルのコード全文を貼り付けてね。" rows={10} spellCheck={false} />
            <details className="self-improvement-code-prompt">
              <summary>複数ファイルをまとめて解析する</summary>
              <p>JSON配列で各要素にpathとsourceを指定します。最大80ファイル、合計1,200,000文字です。</p>
              <pre>{'[{"path":"src/App.jsx","source":"..."}]'}</pre>
              <textarea value={understandingProjectJson} onChange={(event) => { setUnderstandingProjectJson(event.target.value); setUnderstandingReport(null) }} placeholder='[{"path":"src/App.jsx","source":"ファイル全文"},{"path":"src/ai/aiEngine.js","source":"ファイル全文"}]' rows={8} spellCheck={false} />
            </details>
            <button type="button" className="self-improvement-prompt-copy" onClick={handleUnderstandSource} disabled={understandingLoading || (!understandingSource.trim() && !understandingProjectJson.trim())}>
              {understandingLoading ? 'コードを解析中...' : '既存コードを解析・理解する'}
            </button>
            {understandingError && <p className="self-improvement-code-error">{understandingError}</p>}
            {understandingReport && (
              <div className="self-improvement-code-analysis">
                <strong>コード理解レポート</strong>
                <div className="self-improvement-evaluation">
                  <span>ファイル<strong>{understandingReport.fileCount}</strong></span>
                  <span>合計行数<strong>{understandingReport.totalLines}</strong></span>
                  <span>関数<strong>{understandingReport.totalFunctions}</strong></span>
                  <span>import<strong>{understandingReport.totalImports}</strong></span>
                  <span>export<strong>{understandingReport.totalExports}</strong></span>
                  <span>依存リンク<strong>{understandingReport.dependencyEdges.length}</strong></span>
                </div>
                <strong>ファイルの役割・依存関係</strong>
                <ul>{understandingReport.centralFiles.map((file) => <li key={file.path}><b>{file.path}</b>：{file.role} / 依存先{file.dependencies}件 / 参照元{file.importedBy}件</li>)}</ul>
                {understandingReport.dependencyEdges.length > 0 && <details><summary>ファイル間の依存リンク</summary><ul>{understandingReport.dependencyEdges.map((edge, index) => <li key={edge.from + edge.to + index}>{edge.from} → {edge.to}</li>)}</ul></details>}
                {understandingReport.unresolvedLocalImports.length > 0 && <details><summary>解析対象に含まれていないローカルimport</summary><ul>{understandingReport.unresolvedLocalImports.map((item, index) => <li key={item.from + item.source + index}>{item.from} → {item.source}（候補：{item.expectedPath}）</li>)}</ul></details>}
                {understandingReport.files.map((file) => (
                  <details key={file.path}>
                    <summary>{file.path}：{file.role}</summary>
                    <p>{file.summary}</p>
                    <strong>関数・メソッド</strong><ul>{file.functions.map((item, index) => <li key={item.name + index}>{item.name}（{item.kind}{item.async ? ' / async' : ''}）</li>)}</ul>
                    <strong>Reactコンポーネント</strong><p>{file.reactComponents.join('、') || '検出なし'}</p>
                    <strong>React Hooks</strong><p>{file.hooks.join('、') || '検出なし'}</p>
                    <strong>import</strong><ul>{file.imports.map((item, index) => <li key={item.source + index}>{item.source}（{item.specifiers.map((x) => x.local).join('、')}）</li>)}</ul>
                    <strong>export</strong><p>{file.exports.map((x) => x.kind + ': ' + x.names.join('、')).join(' / ') || '検出なし'}</p>
                    <strong>外部参照候補</strong><p>{file.externalReferences.slice(0, 50).join('、') || '検出なし'}</p>
                  </details>
                ))}
                <strong>解析上の注意</strong><ul>{understandingReport.limitations.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            )}
          </section>

          <section className="self-improvement-development-reasoning">
            <h3>開発推論エンジン</h3>
            <p>コード理解レポートを根拠に、依存関係・ファイル構成・保守性・テスト不足の可能性をルールベースで分析します。コードは変更しません。</p>
            {!understandingReport ? (
              <div className="self-improvement-empty">先に「既存コード理解エンジン」で複数ファイルを解析してください。</div>
            ) : developmentReasoningError ? (
              <p className="self-improvement-code-error">{developmentReasoningError}</p>
            ) : developmentReasoningReport ? (
              <>
                <div className="self-improvement-evaluation">
                  <span>解析ファイル<strong>{developmentReasoningReport.metrics.analyzedFiles}</strong></span>
                  <span>改善候補<strong>{developmentReasoningReport.metrics.findings}</strong></span>
                  <span>優先度：高<strong>{developmentReasoningReport.metrics.high}</strong></span>
                  <span>循環依存<strong>{developmentReasoningReport.metrics.dependencyCycles}</strong></span>
                  <span>未解決import<strong>{developmentReasoningReport.metrics.unresolvedImports}</strong></span>
                </div>
                <p>{developmentReasoningReport.summary}</p>
                {developmentReasoningReport.findings.length === 0 ? (
                  <div className="self-improvement-empty">現在のルールでは明確な改善候補を検出しませんでした。問題が存在しないことを保証するものではありません。</div>
                ) : (
                  <div className="self-improvement-development-findings">
                    {developmentReasoningReport.findings.map((finding) => (
                      <article className="self-improvement-development-finding" key={finding.id}>
                        <div className="self-improvement-card-top">
                          <span className={`self-improvement-priority ${finding.priority}`}>優先度：{finding.priority === 'high' ? '高' : finding.priority === 'medium' ? '中' : '通常'}</span>
                          <span>{finding.category}</span>
                        </div>
                        <h4>{finding.title}</h4>
                        <p>{finding.summary}</p>
                        <strong>検出根拠</strong>
                        <ul>{finding.evidence.map((item, index) => <li key={index}>{item}</li>)}</ul>
                        <strong>推奨する対応</strong>
                        <p>{finding.recommendation}</p>
                        <details>
                          <summary>実装手順・確認テスト</summary>
                          <strong>実装手順</strong>
                          <ol>{finding.implementationSteps.map((step, index) => <li key={index}>{step}</li>)}</ol>
                          <strong>確認テスト</strong>
                          <ul>{finding.tests.map((test, index) => <li key={index}>{test}</li>)}</ul>
                          <p>対象ファイル：{finding.affectedFiles.join(' / ') || '特定なし'}</p>
                          <p>信頼度：{finding.confidence === 'high' ? '高' : finding.confidence === 'medium' ? '中' : '低'} ・ リスク：{finding.risk === 'high' ? '高' : finding.risk === 'medium' ? '中' : '低'}</p>
                        </details>
                      </article>
                    ))}
                  </div>
                )}
                <div className="self-improvement-code-analysis">
                  <strong>推論エンジン自己テスト</strong>
                  {developmentReasoningTests && (
                    <p>{developmentReasoningTests.passed}/{developmentReasoningTests.total} 件成功 ・ 失敗 {developmentReasoningTests.failed}件</p>
                  )}
                  <button type="button" className="self-improvement-prompt-copy" onClick={() => {
                    const result = runDevelopmentReasoningSelfTests()
                    setDevelopmentReasoningTests(result)
                  }}>自己テストを再実行</button>
                  {developmentReasoningTests?.results?.map((test) => (
                    <p key={test.name}>{test.passed ? '✓' : '✕'} {test.name}{test.error ? '：' + test.error : ''}</p>
                  ))}
                  <p>{validateDevelopmentReasoningReport(developmentReasoningReport).note}</p>
                </div>
                <details className="self-improvement-code-prompt">
                  <summary>このエンジンの制約</summary>
                  <ul>{developmentReasoningReport.limitations.map((item, index) => <li key={index}>{item}</li>)}</ul>
                </details>
              </>
            ) : null}
          </section>

          <section className="self-improvement-code-generation">
            <h3>コード生成・検証エンジン</h3>
            <p>承認済みの改善案からファイル別の生成指示を作り、生成された完全版コードを保存します。</p>
            <div className="self-improvement-approved-list">
              {proposals.filter((proposal) => proposal.status === 'approved').length === 0 ? (
                <p>コード生成を始めるには、先に改善案を承認してください。</p>
              ) : proposals.filter((proposal) => proposal.status === 'approved').map((proposal) => (
                <article key={proposal.id}>
                  <strong>{proposal.title}</strong>
                  <span>{(proposal.target_files || []).length}ファイルが対象</span>
                  <button type="button" onClick={() => handleStartCodeGeneration(proposal)}>この改善案のコード生成を開始</button>
                </article>
              ))}
            </div>
            {activeProposal && (
              <div className="self-improvement-code-editor">
                <div className="self-improvement-code-editor-heading">
                  <strong>コード生成ワークスペース</strong>
                  <button type="button" onClick={() => setActiveProposal(null)}>閉じる</button>
                </div>
                <p>①対象ファイルを選び、②指示文をコピーしてコード生成を依頼し、③返ってきた完全版コードを貼り付けて保存してね。</p>
                <label htmlFor="improvement-code-path">対象ファイル</label>
                <select id="improvement-code-path" value={selectedCodePath} onChange={(event) => { setSelectedCodePath(event.target.value); setProposedCode(''); setCodeCandidateInfo(null); setCodeAnalysis(null); setCodeAnalysisError('') }}>
                  {(activeProposal.target_files || []).map((path) => <option key={path} value={path}>{path}</option>)}
                </select>
                <button
                  type="button"
                  className="self-improvement-prompt-copy"
                  onClick={handleGenerateCodeCandidate}
                  disabled={generatingCodeCandidate}
                >
                  {generatingCodeCandidate ? 'コード候補を生成中...' : 'この改善案からコード候補を自動生成'}
                </button>
                {codeCandidateInfo && (
                  <div className="self-improvement-code-analysis">
                    <strong>自動生成結果：{codeCandidateInfo.title}</strong>
                    <p>{codeCandidateInfo.warning}</p>
                    <ul>
                      {codeCandidateInfo.integrationNotes.map((note, index) => <li key={index}>{note}</li>)}
                    </ul>
                  </div>
                )}
                <button type="button" className="self-improvement-prompt-copy" onClick={() => {
                  const prompt = buildFileGenerationPrompt(activeProposal, selectedCodePath)
                  if (!navigator.clipboard?.writeText) {
                    alert('コピー機能が使えません。表示した指示文を長押ししてコピーしてね。')
                    return
                  }
                  navigator.clipboard.writeText(prompt)
                    .then(() => alert('このファイル専用のコード生成指示をコピーしたよ！'))
                    .catch(() => alert('コピーできませんでした。もう一度試してね。'))
                }}>このファイルのコード生成指示をコピー</button>
                <details className="self-improvement-code-prompt">
                  <summary>生成指示の内容を確認</summary>
                  <pre>{buildFileGenerationPrompt(activeProposal, selectedCodePath)}</pre>
                </details>
                <label htmlFor="improvement-generated-code">自動生成されたコード候補（統合前）</label>
                <textarea id="improvement-generated-code" value={proposedCode} onChange={(event) => {
                  setProposedCode(event.target.value)
                  setCodeAnalysis(null)
                  setCodeAnalysisError('')
                  setCodeCandidateInfo(null)
                }} placeholder="自動生成した候補、または外部で作成したコードをここで確認・編集できます。" rows={12} spellCheck={false} />
                <button type="button" className="self-improvement-prompt-copy" onClick={handleAnalyzeCodeDraft} disabled={!proposedCode.trim()}>
                  JavaScript構文を解析・自己テスト
                </button>
                {codeAnalysisError && <p className="self-improvement-code-error">{codeAnalysisError}</p>}
                {codeAnalysis && (
                  <div className="self-improvement-code-analysis">
                    <strong>コード構造の解析結果</strong>
                    <div className="self-improvement-evaluation">
                      <span>ASTノード<strong>{codeAnalysis.analysis.nodeCount}</strong></span>
                      <span>関数<strong>{codeAnalysis.analysis.functions.length}</strong></span>
                      <span>import<strong>{codeAnalysis.analysis.imports.length}</strong></span>
                      <span>export<strong>{codeAnalysis.analysis.exports.length}</strong></span>
                      <span>推定複雑度<strong>{codeAnalysis.analysis.estimatedComplexity}</strong></span>
                    </div>
                    <p>構文解析：成功 / {codeAnalysis.analysis.lineCount}行</p>
                    <p>対応構文カテゴリ：</p>
                    <details>
                      <summary>JavaScript構文カタログを開く</summary>
                      {getJavaScriptSyntaxCatalog().map((group) => (
                        <div key={group.category}>
                          <strong>{group.category}</strong>
                          <p>{group.items.join(' ・ ')}</p>
                        </div>
                      ))}
                    </details>
                    <p>エンジン自己テスト：{codeAnalysis.selfTests.passed}/{codeAnalysis.selfTests.total} 成功</p>
                    <ul>
                      {codeAnalysis.selfTests.results.map((test) => (
                        <li key={test.name}>
                          {test.passed ? '✓' : '×'} {test.name}
                          {test.error ? '：' + test.error : ''}
                        </li>
                      ))}
                    </ul>
                    {codeAnalysis.analysis.functions.length > 0 && (
                      <details>
                        <summary>検出した関数</summary>
                        <ul>{codeAnalysis.analysis.functions.map((item, index) => (
                          <li key={item.name + '-' + index}>
                            {item.name}（{item.kind}{item.async ? ' / async' : ''}{item.generator ? ' / generator' : ''}）
                          </li>
                        ))}</ul>
                      </details>
                    )}
                  </div>
                )}
                <button type="button" className="self-improvement-save-code" onClick={handleSaveCodeDraft} disabled={savingCodeDraft || !proposedCode.trim()}>
                  {savingCodeDraft ? '検査・保存中...' : 'コード案を簡易検査して保存'}
                </button>
                {codeDraftError && <p className="self-improvement-code-error">{codeDraftError}</p>}
                <small>自動生成は既知の改善パターンに基づく補助コード候補です。既存ファイル全体の書き換え・自動統合・GitHub反映は行いません。統合には最新ファイルを確認したうえで人間による編集とテストが必要です。</small>
              </div>
            )}
          </section>

          <section className="self-improvement-code-drafts">
            <h3>保存したコード案</h3>
            {codeDrafts.length === 0 ? <p>まだコード案はありません。</p> : codeDrafts.map((draft) => (
              <article key={draft.id}>
                <div className="self-improvement-card-top">
                  <strong>{draft.file_path}</strong>
                  <span>{draft.status === 'approved' ? 'コード案承認済み' : draft.status === 'reviewed' ? '確認済み' : draft.status === 'rejected' ? '却下' : '確認待ち'}</span>
                </div>
                <p>簡易検査：{draft.validation_status === 'ready' ? '形式チェック通過' : draft.validation_status === 'caution' ? '要確認' : '問題あり'}</p>
                <details><summary>保存されたコードを表示</summary><pre>{draft.proposed_code}</pre></details>
                {draft.validation_report?.note && <small>{draft.validation_report.note}</small>}
                {draft.status === 'draft' && (
                  <div className="self-improvement-review-actions">
                    <button type="button" onClick={() => handleCodeDraftStatus(draft, 'reviewed')}>確認済みにする</button>
                    <button type="button" onClick={() => handleCodeDraftStatus(draft, 'approved')}>コード案を承認</button>
                    <button type="button" onClick={() => handleCodeDraftStatus(draft, 'rejected')}>却下</button>
                  </div>
                )}
                {draft.status === 'approved' && <p className="self-improvement-approved-note">コード案は承認済み。GitHubの元ファイルにはまだ反映されていません。</p>}
              </article>
            ))}
          </section>

          <section className="self-improvement-safety">
            <strong>安全設計・重要</strong>
            <p>この段階では修正版コード案を生成・保存し、形式の簡易検査と人間による確認を行います。保存・承認してもGitHubの元ファイルは変更されず、公開環境にも反映されません。構文検証・ビルド・実機テストは別途必要です。</p>
          </section>
        </>
      )}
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
      weakStudy: 4,
      mypage: 4,
      register: 5,
      bulk: 6,
      ai: 7,
      templates: 8,
      aiReports: 9,
      selfImprovement: 10,
      geminiUsage: 11,
      aiGenerate: 12,
      pythonLab: 13,
    }

    if (nextPage === 'pythonLab' && String(session?.user?.email || '').trim().toLowerCase() !== HOST_ACCOUNT_EMAIL.toLowerCase()) return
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
  const [studyTheme, setStudyTheme] = useState('light')

  // テーマ設定はログインユーザーごとに端末へ保存する。
  useEffect(() => {
    const userId = session?.user?.id
    if (!userId) {
      setStudyTheme('light')
      return
    }

    try {
      const savedTheme = localStorage.getItem(`study-theme-${userId}`)
      setStudyTheme(savedTheme === 'dark' ? 'dark' : 'light')
    } catch {
      setStudyTheme('light')
    }
  }, [session?.user?.id])

  const handleToggleStudyTheme = (nextTheme) => {
    const normalizedTheme = nextTheme === 'dark' ? 'dark' : 'light'
    setStudyTheme(normalizedTheme)

    const userId = session?.user?.id
    if (userId) {
      try {
        localStorage.setItem(`study-theme-${userId}`, normalizedTheme)
      } catch (error) {
        console.warn('テーマ設定を保存できませんでした:', error)
      }
    }
  }

  useEffect(() => {
    document.body.classList.toggle('study-dark-mode', studyTheme === 'dark')
    return () => document.body.classList.remove('study-dark-mode')
  }, [studyTheme])

  const [questions, setQuestions] = useState([])
  const [loadingQuestions, setLoadingQuestions] = useState(true)

  const [questionProgress, setQuestionProgress] = useState({})
  const [weakQuestions, setWeakQuestions] = useState([])
  const [activeStudyQuestion, setActiveStudyQuestion] = useState(null)
  const activeStudyQuestionRef = useRef(null)
  const previousStudyUserIdRef = useRef(null)
  const [lastAnsweredStudyQuestion, setLastAnsweredStudyQuestion] = useState(null)

  // 現在の問題はRefにも同期する。
  // 暗記画面からAIチャットへ連続して画面遷移した場合でも、
  // stateの再描画タイミングに依存せず最新の問題を渡せるようにする。
  const handleCurrentStudyQuestionChange = useCallback((question) => {
    const nextQuestion =
      question && typeof question.question === 'string' && question.question.trim()
        ? {
            ...question,
            hostOnly: question.hostOnly === true,
            isHostOnly: question.hostOnly === true || question.isHostOnly === true,
            cloudId: question.cloudId || question.id || null,
          }
        : null

    const currentUserId = session?.user?.id
    if (currentUserId) {
      try {
        const key = `studyai-active-question-${currentUserId}`
        if (nextQuestion) {
          localStorage.setItem(key, JSON.stringify({ ...nextQuestion, savedAt: Date.now() }))
        } else {
          localStorage.removeItem(key)
        }
      } catch (storageError) {
        console.warn('Appから現在の学習問題を保存できませんでした:', storageError)
      }
    }

    activeStudyQuestionRef.current = nextQuestion
    setActiveStudyQuestion(nextQuestion)
  }, [session?.user?.id])

  // ログイン直後はStudyModeのuseLayoutEffectが先に現在の問題を共有する。
  // 初回のユーザーID確定時にそれを消さず、ログアウト・別アカウントへの切替時だけ消去する。
  useEffect(() => {
    const nextUserId = session?.user?.id || null
    const previousUserId = previousStudyUserIdRef.current
    previousStudyUserIdRef.current = nextUserId

    if (previousUserId && previousUserId !== nextUserId) {
      activeStudyQuestionRef.current = null
      setActiveStudyQuestion(null)
      setLastAnsweredStudyQuestion(null)
    }
  }, [session?.user?.id])
  const [hasIncompleteStudy, setHasIncompleteStudy] = useState(false)

  // ログインユーザーごとに、未完了の暗記セッション通知を復元する。
  useEffect(() => {
    const userId = session?.user?.id
    if (!userId) {
      setHasIncompleteStudy(false)
      return
    }

    try {
      setHasIncompleteStudy(
        localStorage.getItem(`study-incomplete-${userId}`) === '1'
      )
    } catch {
      setHasIncompleteStudy(false)
    }
  }, [session?.user?.id])

  const [studyRecords, setStudyRecords] = useState([])
  const [studyRecordsVersion, setStudyRecordsVersion] = useState(0)

  const [todayStats, setTodayStats] = useState({
    total: 0,
    correct: 0,
  })

  const [dailyGoal, setDailyGoal] = useState(20)

  const isHostAccount =
    String(session?.user?.email || '').trim().toLowerCase() ===
    HOST_ACCOUNT_EMAIL.toLowerCase()

  // iPhone / PWAのAIチャットだけ、実際に見えているVisual Viewportへ同期する。
  // CSS側の --studyai-chat-viewport-* はこの処理からのみ更新し、
  // キーボード開閉時に100dvhやlayout viewportとの競合を起こさない。
  useEffect(() => {
    const root = document.documentElement

    if (page !== 'ai') {
      root.style.removeProperty('--studyai-chat-viewport-top')
      root.style.removeProperty('--studyai-chat-viewport-height')
      root.style.removeProperty('--studyai-chat-dock-space')
      return undefined
    }

    const viewport = window.visualViewport

    const syncChatViewport = () => {
      const viewportHeight = Math.max(
        1,
        Math.round(viewport?.height || window.innerHeight || document.documentElement.clientHeight)
      )
      const viewportTop = Math.max(
        0,
        Math.round(viewport?.offsetTop || 0)
      )
      const keyboardIsOpen = Boolean(
        viewport &&
        window.innerHeight - viewport.height > 120
      )

      root.style.setProperty(
        '--studyai-chat-viewport-top',
        `${viewportTop}px`
      )
      root.style.setProperty(
        '--studyai-chat-viewport-height',
        `${viewportHeight}px`
      )
      root.style.setProperty(
        '--studyai-chat-dock-space',
        keyboardIsOpen
          ? '0px'
          : 'calc(66px + env(safe-area-inset-bottom, 0px))'
      )
    }

    syncChatViewport()

    viewport?.addEventListener('resize', syncChatViewport)
    viewport?.addEventListener('scroll', syncChatViewport)
    window.addEventListener('resize', syncChatViewport)
    window.addEventListener('orientationchange', syncChatViewport)

    return () => {
      viewport?.removeEventListener('resize', syncChatViewport)
      viewport?.removeEventListener('scroll', syncChatViewport)
      window.removeEventListener('resize', syncChatViewport)
      window.removeEventListener('orientationchange', syncChatViewport)
      root.style.removeProperty('--studyai-chat-viewport-top')
      root.style.removeProperty('--studyai-chat-viewport-height')
      root.style.removeProperty('--studyai-chat-dock-space')
    }
  }, [page])

  const [aiReports, setAiReports] = useState([])
  const [loadingAiReports, setLoadingAiReports] = useState(false)
  const [aiReportsError, setAiReportsError] = useState('')
  const [aiReportsRefreshKey, setAiReportsRefreshKey] = useState(0)

  // ホストアカウントのときだけ、アプリ全体の背景テーマを紫にする。
  useEffect(() => {
    document.body.classList.toggle('host-account-body', isHostAccount)

    return () => {
      document.body.classList.remove('host-account-body')
    }
  }, [isHostAccount])

  // AI報告はホストアカウントでAI報告ページを開いたときだけ取得する。
  useEffect(() => {
    if (page !== 'aiReports' || !isHostAccount) return

    let cancelled = false

    const loadAiReports = async () => {
      setLoadingAiReports(true)
      setAiReportsError('')

      const { data, error } = await supabase
        .from('ai_reports')
        .select('id, phrase, sender_email, created_at')
        .order('created_at', { ascending: false })

      if (cancelled) return

      if (error) {
        console.error('AI報告の読み込みに失敗:', error)
        setAiReportsError(error.message)
        setAiReports([])
      } else {
        setAiReports(data || [])
      }

      setLoadingAiReports(false)
    }

    loadAiReports()

    return () => {
      cancelled = true
    }
  }, [page, isHostAccount, aiReportsRefreshKey])

  // ===================================
  // ログイン状態の確認
  // ===================================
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

  // ===================================
  // 問題をクラウドから読み込む
  // ===================================
  useEffect(() => {
    const userId = session?.user?.id

    if (!userId) {
      setQuestions([])
      setQuestionProgress({})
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
  // 学習履歴・進捗を読み込む
  // ===================================
  useEffect(() => {
    const userId = session?.user?.id

    if (!userId || questions.length === 0) {
      if (!userId) {
        setQuestionProgress({})
        setStudyRecords([])
        setWeakQuestions([])
      }
      return
    }

    let cancelled = false

    const loadProgress = async () => {
      const [
        { data: progressRows, error: progressError },
        { data: records, error: recordsError },
      ] = await Promise.all([
        supabase
          .from('question_progress')
          .select('*')
          .eq('user_id', userId),

        supabase
          .from('study_records')
          .select('question_id, is_correct, created_at, question_snapshot')
          .eq('user_id', userId)
          .not('question_id', 'is', null)
          .order('created_at', { ascending: true }),
      ])

      if (cancelled) return

      if (progressError) {
        console.error(
          '問題進捗の取得に失敗:',
          progressError.message
        )
        alert(
          '学習進捗を読み込めませんでした: ' +
          progressError.message
        )
        return
      }

      if (recordsError) {
        console.error(
          '学習履歴の取得に失敗:',
          recordsError.message
        )
        return
      }

      const existingProgress = {}

      ;(progressRows || []).forEach((row) => {
        existingProgress[String(row.question_id)] = row
      })

      const history = records || []
      setStudyRecords(history)

      // ---------------------------------
      // 過去の学習履歴から進捗を復元
      // ---------------------------------
      const calculated = {}

      history.forEach((record) => {
        const id = String(record.question_id)

        if (!calculated[id]) {
          calculated[id] = {
            ...createEmptyProgress(id),
          }
        }

        const item = calculated[id]

        if (record.is_correct) {
          item.weakness_score = Math.max(
            0,
            item.weakness_score - 1
          )

          item.consecutive_correct += 1
        } else {
          item.wrong_count += 1
          item.weakness_score += 1
          item.consecutive_correct = 0
        }

        item.mastered = item.consecutive_correct >= 3
        item.last_answered_at = record.created_at
        item.last_asked_at = record.created_at
      })

      // ---------------------------------
      // 進捗データがない問題だけ補完
      // ---------------------------------
      const rowsToInsert = Object.entries(calculated)
        .filter(([id]) => !existingProgress[id])
        .map(([, item]) => ({
          user_id: userId,
          ...item,
        }))

      if (rowsToInsert.length > 0) {
        const { error: seedError } = await supabase
          .from('question_progress')
          .upsert(rowsToInsert, {
            onConflict: 'user_id,question_id',
            ignoreDuplicates: true,
          })

        if (seedError) {
          console.error(
            '過去の学習進捗の復元に失敗:',
            seedError.message
          )
        }
      }

      // ---------------------------------
      // 既存進捗と復元データを統合
      // ---------------------------------
      const mergedProgress = {
        ...calculated,
        ...existingProgress,
      }

      if (cancelled) return

      setQuestionProgress(mergedProgress)

      setWeakQuestions(
        buildWeakQuestions(
          questions,
          mergedProgress,
          history
        )
      )
    }

    loadProgress()

    return () => {
      cancelled = true
    }
  }, [session?.user?.id, questions, studyRecordsVersion])

  // ===================================
  // 今日の学習データと目標を読み込む
  // ===================================
  useEffect(() => {
    const userId = session?.user?.id

    if (!userId) {
      setTodayStats({ total: 0, correct: 0 })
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

        setTodayStats({
          total: todayRecords.length,
          correct: todayRecords.filter(
            (record) => record.is_correct
          ).length,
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
  }, [session?.user?.id, page, studyRecordsVersion])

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
      console.error('目標の保存に失敗:', error.message)
      alert('目標を保存できませんでした: ' + error.message)
      return false
    }

    setDailyGoal(value)
    return true
  }

  // ===================================
  // 問題をクラウドに保存
  // ===================================
  const handleEnsureStudyQuestionSaved = async (question) => {
    if (!question) throw new Error('保存する問題がありません。')
    if (question.cloudId && !question.isPersonalizedTestQuestion) return question
    const suffix = Math.random().toString(36).slice(2, 8)
    const questionToSave = {
      ...question,
      cloudId: undefined,
      id: (question.isPersonalizedTestQuestion ? 'personalized-' : 'ai-generated-') + Date.now() + '-' + suffix,
    }
    const savedQuestions = await handleSave(questionToSave)
    const savedQuestion = savedQuestions?.[0]
    if (!savedQuestion?.cloudId) throw new Error('問題IDを取得できませんでした。')
    return savedQuestion
  }

  const handleSave = async (newQuestions) => {
    const questionList = Array.isArray(newQuestions)
      ? newQuestions
      : [newQuestions]

    if (questionList.length === 0) return []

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
  // 問題編集
  // ===================================
  const handleEdit = async (questionId, updatedQuestion) => {
    const id = String(questionId)

    const target = questions.find(
      (item) =>
        String(item.cloudId) === id ||
        String(item.id) === id
    )

    if (!target?.cloudId) {
      throw new Error('編集する問題を確認できませんでした。')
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
      .eq('user_id', session.user.id)

    if (error) throw error

    setQuestions((prev) =>
      prev.map((item) =>
        String(item.cloudId) === String(target.cloudId)
          ? {
              ...questionData,
              cloudId: target.cloudId,
            }
          : item
      )
    )
  }

  // ===================================
  // 問題削除
  // ===================================
  const handleDelete = async (questionId) => {
    const userId = session?.user?.id
    const id = String(questionId)

    if (!userId) {
      alert('ログイン状態を確認できませんでした。')
      return false
    }

    const target = questions.find(
      (item) =>
        String(item.cloudId) === id ||
        String(item.id) === id
    )

    if (!target?.cloudId) {
      alert('削除する問題を確認できませんでした。')
      return false
    }

    const cloudId = String(target.cloudId)

    // 問題本体を先に削除
    const { error: questionError } = await supabase
      .from('questions')
      .delete()
      .eq('id', target.cloudId)
      .eq('user_id', userId)

    if (questionError) {
      console.error(
        '問題の削除に失敗:',
        questionError.message
      )

      alert('削除できませんでした: ' + questionError.message)
      return false
    }

    // 問題本体の削除成功後に進捗を削除
    const { error: progressError } = await supabase
      .from('question_progress')
      .delete()
      .eq('user_id', userId)
      .eq('question_id', cloudId)

    if (progressError) {
      console.error(
        '問題進捗の削除に失敗:',
        progressError.message
      )

      alert(
        '問題は削除しましたが、学習進捗の削除に失敗しました。' +
        progressError.message
      )
    }

    setQuestions((prev) =>
      prev.filter(
        (item) =>
          String(item.cloudId) !== cloudId
      )
    )

    setQuestionProgress((prev) => {
      const next = { ...prev }
      delete next[cloudId]
      return next
    })

    setWeakQuestions((prev) =>
      prev.filter(
        (item) =>
          String(item.cloudId) !== cloudId
      )
    )

    // 学習記録は統計履歴として保持
    return true
  }

  // ===================================
  // 問題の手動復習チェック
  // ===================================
  const handleToggleManualReview = async (
    questionId,
    checked
  ) => {
    const userId = session?.user?.id
    const id = String(questionId)

    if (!userId || !id) return false

    const manualReview = Boolean(checked)

    // manual_reviewだけを更新
    const { data: existing, error: updateError } = await supabase
      .from('question_progress')
      .update({
        manual_review: manualReview,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('question_id', id)
      .select('question_id')
      .maybeSingle()

    if (updateError) {
      console.error(
        '復習チェックの保存に失敗:',
        updateError.message
      )

      alert('復習チェックを保存できませんでした。')
      return false
    }

    // 進捗行がなければ新規作成
    if (!existing) {
      const newProgress = {
        ...createEmptyProgress(id),
        manual_review: manualReview,
      }

      const { error: insertError } = await supabase
        .from('question_progress')
        .upsert(
          {
            user_id: userId,
            ...newProgress,
          },
          {
            onConflict: 'user_id,question_id',
          }
        )

      if (insertError) {
        console.error(
          '復習チェックの新規保存に失敗:',
          insertError.message
        )

        alert('復習チェックを保存できませんでした。')
        return false
      }
    }

    // 進捗データを更新
    const updatedProgress = {
      ...(questionProgress[id] || createEmptyProgress(id)),
      question_id: id,
      manual_review: manualReview,
    }

    setQuestionProgress((prev) => ({
      ...prev,
      [id]: updatedProgress,
    }))

    // 苦手問題一覧にも即時反映
    const updatedProgressMap = {
      ...questionProgress,
      [id]: updatedProgress,
    }

    setWeakQuestions(
      buildWeakQuestions(
        questions,
        updatedProgressMap,
        studyRecords
      )
    )

    return true
  }

  // ===================================
  // 問題を出題した時刻を保存
  // ===================================
  const handleQuestionAsked = async (question) => {
    const userId = session?.user?.id
    const id = getQuestionCloudId(question)

    if (!userId || !id) return false

    const askedAt = new Date().toISOString()

    // last_asked_atだけを更新
    const { data: existing, error: updateError } = await supabase
      .from('question_progress')
      .update({
        last_asked_at: askedAt,
        updated_at: askedAt,
      })
      .eq('user_id', userId)
      .eq('question_id', id)
      .select('question_id')
      .maybeSingle()

    if (updateError) {
      console.error(
        '出題時刻の保存に失敗:',
        updateError.message
      )
      return false
    }

    // 進捗行がなければ初期データを作成
    if (!existing) {
      const newProgress = {
        ...createEmptyProgress(id),
        last_asked_at: askedAt,
      }

      const { error: insertError } = await supabase
        .from('question_progress')
        .upsert(
          {
            user_id: userId,
            ...newProgress,
          },
          {
            onConflict: 'user_id,question_id',
          }
        )

      if (insertError) {
        console.error(
          '出題進捗の新規保存に失敗:',
          insertError.message
        )
        return false
      }
    }

    setQuestionProgress((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || createEmptyProgress(id)),
        question_id: id,
        last_asked_at: askedAt,
      },
    }))

    return true
  }

  // ===================================
  // 回答後の進捗更新
  // ===================================
  const handleAnswerSaved = async (
    questionOrCorrect,
    correctArgument
  ) => {
    // ---------------------------------
    // 旧StudyModeとの互換性
    // ---------------------------------
    if (typeof questionOrCorrect === 'boolean') {
      const isCorrect = questionOrCorrect

      setTodayStats((prev) => ({
        total: prev.total + 1,
        correct: prev.correct + (isCorrect ? 1 : 0),
      }))

      setStudyRecordsVersion((prev) => prev + 1)
      return true
    }

    const question = questionOrCorrect
    const isCorrect = Boolean(correctArgument)

    const userId = session?.user?.id
    const id = getQuestionCloudId(question)

    if (!userId || !id) {
      console.error('進捗を保存する問題IDがありません。')
      return false
    }

    // ---------------------------------
    // 最新の進捗をデータベースから取得
    // 古いReact stateで上書きしないため
    // ---------------------------------
    const {
      data: latestProgress,
      error: latestError,
    } = await supabase
      .from('question_progress')
      .select('*')
      .eq('user_id', userId)
      .eq('question_id', id)
      .maybeSingle()

    if (latestError) {
      console.error(
        '最新の学習進捗の取得に失敗:',
        latestError.message
      )

      alert('学習進捗を確認できませんでした。')
      return false
    }

    const current =
      latestProgress ||
      questionProgress[id] ||
      createEmptyProgress(id)

    const oldWeakness = Number(current.weakness_score || 0)

    const now = new Date().toISOString()

    const updated = {
      ...current,
      question_id: id,
      wrong_count: Number(current.wrong_count || 0),
      weakness_score: oldWeakness,
      consecutive_correct: Number(
        current.consecutive_correct || 0
      ),
      mastered: Boolean(current.mastered),
      manual_review: Boolean(current.manual_review),
      last_answered_at: now,
      last_asked_at: now,
    }

    if (isCorrect) {
      // 正解すると苦手スコアを1減らす
      updated.weakness_score = Math.max(
        0,
        oldWeakness - 1
      )

      updated.consecutive_correct += 1

      // 3回連続正解で一時的に習得済みにする
      if (updated.consecutive_correct >= 3) {
        updated.mastered = true
      }
    } else {
      // 累計不正解数は減らさない
      updated.wrong_count += 1

      // 不正解で苦手スコアを1増やす
      updated.weakness_score = oldWeakness + 1

      // 連続正解をリセット
      updated.consecutive_correct = 0
      updated.mastered = false
    }

    // ---------------------------------
    // 苦手スコアが0になったとき
    // 最も長く出題されていない習得済み問題を1問復活
    // ---------------------------------
    let releasedQuestionId = null
    let releasedProgress = null

    const weaknessCleared =
      isCorrect &&
      oldWeakness > 0 &&
      updated.weakness_score === 0

    if (weaknessCleared) {
      const {
        data: candidates,
        error: candidateError,
      } = await supabase
        .from('question_progress')
        .select('*')
        .eq('user_id', userId)
        .eq('mastered', true)
        .eq('manual_review', false)
        .neq('question_id', id)
        .order('last_asked_at', {
          ascending: true,
          nullsFirst: true,
        })
        .limit(1)

      if (candidateError) {
        console.error(
          '習得済み問題の検索に失敗:',
          candidateError.message
        )

        alert(
          '習得済み問題の確認に失敗しました: ' +
          candidateError.message
        )

        return false
      }

      if (candidates && candidates.length > 0) {
        const candidate = candidates[0]

        releasedQuestionId = String(candidate.question_id)

        releasedProgress = {
          ...candidate,
          mastered: false,
          consecutive_correct: 0,
        }
      }
    }

    // ---------------------------------
    // 保存する進捗データ
    // ---------------------------------
    const rowsToSave = [
      {
        user_id: userId,
        ...updated,
      },
    ]

    if (releasedQuestionId && releasedProgress) {
      rowsToSave.push({
        user_id: userId,
        ...releasedProgress,
      })
    }

    const { error: saveError } = await supabase
      .from('question_progress')
      .upsert(rowsToSave, {
        onConflict: 'user_id,question_id',
      })

    if (saveError) {
      console.error(
        '学習進捗の保存に失敗:',
        saveError.message
      )

      alert(
        '学習進捗を保存できませんでした: ' +
        saveError.message
      )

      return false
    }

    // ---------------------------------
    // 保存成功後に画面データを更新
    // ---------------------------------
    const nextProgress = {
      ...questionProgress,
      [id]: updated,
      ...(releasedQuestionId
        ? {
            [releasedQuestionId]: releasedProgress,
          }
        : {}),
    }

    setQuestionProgress(nextProgress)

    // 苦手問題一覧も即時更新
    setWeakQuestions(
      buildWeakQuestions(
        [...questions.filter((item) => String(item.cloudId) !== String(id)), question],
        nextProgress,
        studyRecords
      )
    )

    setTodayStats((prev) => ({
      total: prev.total + 1,
      correct: prev.correct + (isCorrect ? 1 : 0),
    }))

    setStudyRecordsVersion((prev) => prev + 1)

    return true
  }

  // ===================================
  // ログアウト
  // ===================================
  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut()

    if (error) {
      alert('ログアウトできませんでした: ' + error.message)
      return
    }

    setQuestions([])
    setQuestionProgress({})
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
      <div className={`auth-page ${studyTheme === 'dark' ? 'study-dark-mode' : ''}`}>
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
      <div className={`auth-page ${studyTheme === 'dark' ? 'study-dark-mode' : ''}`}>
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
  // AI報告（ホストアカウント専用）
  // ---------------------------------
  if (page === 'aiReports' && isHostAccount) {
    pageContent = (
      <AiReportsPage
        reports={aiReports}
        loading={loadingAiReports}
        error={aiReportsError}
        onBack={() => navigateTo('home')}
        onRefresh={() => setAiReportsRefreshKey((prev) => prev + 1)}
      />
    )
  }

  // ---------------------------------
  // 自己改善分析（ホストアカウント専用）
  // ---------------------------------
  else if (page === 'selfImprovement' && isHostAccount) {
    pageContent = (
      <SelfImprovementPage
        userId={session.user.id}
        onBack={() => navigateTo('home')}
      />
    )
  }

  // ---------------------------------
  // Gemini API使用量管理（ホストアカウント専用）
  // ---------------------------------
  else if (page === 'geminiUsage') {
    pageContent = isHostAccount ? (
      <GeminiUsagePage onBack={() => navigateTo('home')} />
    ) : (
      <main className="main-content">
        <section className="gemini-usage-state" role="alert">
          <strong>この画面を表示する権限がありません。</strong>
          <p>ホストアカウントでログインし直してください。</p>
          <button type="button" onClick={() => navigateTo('home')}>ホームへ戻る</button>
        </section>
      </main>
    )
  }

  // ---------------------------------
  // テンプレ問題
  // ---------------------------------
  else if (page === 'templates') {
    pageContent = (
      <TemplateQuestions
        questions={questions}
        isHostAccount={isHostAccount}
        onBack={() => navigateTo('home')}
        onSave={handleSave}
      />
    )
  }

  // ---------------------------------
  // Python実行エンジン
  // ---------------------------------
  else if (page === 'pythonLab' && isHostAccount) {
    pageContent = (
      <PythonLab onBack={() => navigateTo('home')} onSave={handleSave} />
    )
  }

  // ---------------------------------
  // StudyAI問題作成
  // ---------------------------------
  else if (page === 'aiGenerate') {
    pageContent = (
      <AIQuestionGenerator
        onBack={() => navigateTo('home')}
        onSave={handleSave}
        onAdded={() => navigateTo('list')}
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
        activeStudyQuestion={activeStudyQuestionRef.current || activeStudyQuestion}
        isHostAccount={isHostAccount}
        lastAnsweredStudyQuestion={lastAnsweredStudyQuestion}
        userId={session.user.id}
        onStudyRecordSaved={() => {
          setStudyRecordsVersion((prev) => prev + 1)
        }}
        onEnsureQuestionSaved={handleEnsureStudyQuestionSaved}
        onAnswerSaved={handleAnswerSaved}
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
        questionProgress={questionProgress}
        onToggleManualReview={handleToggleManualReview}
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
        questionProgress={questionProgress}
        userId={session.user.id}
        onBack={() => navigateTo('home')}
        onAnswerSaved={handleAnswerSaved}
        onQuestionAsked={handleQuestionAsked}
        onToggleManualReview={handleToggleManualReview}
        onCurrentQuestionChange={handleCurrentStudyQuestionChange}
        onLastAnsweredQuestionChange={setLastAnsweredStudyQuestion}
        onIncompleteChange={setHasIncompleteStudy}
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
        onStartPractice={() => navigateTo('weakStudy')}
      />
    )
  }

  // ---------------------------------
  // 苦手問題だけを解く
  // ---------------------------------
  else if (page === 'weakStudy') {
    pageContent = (
      <StudyMode
        key="weak-study-mode"
        questions={weakQuestions}
        questionProgress={questionProgress}
        userId={session.user.id}
        weakOnly
        onBack={() => navigateTo('weak')}
        onAnswerSaved={handleAnswerSaved}
        onQuestionAsked={handleQuestionAsked}
        onToggleManualReview={handleToggleManualReview}
        onCurrentQuestionChange={handleCurrentStudyQuestionChange}
        onLastAnsweredQuestionChange={setLastAnsweredStudyQuestion}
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
        studyTheme={studyTheme}
        onToggleStudyTheme={handleToggleStudyTheme}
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
            <div className="logo-icon"><img src="/studyai-logo.svg?v=20261120" alt="StudyAI ロゴ" /></div>
            <div>
              <div className="logo-title-row">
                <h1>Study AI</h1>
                {isHostAccount && (
                  <span className="host-account-badge">
                    ホストアカウント
                  </span>
                )}
              </div>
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
              <button
                className="menu-card register"
                onClick={() => navigateTo('register')}
              >
                <span className="menu-icon"><StudyIcon name="pencil" /></span>
                <span className="menu-title">問題を登録</span>
                <span className="menu-description">
                  自分の問題を追加する
                </span>
                <span className="menu-arrow">›</span>
              </button>

              <button
                className="menu-card register"
                onClick={() => navigateTo('bulk')}
              >
                <span className="menu-icon"><StudyIcon name="clipboard" /></span>
                <span className="menu-title">まとめて登録</span>
                <span className="menu-description">
                  複数の問題を一気に追加
                </span>
                <span className="menu-arrow">›</span>
              </button>

              <button
                className="menu-card memorize"
                onClick={() => navigateTo('study')}
              >
                <span className="menu-icon"><StudyIcon name="brain" /></span>
                <span className="menu-title">暗記する</span>
                <span className="menu-description">
                  登録した問題を解く
                </span>
                <span className="menu-arrow">›</span>
              </button>

              <button
                className="menu-card question-list"
                onClick={() => navigateTo('list')}
              >
                <span className="menu-icon"><StudyIcon name="book" /></span>
                <span className="menu-title">問題一覧</span>
                <span className="menu-description">
                  登録した問題を確認
                </span>
                <span className="menu-arrow">›</span>
              </button>

              <button
                className="menu-card question-list"
                onClick={() => navigateTo('weak')}
              >
                <span className="menu-icon"><StudyIcon name="chart" /></span>
                <span className="menu-title">苦手分野</span>
                <span className="menu-description">
                  間違えた問題を復習する
                </span>
                <span className="menu-arrow">›</span>
              </button>

              <button
                className="menu-card question-list"
                onClick={() => navigateTo('templates')}
              >
                <span className="menu-icon"><StudyIcon name="books" /></span>
                <span className="menu-title">テンプレ問題</span>
                <span className="menu-description">
                  収録された問題を追加する
                </span>
                <span className="menu-arrow">›</span>
              </button>

{isHostAccount && (
                <button
                  className="menu-card question-list"
                  onClick={() => navigateTo('pythonLab')}
                >
                  <span className="menu-icon"><StudyIcon name="pencil" /></span>
                  <span className="menu-title">Python実行エンジン</span>
                  <span className="menu-description">
                    情報の計算問題専用・計算結果を検証
                  </span>
                  <span className="menu-arrow">›</span>
                </button>
              )}

              <button
                className="menu-card ai-menu"
                onClick={() => navigateTo('aiGenerate')}
              >
                <span className="menu-icon"><StudyIcon name="brain" /></span>
                <span className="menu-title">StudyAIに問題を作ってもらう</span>
                <span className="menu-description">
                  写真・PDF・資料から問題を自動生成
                </span>
                <span className="menu-arrow">›</span>
              </button>

              <button
                className="menu-card ai-menu"
                onClick={() => navigateTo('ai')}
              >
                <span className="menu-icon"><StudyIcon name="sparkle" /></span>
                <span className="menu-title">AIアシスタント</span>
                <span className="menu-description">
                  AIに質問・相談する
                </span>
                <span className="menu-arrow">›</span>
              </button>

              {isHostAccount && (
                <button
                  className="menu-card host-report-menu"
                  onClick={() => navigateTo('aiReports')}
                >
                  <span className="menu-icon"><StudyIcon name="report" /></span>
                  <span className="menu-title">AI報告</span>
                  <span className="menu-description">
                    AIが知らないフレーズを確認
                  </span>
                  <span className="menu-arrow">›</span>
                </button>
              )}

              {isHostAccount && (
                <button
                  className="menu-card host-report-menu"
                  onClick={() => navigateTo('selfImprovement')}
                >
                  <span className="menu-icon"><StudyIcon name="sprout" /></span>
                  <span className="menu-title">自己改善分析</span>
                  <span className="menu-description">
                    AIの弱点を分析して改善案を確認
                  </span>
                  <span className="menu-arrow">›</span>
                </button>
              )}

              {isHostAccount && (
                <button
                  className="menu-card host-report-menu"
                  onClick={() => navigateTo('geminiUsage')}
                >
                  <span className="menu-icon"><StudyIcon name="chart" /></span>
                  <span className="menu-title">AI API管理</span>
                  <span className="menu-description">
                    使用回数・残量・エラーを確認
                  </span>
                  <span className="menu-arrow">›</span>
                </button>
              )}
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
      {page === 'ai'
        ? createPortal(
            <div className={`app ai-page chat-ai-portal ${studyTheme === 'dark' ? 'study-dark-mode ' : ''}${isHostAccount ? 'host-mode' : ''}`}>
              {pageContent}
            </div>,
            document.body
          )
        : (
            <div
              className={`app ${studyTheme === 'dark' ? 'study-dark-mode ' : ''}${isHostAccount ? 'host-mode ' : ''}${
                page === 'home' ? 'home-page' : 'page-shell'
              }`}
            >
              <div
                key={page}
                className={`page-transition slide-${slideDirection}`}
              >
                {pageContent}
              </div>
            </div>
          )}

      {createPortal(
        <BottomNav
          page={page}
          navigateTo={navigateTo}
          showStudyReminder={hasIncompleteStudy}
        />,
        document.body
      )}
    </>
  )
}

export default App
