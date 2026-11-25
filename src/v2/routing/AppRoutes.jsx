import QuestionRegister from '../../QuestionRegister'
import QuestionList from '../../QuestionList'
import StudyMode from '../../StudyMode'
import BulkQuestionRegister from '../../BulkQuestionRegister'
import AIQuestionGenerator from '../../AIQuestionGenerator'
import WeakQuestions from '../../WeakQuestions'
import ChatAI from '../../ChatAI'
import TemplateQuestions from '../../TemplateQuestions'
import PythonLab from '../../PythonLab'
import CapabilityDevelopmentCenter from '../../components/CapabilityDevelopmentCenter'
import GeminiUsagePage from '../../components/GeminiUsagePage'
import StudyIcon from '../../components/StudyIcon'
import MyPage from '../features/profile/MyPage'
import AiReportsPage from '../features/admin/AiReportsPage'
import SelfImprovementPage from '../features/admin/SelfImprovementPage'

export default function AppRoutes({
  page,
  isHostAccount,
  navigateTo,
  aiReports,
  loadingAiReports,
  aiReportsError,
  setAiReportsRefreshKey,
  session,
  questions,
  handleSave,
  studyRecords,
  activeStudyQuestion,
  setStudyRecordsVersion,
  handleEnsureStudyQuestionSaved,
  handleAnswerSaved,
  handleToggleManualReview,
  handleDelete,
  handleEdit,
  questionProgress,
  weakQuestions,
  handleQuestionAsked,
  setActiveStudyQuestion,
  setHasIncompleteStudy,
  handleLogout,
  dailyGoal,
  handleSaveGoal,
  studyTheme,
  handleToggleStudyTheme,
  todayStats,
  accuracy,
  goalPercentage,
}) {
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
        activeStudyQuestion={activeStudyQuestion}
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
        onCurrentQuestionChange={setActiveStudyQuestion}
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
        onCurrentQuestionChange={setActiveStudyQuestion}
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

  return pageContent
}
