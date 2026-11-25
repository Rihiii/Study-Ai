
import './App.css'
import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import AppShell from './v2/layout/AppShell'
import AppRoutes from './v2/routing/AppRoutes'
import { createStudyRepository } from './v2/data/repositories'

import Auth from './Auth'

const studyRepository = createStudyRepository(supabase)

const HOST_ACCOUNT_EMAIL = '23j116@kaetsuariake.ed.jp'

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
// ===================================
// マイページ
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

      const { data, error } = await adminRepository.listAiReports()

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

      const { data, error } = await studyRepository.listQuestions()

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
        studyRepository.listProgress(userId),
        studyRepository.listStudyRecords(userId),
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
        const { error: seedError } = await studyRepository.seedProgress(rowsToInsert)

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
      } = await studyRepository.listTodayRecords(userId, start.toISOString(), end.toISOString())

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
      } = await studyRepository.getStudySettings(userId)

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
        const { error: insertError } = await studyRepository.saveStudySettings(userId, 20)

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

    const { error } = await studyRepository.saveStudySettings(userId, value)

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

    const { data, error } = await studyRepository.insertQuestions(rows)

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

    const { error } = await studyRepository.updateQuestion(target.cloudId, session.user.id, questionData)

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
    const { error: questionError } = await studyRepository.deleteQuestion(target.cloudId, userId)

    if (questionError) {
      console.error(
        '問題の削除に失敗:',
        questionError.message
      )

      alert('削除できませんでした: ' + questionError.message)
      return false
    }

    // 問題本体の削除成功後に進捗を削除
    const { error: progressError } = await studyRepository.deleteQuestionProgress(userId, cloudId)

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
    const { data: existing, error: updateError } = await studyRepository.updateManualReview(userId, id, manualReview, new Date().toISOString())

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

      const { error: insertError } = await studyRepository.upsertProgress(userId, newProgress)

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
    const { data: existing, error: updateError } = await studyRepository.updateLastAsked(userId, id, askedAt)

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

      const { error: insertError } = await studyRepository.upsertProgress(userId, newProgress)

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
    } = await studyRepository.getProgress(userId, id)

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
      } = await studyRepository.findMasteredReplacement(userId, id)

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

    const { error: saveError } = await studyRepository.saveProgressRows(rowsToSave)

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
