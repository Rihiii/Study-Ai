import { lazy, Suspense } from 'react'

const QuestionRegister = lazy(() => import('../features/questions/QuestionRegister'))
const QuestionList = lazy(() => import('../features/questions/QuestionList'))
const StudyMode = lazy(() => import('../features/study/StudyMode'))
const BulkQuestionRegister = lazy(() => import('../features/questions/BulkQuestionRegister'))
const AIQuestionGenerator = lazy(() => import('../features/questions/AIQuestionGenerator'))
const WeakQuestions = lazy(() => import('../features/questions/WeakQuestions'))
const ChatAI = lazy(() => import('../features/chat/ChatAI'))
const TemplateQuestions = lazy(() => import('../features/questions/TemplateQuestions'))
const PythonLab = lazy(() => import('../features/tools/PythonLab'))
const GeminiUsagePage = lazy(() => import('../features/admin/GeminiUsagePage'))
const MyPage = lazy(() => import('../features/profile/MyPage'))
const AiReportsPage = lazy(() => import('../features/admin/AiReportsPage'))
const SelfImprovementPage = lazy(() => import('../features/admin/SelfImprovementPage'))
const HomePage = lazy(() => import('../features/home/HomePage'))
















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
  lastAnsweredStudyQuestion,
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
  let pageContent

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
        onIncompleteChange={setHasIncompleteStudy}
      />
    )
  }

  // ---------------------------------
  // マイページ
  // ---------------------------------
  else if (page === 'mypage') {
    pageContent = (
      <MyPage
        key={dailyGoal}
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
      <HomePage
        isHostAccount={isHostAccount}
        navigateTo={navigateTo}
        dailyGoal={dailyGoal}
        todayStats={todayStats}
        goalPercentage={goalPercentage}
        accuracy={accuracy}
        questions={questions}
      />
    )
  }

  return (
    <Suspense fallback={<div className="v2-route-loading" role="status" aria-live="polite">読み込み中...</div>}>
      {pageContent}
    </Suspense>
  )
}
