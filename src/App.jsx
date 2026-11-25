import './App.css'
import AppShell from './v2/layout/AppShell'
import AppRoutes from './v2/routing/AppRoutes'
import Auth from './v2/features/auth/Auth'
import { supabase } from './supabase'
import useStudyAIController from './v2/state/useStudyAIController'

function App() {
  const controller = useStudyAIController()
  const {
    page,
    slideDirection,
    navigateTo,
    session,
    setSession,
    authChecked,
    studyTheme,
    handleToggleStudyTheme,
    questions,
    loadingQuestions,
    questionProgress,
    weakQuestions,
    activeStudyQuestion,
    setActiveStudyQuestion,
    lastAnsweredStudyQuestion,
    hasIncompleteStudy,
    setHasIncompleteStudy,
    studyRecords,
    setStudyRecordsVersion,
    todayStats,
    dailyGoal,
    isHostAccount,
    aiReports,
    loadingAiReports,
    aiReportsError,
    setAiReportsRefreshKey,
    handleSaveGoal,
    handleEnsureStudyQuestionSaved,
    handleSave,
    handleEdit,
    handleDelete,
    handleToggleManualReview,
    handleQuestionAsked,
    handleAnswerSaved,
    handleLogout,
  } = controller

// ===================================
  // 認証確認中
  // ===================================
  if (!authChecked) {
    return (
      <AppShell
        page="auth"
        slideDirection="none"
        studyTheme={studyTheme}
        isHostAccount={false}
        showNavigation={false}
      >
        <div className={`auth-page ${studyTheme === 'dark' ? 'study-dark-mode' : ''}`}>
          <div className="auth-card">
            <h1>StudyAI</h1>
            <p>読み込み中...</p>
          </div>
        </div>
      </AppShell>
    )
  }

  // ===================================
  // ログインしていない場合
  // ===================================
  if (!session) {
    return (
      <AppShell
        page="auth"
        slideDirection="none"
        studyTheme={studyTheme}
        isHostAccount={false}
        showNavigation={false}
      >
        <Auth
          onLogin={async () => {
            const { data } = await supabase.auth.getSession()
            setSession(data.session)
          }}
        />
      </AppShell>
    )
  }

  // ===================================
  // 問題読み込み中
  // ===================================
  if (loadingQuestions) {
    return (
      <AppShell
        page="loading"
        slideDirection="none"
        studyTheme={studyTheme}
        isHostAccount={isHostAccount}
        showNavigation={false}
      >
        <div className={`auth-page ${studyTheme === 'dark' ? 'study-dark-mode' : ''}`}>
          <div className="auth-card">
            <h1>StudyAI</h1>
            <p>☁️ 問題を読み込んでいます...</p>
          </div>
        </div>
      </AppShell>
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

  const pageContent = (
    <AppRoutes
      page={page}
      isHostAccount={isHostAccount}
      navigateTo={navigateTo}
      aiReports={aiReports}
      loadingAiReports={loadingAiReports}
      aiReportsError={aiReportsError}
      setAiReportsRefreshKey={setAiReportsRefreshKey}
      session={session}
      questions={questions}
      handleSave={handleSave}
      studyRecords={studyRecords}
      activeStudyQuestion={activeStudyQuestion}
      lastAnsweredStudyQuestion={lastAnsweredStudyQuestion}
      setStudyRecordsVersion={setStudyRecordsVersion}
      handleEnsureStudyQuestionSaved={handleEnsureStudyQuestionSaved}
      handleAnswerSaved={handleAnswerSaved}
      handleToggleManualReview={handleToggleManualReview}
      handleDelete={handleDelete}
      handleEdit={handleEdit}
      questionProgress={questionProgress}
      weakQuestions={weakQuestions}
      handleQuestionAsked={handleQuestionAsked}
      setActiveStudyQuestion={setActiveStudyQuestion}
      setHasIncompleteStudy={setHasIncompleteStudy}
      handleLogout={handleLogout}
      dailyGoal={dailyGoal}
      handleSaveGoal={handleSaveGoal}
      studyTheme={studyTheme}
      handleToggleStudyTheme={handleToggleStudyTheme}
      todayStats={todayStats}
      accuracy={accuracy}
      goalPercentage={goalPercentage}
    />
  )

  return (
    <AppShell
      page={page}
      slideDirection={slideDirection}
      studyTheme={studyTheme}
      isHostAccount={isHostAccount}
      navigateTo={navigateTo}
      showStudyReminder={hasIncompleteStudy}
    >
      {pageContent}
    </AppShell>
  )
}

export default App
