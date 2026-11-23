import { useState, useRef, useEffect, useMemo } from 'react'
import { supabase } from './supabase'
import {
  generateResponse,
  analyzeIntent,
  parseJapaneseRequest,
  isWrittenAnswerCorrect,
} from './ai/aiEngine'
import {
  createKnowledgeBase,
  searchKnowledgeDetailed,
  analyzeKnowledge,
} from './ai/knowledgeBase'
import {
  runAutonomousIntelligenceCycle,
  scheduleAutonomousHistoryLearning,
} from './ai/autonomousIntelligence'
import {
  searchPersonalKnowledge,
} from './ai/autonomousLearning'
import {
  createStudyIntelligenceReport,
  analyzeLearningProfile,
  rankAdaptiveQuestions,
  buildEvidencePlan,
} from './ai/studyIntelligence'
import './ChatAI.css'
import MathText from './components/MathText'
import { gradeExplanationAnswer } from './ai/explanationGrader'
import {
  buildReasoningPlan,
  rankReasoningEvidence,
  attachReasoningEvidence,
  verifyReasonedAnswer,
} from './ai/reasoningEngine'
import { playSuccessSound } from './ai/successSound'
import { detectImprovementOpportunities } from './ai/selfImprovement'
import { applyActiveStudyAISkill, refreshActiveStudyAISkills } from './ai/skillRuntime'


function ChatRobotIcon() {
  return (
    <svg className="chat-robot-icon" viewBox="0 0 64 64" role="img" aria-label="StudyAIロボット">
      <defs>
        <linearGradient id="chatRobotShell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9d9d2" />
        </linearGradient>
        <linearGradient id="chatRobotGreen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8cf6bb" />
          <stop offset="1" stopColor="#079653" />
        </linearGradient>
      </defs>
      <path d="M17 23 31 14l18 9-16 8z" fill="#173f32" stroke="#58d995" strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="m31 14 18 9-5 3-18-9z" fill="#315e4b"/>
      <path d="M30 17 43 9l12 6-13 8z" fill="#12382d" stroke="#6be5a2" strokeWidth="1.5"/>
      <path d="m43 9 12 6-3 2-12-6z" fill="#6be5a2"/>
      <path d="M49 16v10" stroke="#42c982" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M17 29c0-7 6-12 15-12h3c9 0 15 5 15 12v13c0 8-6 13-15 13h-3c-9 0-15-5-15-13z" fill="url(#chatRobotShell)" stroke="#7aab94" strokeWidth="1.6"/>
      <path d="M22 32c0-5 4-8 10-8h4c6 0 10 3 10 8v8c0 5-4 8-10 8h-4c-6 0-10-3-10-8z" fill="#102f2b" stroke="#4fdc9a" strokeWidth="1.5"/>
      <path d="M28 36q3-4 6 0M38 36q3-4 6 0" fill="none" stroke="#8effc3" strokeWidth="2.6" strokeLinecap="round"/>
      <path d="M12 32c0-5 2-8 6-8M52 24c4 0 6 3 6 8" fill="none" stroke="url(#chatRobotGreen)" strokeWidth="3.5" strokeLinecap="round"/>
      <circle cx="13" cy="34" r="3.5" fill="#e8fff2" stroke="#18a967" strokeWidth="2"/>
      <circle cx="55" cy="34" r="3.5" fill="#e8fff2" stroke="#18a967" strokeWidth="2"/>
      <path d="M23 53 18 59h28l-5-6" fill="#e7f5ed" stroke="#72a88b" strokeWidth="1.3" strokeLinejoin="round"/>
      <path d="M21 55 32 50l11 5-11 7z" fill="#075f3b" stroke="#63e5a0" strokeWidth="1.4" strokeLinejoin="round"/>
      <path d="m32 50 11 5-11 7z" fill="#16a765"/>
      <path d="m8 14 1.4 3.6L13 19l-3.6 1.4L8 24l-1.4-3.6L3 19l3.6-1.4zM55 43l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#4bdc98"/>
    </svg>
  )
}

async function prepareChatAttachment(file) {
  if (!file) throw new Error('ファイルを選択してください。')
  const name = String(file.name || 'attachment').slice(0, 100)
  const lowerName = name.toLowerCase()

  if (file.type?.startsWith('image/')) {
    if (file.size > 12 * 1024 * 1024) throw new Error('画像は12MB以下のものを選択してください。')
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) { bitmap.close?.(); throw new Error('画像を処理できませんでした。') }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close?.()
    const dataUrl = canvas.toDataURL('image/jpeg', 0.55)
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
    if (base64.length > 850000) throw new Error('画像を十分に圧縮できませんでした。別の画像を選んでください。')
    return { kind: 'image', dataUrl, base64, mimeType: 'image/jpeg', name }
  }

  if (file.type === 'application/pdf' || lowerName.endsWith('.pdf')) {
    if (file.size > 5 * 1024 * 1024) throw new Error('PDFは5MB以下のファイルを選択してください。')
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(new Error('PDFを読み込めませんでした。'))
      reader.readAsDataURL(file)
    })
    const base64 = String(dataUrl).slice(String(dataUrl).indexOf(',') + 1)
    return { kind: 'pdf', base64, mimeType: 'application/pdf', name }
  }

  if (file.type?.startsWith('text/') || /\.(txt|md|csv)$/i.test(lowerName)) {
    if (file.size > 1 * 1024 * 1024) throw new Error('テキストファイルは1MB以下にしてください。')
    const text = (await file.text()).slice(0, 12000)
    if (!text.trim()) throw new Error('ファイルから文字を読み取れませんでした。')
    if (/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/.test(text)) throw new Error('資料にメールアドレスが含まれています。個人情報を除いてください。')
    return { kind: 'text', text, name }
  }

  throw new Error('対応形式は写真、PDF、TXT、MD、CSVです。')
}

// ===================================
// 1. 共通ユーティリティ
// ===================================

const createChatSessionId = () => {
  try {
    return globalThis.crypto?.randomUUID?.() || `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  } catch {
    return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  }
}

const getChatSessionTitle = (messages = []) => {
  const firstUserMessage = messages.find((message) => message.role === 'user')
  const title = String(firstUserMessage?.text || '').replace(/\s+/g, ' ').trim()
  return title ? (title.length > 34 ? `${title.slice(0, 34)}…` : title) : '新しいチャット'
}

const formatChatSessionDate = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (sameDay) return '今日'
  if (date.toDateString() === yesterday.toDateString()) return '昨日'
  return `${date.getMonth() + 1}/${date.getDate()}`
}

const normalizeText = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ 　\t\n\r]/g, '')

const normalizeAnswer = (value) =>
  normalizeText(value).trim()


// 勉強と関係のない下品な言葉・性的な表現は通常処理に渡さない。
// NFKC正規化により、全角英数字などの表記揺れもある程度吸収する。
// 空白や一部の区切り記号を除いた文字列も確認し、崩した表記にも対応する。
// 性教育・生物など、学習目的が明確な質問は通常どおり扱う。
const isInappropriateOffTopicMessage = (message) => {
  const text = normalizeText(message)
  const compactText = text.replace(/[・.,，。!！?？…〜~_＊*\-]/g, '')

  const educationalContext =
    /性教育|生殖|受精|妊娠|避妊|性感染症|性に関する学習|性的同意|保健の授業/.test(text)

  if (educationalContext) return false

  const inappropriatePatterns = [
    // 排泄物に関する下品な表現
    /うんこ|ウンコ|うんち|ウンチ|うんちっち|うんぴ|くそ|クソ/,
    // 性器などを指す俗称・表記揺れ
    /ちんちん|ちんこ|ちんぽ|チンチン|チンコ|チンポ|おちんちん|おちんこ|まんこ|マンコ|おっぱい|乳首/,
    // 性的な話題・行為を表す表現
    /下ネタ|エロい|エロ|えっち|エッチ|セックス|フェラ|クンニ|自慰|オナニー|シコシコ|ポルノ|アダルト動画|av女優|av男優|hentai|porn/,
    // 数字で表される俗語。単独の数字列として現れる場合に限定する。
    /(?:^|[^0-9])4545(?:$|[^0-9])/,
    // 成人向けネットミーム・俗語。一般的な単語の誤検出を避け、固有の語句を中心に判定する。
    /野獣先輩|田所浩二|真夏の夜の淫夢|淫夢語録|淫夢ネタ|いいよこいよ|やりますねぇ|まずうちさぁ|胸にかけて胸に|こ↑こ↓|810先輩/,
    // 数字のネットミームは、数字単独または「先輩」などとの組み合わせに限定する。
    /(?:^|[^0-9])114514(?:$|[^0-9])/,
  ]

  return inappropriatePatterns.some((pattern) =>
    pattern.test(text) || pattern.test(compactText)
  )
}

const MATH_CATEGORIES = [
  '数1',
  '数2',
  '数3',
  '数a',
  '数b',
  '数c',
]

const createEmptyMemory = () => ({
  totalAnswered: 0,
  totalCorrect: 0,
  subjectStats: {},
  recentResults: [],
  updatedAt: null,
})

const normalizeLongTermMemory = (value) => {
  let memory = value

  if (typeof memory === 'string') {
    try {
      memory = JSON.parse(memory)
    } catch {
      return createEmptyMemory()
    }
  }

  if (
    !memory ||
    typeof memory !== 'object' ||
    Array.isArray(memory)
  ) {
    return createEmptyMemory()
  }

  const subjectStats =
    memory.subjectStats &&
    typeof memory.subjectStats === 'object' &&
    !Array.isArray(memory.subjectStats)
      ? memory.subjectStats
      : {}

  const recentResults = Array.isArray(
    memory.recentResults
  )
    ? memory.recentResults.slice(-50)
    : []

  return {
    ...createEmptyMemory(),
    ...memory,
    totalAnswered: Math.max(
      0,
      Number(memory.totalAnswered) || 0
    ),
    totalCorrect: Math.max(
      0,
      Number(memory.totalCorrect) || 0
    ),
    subjectStats,
    recentResults,
  }
}

const normalizeCategory = (value) => {
  const text = normalizeText(value)

  const aliases = {
    '数一': '数1',
    '数学1': '数1',
    '数i': '数1',
    '数学i': '数1',
    '数学a': '数a',
    '数a': '数a',
    '数二': '数2',
    '数学2': '数2',
    '数ii': '数2',
    '数学ii': '数2',
    '数三': '数3',
    '数学3': '数3',
    '数iii': '数3',
    '数学iii': '数3',
    '数学b': '数b',
    '数b': '数b',
    '数学c': '数c',
    '数c': '数c',
    '現代文': '現代の国語',
    '英語コミュニケーション': '英コミュ',
    '英コミュ': '英コミュ',
    '論評': '論評',
    '日本史': '歴史',
    '世界史': '歴史',
    '英文法': '英語',
    '生物基礎': '生物',
    '物理基礎': '物理',
    '化学基礎': '化学',
    '情報1': '情報',
    '情報i': '情報',
  }

  return aliases[text] || text
}

const getQuestionKey = (question, index = '') =>
  String(
    question?.cloudId ??
    question?.id ??
    question?.question ??
    index
  )

const shuffleQuestions = (items) => {
  const shuffled = [...items]

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))

    ;[shuffled[i], shuffled[j]] = [
      shuffled[j],
      shuffled[i],
    ]
  }

  return shuffled
}

// ===================================
// 2. 出題リクエスト判定
// ===================================

const isQuestionCommand = (message) => {
  const text = normalizeText(message)

  const questionWords = [
    '問題',
    'クイズ',
    '出題',
    '練習',
    'テスト',
  ]

  const actionWords = [
    '出して',
    'だして',
    'ください',
    'ちょうだい',
    '作って',
    'つくって',
    '作成して',
    '解きたい',
    'やりたい',
    '挑戦したい',
    'お願い',
    'おねがい',
    '欲しい',
    'ほしい',
    'だせ',
    '出せ',
    'だして',
    '出題しろ',
    '出題して',
  ]

  const hasQuestionWord = questionWords.some(
    (word) => text.includes(normalizeText(word))
  )

  const hasActionWord = actionWords.some(
    (word) => text.includes(normalizeText(word))
  )

  return hasQuestionWord && hasActionWord
}

// ===================================
// 3. 最近の学習傾向リクエスト判定
// ===================================

const isLearningTrendRequest = (message) => {
  const text = normalizeText(message)

  const trendWords = [
    '最近の学習傾向',
    '学習傾向',
    '最近の勉強傾向',
    '最近の学習状況',
    '最近の勉強状況',
    '最近どんな問題',
    '最近何を勉強',
    '最近の成績',
    '学習の傾向',
    '勉強の傾向',
    '直近の学習',
    '直近の勉強',
    '直近の成績',
    '最近の学習結果',
    '最近の勉強結果',
  ]

  return trendWords.some((word) =>
    text.includes(normalizeText(word))
  )
}

// ===================================
// 4. 苦手分野の復習出題リクエスト判定
// ===================================

const isWeaknessReviewRequest = (message) => {
  const text = normalizeText(message)

  const keywords = [
    '苦手分野の復習問題',
    '苦手な分野の復習問題',
    '弱点の復習問題',
    '苦手な教科の問題',
    '苦手分野を復習',
    '弱点を復習',
    '苦手なところを復習',
    '間違えた問題を復習',
    '苦手な問題を出して',
    '弱点の問題を出して',
  ]

  return keywords.some((word) =>
    text.includes(normalizeText(word))
  )
}

// ===================================
// 5. 出題数取得
// ===================================

const getRequestedQuestionCount = (
  message,
  defaultCount = 3
) => {
  const text = normalizeText(message)

  const digitMatch = text.match(/(\d{1,3})\+?問/)

  if (digitMatch) {
    return Math.min(
      50,
      Math.max(1, Number(digitMatch[1]))
    )
  }

  const kanjiDigits = {
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
  }

  const kanjiMatch = text.match(
    /([一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])問/
  )

  if (!kanjiMatch) return defaultCount

  const numberText = kanjiMatch[1]

  let count

  if (numberText.includes('十')) {
    const [tens, ones] = numberText.split('十')

    count =
      (tens ? kanjiDigits[tens] : 1) * 10 +
      (ones ? kanjiDigits[ones] : 0)
  } else {
    count = kanjiDigits[numberText]
  }

  return Math.min(
    50,
    Math.max(1, count || defaultCount)
  )
}

// ===================================
// 6. 問題カード
// ===================================

function QuestionCard({
  question,
  index,
  userId,
  onStudyRecordSaved,
  onLearningResultSaved,
  onQuestionAnswered,
  onEnsureQuestionSaved,
  onAnswerSaved,
}) {
  const [selected, setSelected] = useState(() => {
    const savedAnswer = String(question?._studyAiUserAnswer || '')
    if (!savedAnswer || question.type === 'written' || question.type === 'explain' || !Array.isArray(question.options) || question.options.length === 0) return []
    const answers = savedAnswer.split('、').map((value) => normalizeAnswer(value)).filter(Boolean)
    return question.options
      .map((option, optionIndex) => answers.includes(normalizeAnswer(option)) ? optionIndex : -1)
      .filter((optionIndex) => optionIndex >= 0)
  })
  const [writtenAnswer, setWrittenAnswer] = useState(() => String(question?._studyAiUserAnswer || ''))
  const [submitted, setSubmitted] = useState(() => typeof question?._studyAiIsCorrect === 'boolean')
  const [saving, setSaving] = useState(false)
  const [geminiExplanationGrade, setGeminiExplanationGrade] = useState(null)

  const options = Array.isArray(question.options)
    ? question.options
    : []

  const storedCorrectAnswers = Array.isArray(
    question.correctAnswers
  )
    ? question.correctAnswers
    : []

  // 選択肢の並び順が保存・表示の間で変わっても、
  // answer に記録された正解文から現在の選択肢番号を再計算する。
  // すべての正解文が一意に選択肢へ一致した場合だけ採用し、
  // 一致しない場合は従来の correctAnswers を使う。
  const correctAnswersFromText = (() => {
    if (
      question.type !== 'multiple' ||
      typeof question.answer !== 'string' ||
      !question.answer.includes('、')
    ) {
      return []
    }

    const answerParts = question.answer
      .split('、')
      .map((part) => normalizeAnswer(part))
      .filter(Boolean)

    if (answerParts.length < 2) return []

    const matchedIndexes = answerParts.map((answerPart) => {
      const matches = options
        .map((option, optionIndex) => ({
          optionIndex,
          normalized: normalizeAnswer(option),
        }))
        .filter((item) => item.normalized === answerPart)

      return matches.length === 1 ? matches[0].optionIndex : -1
    })

    if (
      matchedIndexes.some((index) => index < 0) ||
      new Set(matchedIndexes).size !== matchedIndexes.length
    ) {
      return []
    }

    return matchedIndexes
  })()

  const correctAnswers = correctAnswersFromText.length > 0
    ? correctAnswersFromText
    : storedCorrectAnswers

  const isExplanation = question.type === 'explain'
  const isWritten =
    question.type === 'written' ||
    isExplanation ||
    options.length === 0

  const explanationGrade = isExplanation
    ? gradeExplanationAnswer(question, writtenAnswer)
    : null

  const isMultiple = question.type === 'multiple'

  const toggleOption = (optionIndex) => {
    if (submitted || saving) return

    if (isMultiple) {
      setSelected((prev) =>
        prev.includes(optionIndex)
          ? prev.filter((item) => item !== optionIndex)
          : [...prev, optionIndex]
      )
    } else {
      setSelected([optionIndex])
    }
  }

  const isCorrect = (() => {
    // 保存済みの採点結果を優先し、画面を移動して戻っても判定を変えない。
    if (submitted && typeof question?._studyAiIsCorrect === 'boolean') {
      return question._studyAiIsCorrect
    }

    if (isExplanation) {
      return (geminiExplanationGrade?.isCorrect ?? explanationGrade?.isCorrect) === true
    }

    if (isWritten) {
      return isWrittenAnswerCorrect(
        writtenAnswer,
        question.answer
      )
    }

    if (correctAnswers.length > 0) {
      return (
        selected.length === correctAnswers.length &&
        selected.every((value) =>
          correctAnswers.includes(value)
        )
      )
    }

    const selectedAnswer =
      selected.length > 0
        ? options[selected[0]]
        : ''

    return (
      normalizeAnswer(selectedAnswer) ===
      normalizeAnswer(question.answer)
    )
  })()

  const correctAnswerText = (() => {
    if (
      correctAnswers.length > 0 &&
      options.length > 0
    ) {
      return correctAnswers
        .map((answerIndex) => options[answerIndex])
        .filter(Boolean)
        .join('、')
    }

    return String(
      question.answer || '正解が登録されていません'
    )
  })()

  const checkAnswer = async () => {
    if (submitted || saving) return

    if (isWritten && !writtenAnswer.trim()) return
    if (!isWritten && selected.length === 0) return

    if (!userId) {
      alert('ログイン情報を確認できませんでした。')
      return
    }

    setSaving(true)

    try {
      // 説明問題のGemini呼び出し経路を、学習記録に安全な診断情報として残す。
      // 解答本文や個人情報は診断情報に含めない。
      let geminiDiagnostic = {
        questionType: String(question?.type ?? 'undefined'),
        isExplanation,
        isWritten,
        optionsLength: options.length,
        branchEntered: false,
        invocationStarted: false,
        invocationCompleted: false,
        resultValid: false,
        outcome: 'not_started',
        recordedAt: new Date().toISOString(),
      }

      let finalIsCorrect = isCorrect
      let finalExplanationGrade = explanationGrade

      if (isExplanation) {
        geminiDiagnostic = {
          ...geminiDiagnostic,
          branchEntered: true,
          invocationStarted: true,
          outcome: 'invoking',
          invocationStartedAt: new Date().toISOString(),
        }
        console.info('[StudyAI診断] 説明問題のGemini採点を開始:', {
          questionType: geminiDiagnostic.questionType,
          isExplanation: geminiDiagnostic.isExplanation,
          isWritten: geminiDiagnostic.isWritten,
          optionsLength: geminiDiagnostic.optionsLength,
        })

        try {
          const { data: reviewResult, error: reviewError } =
            await supabase.functions.invoke(
              'studyai-gemini-assistant',
              {
                body: {
                  mode: 'explanation_grade',
                  question: String(question.question || '').slice(0, 1800),
                  referenceAnswer: String(question.answer || '').slice(0, 1800),
                  explanation: String(question.explanation || '').slice(0, 1800),
                  requiredKeywords: explanationGrade?.missingKeywords || [],
                  userAnswer: writtenAnswer.trim().slice(0, 3000),
                },
              }
            )

          geminiDiagnostic = {
            ...geminiDiagnostic,
            invocationCompleted: true,
            invocationCompletedAt: new Date().toISOString(),
            responseSuccess: reviewResult?.success === true,
            responseHasBooleanGrade: typeof reviewResult?.isCorrect === 'boolean',
          }

          if (reviewError) throw reviewError

          if (
            reviewResult?.success === true &&
            typeof reviewResult.isCorrect === 'boolean'
          ) {
            finalIsCorrect = reviewResult.isCorrect
            finalExplanationGrade = {
              ...(explanationGrade || {}),
              isCorrect: reviewResult.isCorrect,
              aiReviewed: true,
              reason: reviewResult.reason || explanationGrade?.reason || '',
              missingKeywords: Array.isArray(reviewResult.missingKeywords)
                ? reviewResult.missingKeywords
                : (explanationGrade?.missingKeywords || []),
              understoodPoints: reviewResult.understoodPoints || '',
              feedback: reviewResult.feedback || '',
              aiExplanation: reviewResult.explanation || '',
              improvedAnswer: reviewResult.improvedAnswer || '',
            }
            geminiDiagnostic = {
              ...geminiDiagnostic,
              resultValid: true,
              outcome: 'gemini_success',
            }
            setGeminiExplanationGrade(finalExplanationGrade)
            console.info('🌱 Geminiによる説明せよ問題の採点・解説:', {
              isCorrect: reviewResult.isCorrect,
              confidence: reviewResult.confidence || null,
            })
          } else {
            throw new Error('Geminiから有効な採点結果が返されませんでした。')
          }
        } catch (reviewError) {
          geminiDiagnostic = {
            ...geminiDiagnostic,
            outcome: 'gemini_fallback',
            errorName: String(reviewError?.name || 'Error').slice(0, 80),
            errorMessage: String(reviewError?.message || reviewError || 'Unknown error').slice(0, 240),
            errorStatus: reviewError?.status || null,
          }
          console.error('説明せよ問題のGemini採点・解説に失敗。ローカル判定へ戻します:', {
            message: reviewError?.message || String(reviewError),
            context: reviewError?.context || null,
            status: reviewError?.status || null,
          })
        }
      } else {
        geminiDiagnostic = {
          ...geminiDiagnostic,
          outcome: 'explanation_branch_skipped',
        }
        console.warn('[StudyAI診断] Gemini採点分岐に入りませんでした:', {
          questionType: geminiDiagnostic.questionType,
          isExplanation: geminiDiagnostic.isExplanation,
          isWritten: geminiDiagnostic.isWritten,
          optionsLength: geminiDiagnostic.optionsLength,
        })
      }

      // AI生成問題も通常問題と同じテーブルに保存し、進捗管理用IDを付与する。
      let savedQuestion = question
      if (onEnsureQuestionSaved) savedQuestion = await onEnsureQuestionSaved(question)
      if (!savedQuestion?.cloudId) throw new Error('問題を保存できなかったため、学習記録を登録できませんでした。')

      const submittedAnswer = isWritten
        ? writtenAnswer.trim()
        : selected.map((optionIndex) => options[optionIndex]).filter(Boolean).join('、')
      const answeredAt = new Date().toISOString()

      const { error } = await supabase
        .from('study_records')
        .insert({
          user_id: userId,
          question_id: savedQuestion.cloudId,
          is_correct: finalIsCorrect,
          question_snapshot: {
            ...savedQuestion,
            _studyAiUserAnswer: submittedAnswer,
            _studyAiIsCorrect: finalIsCorrect,
            _studyAiAnsweredAt: answeredAt,
            _studyAiGeminiDiagnostics: geminiDiagnostic,
          },
        })

      if (error) throw error

      setSubmitted(true)

      if (finalIsCorrect) {
        playSuccessSound()
      }

      onQuestionAnswered?.({ question: savedQuestion, userAnswer: submittedAnswer, isCorrect: finalIsCorrect, answeredAt })

      const learningResult = await onLearningResultSaved?.(savedQuestion, finalIsCorrect)
      if (learningResult === false) throw new Error('学習メモリの保存に失敗しました。')

      const progressResult = await onAnswerSaved?.(savedQuestion, finalIsCorrect)
      if (progressResult === false) throw new Error('回答履歴は保存されましたが、学習進捗の更新に失敗しました。')

      onStudyRecordSaved?.()

    } catch (error) {
      console.error('学習記録の保存に失敗:', error)

      alert(
        '学習記録を保存できませんでした。\n' +
        error.message
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="ai-question-card">
      <div className="ai-question-number">
        {question.isPersonalizedTestQuestion ? (
          <>
            <span>大問{question.questionGroupNo || 1}</span>
            {question.questionGroupTitle && <small>{question.questionGroupTitle}</small>}
            <strong>問{question.questionSubNo || index + 1}</strong>
          </>
        ) : `第${index + 1}問`}
      </div>

      <div className="ai-question-category">
        {question.category ||
          question.subject ||
          '未分類'}
      </div>

      {question.personalizedSelectionReason && (
        <div className="ai-question-personalized-reason">
          <span>🤖 AIが選んだ理由</span>
          <p>{question.personalizedSelectionReason}</p>
        </div>
      )}

      <p className="ai-question-text">
        <MathText text={question.question} />
      </p>

      {isWritten ? (
        <>
          <p className="ai-question-hint">
            {isExplanation ? '必要な内容をすべて含めて説明しよう！' : '答えを入力してみよう！'}
          </p>

          <textarea
            className="ai-written-input"
            value={writtenAnswer}
            onChange={(e) =>
              setWrittenAnswer(e.target.value)
            }
            placeholder="ここに答えを入力..."
            disabled={submitted || saving}
          />
        </>
      ) : (
        <>
          {isMultiple && (
            <p className="ai-question-hint">
              ※正しいと思う選択肢をすべて選んでね。
            </p>
          )}

          <div className="ai-question-options">
            {options.map((option, optionIndex) => {
              const isSelected =
                selected.includes(optionIndex)

              const isCorrectOption =
                correctAnswers.includes(optionIndex) ||
                normalizeAnswer(option) ===
                  normalizeAnswer(question.answer)

              let className = 'ai-question-option'

              if (isSelected) {
                className += ' selected'
              }

              if (submitted && isCorrectOption) {
                className += ' correct'
              }

              if (
                submitted &&
                isSelected &&
                !isCorrectOption
              ) {
                className += ' incorrect'
              }

              return (
                <button
                  key={optionIndex}
                  type="button"
                  className={className}
                  onClick={() =>
                    toggleOption(optionIndex)
                  }
                  disabled={submitted || saving}
                >
                  <span>{optionIndex + 1}.</span>
                  {option}
                </button>
              )
            })}
          </div>
        </>
      )}

      {!submitted ? (
        <button
          type="button"
          className="ai-answer-button"
          onClick={checkAnswer}
          disabled={
            saving ||
            (isWritten
              ? !writtenAnswer.trim()
              : selected.length === 0)
          }
        >
          {saving ? '記録中...' : '回答する'}
        </button>
      ) : (
        <div
          className={`ai-answer-result ${
            isCorrect ? 'correct' : 'incorrect'
          }`}
        >
          <strong>
            {isCorrect ? '🎉 正解！' : '🌱 不正解'}
          </strong>

          {!isCorrect && (
            <p>正解・模範解答：{correctAnswerText}</p>
          )}

          {isExplanation && (
            <div className="ai-explanation">
              <strong>💡 解説</strong>
              {(geminiExplanationGrade || explanationGrade)?.aiReviewed ? (
                <>
                  {(geminiExplanationGrade || {}).understoodPoints && (
                    <p><strong>✅ 正しく説明できている点</strong><br />{(geminiExplanationGrade || {}).understoodPoints}</p>
                  )}
                  {(geminiExplanationGrade || {}).reason && (
                    <p><strong>❗ 判定理由</strong><br />{(geminiExplanationGrade || {}).reason}</p>
                  )}
                  {(geminiExplanationGrade || {}).missingKeywords?.length > 0 && (
                    <p><strong>不足している内容</strong><br />{(geminiExplanationGrade || {}).missingKeywords.join('、')}</p>
                  )}
                  {(geminiExplanationGrade || {}).aiExplanation && (
                    <p><strong>💡 解説</strong><br />{(geminiExplanationGrade || {}).aiExplanation}</p>
                  )}
                  {(geminiExplanationGrade || {}).improvedAnswer && (
                    <p><strong>✍️ 解答例</strong><br />{(geminiExplanationGrade || {}).improvedAnswer}</p>
                  )}
                </>
              ) : (
                <>
                  {!isCorrect && (geminiExplanationGrade || explanationGrade)?.reason && (
                    <p>{(geminiExplanationGrade || explanationGrade).reason}</p>
                  )}
                  {question.explanation && <p><MathText text={question.explanation} /></p>}
                </>
              )}
            </div>
          )}

          {isCorrect && (
            <p>
              よくできたね！この調子で頑張ろう！
            </p>
          )}

          {!isCorrect && question.explanation && (
            <div className="ai-explanation">
              <strong>💡 解説</strong>
              <p><MathText text={question.explanation} /></p>
            </div>
          )}

          {isWritten && !isExplanation && (
            <p>
              ※記述式の判定は、登録された答えとの完全一致で行っているよ。
            </p>
          )}
          {isExplanation && !geminiExplanationGrade?.aiReviewed && (
            <p>※登録された模範解答をもとに判定しているよ。</p>
          )}
        </div>
      )}
    </div>
  )
}

// ===================================
// 7. StudyAI チャット本体
// ===================================

function ChatAI({
  onBack,
  questions = [],
  studyRecords = [],
  activeStudyQuestion = null,
  userId,
  onStudyRecordSaved,
  onEnsureQuestionSaved,
  onAnswerSaved,
}) {
  const initialMessage = {
    role: 'ai',
    text:
      'こんにちは！StudyAIだよ！🌱\n' +
      '勉強の質問や学習相談を気軽にしてね！\n\n' +
      '登録されている問題を使った出題や、学習状況の分析もできるよ！',
  }

  const [messages, setMessages] = useState([
    initialMessage,
  ])
  const [currentSessionId, setCurrentSessionId] = useState(() => createChatSessionId())
  const [chatSessions, setChatSessions] = useState([])
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)

  const messagesRef = useRef(messages)
  const historyLearningUserRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    refreshActiveStudyAISkills().then((skills) => {
      if (!cancelled) console.info('StudyAI 承認済みスキルを読み込みました:', skills.length)
    }).catch((error) => {
      if (!cancelled) console.warn('StudyAI スキルの読み込みをスキップ:', error?.message || error)
    })
    return () => { cancelled = true }
  }, [userId])

  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  const [isLoadingMessages, setIsLoadingMessages] =
    useState(true)

  const [isSending, setIsSending] = useState(false)

  // 実際に進行している処理段階をチャット画面へ表示する。
  const [thinkingStatus, setThinkingStatus] = useState('')
  const [thinkingFile, setThinkingFile] = useState('')

  const [longTermMemory, setLongTermMemory] =
    useState(createEmptyMemory())

  const [isLoadingMemory, setIsLoadingMemory] =
    useState(true)

  const [input, setInput] = useState('')
  const [selectedImage, setSelectedImage] = useState(null)
  const imageInputRef = useRef(null)
  const [isAwaitingTestSubject, setIsAwaitingTestSubject] = useState(false)

  const [latestAnsweredQuestion, setLatestAnsweredQuestion] =
    useState(null)

  const bottomRef = useRef(null)
  const chatMessagesRef = useRef(null)
  const chatPageRef = useRef(null)

  // ショートカットはスクロールでは切り替えず、専用の矢印ボタンでのみ操作する。
  const [isShortcutsVisible, setIsShortcutsVisible] = useState(true)

  const lastShownQuestionsRef = useRef([])
  const shownQuestionIdsRef = useRef(new Set())

  const memorySaveQueueRef = useRef(Promise.resolve())

  // ===================================
  // 8. 過去の会話を読み込む
  // ===================================

  useEffect(() => {
    let isMounted = true

    const loadMessages = async () => {
      if (!userId) {
        setIsLoadingMessages(false)
        return
      }

      setIsLoadingMessages(true)

      try {
        const { data, error } = await supabase
          .from('chat_messages')
          .select(
            'id, role, content, metadata, created_at'
          )
          .eq('user_id', userId)
          .order('created_at', {
            ascending: false,
          })
          .limit(1000)

        if (error) throw error
        if (!isMounted) return

        // AIチャット内で解いた問題の回答状態も、学習記録から復元する。
        // 古いチャット履歴に問題IDが保存されていない場合に備え、問題文でも照合する。
        const { data: answerRecords, error: answerRecordsError } = await supabase
          .from('study_records')
          .select('question_id, is_correct, created_at, question_snapshot')
          .eq('user_id', userId)
          .not('question_id', 'is', null)
          .order('created_at', { ascending: false })
          .limit(1000)

        if (answerRecordsError) {
          console.warn('AIチャットの回答状態を復元できませんでした:', answerRecordsError.message)
        }

        const answerByQuestionId = new Map()
        const answerByQuestionText = new Map()
        ;(answerRecords || []).forEach((record) => {
          const snapshot = record.question_snapshot && typeof record.question_snapshot === 'object'
            ? record.question_snapshot
            : {}
          const savedQuestionText = normalizeText(snapshot.question)
          const savedCategory = normalizeText(snapshot.category || snapshot.subject || '')
          // 回答本文と正誤の両方が明示的に保存された記録だけを復元対象にする。
          // 通常の問題進捗レコードや未回答レコードを、AIチャットの回答済み扱いにしない。
          const savedUserAnswer = String(snapshot._studyAiUserAnswer || '').trim()
          const savedCorrectness = typeof snapshot._studyAiIsCorrect === 'boolean'
            ? snapshot._studyAiIsCorrect
            : (typeof record.is_correct === 'boolean' && savedUserAnswer
              ? record.is_correct
              : null)

          if (!savedUserAnswer || typeof savedCorrectness !== 'boolean') return

          const answerState = {
            _studyAiUserAnswer: savedUserAnswer,
            _studyAiIsCorrect: savedCorrectness,
            _studyAiAnsweredAt: snapshot._studyAiAnsweredAt || record.created_at || null,
            cloudId: record.question_id,
          }

          if (record.question_id !== null && record.question_id !== undefined) {
            const id = String(record.question_id)
            if (!answerByQuestionId.has(id)) answerByQuestionId.set(id, answerState)
          }
          if (savedQuestionText) {
            const signature = savedCategory + '|' + savedQuestionText
            if (!answerByQuestionText.has(signature)) answerByQuestionText.set(signature, answerState)
            if (!answerByQuestionText.has('|' + savedQuestionText)) {
              answerByQuestionText.set('|' + savedQuestionText, answerState)
            }
          }
        })

        const restoreQuestionAnswers = (sessionMessages) => sessionMessages.map((message) => {
          if (message?.type !== 'questions' || !Array.isArray(message.questions)) return message
          return {
            ...message,
            questions: message.questions.map((question) => {
              const questionId = question?.cloudId ?? question?.questionId ?? question?.question_id
              const category = normalizeText(question?.category || question?.subject || '')
              const questionText = normalizeText(question?.question)
              const savedAnswer = (questionId !== null && questionId !== undefined
                ? answerByQuestionId.get(String(questionId))
                : null) ||
                answerByQuestionText.get(category + '|' + questionText) ||
                answerByQuestionText.get('|' + questionText)
              return savedAnswer ? { ...question, ...savedAnswer } : question
            }),
          }
        })

        if (data?.length > 0) {
          // created_at が同一になるユーザー質問・AI回答のペアは、
          // DBの降順取得→reverseだけだと順番が逆転することがある。
          // 時刻で昇順に整列し、同時刻なら必ず user → assistant にする。
          const orderedData = [...data].sort((a, b) => {
            const timeA = new Date(a.created_at || 0).getTime()
            const timeB = new Date(b.created_at || 0).getTime()

            if (timeA !== timeB) return timeA - timeB

            const roleOrder = {
              user: 0,
              assistant: 1,
            }

            return (roleOrder[a.role] ?? 2) - (roleOrder[b.role] ?? 2)
          })

          // session_id がある会話はそのIDで分離する。
          // 旧データ（session_idなし）は45分以上の空白を境に会話を推定し、既存履歴も表示する。
          const grouped = new Map()
          let legacyGroup = null
          let legacyLastTime = 0

          orderedData.forEach((item) => {
            const explicitSessionId = item.metadata?.session_id
            const createdAt = item.created_at || new Date().toISOString()
            const timestamp = new Date(createdAt).getTime() || Date.now()
            let group

            if (explicitSessionId) {
              if (!grouped.has(explicitSessionId)) {
                grouped.set(explicitSessionId, {
                  id: explicitSessionId,
                  messages: [],
                  updatedAt: createdAt,
                })
              }
              group = grouped.get(explicitSessionId)
            } else {
              if (!legacyGroup || timestamp - legacyLastTime > 45 * 60 * 1000) {
                const legacyId = `legacy-${createdAt}-${item.id}`
                legacyGroup = {
                  id: legacyId,
                  messages: [],
                  updatedAt: createdAt,
                }
                grouped.set(legacyId, legacyGroup)
              }
              group = legacyGroup
              legacyLastTime = timestamp
            }

            const message = {
              id: item.id,
              role: item.role === 'assistant' ? 'ai' : 'user',
              text: item.content,
              createdAt,
            }

            if (
              item.metadata?.type === 'questions' &&
              Array.isArray(item.metadata.questions)
            ) {
              message.type = 'questions'
              message.questions = item.metadata.questions
            }

            group.messages.push(message)
            group.updatedAt = createdAt
          })

          const loadedSessions = [...grouped.values()]
            .map((session) => {
              const restoredMessages = restoreQuestionAnswers(session.messages)
              return {
                ...session,
                messages: restoredMessages,
                title: getChatSessionTitle(restoredMessages),
              }
            })
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))

          setChatSessions(loadedSessions)
          const latestSession = loadedSessions[0]

          if (latestSession) {
            setCurrentSessionId(latestSession.id)
            setMessages(latestSession.messages)
            const lastQuestionMessage = [...latestSession.messages].reverse().find(
              (message) => message.role === 'ai' && message.type === 'questions'
            )
            lastShownQuestionsRef.current = lastQuestionMessage?.questions || []
          } else {
            const newId = createChatSessionId()
            setCurrentSessionId(newId)
            setMessages([initialMessage])
          }
        } else {
          const newId = createChatSessionId()
          setCurrentSessionId(newId)
          setChatSessions([])
          setMessages([initialMessage])
        }

      } catch (error) {
        console.error(
          '会話履歴の読み込みに失敗:',
          error
        )

        alert(
          '過去の会話を読み込めませんでした。\n' +
          error.message
        )
      } finally {
        if (isMounted) {
          setIsLoadingMessages(false)
        }
      }
    }

    loadMessages()

    return () => {
      isMounted = false
    }
  }, [userId])

  const startNewChat = () => {
    const nextId = createChatSessionId()
    setCurrentSessionId(nextId)
    setMessages([initialMessage])
    setLatestAnsweredQuestion(null)
    lastShownQuestionsRef.current = []
    setIsHistoryOpen(false)
  }

  const openChatSession = (session) => {
    if (!session) return
    setCurrentSessionId(session.id)
    setMessages(session.messages || [initialMessage])
    const lastQuestionMessage = [...(session.messages || [])].reverse().find(
      (message) => message.role === 'ai' && message.type === 'questions'
    )
    lastShownQuestionsRef.current = lastQuestionMessage?.questions || []
    setLatestAnsweredQuestion(null)
    setIsHistoryOpen(false)
  }

  // 現在の会話のタイトル・最終更新時刻を一覧へ反映する。
  useEffect(() => {
    if (!userId || isLoadingMessages || !currentSessionId) return
    if (!messages.some((message) => message.role === 'user')) return

    setChatSessions((previous) => {
      const existing = previous.find((session) => session.id === currentSessionId)
      const hasNewMessages = !existing || (existing.messages?.length || 0) < messages.length
      const updated = {
        id: currentSessionId,
        title: getChatSessionTitle(messages),
        messages,
        updatedAt: hasNewMessages ? new Date().toISOString() : (existing.updatedAt || new Date().toISOString()),
      }
      return [updated, ...previous.filter((session) => session.id !== currentSessionId)]
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
        .slice(0, 100)
    })
  }, [messages, currentSessionId, userId, isLoadingMessages])

  // 読み込んだ本人の会話履歴を、アプリが利用可能な間に少しずつ個人学習へ反映する。
  // 履歴全文を共有せず、抽出した学習メモだけを本人のpersonal_knowledgeへ保存する。
  useEffect(() => {
    if (!userId || isLoadingMessages) return
    if (historyLearningUserRef.current === userId) return

    historyLearningUserRef.current = userId
    const cancelHistoryLearning = scheduleAutonomousHistoryLearning({
      messages: messagesRef.current,
      maxPairs: 12,
      onProgress: ({ processed, total }) => {
        if (processed === total && total > 0) {
          console.info('🌱 過去の会話から個人用学習メモを整理しました。', { processed, total })
        }
      },
    })

    return cancelHistoryLearning
  }, [userId, isLoadingMessages])

  // ===================================
  // 9. 長期記憶を読み込む
  // ===================================

  useEffect(() => {
    let isMounted = true

    const loadLongTermMemory = async () => {
      if (!userId) {
        setLongTermMemory(createEmptyMemory())
        setIsLoadingMemory(false)
        return
      }

      setIsLoadingMemory(true)

      try {
        const { data, error } = await supabase
          .from('chat_memories')
          .select('memory, updated_at')
          .eq('user_id', userId)
          .maybeSingle()

        if (error) throw error
        if (!isMounted) return

        const loadedMemory = normalizeLongTermMemory(
          data?.memory
        )

        if (data?.updated_at) {
          loadedMemory.updatedAt =
            loadedMemory.updatedAt || data.updated_at
        }

        setLongTermMemory(loadedMemory)

        console.log(
          '🌱 長期記憶を読み込んだよ！',
          loadedMemory
        )

      } catch (error) {
        console.error(
          '長期記憶の読み込みに失敗:',
          error
        )

        if (isMounted) {
          setLongTermMemory(createEmptyMemory())
        }
      } finally {
        if (isMounted) {
          setIsLoadingMemory(false)
        }
      }
    }

    loadLongTermMemory()

    return () => {
      isMounted = false
    }
  }, [userId])

  // ===================================
  // 10. 学習結果を長期記憶に保存
  // ===================================

  const saveLearningMemory = (
    question,
    isCorrect
  ) => {
    if (!userId) {
      return Promise.resolve()
    }

    const saveTask = async () => {
      try {
        const { data, error } = await supabase
          .from('chat_memories')
          .select('memory')
          .eq('user_id', userId)
          .maybeSingle()

        if (error) throw error

        const previousMemory =
          normalizeLongTermMemory(data?.memory)

        const subject = String(
          question?.category ||
          question?.subject ||
          '未分類'
        ).trim()

        const subjectStats = {
          ...previousMemory.subjectStats,
        }

        const currentStats =
          subjectStats[subject] || {
            total: 0,
            correct: 0,
          }

        subjectStats[subject] = {
          total:
            Number(currentStats.total || 0) + 1,

          correct:
            Number(currentStats.correct || 0) +
            (isCorrect ? 1 : 0),
        }

        const answeredAt = new Date().toISOString()

        const recentResults = [
          ...previousMemory.recentResults,
          {
            question: String(
              question?.question || ''
            ).slice(0, 200),

            subject,

            isCorrect: Boolean(isCorrect),

            answeredAt,
          },
        ].slice(-50)

        const newMemory = {
          ...previousMemory,

          totalAnswered:
            previousMemory.totalAnswered + 1,

          totalCorrect:
            previousMemory.totalCorrect +
            (isCorrect ? 1 : 0),

          subjectStats,
          recentResults,

          updatedAt: answeredAt,
        }

        const memoryText = JSON.stringify(newMemory)

        if (data) {
          const { error: updateError } =
            await supabase
              .from('chat_memories')
              .update({
                memory: memoryText,
                updated_at: answeredAt,
              })
              .eq('user_id', userId)

          if (updateError) throw updateError

        } else {
          const { error: insertError } =
            await supabase
              .from('chat_memories')
              .insert({
                user_id: userId,
                memory: memoryText,
                updated_at: answeredAt,
              })

          if (insertError) throw insertError
        }

        setLongTermMemory(newMemory)

        console.log(
          '🌱 学習記憶を保存したよ！',
          newMemory
        )

        return newMemory

      } catch (error) {
        console.error(
          '長期記憶の保存に失敗:',
          error
        )

        throw error
      }
    }

    const queuedTask = memorySaveQueueRef.current.then(
      saveTask,
      saveTask
    )

    memorySaveQueueRef.current = queuedTask.catch(
      (error) => {
        console.error(
          '長期記憶キューの処理に失敗:',
          error
        )
      }
    )

    return queuedTask
  }

  // ===================================
  // 11. 知識データベース
  // ===================================

  const knowledgeBase = useMemo(
    () => createKnowledgeBase(questions),
    [questions]
  )

  // クラウドIDと元の問題IDの両方で検索できるようにする。
  // 旧形式の学習記録には question.id、新形式には question.cloudId が
  // 保存されている場合があるため、片方だけをキーにしない。
  const questionMap = useMemo(() => {
    const map = new Map()

    questions.forEach((question, index) => {
      const identifiers = [
        question?.cloudId,
        question?.id,
        question?.questionId,
        question?.question_id,
      ]

      identifiers.forEach((identifier) => {
        if (identifier === null || identifier === undefined) return
        const key = String(identifier).trim()
        if (!key) return

        // UUIDの大文字・小文字や余分な空白の違いを吸収する。
        map.set(key, question)
        map.set(key.toLowerCase(), question)
      })

      if (identifiers.every((identifier) => identifier == null)) {
        map.set(String(index), question)
      }
    })

    return map
  }, [questions])

  // 過去の出題チャットに保存された問題データを使い、
  // 古い問題IDと現在登録されている問題を問題文ベースで照合する。
  // 同じ問題文が複数ある場合は誤紐付けを防ぐため照合しない。
  const archivedQuestionAliases = useMemo(() => {
    const createSignature = (question, includeDetails = true) => {
      const prompt = normalizeText(question?.question || '')
      if (!prompt) return ''

      const category = normalizeCategory(
        question?.category || question?.subject || ''
      )
      const options = Array.isArray(question?.options)
        ? question.options.map((option) => normalizeText(option)).join('|')
        : ''
      const answer = normalizeText(question?.answer || '')

      return includeDetails
        ? `${category}::${prompt}::${options}::${answer}`
        : `${category}::${prompt}`
    }

    const currentByDetailedSignature = new Map()
    const currentByPromptSignature = new Map()

    const addCandidate = (map, signature, question) => {
      if (!signature) return
      const candidates = map.get(signature) || []
      candidates.push(question)
      map.set(signature, candidates)
    }

    questions.forEach((question) => {
      addCandidate(
        currentByDetailedSignature,
        createSignature(question, true),
        question
      )
      addCandidate(
        currentByPromptSignature,
        createSignature(question, false),
        question
      )
    })

    const aliases = new Map()

    messages.forEach((message) => {
      if (message?.type !== 'questions' || !Array.isArray(message.questions)) return

      message.questions.forEach((archivedQuestion) => {
        const identifiers = [
          archivedQuestion?.cloudId,
          archivedQuestion?.id,
          archivedQuestion?.questionId,
          archivedQuestion?.question_id,
        ].filter((value) => value !== null && value !== undefined && String(value).trim())

        if (!identifiers.length) return

        const detailedMatches =
          currentByDetailedSignature.get(createSignature(archivedQuestion, true)) || []
        const promptMatches =
          currentByPromptSignature.get(createSignature(archivedQuestion, false)) || []

        // 詳細一致を優先。詳細一致が一意でなければ、問題文一致も一意の場合のみ採用。
        const matchedQuestion = detailedMatches.length === 1
          ? detailedMatches[0]
          : detailedMatches.length === 0 && promptMatches.length === 1
            ? promptMatches[0]
            : null

        if (!matchedQuestion) return

        identifiers.forEach((identifier) => {
          const key = String(identifier).trim()
          aliases.set(key, matchedQuestion)
          aliases.set(key.toLowerCase(), matchedQuestion)
        })
      })
    })

    return aliases
  }, [questions, messages])

  // 学習履歴に保存されたIDを、現在の問題ID・過去の出題データの順に照合する。
  const getLinkedQuestion = (record) => {
    // 最優先：回答時点で保存した問題スナップショット。
    // 現在の問題が編集・削除されていても、当時の内容を維持できる。
    const snapshot = record?.question_snapshot
    if (
      snapshot &&
      typeof snapshot === 'object' &&
      String(snapshot.question || '').trim()
    ) {
      return snapshot
    }

    const identifiers = [
      record?.question_id,
      record?.questionId,
      record?.question?.cloudId,
      record?.question?.id,
      record?.questionData?.cloudId,
      record?.questionData?.id,
    ]

    for (const identifier of identifiers) {
      if (identifier === null || identifier === undefined) continue
      const key = String(identifier).trim()
      if (!key) continue

      const linked =
        questionMap.get(key) ||
        questionMap.get(key.toLowerCase()) ||
        archivedQuestionAliases.get(key) ||
        archivedQuestionAliases.get(key.toLowerCase())

      if (linked) return linked
    }

    return record?.questionData || record?.question || null
  }

  // ===================================
  // 12. 教科名からカテゴリーを取得
  // ===================================

  const categoriesForSubject = (
    subject,
    message = ''
  ) => {
    const name = normalizeCategory(subject)

    if (MATH_CATEGORIES.includes(name)) {
      return [name]
    }

    if (name === '数学') {
      const parsed = parseJapaneseRequest(message) || {}

      const parsedMathCategories = Array.isArray(
        parsed.mathCategories
      )
        ? parsed.mathCategories
            .map(normalizeCategory)
            .filter((category) =>
              MATH_CATEGORIES.includes(category)
            )
        : []

      if (parsedMathCategories.length > 0) {
        return [...new Set(parsedMathCategories)]
      }

      return ['__MATH_ALL__']
    }

    if (
      name.includes('漢文') ||
      name.includes('古文')
    ) {
      return ['言語文化']
    }

    if (name === '国語') {
      return [
        '現代の国語',
        '言語文化',
      ]
    }

    if (name === '現代の国語') {
      return ['現代の国語']
    }

    if (name === '言語文化') {
      return ['言語文化']
    }

    if (name === '英コミュ' || name === '英語コミュニケーション') {
      return ['英コミュ']
    }

    if (name === '論評') return ['論評']
    if (name === '英語') return ['英語']
    if (name === '生物') return ['生物']
    if (name === '物理') return ['物理']
    if (name === '化学') return ['化学']
    if (name === '地理') return ['地理']
    if (name === '歴史') return ['歴史']
    if (name === '情報') return ['情報']

    return [name]
  }

  // ===================================
  // 13. メッセージから教科を検出
  // ===================================

  const detectSubjectsFromMessage = (message) => {
    const parsed = parseJapaneseRequest(message) || {}

    const parsedSubjects = Array.isArray(parsed.subjects)
      ? parsed.subjects
      : []

    const mathCategories = Array.isArray(
      parsed.mathCategories
    )
      ? parsed.mathCategories
      : []

    const result = []

    parsedSubjects.forEach((subject) => {
      const normalized = normalizeCategory(subject)

      if (!result.includes(normalized)) {
        result.push(normalized)
      }
    })

    if (
      result.length === 0 &&
      mathCategories.length > 0
    ) {
      result.push('数学')
    }

    return result
  }

  // ===================================
  // 14. 出題対象教科を判定
  // ===================================

  const getRequestedSubjects = (
    message,
    parsedSubjects = []
  ) => {
    const detectedSubjects =
      detectSubjectsFromMessage(message)

    if (detectedSubjects.length > 0) {
      return detectedSubjects
    }

    return Array.isArray(parsedSubjects)
      ? [
          ...new Set(
            parsedSubjects.map(normalizeCategory)
          ),
        ]
      : []
  }

  const detectCategories = (message) => {
    const parsed = parseJapaneseRequest(message) || {}

    const subjects = getRequestedSubjects(
      message,
      parsed.subjects
    )

    if (!subjects.length) return null

    return [
      ...new Set(
        subjects.flatMap((subject) =>
          categoriesForSubject(subject, message)
        )
      ),
    ]
  }

  // ===================================
  // 15. 除外教科を判定
  // ===================================

  const detectExcludedCategories = (message) => {
    const parsed = parseJapaneseRequest(message) || {}

    const excludedSubjects = Array.isArray(
      parsed.excludedSubjects
    )
      ? parsed.excludedSubjects
      : []

    return [
      ...new Set(
        excludedSubjects.flatMap((subject) =>
          categoriesForSubject(subject, message)
        )
      ),
    ]
  }

  // ===================================
  // 16. 問題データの教科を正規化
  // ===================================

  const getQuestionCategory = (question) => {
    const category = String(
      question?.category ?? ''
    ).trim()

    const subject = String(
      question?.subject ?? ''
    ).trim()

    let primaryCategory = category || subject

    if (!primaryCategory) return ''

    let normalized =
      normalizeCategory(primaryCategory)

    const normalizedSubject =
      normalizeCategory(subject)

    if (
      normalized === '数学' &&
      MATH_CATEGORIES.includes(normalizedSubject)
    ) {
      normalized = normalizedSubject
    }

    return normalized
  }

  // ===================================
  // 17. カテゴリー一致判定
  // ===================================

  const matchesCategories = (
    question,
    categories,
    excludedCategories = []
  ) => {
    const actualCategory =
      getQuestionCategory(question)

    if (!actualCategory) return false

    const matchesOne = (actual, target) => {
      const normalizedTarget =
        normalizeCategory(target)

      if (
        normalizeText(target) === '__math_all__' ||
        normalizedTarget === '数学'
      ) {
        return (
          actual === '数学' ||
          MATH_CATEGORIES.includes(
            normalizeCategory(actual)
          )
        )
      }

      return (
        normalizeCategory(actual) === normalizedTarget
      )
    }

    const isExcluded = excludedCategories.some(
      (target) =>
        matchesOne(actualCategory, target)
    )

    if (isExcluded) return false

    if (!categories || categories.length === 0) {
      return true
    }

    return categories.some(
      (target) =>
        matchesOne(actualCategory, target)
    )
  }

  // ===================================
  // 18. 検索キーワードを作成
  // ===================================

  const createSearchQuery = (message) => {
    let text = normalizeText(message)

    text = text.replace(
      /(?:\d{1,3}|二十|十[一二三四五六七八九]?|[一二三四五六七八九])\+?問/g,
      ' '
    )

    const removePhrases = [
      '登録されている問題の中から',
      '登録されている問題から',
      '問題の中から',
      '問題に関する',
      '練習問題を出してください',
      '練習問題を出して',
      '問題を出してください',
      '問題を出して',
      '問題をだして',
      '問題出して',
      '問題だして',
      '問題を作って',
      '問題作って',
      'クイズを出して',
      'クイズ出して',
      '出題してください',
      '出題して',
      '練習問題',
      '問題を',
      '問題',
      '出して',
      'だして',
      'ちょうだい',
      'ください',
      'お願いします',
      'お願い',
      'について教えてください',
      'について教えて',
      'について説明して',
      'について解説して',
      'について',
      'に関する',
      '関する',
      '教えてください',
      '教えて',
      '説明してください',
      '説明して',
      '解説してください',
      '解説して',
      '知りたい',
      '詳しく',
      'とは何ですか',
      'とは',
      'じゃなくて',
      'ではなくて',
      'ではなく',
      'じゃなく',
      '以外',
      '除いて',
      '除く',
      'ずつ',
      'それぞれ',
      '各教科',
      '各科目',
      '簡単な',
      '簡単',
      '易しい',
      'やさしい',
      '難しい',
      '難しめ',
      '難しく',
      '基礎',
      '応用',
      '上級',
      '初級',
      '標準',
      '普通',
    ]

    removePhrases.forEach((phrase) => {
      text = text.replaceAll(
        normalizeText(phrase),
        ' '
      )
    })

    const subjectWords = [
      '数学1',
      '数学2',
      '数学3',
      '数学a',
      '数学b',
      '数学c',
      '数一',
      '数二',
      '数三',
      '数Ⅰ',
      '数Ⅱ',
      '数Ⅲ',
      '数1',
      '数2',
      '数3',
      '数a',
      '数b',
      '数c',
      '生物基礎',
      '物理基礎',
      '化学基礎',
      '情報1',
      '英文法',
      '英語コミュニケーション',
      '英コミュ',
      '論評',
      '現代の国語',
      '現代文',
      '日本史',
      '世界史',
      '数学',
      '国語',
      '漢文',
      '古文',
      '英語',
      '生物',
      '物理',
      '化学',
      '地理',
      '歴史',
      '情報',
    ]

    subjectWords
      .sort((a, b) => b.length - a.length)
      .forEach((word) => {
        text = text.replaceAll(
          normalizeText(word),
          ' '
        )
      })

    text = text
      .replace(/^(?:と|の|を|に|は|が|で|や)+/, '')
      .replace(/(?:と|の|を|に|は|が|で|や)+$/, '')

    text = text.replace(/\s+/g, ' ').trim()

    if (
      !text ||
      /^[と の を に は が で や から まで および 及び]+$/.test(
        text
      )
    ) {
      return ''
    }

    return text
  }

  // ===================================
  // 19. 関連問題を検索
  // ===================================

  const findRelevantQuestions = (
    message,
    limit = 3,
    categoryOverride = null
  ) => {
    const categories =
      categoryOverride ??
      detectCategories(message)

    const excludedCategories =
      detectExcludedCategories(message)

    const query = createSearchQuery(message)

    console.log('🔎 出題リクエスト:', {
      message,
      categories,
      excludedCategories,
      query,
      registeredQuestions: questions.length,
    })

    console.log(
      '📚 登録問題のカテゴリー一覧:',
      [
        ...new Set(
          questions.map((question) =>
            JSON.stringify({
              category: question?.category ?? null,
              subject: question?.subject ?? null,
              normalizedCategories: [
                getQuestionCategory(question),
              ],
            })
          )
        ),
      ]
    )

    console.log(
      '📚 登録問題のサンプル:',
      questions.slice(0, 5)
    )

    const candidates = questions.filter(
      (question) =>
        matchesCategories(
          question,
          categories,
          excludedCategories
        )
    )

    const categoryBreakdown = candidates.reduce(
      (result, question) => {
        const category =
          getQuestionCategory(question) || '未分類'

        result[category] = (result[category] || 0) + 1

        return result
      },
      {}
    )

    console.log(
      '📚 カテゴリー一致問題:',
      candidates.length,
      categoryBreakdown
    )

    if (candidates.length === 0) {
      console.warn(
        '指定された教科の問題が見つからなかったため、別教科からの代用は行いません。'
      )

      return []
    }

    let pool = [...candidates]

    if (query) {
      try {
        const searchResults = searchKnowledgeDetailed(
          knowledgeBase,
          query,
          Math.max(20, candidates.length)
        )

        const relevantIds = new Set(
          (searchResults || [])
            .filter(
              (item) =>
                (item.relevanceScore || 0) > 0
            )
            .map((item) => String(item.id))
        )

        const matchedPool = candidates.filter(
          (question, index) => {
            const keys = [
              question.cloudId,
              question.id,
              question.question,
              index,
            ]
              .filter((value) => value != null)
              .map(String)

            return keys.some((key) =>
              relevantIds.has(key)
            )
          }
        )

        if (matchedPool.length > 0) {
          pool = matchedPool

          console.log(
            'キーワード一致問題:',
            matchedPool.length
          )
        } else {
          console.log(
            'キーワード一致問題なし：カテゴリー一致問題を使用',
            candidates.length
          )
        }
      } catch (error) {
        console.error(
          '知識検索に失敗。カテゴリー一致問題を使用:',
          error
        )
      }
    }

    const unseen = pool.filter(
      (question) =>
        !shownQuestionIdsRef.current.has(
          getQuestionKey(question)
        )
    )

    if (unseen.length > 0) {
      pool = unseen
    } else {
      pool = [...pool]

      pool.forEach((question) => {
        shownQuestionIdsRef.current.delete(
          getQuestionKey(question)
        )
      })
    }

    // 学習履歴を使い、間違いが多い問題を優先する。
    // 未回答問題も候補に残し、同じ問題ばかりにならないようにする。
    const recordsWithCurrentQuestionIds = studyRecords.map((record) => {
      const linkedQuestion = getLinkedQuestion(record)
      const currentQuestionId = linkedQuestion?.cloudId ?? linkedQuestion?.id

      return currentQuestionId != null
        ? { ...record, question_id: String(currentQuestionId) }
        : record
    })

    const adaptivePool = rankAdaptiveQuestions(
      pool,
      recordsWithCurrentQuestionIds,
      pool.length
    )

    return adaptivePool.slice(0, limit)
  }

  // ===================================
  // 20. 学習データ分析
  // ===================================

  const getLearningAnalysis = () => {
    const subjectStats = {}
    const questionStats = {}

    let total = 0
    let correct = 0

    studyRecords.forEach((record) => {
      const question = getLinkedQuestion(record)

      if (!question) return

      const subject =
        getQuestionCategory(question) || '未分類'

      // 古いIDで記録された回答も、現在の問題IDにまとめて集計する。
      const questionId = String(
        question.cloudId ?? question.id ?? record.question_id
      )

      if (!subjectStats[subject]) {
        subjectStats[subject] = {
          total: 0,
          correct: 0,
        }
      }

      if (!questionStats[questionId]) {
        questionStats[questionId] = {
          question,
          total: 0,
          correct: 0,
        }
      }

      total++
      subjectStats[subject].total++
      questionStats[questionId].total++

      if (record.is_correct === true) {
        correct++
        subjectStats[subject].correct++
        questionStats[questionId].correct++
      }
    })

    const subjects = Object.entries(subjectStats)
      .map(([subject, stats]) => ({
        subject,
        total: stats.total,
        correct: stats.correct,
        accuracy: Math.round(
          (stats.correct / stats.total) * 100
        ),
      }))
      .sort(
        (a, b) => a.accuracy - b.accuracy
      )

    const weakQuestions = Object.values(questionStats)
      .map((stats) => ({
        ...stats,
        accuracy: Math.round(
          (stats.correct / stats.total) * 100
        ),
      }))
      .filter((item) => item.total >= 2)
      .sort(
        (a, b) => a.accuracy - b.accuracy
      )

    return {
      total,
      correct,
      incorrect: total - correct,
      accuracy:
        total > 0
          ? Math.round((correct / total) * 100)
          : 0,
      subjects,
      weakQuestions,
    }
  }

  // ===================================
  // 21. 苦手分野の優先順位を取得
  // ===================================

  const getWeaknessPriorities = () => {
    const analysis = getLearningAnalysis()

    const weakSubjects = analysis.subjects
      .filter((item) => item.total >= 2)
      .filter((item) => item.accuracy < 80)
      .sort((a, b) => {
        if (a.accuracy !== b.accuracy) {
          return a.accuracy - b.accuracy
        }

        return b.total - a.total
      })

    const weakQuestions = analysis.weakQuestions
      .filter((item) => item.total >= 2)
      .filter((item) => item.accuracy < 80)
      .sort((a, b) => {
        if (a.accuracy !== b.accuracy) {
          return a.accuracy - b.accuracy
        }

        return b.total - a.total
      })

    return {
      weakSubjects,
      weakQuestions,
      analysis,
    }
  }

  // ===================================
  // 22. 学習状況への回答
  // ===================================

  const createLearningResponse = (message) => {
    const analysis = getLearningAnalysis()
    const categories = detectCategories(message)

    if (analysis.total === 0) {
      return (
        'まだ分析できる学習記録がないみたい！🌱\n\n' +
        'まずは問題を解いてみよう！'
      )
    }

    if (categories) {
      const matchedSubjects =
        analysis.subjects.filter((item) =>
          matchesCategories(
            { category: item.subject },
            categories
          )
        )

      if (matchedSubjects.length === 0) {
        return (
          'その教科の学習記録はまだ見つからなかったよ。\n' +
          'まずはその教科の問題を解いてみよう！'
        )
      }

      return (
        `📊 ${matchedSubjects
          .map((item) => item.subject)
          .join('・')}の分析だよ！\n\n` +
        matchedSubjects
          .map(
            (item) =>
              `📘 ${item.subject}\n` +
              `・回答数：${item.total}問\n` +
              `・正解数：${item.correct}問\n` +
              `・正答率：${item.accuracy}%`
          )
          .join('\n\n')
      )
    }

    const subjectDetails = analysis.subjects
      .map(
        (item) =>
          `・${item.subject}：${item.accuracy}%（${item.correct}/${item.total}問）`
      )
      .join('\n')

    const weakDetails = analysis.subjects
      .filter((item) => item.total >= 2)
      .slice(0, 3)
      .map(
        (item) =>
          `・${item.subject}：正答率${item.accuracy}%`
      )
      .join('\n')

    return (
      `📊 StudyAIの学習分析だよ！🌱\n\n` +
      `【全体の学習状況】\n` +
      `・回答数：${analysis.total}問\n` +
      `・正解数：${analysis.correct}問\n` +
      `・不正解数：${analysis.incorrect}問\n` +
      `・全体の正答率：${analysis.accuracy}%\n\n` +
      `【教科別の正答率】\n` +
      `${subjectDetails || 'まだ教科別の記録がないよ'}\n\n` +
      `【復習をおすすめする教科】\n` +
      `${weakDetails || 'まだ分析できるデータがないよ'}`
    )
  }

  // ===================================
  // 23. 最近の学習傾向分析
  // ===================================

  const createRecentLearningTrendResponse = () => {
    const memory = normalizeLongTermMemory(
      longTermMemory
    )

    const recentResults = memory.recentResults || []
    const subjectStats = memory.subjectStats || {}

    if (
      memory.totalAnswered === 0 ||
      recentResults.length === 0
    ) {
      return (
        'まだ最近の学習傾向を分析できる記録が少ないみたい！🌱\n\n' +
        '問題を解いていくと、得意分野や苦手分野、最近の学習傾向を分析できるようになるよ！'
      )
    }

    const recentCorrect = recentResults.filter(
      (item) => item.isCorrect === true
    ).length

    const recentIncorrect =
      recentResults.length - recentCorrect

    const recentAccuracy = Math.round(
      (recentCorrect / recentResults.length) * 100
    )

    const subjectDetails = Object.entries(subjectStats)
      .map(([subject, stats]) => {
        const total = Number(stats.total) || 0
        const correct = Number(stats.correct) || 0

        return {
          subject,
          total,
          correct,
          incorrect: total - correct,
          accuracy:
            total > 0
              ? Math.round((correct / total) * 100)
              : 0,
        }
      })
      .filter((item) => item.total > 0)
      .sort((a, b) => a.accuracy - b.accuracy)

    const recentSubjects = {}

    recentResults.forEach((item) => {
      const subject = item.subject || '未分類'

      if (!recentSubjects[subject]) {
        recentSubjects[subject] = {
          total: 0,
          correct: 0,
        }
      }

      recentSubjects[subject].total++

      if (item.isCorrect === true) {
        recentSubjects[subject].correct++
      }
    })

    const recentSubjectText = Object.entries(
      recentSubjects
    )
      .map(([subject, stats]) => {
        const accuracy = Math.round(
          (stats.correct / stats.total) * 100
        )

        return (
          `・${subject}：${accuracy}% ` +
          `（${stats.correct}/${stats.total}問）`
        )
      })
      .join('\n')

    const weakSubjects = subjectDetails
      .filter((item) => item.total >= 2)
      .slice(0, 3)

    const weakSubjectText = weakSubjects.length > 0
      ? weakSubjects
          .map(
            (item) =>
              `・${item.subject}：正答率${item.accuracy}%`
          )
          .join('\n')
      : 'まだ教科ごとの傾向を判断するには記録が少ないよ。'

    let advice = ''

    if (recentAccuracy >= 80) {
      advice =
        '最近は正答率が高く、順調に理解できているみたい！応用問題にも少しずつ挑戦してみよう！'
    } else if (recentAccuracy >= 60) {
      advice =
        '基本的な内容は身についてきているね！間違えた問題を中心に復習すると、さらに安定しそうだよ！'
    } else {
      advice =
        '最近は復習すると伸びそうな部分がありそうだよ！間違えた問題の解説を確認して、基礎から整理してみよう！'
    }

    return (
      `📊 最近の学習傾向を分析したよ！🌱\n\n` +
      `【最近の学習結果】\n` +
      `・分析対象：直近${recentResults.length}問\n` +
      `・正解：${recentCorrect}問\n` +
      `・不正解：${recentIncorrect}問\n` +
      `・最近の正答率：${recentAccuracy}%\n\n` +
      `【最近取り組んだ教科】\n` +
      `${recentSubjectText || 'まだ記録がないよ'}\n\n` +
      `【復習をおすすめする教科】\n` +
      `${weakSubjectText}\n\n` +
      `【StudyAIからのアドバイス】\n` +
      `${advice}\n\n` +
      `これまでの累計回答数は${memory.totalAnswered}問だよ！`
    )
  }

  // ===================================
  // 24. 苦手分野分析・復習アドバイス
  // ===================================

  const createWeaknessResponse = (message) => {
    const {
      analysis,
    } = getWeaknessPriorities()

    const categories = detectCategories(message)
    const intelligenceProfile = analyzeLearningProfile(
      longTermMemory,
      studyRecords.map((record) => {
        const linkedQuestion = getLinkedQuestion(record)
        return {
          ...record,
          question: linkedQuestion?.question || record.question || record.question_text || '',
          subject: linkedQuestion ? getQuestionCategory(linkedQuestion) : (record.subject || record.category || '未分類'),
          questionData: linkedQuestion || null,
          difficulty: linkedQuestion?.difficulty || record.difficulty || '未設定',
          type: linkedQuestion?.type || record.type || '未設定',
        }
      })
    )

    if (analysis.total === 0) {
      return (
        '苦手分野を分析するには、まず学習記録が必要だよ！🌱\n\n' +
        '問題を解いていくと、正答率や間違えた問題から苦手分野を見つけられるようになるよ！'
      )
    }

    let subjects = analysis.subjects

    if (categories) {
      subjects = subjects.filter((item) =>
        matchesCategories(
          { category: item.subject },
          categories
        )
      )
    }

    if (subjects.length === 0) {
      return (
        'その教科の学習記録がまだ見つからなかったよ。\n' +
        'まずはその教科の問題を解いてみよう！'
      )
    }

    const prioritizedSubjects = subjects
      .filter((item) => item.total >= 2)
      .sort((a, b) => a.accuracy - b.accuracy)

    const selectedWeakSubjects = prioritizedSubjects
      .filter((item) => item.accuracy < 80)
      .slice(0, 3)

    const selectedWeakQuestions = analysis.weakQuestions
      .filter((item) =>
        matchesCategories(
          item.question,
          categories
        )
      )
      .filter((item) => item.total >= 2)
      .filter((item) => item.accuracy < 80)
      .slice(0, 5)

    const subjectText = selectedWeakSubjects.length > 0
      ? selectedWeakSubjects
          .map((item, index) => {
            let level = '復習おすすめ'

            if (item.accuracy < 40) {
              level = '優先的に復習'
            } else if (item.accuracy < 60) {
              level = '重点的に復習'
            }

            return (
              `${index + 1}. ${item.subject}\n` +
              `   正答率：${item.accuracy}%\n` +
              `   回答数：${item.total}問\n` +
              `   正解数：${item.correct}問\n` +
              `   判定：${level}`
            )
          })
          .join('\n\n')
      : '現在、明確な苦手教科は見つかっていないよ！'

    const questionText = selectedWeakQuestions.length > 0
      ? selectedWeakQuestions
          .map((item, index) => (
            `${index + 1}. ${item.question.question}\n` +
            `   正答率：${item.accuracy}%\n` +
            `   回答数：${item.total}問`
          ))
          .join('\n\n')
      : '同じ問題を複数回解いた記録がまだ少ないよ。'

    const insufficientSubjects = subjects.filter(
      (item) => item.total < 2
    )

    const advice = selectedWeakSubjects.length > 0
      ? (
          `今は「${selectedWeakSubjects[0].subject}」を優先して復習するのがおすすめ！\n` +
          '間違えた問題の解説を読み、もう一度自力で解けるか確認してみよう。'
        )
      : (
          '今のところ大きな苦手分野は見つかっていないよ！\n' +
          '引き続きいろいろな教科の問題に挑戦して、分析データを増やそう！'
        )

    return (
      `🎯 StudyAIの苦手分野分析だよ！🌱\n\n` +
      `【学習データ】\n` +
      `・分析した回答数：${analysis.total}問\n` +
      `・全体の正答率：${analysis.accuracy}%\n\n` +
      `【復習の優先順位】\n` +
      `${subjectText}\n\n` +
      `【特に復習したい問題】\n` +
      `${questionText}\n\n` +
      `【データがまだ少ない教科】\n` +
      `${
        insufficientSubjects.length > 0
          ? insufficientSubjects
              .map((item) =>
                `・${item.subject}：${item.total}問`
              )
              .join('\n')
          : '十分な回答データがあるよ！'
      }\n\n` +
      `【StudyAIからの復習アドバイス】\n` +
      `${advice}\n\n` +
      `「苦手分野の復習問題を出して」と送ると、` +
      `苦手な教科から復習問題を出題できるよ！` +
      `\n\n【単元・知識ごとの分析】\n` +
      (intelligenceProfile.weakTopics.length
        ? intelligenceProfile.weakTopics.slice(0, 5).map((item) =>
            `・${item.topic}：不正解に関連した回数 ${item.mistakes}回`
          ).join('\n')
        : '・単元を特定するには、もう少し学習記録が必要だよ。') +
      `\n\n【復習を優先したい問題】\n` +
      (intelligenceProfile.reviewQueue.some((item) => String(item.question || '').trim())
        ? intelligenceProfile.reviewQueue
            .filter((item) => String(item.question || '').trim())
            .slice(0, 4)
            .map((item) =>
              `・${item.question}（正答率${item.accuracy}%／${item.total}回回答）`
            ).join('\n')
        : intelligenceProfile.reviewQueue.length
          ? '・問題データとの紐づけを確認できない記録があるよ。問題一覧を再読み込みしてね。'
          : '・今の記録からは優先問題を特定できなかったよ。')
    )
  }

  // ===================================
  // 25. 正解を文字列にする
  // ===================================

  const getCorrectAnswerText = (question) => {
    if (
      Array.isArray(question.correctAnswers) &&
      question.correctAnswers.length > 0 &&
      Array.isArray(question.options)
    ) {
      return question.correctAnswers
        .map((index) => question.options[index])
        .filter(Boolean)
        .join('、')
    }

    return String(
      question.answer ||
      '正解が登録されていません'
    )
  }

  // ===================================
  // 26. 問題の解説
  // ===================================

  const createQuestionExplanation = (
    questionRecord
  ) => {
    if (!questionRecord) {
      return (
        'まだ解いた問題が見つからなかったよ。\n' +
        'まず問題を解いてから、もう一度このショートカットを押してね！'
      )
    }

    const question =
      questionRecord.question &&
      typeof questionRecord.question === 'object'
        ? questionRecord.question
        : questionRecord

    const explanation = String(
      question.explanation || ''
    ).trim()

    const answer = getCorrectAnswerText(question)

    const userAnswer =
      questionRecord.userAnswer || '記録なし'

    const hasResult =
      typeof questionRecord.isCorrect === 'boolean'

    return (
      `📘 問題を解説するね！\n\n` +
      `【問題】\n${question.question || '問題文がありません'}\n\n` +
      `【あなたの回答】\n${userAnswer}\n` +
      (hasResult
        ? `【判定】\n${questionRecord.isCorrect ? '正解！' : '不正解'}\n\n`
        : '') +
      `【正解】\n${answer}\n\n` +
      `【解説】\n` +
      `${explanation || 'この問題には登録された解説がまだないよ。問題の内容について、続けて質問してね！'}`
    )
  }

  // ===================================
  // 27. 登録問題についての説明
  // ===================================

  const createKnowledgeResponse = (message) => {
    const results = findRelevantQuestions(
      message,
      3
    )
    const evidencePlan = buildEvidencePlan(
      message,
      knowledgeBase,
      3
    )

    if (results.length === 0) {
      return (
        '登録されている問題の中から、関連する内容を見つけられなかったよ。\n\n' +
        '別の言葉で質問してみてね！'
      )
    }

    const details = results
      .map((question, index) => {
        const explanation = String(
          question.explanation || ''
        ).trim()

        const answer = getCorrectAnswerText(question)

        return (
          `【関連する問題 ${index + 1}】\n` +
          `${question.question}\n\n` +
          `正解：${answer}\n` +
          `解説：${explanation || '解説はまだ登録されていないよ。'}`
        )
      })
      .join('\n\n━━━━━━━━━━━━━━\n\n')

    const confidenceLabel = evidencePlan.confidence === 'high'
      ? '根拠の一致度：高'
      : evidencePlan.confidence === 'medium'
        ? '根拠の一致度：中'
        : '根拠の一致度：低（参考情報として確認してね）'

    return (
      `🔎 登録されている知識から関連する内容を見つけたよ！\n` +
      `${confidenceLabel}\n\n` +
      details
    )
  }

  // ===================================
  // 28. 説明リクエストの判定
  // ===================================

  // 登録問題を検索してほしいと明示された場合だけ、
  // 登録問題データベースを検索する。
  const isRegisteredKnowledgeRequest = (message) => {
    const text = normalizeText(message)

    const keywords = [
      '登録問題',
      '登録されている問題',
      '登録した問題',
      '登録知識',
      '問題一覧',
      '登録内容',
    ]

    return keywords.some((word) =>
      text.includes(normalizeText(word))
    )
  }

  // 「わかりやすく説明して」など、
  // 説明対象が指定されていないリクエストを判定する。
  const isGenericExplanationRequest = (message) => {
    let text = normalizeText(message)

    const removePhrases = [
      'わかりやすく',
      '分かりやすく',
      '詳しく',
      '簡単に',
      '簡潔に',
      '丁寧に',
      'わかりやすい',
      '説明してください',
      '説明して',
      '解説してください',
      '解説して',
      '教えてください',
      '教えて',
      '知りたい',
      'お願い',
      'お願いします',
      'ください',
      'してほしい',
      'して欲しい',
      'して',
      'について',
      'とは',
      'を',
      'の',
      'これ',
      'それ',
      'このこと',
      'そのこと',
      'この内容',
      'その内容',
    ]

    removePhrases.forEach((phrase) => {
      text = text.replaceAll(
        normalizeText(phrase),
        ''
      )
    })

    return text.trim().length === 0
  }

  // ===================================
  // 29. クイックメニュー送信
  // ===================================

  const sendQuickMessage = (message) => {
    if (
      isSending ||
      isLoadingMessages ||
      isLoadingMemory ||
      !userId
    ) {
      return
    }

    setInput(message)
    handleSend(null, message)
  }

  // ===================================
  // 30. メッセージ送信
  // ===================================

  const handleSend = async (
    event,
    presetMessage = null
  ) => {
    event?.preventDefault()

    const message = String(
      presetMessage ?? input
    ).trim()
    const imageToSend = presetMessage ? null : selectedImage

    if (
      (!message && !imageToSend) ||
      isSending ||
      isLoadingMessages ||
      isLoadingMemory
    ) {
      return
    }

    if (!userId) {
      alert('ログイン情報を確認できませんでした。')
      return
    }

    setIsSending(true)
    const thinkingStartedAt = Date.now()
    const showThinking = async (status, file) => {
      setThinkingStatus(status)
      setThinkingFile(file)
      await new Promise((resolve) => setTimeout(resolve, 0))
    }

    await showThinking(
      'メッセージの内容を分析しています…',
      'ChatAI.jsx'
    )

    const userMessage = {
      role: 'user',
      text: message || (imageToSend?.kind === 'image' ? '写真を送信しました。' : 'ファイルを送信しました。'),
      ...(imageToSend?.kind === 'image' ? { imageDataUrl: imageToSend.dataUrl } : {}),
    }

    // 勉強と関係のない下ネタは、知識学習・通常回答・未対応フレーズ報告へ渡さない。
    if (isInappropriateOffTopicMessage(message)) {
      const responseMessage = {
        role: 'ai',
        text:
          'StudyAIは、ピュアな勉強用アシスタントだよ！🌱\n' +
          'そのような内容には反応しないように制限されているよ！！！\n\n' +
          '勉強に関する質問なら、いつでも答えるよ！',
      }

      try {
        const { error } = await supabase
          .from('chat_messages')
          .insert([
            {
              user_id: userId,
              role: 'user',
              content: userMessage.text,
              metadata: { session_id: currentSessionId },
            },
            {
              user_id: userId,
              role: 'assistant',
              content: responseMessage.text,
              metadata: { session_id: currentSessionId },
            },
          ])

        if (error) throw error

        setMessages((prev) => [
          ...prev,
          userMessage,
          responseMessage,
        ])
        setInput('')
      setSelectedImage(null)
      if (imageInputRef.current) imageInputRef.current.value = ''
      } catch (error) {
        console.error('メッセージ保存に失敗:', error)
        alert('メッセージを保存できませんでした。\n' + error.message)
      } finally {
        setIsSending(false)
        setThinkingStatus('')
        setThinkingFile('')
      }

      return
    }

    // 会話の回答が完成した後に、質問と回答をまとめて自律学習へ渡す。
    // これにより、単なる質問文だけでなく復習用メモ候補も作成できる。
    try {
      const parsedRequest =
        parseJapaneseRequest(message, messages) || {}

      const lowerMessage = normalizeText(message)

      const detectedTestSubjects = getRequestedSubjects(
        message,
        Array.isArray(parsedRequest.subjects) ? parsedRequest.subjects : []
      )
      // 明示的な生成表現はローカルで検出し、問題の出題方法はCloudflareに判定させる。
      let isGeminiGenerationRequest =
        /生成/.test(lowerMessage) &&
        !/生成(?:しないで|しなくていい|しなくてよい|不要|中止|やめて)/.test(lowerMessage)

      const isQuestionRoutingCandidate =
        !isWeaknessReviewRequest(message) &&
        !/確認テスト|実力テスト|模擬テスト/.test(lowerMessage) &&
        !/解説|説明|教えて|求めよ|求めて|計算して|解いて|文字で解きたい/.test(lowerMessage) &&
        (
          parsedRequest.intent === 'question' ||
          (parsedRequest.intent === 'follow_up' && Boolean(parsedRequest.conversation?.previousQuestionRequest)) ||
          isQuestionCommand(message) ||
          (/問題|クイズ|出題/.test(lowerMessage) && /生成|作|出して|だして|選んで|ください|お願い/.test(lowerMessage))
        )

      let cloudflareQuestionRoute = null
      if (isQuestionRoutingCandidate) {
        await showThinking(
          'Cloudflareが問題の出し方を判定しています…',
          'StudyAI → Cloudflare Workers AI'
        )

        const classifierConversation = messages
          .slice(-4)
          .filter((item) => item?.role === 'user' || item?.role === 'ai' || item?.role === 'assistant')
          .map((item) => ({
            role: item.role,
            text: String(item.text || '').slice(0, 350),
          }))
          .filter((item) =>
            item.text &&
            !/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/.test(item.text) &&
            !/(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+/i.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )

        try {
          const { data: routeResult, error: routeError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                mode: 'classify_question_route',
                message,
                conversation: classifierConversation,
              },
            })

          if (routeError) throw routeError

          if (
            routeResult?.success === true &&
            routeResult.isQuestionRequest === true &&
            typeof routeResult.useRegisteredQuestions === 'boolean'
          ) {
            isGeminiGenerationRequest = !routeResult.useRegisteredQuestions
            cloudflareQuestionRoute = routeResult.useRegisteredQuestions ? 'registered' : 'generate'
            console.info('Cloudflare question route classified:', {
              route: cloudflareQuestionRoute,
              confidence: routeResult.confidence || 'unknown',
            })
          } else if (routeResult?.success === true && routeResult.isQuestionRequest === false) {
            cloudflareQuestionRoute = 'other'
          } else {
            throw new Error(routeResult?.error || 'Cloudflareの出題判定結果が不正です。')
          }
        } catch (routeError) {
          // 判定AIに接続できない場合は既存のローカル判定を維持し、誤生成を防ぐ。
          console.warn('Cloudflare question route classification failed; using safe local routing:', routeError)
        }
      }

      const isPersonalizedTestRequest = !isGeminiGenerationRequest && (
        isAwaitingTestSubject
          ? detectedTestSubjects.length > 0 || /キャンセル|やめる|取り消し/.test(lowerMessage)
          : /確認テスト|実力テスト|模擬テスト/.test(lowerMessage) &&
            /作|作成|出して|お願い|つくって/.test(lowerMessage)
      )

      const isGeminiQuestionGenerationRequest =
        isGeminiGenerationRequest &&
        /問題|クイズ|出題|テスト/.test(lowerMessage)

      // 「文字で解きたい」は、数値計算なしの物理・熱分野の記述問題を出す専用リクエスト。
      const isTextOnlyHeatRequest =
        lowerMessage.includes('文字で解きたい')

      const isQuestionFollowUp =
        parsedRequest.intent === 'follow_up' &&
        Boolean(
          parsedRequest.conversation
            ?.previousQuestionRequest
        ) &&
        (
          lowerMessage.includes('もっと難しく') ||
          lowerMessage.includes('難しくして') ||
          lowerMessage.includes('簡単にして') ||
          lowerMessage.includes('レベルを上げて') ||
          lowerMessage.includes('同じ条件') ||
          lowerMessage.includes('次は')
        )

      const intent = isQuestionFollowUp
        ? 'question'
        : parsedRequest.intent === 'follow_up'
          ? analyzeIntent(message)
          : parsedRequest.intent

      // Cloudflareが登録済み問題を選ぶと判定した場合だけ、ローカルの問題選択ルートへ送る。
      const questionCommand = !isGeminiGenerationRequest && (
        cloudflareQuestionRoute === 'registered' ||
        parsedRequest.intent === 'question' ||
        isQuestionFollowUp ||
        isQuestionCommand(message) ||
        isTextOnlyHeatRequest
      )

      const isExplanationRequest =
        lowerMessage.includes('解説') ||
        lowerMessage.includes('説明') ||
        lowerMessage.includes('教えて')

      const isRecentTrendRequest =
        isLearningTrendRequest(message)

      const isWeaknessReview =
        isWeaknessReviewRequest(message)

      const isLatestAnsweredRequest =
        lowerMessage.includes('今解いた問題') ||
        lowerMessage.includes('最後に解いた問題') ||
        lowerMessage.includes('直近で解いた問題')

      const isCurrentQuestionRequest = [
        'この問題',
        'その問題',
        'さっきの問題',
        '今の問題',
        'これを解説',
        'この問題の',
      ].some((word) =>
        lowerMessage.includes(normalizeText(word))
      )

      // 数値・条件を含む具体的な計算問題は、直前のAI出題カードではなく
      // 今回ユーザーが送った問題文そのものをGeminiに解かせる。
      const isDirectProblemSolveRequest =
        /(?:求めよ|求めて|計算して|計算せよ|解決して|解いて|解き方を教えて|答えを出して)/.test(lowerMessage) &&
        /[0-9０-９]|画素|fps|ビット|byte|バイト|mb|gb|kg|cm|m\/s|％|%/.test(lowerMessage)

      // アプリの操作方法は、ローカルの推測回答ではなく共通操作ガイドを持つAI経路へ送る。
      const isAppUsageRequest =
        /このアプリの使い方|studyaiの使い方|アプリの使い方|操作方法を教えて/.test(lowerMessage)

      // 保存済みの個人知識を、質問への回答前に検索する。
      // 問題出題や直近問題の解説では既存処理を優先する。
      let retrievedPersonalKnowledge = []

      if (
        !questionCommand &&
        !isAppUsageRequest &&
        !isWeaknessReview &&
        !isLatestAnsweredRequest &&
        !isCurrentQuestionRequest
      ) {
        await showThinking(
          '保存済みの個人知識を検索しています…',
          'ChatAI.jsx → autonomousLearning.js'
        )
        try {
          const memoryResult = await searchPersonalKnowledge({
            query: message,
            limit: 30,
          })

          if (memoryResult?.success) {
            retrievedPersonalKnowledge = (
              memoryResult.data || []
            )
              .filter((item) => item.relevanceScore >= 4)
              .slice(0, 3)
          }
        } catch (memoryError) {
          // 記憶検索が失敗しても、通常のチャットは止めない。
          console.warn(
            '保存済み知識の検索をスキップ:',
            memoryError
          )
        }
      }

      const appendPersonalKnowledge = (answer) => {
        if (!retrievedPersonalKnowledge.length) {
          return answer
        }

        const memoryDetails = retrievedPersonalKnowledge
          .map((item, index) => (
            `・${index + 1}. ${item.content}`
          ))
          .join('\n')

        return (
          answer +
          '\n\n🌱 【以前に学習・保存した関連知識】\n' +
          memoryDetails +
          '\n\nこの記憶も参考にして、必要ならさらに質問してね！'
        )
      }

      // ===================================
      // Level 3：質問分解・知識照合・回答検証
      // ===================================

      let latestReasoningDiagnostics = null

      const createReasonedResponse = async (query) => {
        await showThinking(
          '質問を小さな要素に分解しています…',
          'ChatAI.jsx → reasoningEngine.js'
        )

        const reasoningPlan = buildReasoningPlan(query)

        await showThinking(
          '登録済みの問題・解説と照合しています…',
          'reasoningEngine.js → knowledgeBase.js'
        )

        const evidence = rankReasoningEvidence(
          reasoningPlan,
          knowledgeBase,
          4
        )

        await showThinking(
          '回答の関連性と抜け漏れを確認しています…',
          'reasoningEngine.js → aiEngine.js'
        )

        const localDraft = generateResponse(query, {
          longTermMemory,
          personalKnowledge: retrievedPersonalKnowledge,
          messages,
        })
        const skillResult = applyActiveStudyAISkill(query, localDraft, {
          intent: analyzeIntent(query),
        })
        const draft = skillResult.response
        if (skillResult.applied) {
          console.info('StudyAI 承認済みスキルを適用:', skillResult.skill)
        }

        const answer = appendPersonalKnowledge(
          attachReasoningEvidence(draft, evidence)
        )

        const verification = verifyReasonedAnswer(
          answer,
          reasoningPlan
        )

        latestReasoningDiagnostics = {
          verification,
          keyTerms: reasoningPlan.keyTerms,
          evidenceCount: evidence.length,
        }

        console.info('🌱 StudyAI Level 3 思考結果:', {
          intent: reasoningPlan.intent,
          subQuestionCount: reasoningPlan.subQuestions.length,
          searchTerms: reasoningPlan.keyTerms,
          evidenceCount: evidence.length,
          verification,
        })

        return answer
      }

      let responseMessage
      let usedGeminiForUnknownPhrase = false

      // 暗記モードで現在解いている問題へのヒント依頼は、共有された出題内容を最優先で参照する。
      const isActiveStudyHintRequest =
        Boolean(activeStudyQuestion?.question) &&
        /今解いている問題|今解いてる問題|現在解いている問題|現在の問題|この問題のヒント|ヒントを教えて|ヒントちょうだい|ヒントください/.test(message)

      if (isActiveStudyHintRequest) {
        await showThinking(
          '暗記モードの現在の問題を確認しています…',
          'ChatAI.jsx → 現在の学習問題'
        )

        const activeQuestionPrompt =
          'あなたはStudyAIの学習ヒント担当です。ユーザーが暗記モードで現在解いている問題についてヒントを求めています。必ず以下の現在の問題だけを対象に回答してください。' +
          '\n\n【現在の問題】\n' +
          '問題文：' + String(activeStudyQuestion.question || '').slice(0, 1800) +
          '\nカテゴリー：' + String(activeStudyQuestion.category || '未分類') +
          '\n章：' + String(activeStudyQuestion.chapter || '未設定') +
          '\n問題形式：' + String(activeStudyQuestion.type || 'written') +
          '\n選択肢：' + (Array.isArray(activeStudyQuestion.options) ? activeStudyQuestion.options.join(' / ') : '') +
          '\n正解（ヒント作成の内部参考。ユーザーに直接明かさない）：' + String(activeStudyQuestion.answer || '').slice(0, 1000) +
          '\n解説（ヒント作成の内部参考）：' + String(activeStudyQuestion.explanation || '').slice(0, 1400) +
          '\n\n【回答ルール】\n' +
          '・今の問題に直接関係するヒントだけを出す。別の問題を推測しない。\n' +
          '・最初は答えを明かさず、考える方向や注目する用語を短く示す。\n' +
          '・必要なら「ヒント1」「もう少しヒント」「最後のヒント」のように段階的に説明する。\n' +
          '・ユーザーが答えそのものを明確に求めた場合だけ、答えと理由を説明する。\n' +
          '・問題文が不足している場合は、勝手に補わずその旨を伝える。\n\n' +
          'ユーザーの依頼：' + message

        try {
          const { data: hintResult, error: hintError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                message: activeQuestionPrompt,
                conversation: [],
                allowLearning: false,
              },
            })

          if (hintError) throw hintError
          if (
            !hintResult?.success ||
            typeof hintResult.answer !== 'string' ||
            !hintResult.answer.trim()
          ) {
            throw new Error(hintResult?.error || 'AIからヒントを取得できませんでした。')
          }

          responseMessage = {
            role: 'ai',
            text: '📘 【今解いている問題のヒント】\n' + hintResult.answer.trim(),
          }
        } catch (hintError) {
          console.warn('現在の問題のAIヒント取得に失敗。ローカルAIへ切り替えます:', hintError)
          const localHint = generateResponse(activeQuestionPrompt, {
            longTermMemory,
            messages,
          })
          responseMessage = {
            role: 'ai',
            text: '📘 【今解いている問題のヒント】\n' + localHint,
          }
        }
      }


      // ===================================
      // AIが学習統計と保存済み問題を分析して作る個別確認テスト
      // ===================================
      else if (isPersonalizedTestRequest) {
        if (isAwaitingTestSubject && /キャンセル|やめる|取り消し/.test(lowerMessage)) {
          setIsAwaitingTestSubject(false)
          responseMessage = {
            role: 'ai',
            text: '確認テストの作成をキャンセルしたよ！必要になったら、いつでも「確認テストを作って」と言ってね。🌱',
          }
        } else {
          const targetSubject = detectedTestSubjects[0] || ''
          if (!targetSubject) {
            setIsAwaitingTestSubject(true)
            responseMessage = {
              role: 'ai',
              text: 'もちろん！！🤖🌱\n\n何の教科の確認テストを作る？\n例：生物、物理、数学、歴史、情報、英語 など\n\n教科を教えてくれたら、保存されている問題と学習統計をまとめて分析して、あなた専用の大問5つ程度のテストを作るよ！',
            }
          } else {
            setIsAwaitingTestSubject(false)
            await showThinking(
              targetSubject + 'の保存済み問題と学習統計をすべて照合しています…',
              'ChatAI.jsx → 学習統計分析 → Supabase Edge Function → AI'
            )

            const subjectCategories = categoriesForSubject(targetSubject, message)
            const subjectQuestions = questions.filter((question) =>
              matchesCategories(question, subjectCategories)
            )

            if (!subjectQuestions.length) {
              responseMessage = {
                role: 'ai',
                text: targetSubject + 'の保存済み問題がまだ見つからなかったよ。問題を登録してから、もう一度確認テストを作ってね！',
              }
            } else {
              const analysis = getLearningAnalysis()
              const perQuestionStats = new Map()
              studyRecords.forEach((record) => {
                const linked = getLinkedQuestion(record)
                if (!linked) return
                const key = String(linked.cloudId ?? linked.id ?? linked.question ?? '')
                if (!key) return
                const current = perQuestionStats.get(key) || {
                  subject: getQuestionCategory(linked) || '未分類',
                  attempts: 0,
                  correct: 0,
                  incorrect: 0,
                  lastAnsweredAt: null,
                }
                current.attempts += 1
                if (record.is_correct === true) current.correct += 1
                else current.incorrect += 1
                const answeredAt = record.created_at || record.answered_at || null
                if (answeredAt && (!current.lastAnsweredAt || new Date(answeredAt).getTime() > new Date(current.lastAnsweredAt).getTime())) {
                  current.lastAnsweredAt = answeredAt
                }
                perQuestionStats.set(key, current)
              })

              const questionCatalog = subjectQuestions.map((question, index) => {
                const key = String(question.cloudId ?? question.id ?? question.question ?? '')
                const stats = perQuestionStats.get(key) || { attempts: 0, correct: 0, incorrect: 0, lastAnsweredAt: null }
                return {
                  index,
                  subject: getQuestionCategory(question) || targetSubject,
                  chapter: String(question.chapter || question.unit || question.topic || '').slice(0, 80),
                  type: String(question.type || 'written').slice(0, 24),
                  difficulty: ['basic', 'standard', 'advanced'].includes(question.difficulty) ? question.difficulty : 'standard',
                  question: String(question.question || '').slice(0, 500),
                  options: Array.isArray(question.options) ? question.options.slice(0, 8).map((option) => String(option).slice(0, 100)) : [],
                  answer: String(question.answer || '').slice(0, 250),
                  explanation: String(question.explanation || '').slice(0, 350),
                  requiredKeywords: Array.isArray(question.requiredKeywords) ? question.requiredKeywords.slice(0, 8).map((item) => String(item).slice(0, 60)) : [],
                  stats: {
                    attempts: stats.attempts,
                    correct: stats.correct,
                    incorrect: stats.incorrect,
                    accuracy: stats.attempts ? Math.round(stats.correct / stats.attempts * 100) : null,
                    lastAnsweredAt: stats.lastAnsweredAt,
                  },
                }
              }).filter((item) => item.question && item.answer)

              const learnerStats = {
                totalAnswered: analysis.total,
                totalCorrect: analysis.correct,
                totalIncorrect: analysis.incorrect,
                overallAccuracy: analysis.accuracy,
                subjectStats: analysis.subjects,
                questionStats: Array.from(perQuestionStats.values()).map((item) => ({
                  subject: item.subject || '未分類',
                  attempts: item.attempts,
                  correct: item.correct,
                  incorrect: item.incorrect,
                  accuracy: item.attempts ? Math.round(item.correct / item.attempts * 100) : 0,
                })),
                weakQuestions: analysis.weakQuestions.map((item) => ({
                  subject: getQuestionCategory(item.question) || '未分類',
                  question: String(item.question?.question || '').slice(0, 180),
                  attempts: item.total,
                  correct: item.correct,
                  accuracy: item.accuracy,
                })),
                recentResults: studyRecords.slice(-40).map((record) => {
                  const linked = getLinkedQuestion(record)
                  return {
                    subject: linked ? getQuestionCategory(linked) : (record.subject || record.category || '未分類'),
                    isCorrect: record.is_correct === true,
                    answeredAt: record.created_at || record.answered_at || null,
                  }
                }),
                longTermMemory: {
                  totalAnswered: Number(longTermMemory.totalAnswered) || 0,
                  totalCorrect: Number(longTermMemory.totalCorrect) || 0,
                  subjectStats: longTermMemory.subjectStats || {},
                  recentResults: Array.isArray(longTermMemory.recentResults) ? longTermMemory.recentResults.slice(-30) : [],
                },
              }

              try {
                const { data: testResult, error: testError } = await supabase.functions.invoke(
                  'studyai-gemini-assistant',
                  {
                    body: {
                      mode: 'personalized_test',
                      message,
                      subject: targetSubject,
                      requestedCount: 5,
                      questionCatalog,
                      learnerStats,
                    },
                  }
                )
                if (testError) throw testError
                if (!testResult?.success || !Array.isArray(testResult.selected)) {
                  throw new Error(testResult?.error || 'AIが確認テストを作成できませんでした。')
                }

                // 大問（セクション）ごとに小問をまとめ、定期テストと同じ階層で表示する。
                const selectedQuestions = testResult.selected
                  .map((generatedQuestion) => {
                    const rawSourceIndex = Number(generatedQuestion?.sourceIndex)
                    if (!generatedQuestion?.question || !generatedQuestion?.answer) return null

                    // AIが返すsourceIndexが「絞り込み後の配列位置」でも
                    // 「保存済み問題の元index」でも対応できるように解決する。
                    const catalogEntry =
                      (Number.isInteger(rawSourceIndex) ? questionCatalog[rawSourceIndex] : null) ||
                      questionCatalog.find((entry) => Number(entry.index) === rawSourceIndex) ||
                      null
                    const originalIndex = Number(catalogEntry?.index)
                    const original =
                      (Number.isInteger(originalIndex) ? subjectQuestions[originalIndex] : null) ||
                      (catalogEntry ? subjectQuestions.find((item) =>
                        String(item.cloudId ?? item.id ?? item.question ?? '') ===
                        String(catalogEntry.question || '')
                      ) : null) ||
                      catalogEntry
                    if (!original) {
                      console.warn('AI確認テストの出典問題を解決できませんでした:', {
                        sourceIndex: generatedQuestion?.sourceIndex,
                        catalogLength: questionCatalog.length,
                        savedQuestionCount: subjectQuestions.length,
                      })
                      return null
                    }
                    return {
                      ...original,
                      // 保存済み問題の文章を再利用せず、AIが新規作成した問題・正答・解説で上書きする。
                      question: String(generatedQuestion.question).slice(0, 1200),
                      type: generatedQuestion.type || 'written',
                      options: Array.isArray(generatedQuestion.options) ? generatedQuestion.options : [],
                      answer: String(generatedQuestion.answer).slice(0, 800),
                      correctAnswers: Array.isArray(generatedQuestion.correctAnswers) ? generatedQuestion.correctAnswers : [],
                      explanation: String(generatedQuestion.explanation || '').slice(0, 1800),
                      requiredKeywords: Array.isArray(generatedQuestion.requiredKeywords) ? generatedQuestion.requiredKeywords : [],
                      difficulty: ['basic', 'standard', 'advanced'].includes(generatedQuestion.difficulty)
                        ? generatedQuestion.difficulty
                        : 'standard',
                      isPersonalizedTestQuestion: true,
                      questionGroupNo: Math.max(1, Number(generatedQuestion.groupNo) || 1),
                      questionSubNo: Math.max(1, Number(generatedQuestion.subNo) || 1),
                      questionGroupTitle: String(generatedQuestion.groupTitle || '').slice(0, 80),
                      personalizedSelectionReason: String(generatedQuestion.reason || '').slice(0, 220),
                      personalizedSourceIndex: Number(generatedQuestion.sourceIndex),
                    }
                  })
                  .filter(Boolean)
                  .slice(0, 20)

                if (!selectedQuestions.length) {
                  throw new Error('AIが保存済み問題から有効な問題を選べませんでした。')
                }

                lastShownQuestionsRef.current = selectedQuestions
                selectedQuestions.forEach((question) => shownQuestionIdsRef.current.add(getQuestionKey(question)))
                const groupCount = Math.max(...selectedQuestions.map((question) => question.questionGroupNo || 1))
                const reasons = [...new Map(selectedQuestions.map((question) => [
                  question.questionGroupNo,
                  `大問${question.questionGroupNo}（${question.questionGroupTitle || '総合問題'}）：${String(question.personalizedSelectionReason || '学習状況と重要度を考慮して選定').slice(0, 100)}`,
                ])).values()].join('\n')

                responseMessage = {
                  role: 'ai',
                  type: 'questions',
                  text:
                    `🤖 ${targetSubject}のあなた専用・定期テスト形式を作成したよ！！\n\n` +
                    `保存されている${subjectQuestions.length}問を出題範囲の資料として分析し、問題文・選択肢・解答を新しく作成して${groupCount}つの大問・${selectedQuestions.length}個の小問にしたよ。\n` +
                    '大問の中に「問1」「問2」のような小問が並ぶ、本番の中間・期末テストに近い新作問題だよ。元の問題文をそのまま出しているわけではないよ。\n\n' +
                    `【大問の構成】\n${reasons}\n\n` +
                    '本番のテストのつもりで、一問ずつ解いてみよう！採点結果も次の学習分析に反映されるよ！',
                  questions: selectedQuestions,
                }
                console.info('StudyAI personalized test created:', {
                  subject: targetSubject,
                  savedQuestionCount: subjectQuestions.length,
                  studyRecordCount: studyRecords.length,
                  groupCount,
                  selectedCount: selectedQuestions.length,
                  provider: testResult.generatedBy || 'AI',
                })
              } catch (testError) {
                console.error('個別確認テストの作成に失敗:', testError)
                responseMessage = {
                  role: 'ai',
                  text: 'ごめんね。学習データと保存済み問題をAIに渡したけれど、今回は確認テストを作れなかったよ。少し時間をおいて、もう一度試してね。\n\n' + (testError?.message || ''),
                }
              }
            }
          }
        }
      }

      // ===================================
      // 1. 最近の学習傾向分析
      // ===================================

      else if (isGeminiGenerationRequest) {
        await showThinking(
          'Geminiに生成を依頼しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini'
        )

        const safeConversation = messages
          .slice(-6)
          .filter((item) =>
            item?.role === 'user' || item?.role === 'ai' || item?.role === 'assistant'
          )
          .map((item) => ({
            role: item.role,
            text: String(item.text || '').slice(0, 500),
          }))
          .filter((item) =>
            item.text &&
            !/\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/.test(item.text) &&
            !/(?:password|パスワード|暗証番号)\\s*[:：=]?\\s*\\S+/i.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )

        try {
          if (isGeminiQuestionGenerationRequest) {
            const targetSubject = detectedTestSubjects[0] || getRequestedSubjects(message, [])?.[0] || '総合'
            const targetCategory = detectCategories(message)?.[0] || ''
            const requestedCount = Math.min(getRequestedQuestionCount(message, 3), 5)
            const { data: generationResult, error: generationError } =
              await supabase.functions.invoke('studyai-gemini-assistant', {
                body: {
                  mode: 'generate_questions',
                  message,
                  subject: targetSubject,
                  topic: targetCategory && targetCategory !== '__MATH_ALL__' ? targetCategory : '',
                  count: requestedCount,
                  studyContext: '',
                },
              })

            if (generationError) throw generationError
            const generatedItems = Array.isArray(generationResult?.questions)
              ? generationResult.questions
              : []
            const generatedQuestions = generatedItems
              .filter((item) =>
                typeof item?.question === 'string' &&
                item.question.trim() &&
                typeof item?.answer === 'string' &&
                item.answer.trim()
              )
              .slice(0, requestedCount)
              .map((item, index) => ({
                id: `gemini-${Date.now()}-${index}`,
                category: targetSubject,
                chapter: generationResult.topic || targetCategory || 'AI生成',
                unit: generationResult.topic || targetCategory || 'AI生成',
                type: item.type === 'multiple' && Array.isArray(item.options) && item.options.length
                  ? 'multiple'
                  : 'explain',
                question: item.question.trim(),
                options: Array.isArray(item.options) ? item.options : [],
                answer: item.answer.trim(),
                correctAnswers: Array.isArray(item.correctAnswers) ? item.correctAnswers : [],
                explanation: typeof item.explanation === 'string' ? item.explanation.trim() : '',
                requiredKeywords: Array.isArray(item.required_keywords) ? item.required_keywords : [],
                keywordAliases: item.keyword_aliases && typeof item.keyword_aliases === 'object' ? item.keyword_aliases : {},
                difficulty: ['basic', 'standard', 'advanced'].includes(item.difficulty) ? item.difficulty : 'standard',
                generatedBy: 'gemini',
              }))

            if (!generationResult?.success || generatedQuestions.length === 0) {
              throw new Error(generationResult?.error || 'Geminiから有効な問題を取得できませんでした。')
            }

            lastShownQuestionsRef.current = generatedQuestions
            generatedQuestions.forEach((question) => shownQuestionIdsRef.current.add(getQuestionKey(question)))
            responseMessage = {
              role: 'ai',
              type: 'questions',
              text: `✨ Geminiが${targetSubject}の新しい問題を${generatedQuestions.length}問生成したよ！`,
              questions: generatedQuestions,
            }
            console.info('✨ Geminiが新規問題を生成:', {
              subject: targetSubject,
              count: generatedQuestions.length,
            })
          } else {
            const { data: generationResult, error: generationError } =
              await supabase.functions.invoke('studyai-gemini-assistant', {
                body: {
                  message,
                  conversation: safeConversation,
                  allowLearning: false,
                },
              })

            if (generationError) throw generationError
            if (
              !generationResult?.success ||
              typeof generationResult.answer !== 'string' ||
              !generationResult.answer.trim()
            ) {
              throw new Error(
                generationResult?.error || 'Geminiから生成結果を取得できませんでした。'
              )
            }

            responseMessage = {
              role: 'ai',
              text: generationResult.answer.trim(),
            }
          }
          usedGeminiForUnknownPhrase = true

          console.info('✨ 明示的なAI生成指示をGeminiで処理:', {
            messageLength: message.length,
            conversationCount: safeConversation.length,
            cached: false,
          })
        } catch (generationError) {
          console.error('明示的なGemini生成リクエストに失敗:', generationError)
          responseMessage = {
            role: 'ai',
            text: 'Geminiに生成を依頼したけれど、今回は結果を取得できなかったよ。少し時間をおいて、もう一度「AIに生成して」と送ってね。ローカルの問題検索結果で代用せず、Geminiの応答を待つようにしているよ。',
          }
        }
      } else if (imageToSend) {
        await showThinking('添付資料をGeminiに送信しています…', 'StudyAI → AIエンジン')
        const attachmentBody = imageToSend.kind === 'image'
          ? { image: { mimeType: imageToSend.mimeType, data: imageToSend.base64 } }
          : imageToSend.kind === 'pdf'
            ? { files: [{ name: imageToSend.name, mimeType: imageToSend.mimeType, data: imageToSend.base64 }] }
            : { sourceText: '【' + imageToSend.name + '】\n' + imageToSend.text }
        const { data: imageResult, error: imageError } = await supabase.functions.invoke('studyai-gemini-assistant', {
          body: {
            message: message || (imageToSend.kind === 'image'
              ? '添付した写真の内容を読み取り、学習に役立つように説明してください。'
              : '添付したファイルの内容を読み取り、学習に役立つように説明してください。'),
            ...attachmentBody,
          },
        })
        if (imageError) throw imageError
        if (!imageResult?.success || typeof imageResult.answer !== 'string') throw new Error(imageResult?.error || '添付資料を読み取れませんでした。')
        responseMessage = { role: 'ai', text: imageResult.answer.trim() }
      } else if (isAppUsageRequest) {
        await showThinking(
          'StudyAIの操作ガイドを確認しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini / Groq'
        )
        const safeUsageConversation = messages
          .slice(-6)
          .filter((item) =>
            typeof item?.text === 'string' &&
            !/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )
          .map((item) => ({
            role: item.role === 'ai' ? 'ai' : 'user',
            text: item.text.slice(0, 700),
          }))

        try {
          const { data: usageResult, error: usageError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                message,
                conversation: safeUsageConversation,
                allowLearning: false,
              },
            })

          if (usageError) throw usageError
          if (
            !usageResult?.success ||
            typeof usageResult.answer !== 'string' ||
            !usageResult.answer.trim()
          ) {
            throw new Error(usageResult?.error || '操作ガイドを取得できませんでした。')
          }

          responseMessage = {
            role: 'ai',
            text: usageResult.answer.trim(),
          }
          console.info('StudyAI操作ガイドを共通AI経路で取得:', {
            provider: usageResult.generatedBy || 'gemini_or_groq',
          })
        } catch (usageError) {
          console.warn('StudyAI操作ガイドの取得に失敗:', usageError)
          responseMessage = {
            role: 'ai',
            text: 'ごめんね。今は操作ガイドに接続できなかったよ。少し時間をおいて、もう一度「このアプリの使い方」と聞いてね。',
          }
        }
      } else if (isRecentTrendRequest) {
        await showThinking(
          '学習履歴と出題傾向を分析しています…',
          'ChatAI.jsx'
        )
        responseMessage = {
          role: 'ai',
          text: createRecentLearningTrendResponse(),
        }
      }

      // ===================================
      // 2. ユーザーが直接入力した計算問題をGeminiで解く
      //    直前のAI出題カードを解説対象として誤選択しない。
      // ===================================

      else if (isDirectProblemSolveRequest) {
        await showThinking(
          'AIエンジンが解析しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini'
        )

        const safeConversation = messages
          .slice(-6)
          .filter((item) =>
            item?.type !== 'questions' &&
            (item?.role === 'user' || item?.role === 'ai' || item?.role === 'assistant')
          )
          .map((item) => ({
            role: item.role,
            text: String(item.text || '').slice(0, 500),
          }))
          .filter((item) =>
            item.text &&
            !/\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/.test(item.text) &&
            !/(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+/i.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )

        try {
          const { data: solveResult, error: solveError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                message,
                conversation: safeConversation,
                allowLearning: false,
              },
            })

          if (solveError) throw solveError
          if (
            !solveResult?.success ||
            typeof solveResult.answer !== 'string' ||
            !solveResult.answer.trim()
          ) {
            throw new Error(
              solveResult?.error || 'Geminiから解答を取得できませんでした。'
            )
          }

          responseMessage = {
            role: 'ai',
            text: solveResult.answer.trim(),
          }

          console.info('🌱 具体的な計算問題をGeminiで解答:', {
            messageLength: message.length,
            conversationCount: safeConversation.length,
            cached: solveResult.cached === true,
          })
        } catch (solveError) {
          console.error('計算問題のGemini解答に失敗:', solveError)

          let providerFailure = null
          try {
            const errorResponse = solveError?.context
            if (errorResponse && typeof errorResponse.clone === 'function') {
              providerFailure = await errorResponse.clone().json()
            }
          } catch {
            providerFailure = null
          }

          const providerStatus = Number(providerFailure?.providerStatus || 0)
          const responseStatus = Number(solveError?.context?.status || 0)
          const errorCode = String(providerFailure?.code || '')
          const failureCode = String(providerFailure?.failureCode || '')

          let failureText =
            '問題文は受け取れたけれど、Gemini APIから解答を取得できなかったよ。少し時間をおいて、もう一度試してね。'

          if (
            errorCode === 'STUDYAI_QUOTA_LIMIT' ||
            providerStatus === 429 ||
            responseStatus === 429
          ) {
            failureText =
              'StudyAIまたはGeminiの利用上限に達しているよ。利用枠が回復してから、もう一度試してね。'
          } else if (errorCode === 'STUDYAI_USAGE_MANAGER_UNAVAILABLE') {
            failureText =
              'StudyAIのAPI使用量管理に接続できなかったよ。安全のためGeminiへの送信を停止したので、少し時間をおいて再試行してね。'
          } else if (
            errorCode === 'GEMINI_UPSTREAM_UNAVAILABLE' ||
            providerStatus === 503 ||
            [502, 503, 504].includes(responseStatus)
          ) {
            failureText = failureCode === 'TIMEOUT'
              ? 'Geminiの応答に時間がかかり、複数モデルへの切り替え後も時間内に回答を取得できなかったよ。少し待ってから再試行してね。'
              : 'Geminiの複数モデルへの接続を試したけれど、今回は応答を取得できなかったよ。Google側の一時的な混雑・障害の可能性があるよ。少し待ってから再試行してね。'
          }

          responseMessage = {
            role: 'ai',
            text: failureText,
          }
        }
      }

      // ===================================
      // 3. 問題の解説（登録済み・直近の学習問題）
      // ===================================

      else if (
        isLatestAnsweredRequest ||
        (
          isExplanationRequest &&
          isCurrentQuestionRequest
        )
      ) {
        await showThinking(
          '直近の問題と解説データを確認しています…',
          'ChatAI.jsx'
        )
        const targetQuestion =
          isLatestAnsweredRequest
            ? latestAnsweredQuestion
            : lastShownQuestionsRef.current[0]
              ? {
                  question:
                    lastShownQuestionsRef.current[0],
                }
              : null

        responseMessage = {
          role: 'ai',
          text: createQuestionExplanation(
            targetQuestion
          ),
        }
      }

      // ===================================
      // 3. 問題を出題
      // ===================================

      else if (
        intent === 'question' ||
        questionCommand ||
        isWeaknessReview
      ) {
        await showThinking(
          '条件に合う問題と関連データを検索しています…',
          'ChatAI.jsx → knowledgeBase.js'
        )
        const parsedSubjects =
          Array.isArray(parsedRequest.subjects)
            ? parsedRequest.subjects
            : []

        const requestedSubjects =
          isTextOnlyHeatRequest
            ? ['物理']
            : getRequestedSubjects(
                message,
                parsedSubjects
              )

        const requestedCount = Math.min(
          50,
          Math.max(
            1,
            getRequestedQuestionCount(
              message,
              Number(parsedRequest.questionCount) || 3
            )
          )
        )

        const excludedCategories =
          detectExcludedCategories(message)

        const isPerSubjectRequest =
          requestedSubjects.length > 1 &&
          (
            Boolean(parsedRequest.countPerSubject) ||
            lowerMessage.includes('ずつ')
          )

        let foundQuestions = []
        let weaknessReviewSubjects = []

        if (isTextOnlyHeatRequest) {
          const heatQuestions = questions.filter((question) =>
            question?.category === '物理' &&
            question?.chapter === '熱' &&
            question?.type === 'explain'
          )

          const unseenHeatQuestions = heatQuestions.filter((question) =>
            !shownQuestionIdsRef.current.has(getQuestionKey(question))
          )

          foundQuestions = shuffleQuestions(
            unseenHeatQuestions.length > 0
              ? unseenHeatQuestions
              : heatQuestions
          ).slice(0, requestedCount)

          console.log('📝 物理・熱の文字回答モード:', {
            registeredHeatQuestions: heatQuestions.length,
            selectedQuestions: foundQuestions.length,
          })

        } else if (isWeaknessReview) {
          const {
            weakSubjects,
            analysis,
          } = getWeaknessPriorities()

          weaknessReviewSubjects =
            weakSubjects.slice(0, 2)

          if (analysis.total === 0) {
            responseMessage = {
              role: 'ai',
              text:
                '苦手分野を分析するための学習記録がまだないよ！🌱\n\n' +
                'まずは問題を解いてみよう！学習記録が増えると、自動で苦手な教科を見つけられるようになるよ！',
            }

          } else if (
            weaknessReviewSubjects.length === 0
          ) {
            responseMessage = {
              role: 'ai',
              text:
                '今の学習記録では、正答率が低い教科は見つからなかったよ！🎉\n\n' +
                '今の調子で学習を続けていこう！\n' +
                'もっと難しい問題に挑戦するのもおすすめだよ！',
            }

          } else {
            const reviewCategories = [
              ...new Set(
                weaknessReviewSubjects.flatMap(
                  (item) =>
                    categoriesForSubject(
                      item.subject,
                      message
                    )
                )
              ),
            ]

            console.log(
              '🎯 苦手分野の復習出題:',
              weaknessReviewSubjects
            )

            foundQuestions = findRelevantQuestions(
              '',
              requestedCount,
              reviewCategories
            )
          }

        } else if (isPerSubjectRequest) {
          console.log(
            '📚 教科別出題モード:',
            requestedSubjects,
            '各教科の出題数:',
            requestedCount
          )

          const questionsBySubject = []
          const usedQuestionKeys = new Set()

          for (const subject of requestedSubjects) {
            const categories =
              categoriesForSubject(
                subject,
                message
              )

            console.log(
              `🔍 ${subject}の検索カテゴリー:`,
              categories
            )

            const subjectQuestions =
              findRelevantQuestions(
                message,
                requestedCount,
                categories
              )

            const uniqueSubjectQuestions =
              subjectQuestions.filter((question) => {
                const key = getQuestionKey(question)

                if (usedQuestionKeys.has(key)) {
                  return false
                }

                usedQuestionKeys.add(key)
                return true
              })

            questionsBySubject.push(
              ...uniqueSubjectQuestions
            )

            console.log(
              `✅ ${subject}: ${uniqueSubjectQuestions.length}問取得`
            )
          }

          foundQuestions = questionsBySubject

        } else {
          const categories = detectCategories(message)

          foundQuestions = findRelevantQuestions(
            message,
            requestedCount,
            categories
          )
        }

        // Geminiによる新規問題生成は、ユーザーが「生成して」と明示した場合だけ実行。
        // 科目は今回のメッセージから決定し、過去の会話に出た物理などを誤って引き継がない。
        if (
          foundQuestions.length === 0 &&
          !isWeaknessReview &&
          isGeminiQuestionGenerationRequest
        ) {
          const targetSubject = requestedSubjects[0] || ''
          const targetCategory = detectCategories(message)?.[0] || ''
          if (targetSubject) {
            await showThinking(
              `保存済み問題がないため、Geminiに${targetSubject}の問題を生成してもらっています…`,
              'ChatAI.jsx → Supabase Edge Function → Gemini'
            )

            try {
              const { data: generatedResult, error: generatedError } =
                await supabase.functions.invoke('studyai-gemini-assistant', {
                  body: {
                    mode: 'generate_questions',
                    message,
                    subject: targetSubject,
                    topic: targetCategory && targetCategory !== '__MATH_ALL__' ? targetCategory : '',
                    count: Math.min(requestedCount, 5),
                    studyContext: '',
                  },
                })

              if (generatedError) throw generatedError

              const generatedItems = Array.isArray(generatedResult?.questions)
                ? generatedResult.questions
                : []

              foundQuestions = generatedItems
                .filter((item) =>
                  typeof item?.question === 'string' &&
                  item.question.trim() &&
                  typeof item?.answer === 'string' &&
                  item.answer.trim()
                )
                .slice(0, requestedCount)
                .map((item, index) => ({
                  id: `gemini-${Date.now()}-${index}`,
                  category: targetSubject,
                  chapter: generatedResult.topic || targetCategory || 'AI生成',
                  unit: generatedResult.topic || targetCategory || 'AI生成',
                  type: item.type === 'multiple' && Array.isArray(item.options) && item.options.length
                    ? 'multiple'
                    : 'explain',
                  question: item.question.trim(),
                  options: Array.isArray(item.options) ? item.options : [],
                  answer: item.answer.trim(),
                  correctAnswers: Array.isArray(item.correctAnswers) ? item.correctAnswers : [],
                  explanation: typeof item.explanation === 'string' ? item.explanation.trim() : '',
                  requiredKeywords: Array.isArray(item.required_keywords) ? item.required_keywords : [],
                  keywordAliases: item.keyword_aliases && typeof item.keyword_aliases === 'object' ? item.keyword_aliases : {},
                  difficulty: ['basic', 'standard', 'advanced'].includes(item.difficulty) ? item.difficulty : 'standard',
                  generatedBy: 'gemini',
                }))

              if (foundQuestions.length > 0) {
                console.info('🌱 明示的な生成指示によりGeminiが問題を生成:', {
                  subject: targetSubject,
                  topic: generatedResult.topic || targetCategory || null,
                  count: foundQuestions.length,
                })
              }
            } catch (generationError) {
              console.error('Geminiの問題生成に失敗:', generationError)
            }
          }
        }

        if (foundQuestions.length > 0) {
          lastShownQuestionsRef.current =
            foundQuestions

          foundQuestions.forEach((question) => {
            shownQuestionIdsRef.current.add(
              getQuestionKey(question)
            )
          })

          let resultText

          if (isTextOnlyHeatRequest) {
            resultText =
              '数値計算なしの、物理「熱」の記述問題を選んだよ！🌡️\n' +
              '公式に数値を当てはめる問題ではなく、熱の仕組みや理由を文章で説明する問題だよ。\n\n' +
              '答えは自分の言葉で文章にして入力してね！'
          } else if (foundQuestions.some((question) => question.generatedBy === 'gemini')) {
            resultText =
              `保存済みの問題が見つからなかったので、Geminiが${foundQuestions[0]?.category || '指定教科'}「${foundQuestions[0]?.chapter || '学習中の単元'}」の問題を新しく作成したよ！🤖🌱\n` +
              `今回は${foundQuestions.length}問だよ。答えは文章で入力してね！`
          } else if (isWeaknessReview) {
            resultText =
              `🎯 苦手分野から復習問題を選んだよ！🌱\n\n` +
              `【今回の復習対象】\n` +
              weaknessReviewSubjects
                .map(
                  (item) =>
                    `・${item.subject}：正答率${item.accuracy}%`
                )
                .join('\n') +
              `\n\n` +
              `今回は${foundQuestions.length}問だよ！\n` +
              '一問ずつじっくり解いてみよう！'
          } else if (isPerSubjectRequest) {
            resultText = (
              `登録されている問題から${foundQuestions.length}問選んだよ！🌱\n` +
              requestedSubjects
                .map((subject) => {
                  const categories =
                    categoriesForSubject(
                      subject,
                      message
                    )

                  const count =
                    foundQuestions.filter((question) =>
                      matchesCategories(
                        question,
                        categories,
                        excludedCategories
                      )
                    ).length

                  return `・${subject}：${count}問`
                })
                .join('\n') +
              '\n\n答えを入力して回答してみてね！'
            )
          } else {
            resultText =
              `登録されている問題から${foundQuestions.length}問選んだよ！🌱\n` +
              '答えを入力して回答してみてね！'
          }

          responseMessage = {
            role: 'ai',
            type: 'questions',
            text: resultText,
            questions: foundQuestions,
          }

        } else if (!responseMessage) {
          responseMessage = {
            role: 'ai',
            text: isWeaknessReview
              ? (
                  '苦手な教科は見つかったけれど、その教科の登録問題がまだ見つからなかったよ。🌱\n\n' +
                  '問題を登録してから、もう一度復習問題を出してみてね！'
                )
              : (
                  'ごめんね！条件に合う問題が見つからなかったよ。\n\n' +
                  '次の点を確認してみてね！\n' +
                  '・指定した教科の問題が登録されているか\n' +
                  '・問題のカテゴリーが正しく設定されているか\n' +
                  '・除外条件によって候補がなくなっていないか'
                ),
          }
        }
      }

      // ===================================
      // 4. 苦手分野分析
      // ===================================

      else if (
        intent === 'weakness' ||
        lowerMessage.includes('苦手') ||
        lowerMessage.includes('弱点')
      ) {
        await showThinking(
          '学習記録から苦手分野を分析しています…',
          'ChatAI.jsx'
        )
        responseMessage = {
          role: 'ai',
          text: createWeaknessResponse(message),
        }
      }

      // ===================================
      // 5. 学習状況・登録問題分析
      // ===================================

      else if (
        intent === 'analysis' ||
        lowerMessage.includes('正答率') ||
        lowerMessage.includes('成績')
      ) {
        await showThinking(
          '学習データと登録問題を集計しています…',
          lowerMessage.includes('教科別') || lowerMessage.includes('学習結果')
            ? 'ChatAI.jsx → aiEngine.js'
            : 'ChatAI.jsx → studyIntelligence.js'
        )
        if (
          lowerMessage.includes('教科別') ||
          lowerMessage.includes('学習結果')
        ) {
          responseMessage = {
            role: 'ai',
            text: await createReasonedResponse(message),
          }

        } else {
          const knowledgeAnalysis =
            analyzeKnowledge(knowledgeBase)

          const subjectText = Object.entries(
            knowledgeAnalysis.subjects || {}
          )
            .map(
              ([subject, count]) =>
                `・${subject}：${count}問`
            )
            .join('\n')

          const intelligenceReport = createStudyIntelligenceReport({
            memory: longTermMemory,
            records: studyRecords.map((record) => {
              const linkedQuestion = getLinkedQuestion(record)
              return {
                ...record,
                question: linkedQuestion?.question || record.question || record.question_text || '',
                subject: linkedQuestion
                  ? getQuestionCategory(linkedQuestion)
                  : (record.subject || record.category || '未分類'),
                questionData: linkedQuestion || null,
                difficulty: linkedQuestion?.difficulty || record.difficulty || '未設定',
                type: linkedQuestion?.type || record.type || '未設定',
              }
            }),
            questions,
          })

          responseMessage = {
            role: 'ai',
            text:
              intelligenceReport.text +
              `\n\n【教科別の登録数】\n` +
              `${subjectText || 'まだ問題が登録されていないよ'}\n\n` +
              `━━━━━━━━━━━━━━\n\n` +
              createLearningResponse(message),
          }
        }
      }

      // ===================================
      // 6. 登録問題・一般的な説明リクエスト
      // ===================================

      else if (
        isExplanationRequest ||
        intent === 'explain'
      ) {
        const explanationFile = isRegisteredKnowledgeRequest(message)
          ? 'ChatAI.jsx → knowledgeBase.js / studyIntelligence.js'
          : isGenericExplanationRequest(message)
            ? 'ChatAI.jsx'
            : 'ChatAI.jsx → aiEngine.js'
        await showThinking(
          '質問に関連する知識を確認しています…',
          explanationFile
        )
        if (isRegisteredKnowledgeRequest(message)) {
          // 登録問題について明示的に聞かれた場合だけ検索する。
          responseMessage = {
            role: 'ai',
            text: createKnowledgeResponse(message),
          }

        } else if (
          isGenericExplanationRequest(message)
        ) {
          // 説明対象が指定されていない場合は確認する。
          responseMessage = {
            role: 'ai',
            text:
              'もちろん！🌱 わかりやすく説明するよ！\n\n' +
              '何について説明してほしい？\n' +
              '教科・単元・知りたい内容などを送ってね！\n\n' +
              '例えば、\n' +
              '・二次関数のグラフについて\n' +
              '・英語の現在完了形について\n' +
              '・細胞分裂の仕組みについて\n\n' +
              'という感じで送ってくれれば大丈夫だよ！',
          }

        } else {
          // 説明したい内容が指定されている場合は、
          // 登録問題を勝手に検索せず、通常の説明処理へ渡す。
          responseMessage = {
            role: 'ai',
            text: await createReasonedResponse(message),
          }
        }
      }

      // ===================================
      // 7. 通常の質問
      // ===================================

      else {
        await showThinking(
          '回答を組み立てています…',
          'ChatAI.jsx → aiEngine.js'
        )
        responseMessage = {
          role: 'ai',
          text: await createReasonedResponse(message),
        }
      }

      // ===================================
      // Gemini：未知フレーズの回答と知識化
      // ===================================

      const isGenericFallback =
        responseMessage?.role === 'ai' &&
        typeof responseMessage.text === 'string' &&
        (
          responseMessage.text.includes(
            '質問の内容に合わせて、できるだけわかりやすく答えるよ！'
          ) ||
          responseMessage.text.includes(
            '説明したい単元や用語をもう少し具体的に教えてね。'
          )
        )

      const isContextlessExplanation = isGenericExplanationRequest(message)

      if (isGenericFallback || isContextlessExplanation) {
        usedGeminiForUnknownPhrase = isGenericFallback

        await showThinking(
          '質問の意図と会話の流れを確認しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini'
        )

        try {
          // 必要最小限の直近会話だけを渡し、トークン消費を抑える。
          // 個人情報らしい行は送信前に除外する。
          const safeConversation = messages
            .slice(-4)
            .filter((item) =>
              item?.role === 'user' ||
              item?.role === 'ai' ||
              item?.role === 'assistant'
            )
            .map((item) => ({
              role: item.role,
              text: String(item.text || '').slice(0, 400),
            }))
            .filter((item) =>
              item.text &&
              !/\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/.test(item.text) &&
              !/(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+/i.test(item.text) &&
              !/\b\d{10,}\b/.test(item.text)
            )

          const { data: geminiResult, error: geminiError } =
            await supabase.functions.invoke(
              'studyai-gemini-assistant',
              {
                body: {
                  message,
                  conversation: safeConversation,
                  allowLearning: !isContextlessExplanation,
                },
              }
            )

          if (geminiError) throw geminiError

          if (
            geminiResult?.success &&
            typeof geminiResult.answer === 'string' &&
            geminiResult.answer.trim()
          ) {
            responseMessage = {
              ...responseMessage,
              role: 'ai',
              text: geminiResult.answer.trim(),
            }

            console.info('🌱 Gemini回答を取得:', {
              cached: geminiResult.cached === true,
              learned: geminiResult.learned === true,
              confidence: geminiResult.confidence || null,
            })
          } else {
            throw new Error(
              geminiResult?.error || 'Geminiから回答を取得できませんでした。'
            )
          }
        } catch (geminiError) {
          console.warn('Gemini補助を利用できませんでした:', geminiError)

          responseMessage = {
            ...responseMessage,
            role: 'ai',
            text: isContextlessExplanation
              ? 'どの内容を詳しく知りたい？直前の話の続きなら、そのまま説明するよ。'
              : 'ごめんね。今は回答を取得できなかったみたい。少し時間をおいて、もう一度試してみてね。',
          }
        }
      }

      // ===================================
      // 未対応フレーズをログイン中のアカウントへ報告
      // ===================================

      // AIが一般的な確認文しか返せなかった場合を、
      // 現時点での「未対応フレーズ」として扱う。
      const isUnknownPhrase =
        usedGeminiForUnknownPhrase ||
        (
          responseMessage?.role === 'ai' &&
          typeof responseMessage.text === 'string' &&
          (
          responseMessage.text.includes(
            '質問の内容に合わせて、できるだけわかりやすく答えるよ！'
          ) ||
          responseMessage.text.includes(
            '説明したい単元や用語をもう少し具体的に教えてね。'
          )
          )
        )

      const improvementCandidates = detectImprovementOpportunities({
        query: message,
        answer: responseMessage?.text,
        verification: latestReasoningDiagnostics?.verification,
        keyTerms: latestReasoningDiagnostics?.keyTerms,
        isExplanationRequest,
        isUnknownPhrase,
      })

      if (improvementCandidates.length > 0) {
        try {
          const observations = improvementCandidates.map((candidate) => ({
            user_id: userId,
            signal_type: candidate.signalType,
            priority: candidate.priority,
            title: candidate.title,
            summary: candidate.summary,
            metrics: candidate.metrics,
          }))

          const { error: observationError } = await supabase
            .from('ai_improvement_observations')
            .insert(observations)

          if (observationError) throw observationError

          console.info('🌱 Step 4：改善候補を検出・保存したよ！', {
            count: observations.length,
            signals: improvementCandidates.map((item) => item.signalType),
          })
        } catch (observationError) {
          // 診断保存の失敗で、通常の回答や会話保存を止めない。
          console.warn('改善候補の保存をスキップ:', observationError)
        }
      }

      if (isUnknownPhrase) {
        try {
          const {
            data: { user: authenticatedUser },
            error: authError,
          } = await supabase.auth.getUser()

          // ログイン中の本人のセッションを確認してから報告する。
          if (
            !authError &&
            authenticatedUser?.id &&
            authenticatedUser.id === userId
          ) {
            const { data: reportResult, error: reportError } =
              await supabase.functions.invoke(
                'report-unknown-phrase',
                {
                  body: {
                    phrase: message,
                  },
                }
              )

            if (reportError) throw reportError
            if (!reportResult?.success) {
              throw new Error(
                reportResult?.error ||
                  'AI報告の保存に失敗しました。'
              )
            }

            console.info('✅ 未対応フレーズをAI報告に保存したよ。', {
              reportId: reportResult.reportId,
            })
          } else {
            console.warn(
              '未対応フレーズは、ログイン状態を確認できなかったため報告しなかったよ。'
            )
          }
        } catch (reportError) {
          // 報告処理に失敗しても、通常のチャットは続行する。
          console.error(
            'AI報告の保存に失敗:',
            reportError
          )
        }
      }

      // ===================================
      // 自律知能：会話から個人用知識を自動整理
      // ===================================
      // 生の会話履歴を他ユーザーへ共有せず、本人の個人知識だけを更新する。
      void runAutonomousIntelligenceCycle({
        userMessage: message,
        assistantMessage: responseMessage?.text || '',
      }).then((learningResult) => {
        if (learningResult?.savedKnowledge || learningResult?.explicitLearning?.savedCount > 0) {
          console.info('🌱 自律知能：会話から学習メモを更新しました。', {
            savedKnowledge: learningResult.savedKnowledge,
            explicitSavedCount: learningResult.explicitLearning?.savedCount || 0,
          })
        }
        if (learningResult?.errors?.length) {
          console.warn('自律学習の一部をスキップしました。', learningResult.errors)
        }
      }).catch((learningError) => {
        console.warn('自律学習をスキップしました。チャット回答は維持します。', learningError)
      })

      // すぐに回答できた場合だけ、思考表示を最低700ms保つ。
      const minimumThinkingMs = 700
      const remainingThinkingMs = minimumThinkingMs - (Date.now() - thinkingStartedAt)
      if (remainingThinkingMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, remainingThinkingMs))
      }
      await showThinking('回答を仕上げています…', 'ChatAI.jsx')

      // ===================================
      // 31. Supabaseに会話を保存
      // ===================================

      const assistantMetadata = {
        session_id: currentSessionId,
        ...(responseMessage.type === 'questions'
          ? {
              type: 'questions',
              questions: responseMessage.questions,
            }
          : {}),
      }

      const {
        data: savedMessages,
        error: saveError,
      } = await supabase
        .from('chat_messages')
        .insert([
          {
            user_id: userId,
            role: 'user',
            content: userMessage.text,
            metadata: { session_id: currentSessionId },
          },
          {
            user_id: userId,
            role: 'assistant',
            content: responseMessage.text,
            metadata: assistantMetadata,
          },
        ])
        .select('id, role, metadata')

      if (saveError) throw saveError

      setMessages((prev) => [
        ...prev,
        userMessage,
        responseMessage,
      ])

      setInput('')

    } catch (error) {
      console.error(
        'メッセージ送信に失敗:',
        error
      )

      alert(
        'メッセージを送信できませんでした。\n' +
        error.message
      )
    } finally {
      setIsSending(false)
      setThinkingStatus('')
      setThinkingFile('')
    }
  }

  // ===================================
  // 32. 自動スクロール
  // ===================================

  useEffect(() => {
    // 外側のページまで scrollIntoView で動かさず、
    // チャット履歴コンテナの中だけを最下部へ移動する。
    const container = chatMessagesRef.current
    if (!container) return
    container.scrollTo({
      top: container.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages, isSending, thinkingStatus, thinkingFile])

  // iOS PWA: キーボード中もAIチャットの入力欄と会話末尾を可視領域に固定する。
  useEffect(() => {
    const chatPage = chatPageRef.current
    const portal = chatPage?.parentElement

    // AIチャットPortal以外には一切適用しない。
    if (!portal?.classList.contains('chat-ai-portal')) return

    const visualViewport = window.visualViewport
    let animationFrame = 0

    const updateVisibleViewport = (pinMessagesToBottom = false) => {
      if (animationFrame) {
        window.cancelAnimationFrame(animationFrame)
      }

      animationFrame = window.requestAnimationFrame(() => {
        animationFrame = 0

        const viewport = window.visualViewport
        const top = viewport ? Math.max(0, viewport.offsetTop || 0) : 0
        const height = viewport?.height || window.innerHeight
        if (!Number.isFinite(height) || height <= 0) return

        const layoutHeight = window.innerHeight || document.documentElement.clientHeight
        const bottomGap = Math.max(0, layoutHeight - (top + height))

        portal.style.setProperty('--studyai-chat-viewport-top', `${top}px`)
        portal.style.setProperty('--studyai-chat-viewport-height', `${height}px`)
        portal.style.setProperty('--studyai-chat-viewport-bottom-gap', `${bottomGap}px`)

        // キーボード開閉で会話欄の高さが変わった時だけ、末尾を再表示する。
        // 通常のVisualViewportスクロールではユーザーの閲覧位置を奪わない。
        if (pinMessagesToBottom) {
          const messages = chatMessagesRef.current
          if (messages) messages.scrollTop = messages.scrollHeight
        }
      })
    }

    const handleViewportResize = () => updateVisibleViewport(true)
    const handleViewportScroll = () => updateVisibleViewport(false)

    // 初期配置も同期し、表示直後から同じ計算式を使う。
    updateVisibleViewport(true)

    visualViewport?.addEventListener('resize', handleViewportResize)
    visualViewport?.addEventListener('scroll', handleViewportScroll)
    window.addEventListener('resize', handleViewportResize)
    window.addEventListener('orientationchange', handleViewportResize)

    return () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame)

      visualViewport?.removeEventListener('resize', handleViewportResize)
      visualViewport?.removeEventListener('scroll', handleViewportScroll)
      window.removeEventListener('resize', handleViewportResize)
      window.removeEventListener('orientationchange', handleViewportResize)

      portal.style.removeProperty('--studyai-chat-viewport-top')
      portal.style.removeProperty('--studyai-chat-viewport-height')
      portal.style.removeProperty('--studyai-chat-viewport-bottom-gap')
    }
  }, []);useState, useRef, useEffect, useMemo } from 'react'
import { supabase } from './supabase'
import {
  generateResponse,
  analyzeIntent,
  parseJapaneseRequest,
  isWrittenAnswerCorrect,
} from './ai/aiEngine'
import {
  createKnowledgeBase,
  searchKnowledgeDetailed,
  analyzeKnowledge,
} from './ai/knowledgeBase'
import {
  runAutonomousIntelligenceCycle,
  scheduleAutonomousHistoryLearning,
} from './ai/autonomousIntelligence'
import {
  searchPersonalKnowledge,
} from './ai/autonomousLearning'
import {
  createStudyIntelligenceReport,
  analyzeLearningProfile,
  rankAdaptiveQuestions,
  buildEvidencePlan,
} from './ai/studyIntelligence'
import './ChatAI.css'
import MathText from './components/MathText'
import { gradeExplanationAnswer } from './ai/explanationGrader'
import {
  buildReasoningPlan,
  rankReasoningEvidence,
  attachReasoningEvidence,
  verifyReasonedAnswer,
} from './ai/reasoningEngine'
import { playSuccessSound } from './ai/successSound'
import { detectImprovementOpportunities } from './ai/selfImprovement'
import { applyActiveStudyAISkill, refreshActiveStudyAISkills } from './ai/skillRuntime'


function ChatRobotIcon() {
  return (
    <svg className="chat-robot-icon" viewBox="0 0 64 64" role="img" aria-label="StudyAIロボット">
      <defs>
        <linearGradient id="chatRobotShell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9d9d2" />
        </linearGradient>
        <linearGradient id="chatRobotGreen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8cf6bb" />
          <stop offset="1" stopColor="#079653" />
        </linearGradient>
      </defs>
      <path d="M17 23 31 14l18 9-16 8z" fill="#173f32" stroke="#58d995" strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="m31 14 18 9-5 3-18-9z" fill="#315e4b"/>
      <path d="M30 17 43 9l12 6-13 8z" fill="#12382d" stroke="#6be5a2" strokeWidth="1.5"/>
      <path d="m43 9 12 6-3 2-12-6z" fill="#6be5a2"/>
      <path d="M49 16v10" stroke="#42c982" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M17 29c0-7 6-12 15-12h3c9 0 15 5 15 12v13c0 8-6 13-15 13h-3c-9 0-15-5-15-13z" fill="url(#chatRobotShell)" stroke="#7aab94" strokeWidth="1.6"/>
      <path d="M22 32c0-5 4-8 10-8h4c6 0 10 3 10 8v8c0 5-4 8-10 8h-4c-6 0-10-3-10-8z" fill="#102f2b" stroke="#4fdc9a" strokeWidth="1.5"/>
      <path d="M28 36q3-4 6 0M38 36q3-4 6 0" fill="none" stroke="#8effc3" strokeWidth="2.6" strokeLinecap="round"/>
      <path d="M12 32c0-5 2-8 6-8M52 24c4 0 6 3 6 8" fill="none" stroke="url(#chatRobotGreen)" strokeWidth="3.5" strokeLinecap="round"/>
      <circle cx="13" cy="34" r="3.5" fill="#e8fff2" stroke="#18a967" strokeWidth="2"/>
      <circle cx="55" cy="34" r="3.5" fill="#e8fff2" stroke="#18a967" strokeWidth="2"/>
      <path d="M23 53 18 59h28l-5-6" fill="#e7f5ed" stroke="#72a88b" strokeWidth="1.3" strokeLinejoin="round"/>
      <path d="M21 55 32 50l11 5-11 7z" fill="#075f3b" stroke="#63e5a0" strokeWidth="1.4" strokeLinejoin="round"/>
      <path d="m32 50 11 5-11 7z" fill="#16a765"/>
      <path d="m8 14 1.4 3.6L13 19l-3.6 1.4L8 24l-1.4-3.6L3 19l3.6-1.4zM55 43l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#4bdc98"/>
    </svg>
  )
}

async function prepareChatAttachment(file) {
  if (!file) throw new Error('ファイルを選択してください。')
  const name = String(file.name || 'attachment').slice(0, 100)
  const lowerName = name.toLowerCase()

  if (file.type?.startsWith('image/')) {
    if (file.size > 12 * 1024 * 1024) throw new Error('画像は12MB以下のものを選択してください。')
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) { bitmap.close?.(); throw new Error('画像を処理できませんでした。') }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close?.()
    const dataUrl = canvas.toDataURL('image/jpeg', 0.55)
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
    if (base64.length > 850000) throw new Error('画像を十分に圧縮できませんでした。別の画像を選んでください。')
    return { kind: 'image', dataUrl, base64, mimeType: 'image/jpeg', name }
  }

  if (file.type === 'application/pdf' || lowerName.endsWith('.pdf')) {
    if (file.size > 5 * 1024 * 1024) throw new Error('PDFは5MB以下のファイルを選択してください。')
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(new Error('PDFを読み込めませんでした。'))
      reader.readAsDataURL(file)
    })
    const base64 = String(dataUrl).slice(String(dataUrl).indexOf(',') + 1)
    return { kind: 'pdf', base64, mimeType: 'application/pdf', name }
  }

  if (file.type?.startsWith('text/') || /\.(txt|md|csv)$/i.test(lowerName)) {
    if (file.size > 1 * 1024 * 1024) throw new Error('テキストファイルは1MB以下にしてください。')
    const text = (await file.text()).slice(0, 12000)
    if (!text.trim()) throw new Error('ファイルから文字を読み取れませんでした。')
    if (/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/.test(text)) throw new Error('資料にメールアドレスが含まれています。個人情報を除いてください。')
    return { kind: 'text', text, name }
  }

  throw new Error('対応形式は写真、PDF、TXT、MD、CSVです。')
}

// ===================================
// 1. 共通ユーティリティ
// ===================================

const createChatSessionId = () => {
  try {
    return globalThis.crypto?.randomUUID?.() || `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  } catch {
    return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  }
}

const getChatSessionTitle = (messages = []) => {
  const firstUserMessage = messages.find((message) => message.role === 'user')
  const title = String(firstUserMessage?.text || '').replace(/\s+/g, ' ').trim()
  return title ? (title.length > 34 ? `${title.slice(0, 34)}…` : title) : '新しいチャット'
}

const formatChatSessionDate = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (sameDay) return '今日'
  if (date.toDateString() === yesterday.toDateString()) return '昨日'
  return `${date.getMonth() + 1}/${date.getDate()}`
}

const normalizeText = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ 　\t\n\r]/g, '')

const normalizeAnswer = (value) =>
  normalizeText(value).trim()


// 勉強と関係のない下品な言葉・性的な表現は通常処理に渡さない。
// NFKC正規化により、全角英数字などの表記揺れもある程度吸収する。
// 空白や一部の区切り記号を除いた文字列も確認し、崩した表記にも対応する。
// 性教育・生物など、学習目的が明確な質問は通常どおり扱う。
const isInappropriateOffTopicMessage = (message) => {
  const text = normalizeText(message)
  const compactText = text.replace(/[・.,，。!！?？…〜~_＊*\-]/g, '')

  const educationalContext =
    /性教育|生殖|受精|妊娠|避妊|性感染症|性に関する学習|性的同意|保健の授業/.test(text)

  if (educationalContext) return false

  const inappropriatePatterns = [
    // 排泄物に関する下品な表現
    /うんこ|ウンコ|うんち|ウンチ|うんちっち|うんぴ|くそ|クソ/,
    // 性器などを指す俗称・表記揺れ
    /ちんちん|ちんこ|ちんぽ|チンチン|チンコ|チンポ|おちんちん|おちんこ|まんこ|マンコ|おっぱい|乳首/,
    // 性的な話題・行為を表す表現
    /下ネタ|エロい|エロ|えっち|エッチ|セックス|フェラ|クンニ|自慰|オナニー|シコシコ|ポルノ|アダルト動画|av女優|av男優|hentai|porn/,
    // 数字で表される俗語。単独の数字列として現れる場合に限定する。
    /(?:^|[^0-9])4545(?:$|[^0-9])/,
    // 成人向けネットミーム・俗語。一般的な単語の誤検出を避け、固有の語句を中心に判定する。
    /野獣先輩|田所浩二|真夏の夜の淫夢|淫夢語録|淫夢ネタ|いいよこいよ|やりますねぇ|まずうちさぁ|胸にかけて胸に|こ↑こ↓|810先輩/,
    // 数字のネットミームは、数字単独または「先輩」などとの組み合わせに限定する。
    /(?:^|[^0-9])114514(?:$|[^0-9])/,
  ]

  return inappropriatePatterns.some((pattern) =>
    pattern.test(text) || pattern.test(compactText)
  )
}

const MATH_CATEGORIES = [
  '数1',
  '数2',
  '数3',
  '数a',
  '数b',
  '数c',
]

const createEmptyMemory = () => ({
  totalAnswered: 0,
  totalCorrect: 0,
  subjectStats: {},
  recentResults: [],
  updatedAt: null,
})

const normalizeLongTermMemory = (value) => {
  let memory = value

  if (typeof memory === 'string') {
    try {
      memory = JSON.parse(memory)
    } catch {
      return createEmptyMemory()
    }
  }

  if (
    !memory ||
    typeof memory !== 'object' ||
    Array.isArray(memory)
  ) {
    return createEmptyMemory()
  }

  const subjectStats =
    memory.subjectStats &&
    typeof memory.subjectStats === 'object' &&
    !Array.isArray(memory.subjectStats)
      ? memory.subjectStats
      : {}

  const recentResults = Array.isArray(
    memory.recentResults
  )
    ? memory.recentResults.slice(-50)
    : []

  return {
    ...createEmptyMemory(),
    ...memory,
    totalAnswered: Math.max(
      0,
      Number(memory.totalAnswered) || 0
    ),
    totalCorrect: Math.max(
      0,
      Number(memory.totalCorrect) || 0
    ),
    subjectStats,
    recentResults,
  }
}

const normalizeCategory = (value) => {
  const text = normalizeText(value)

  const aliases = {
    '数一': '数1',
    '数学1': '数1',
    '数i': '数1',
    '数学i': '数1',
    '数学a': '数a',
    '数a': '数a',
    '数二': '数2',
    '数学2': '数2',
    '数ii': '数2',
    '数学ii': '数2',
    '数三': '数3',
    '数学3': '数3',
    '数iii': '数3',
    '数学iii': '数3',
    '数学b': '数b',
    '数b': '数b',
    '数学c': '数c',
    '数c': '数c',
    '現代文': '現代の国語',
    '英語コミュニケーション': '英コミュ',
    '英コミュ': '英コミュ',
    '論評': '論評',
    '日本史': '歴史',
    '世界史': '歴史',
    '英文法': '英語',
    '生物基礎': '生物',
    '物理基礎': '物理',
    '化学基礎': '化学',
    '情報1': '情報',
    '情報i': '情報',
  }

  return aliases[text] || text
}

const getQuestionKey = (question, index = '') =>
  String(
    question?.cloudId ??
    question?.id ??
    question?.question ??
    index
  )

const shuffleQuestions = (items) => {
  const shuffled = [...items]

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))

    ;[shuffled[i], shuffled[j]] = [
      shuffled[j],
      shuffled[i],
    ]
  }

  return shuffled
}

// ===================================
// 2. 出題リクエスト判定
// ===================================

const isQuestionCommand = (message) => {
  const text = normalizeText(message)

  const questionWords = [
    '問題',
    'クイズ',
    '出題',
    '練習',
    'テスト',
  ]

  const actionWords = [
    '出して',
    'だして',
    'ください',
    'ちょうだい',
    '作って',
    'つくって',
    '作成して',
    '解きたい',
    'やりたい',
    '挑戦したい',
    'お願い',
    'おねがい',
    '欲しい',
    'ほしい',
    'だせ',
    '出せ',
    'だして',
    '出題しろ',
    '出題して',
  ]

  const hasQuestionWord = questionWords.some(
    (word) => text.includes(normalizeText(word))
  )

  const hasActionWord = actionWords.some(
    (word) => text.includes(normalizeText(word))
  )

  return hasQuestionWord && hasActionWord
}

// ===================================
// 3. 最近の学習傾向リクエスト判定
// ===================================

const isLearningTrendRequest = (message) => {
  const text = normalizeText(message)

  const trendWords = [
    '最近の学習傾向',
    '学習傾向',
    '最近の勉強傾向',
    '最近の学習状況',
    '最近の勉強状況',
    '最近どんな問題',
    '最近何を勉強',
    '最近の成績',
    '学習の傾向',
    '勉強の傾向',
    '直近の学習',
    '直近の勉強',
    '直近の成績',
    '最近の学習結果',
    '最近の勉強結果',
  ]

  return trendWords.some((word) =>
    text.includes(normalizeText(word))
  )
}

// ===================================
// 4. 苦手分野の復習出題リクエスト判定
// ===================================

const isWeaknessReviewRequest = (message) => {
  const text = normalizeText(message)

  const keywords = [
    '苦手分野の復習問題',
    '苦手な分野の復習問題',
    '弱点の復習問題',
    '苦手な教科の問題',
    '苦手分野を復習',
    '弱点を復習',
    '苦手なところを復習',
    '間違えた問題を復習',
    '苦手な問題を出して',
    '弱点の問題を出して',
  ]

  return keywords.some((word) =>
    text.includes(normalizeText(word))
  )
}

// ===================================
// 5. 出題数取得
// ===================================

const getRequestedQuestionCount = (
  message,
  defaultCount = 3
) => {
  const text = normalizeText(message)

  const digitMatch = text.match(/(\d{1,3})\+?問/)

  if (digitMatch) {
    return Math.min(
      50,
      Math.max(1, Number(digitMatch[1]))
    )
  }

  const kanjiDigits = {
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
  }

  const kanjiMatch = text.match(
    /([一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])問/
  )

  if (!kanjiMatch) return defaultCount

  const numberText = kanjiMatch[1]

  let count

  if (numberText.includes('十')) {
    const [tens, ones] = numberText.split('十')

    count =
      (tens ? kanjiDigits[tens] : 1) * 10 +
      (ones ? kanjiDigits[ones] : 0)
  } else {
    count = kanjiDigits[numberText]
  }

  return Math.min(
    50,
    Math.max(1, count || defaultCount)
  )
}

// ===================================
// 6. 問題カード
// ===================================

function QuestionCard({
  question,
  index,
  userId,
  onStudyRecordSaved,
  onLearningResultSaved,
  onQuestionAnswered,
  onEnsureQuestionSaved,
  onAnswerSaved,
}) {
  const [selected, setSelected] = useState(() => {
    const savedAnswer = String(question?._studyAiUserAnswer || '')
    if (!savedAnswer || question.type === 'written' || question.type === 'explain' || !Array.isArray(question.options) || question.options.length === 0) return []
    const answers = savedAnswer.split('、').map((value) => normalizeAnswer(value)).filter(Boolean)
    return question.options
      .map((option, optionIndex) => answers.includes(normalizeAnswer(option)) ? optionIndex : -1)
      .filter((optionIndex) => optionIndex >= 0)
  })
  const [writtenAnswer, setWrittenAnswer] = useState(() => String(question?._studyAiUserAnswer || ''))
  const [submitted, setSubmitted] = useState(() => typeof question?._studyAiIsCorrect === 'boolean')
  const [saving, setSaving] = useState(false)
  const [geminiExplanationGrade, setGeminiExplanationGrade] = useState(null)

  const options = Array.isArray(question.options)
    ? question.options
    : []

  const storedCorrectAnswers = Array.isArray(
    question.correctAnswers
  )
    ? question.correctAnswers
    : []

  // 選択肢の並び順が保存・表示の間で変わっても、
  // answer に記録された正解文から現在の選択肢番号を再計算する。
  // すべての正解文が一意に選択肢へ一致した場合だけ採用し、
  // 一致しない場合は従来の correctAnswers を使う。
  const correctAnswersFromText = (() => {
    if (
      question.type !== 'multiple' ||
      typeof question.answer !== 'string' ||
      !question.answer.includes('、')
    ) {
      return []
    }

    const answerParts = question.answer
      .split('、')
      .map((part) => normalizeAnswer(part))
      .filter(Boolean)

    if (answerParts.length < 2) return []

    const matchedIndexes = answerParts.map((answerPart) => {
      const matches = options
        .map((option, optionIndex) => ({
          optionIndex,
          normalized: normalizeAnswer(option),
        }))
        .filter((item) => item.normalized === answerPart)

      return matches.length === 1 ? matches[0].optionIndex : -1
    })

    if (
      matchedIndexes.some((index) => index < 0) ||
      new Set(matchedIndexes).size !== matchedIndexes.length
    ) {
      return []
    }

    return matchedIndexes
  })()

  const correctAnswers = correctAnswersFromText.length > 0
    ? correctAnswersFromText
    : storedCorrectAnswers

  const isExplanation = question.type === 'explain'
  const isWritten =
    question.type === 'written' ||
    isExplanation ||
    options.length === 0

  const explanationGrade = isExplanation
    ? gradeExplanationAnswer(question, writtenAnswer)
    : null

  const isMultiple = question.type === 'multiple'

  const toggleOption = (optionIndex) => {
    if (submitted || saving) return

    if (isMultiple) {
      setSelected((prev) =>
        prev.includes(optionIndex)
          ? prev.filter((item) => item !== optionIndex)
          : [...prev, optionIndex]
      )
    } else {
      setSelected([optionIndex])
    }
  }

  const isCorrect = (() => {
    // 保存済みの採点結果を優先し、画面を移動して戻っても判定を変えない。
    if (submitted && typeof question?._studyAiIsCorrect === 'boolean') {
      return question._studyAiIsCorrect
    }

    if (isExplanation) {
      return (geminiExplanationGrade?.isCorrect ?? explanationGrade?.isCorrect) === true
    }

    if (isWritten) {
      return isWrittenAnswerCorrect(
        writtenAnswer,
        question.answer
      )
    }

    if (correctAnswers.length > 0) {
      return (
        selected.length === correctAnswers.length &&
        selected.every((value) =>
          correctAnswers.includes(value)
        )
      )
    }

    const selectedAnswer =
      selected.length > 0
        ? options[selected[0]]
        : ''

    return (
      normalizeAnswer(selectedAnswer) ===
      normalizeAnswer(question.answer)
    )
  })()

  const correctAnswerText = (() => {
    if (
      correctAnswers.length > 0 &&
      options.length > 0
    ) {
      return correctAnswers
        .map((answerIndex) => options[answerIndex])
        .filter(Boolean)
        .join('、')
    }

    return String(
      question.answer || '正解が登録されていません'
    )
  })()

  const checkAnswer = async () => {
    if (submitted || saving) return

    if (isWritten && !writtenAnswer.trim()) return
    if (!isWritten && selected.length === 0) return

    if (!userId) {
      alert('ログイン情報を確認できませんでした。')
      return
    }

    setSaving(true)

    try {
      // 説明問題のGemini呼び出し経路を、学習記録に安全な診断情報として残す。
      // 解答本文や個人情報は診断情報に含めない。
      let geminiDiagnostic = {
        questionType: String(question?.type ?? 'undefined'),
        isExplanation,
        isWritten,
        optionsLength: options.length,
        branchEntered: false,
        invocationStarted: false,
        invocationCompleted: false,
        resultValid: false,
        outcome: 'not_started',
        recordedAt: new Date().toISOString(),
      }

      let finalIsCorrect = isCorrect
      let finalExplanationGrade = explanationGrade

      if (isExplanation) {
        geminiDiagnostic = {
          ...geminiDiagnostic,
          branchEntered: true,
          invocationStarted: true,
          outcome: 'invoking',
          invocationStartedAt: new Date().toISOString(),
        }
        console.info('[StudyAI診断] 説明問題のGemini採点を開始:', {
          questionType: geminiDiagnostic.questionType,
          isExplanation: geminiDiagnostic.isExplanation,
          isWritten: geminiDiagnostic.isWritten,
          optionsLength: geminiDiagnostic.optionsLength,
        })

        try {
          const { data: reviewResult, error: reviewError } =
            await supabase.functions.invoke(
              'studyai-gemini-assistant',
              {
                body: {
                  mode: 'explanation_grade',
                  question: String(question.question || '').slice(0, 1800),
                  referenceAnswer: String(question.answer || '').slice(0, 1800),
                  explanation: String(question.explanation || '').slice(0, 1800),
                  requiredKeywords: explanationGrade?.missingKeywords || [],
                  userAnswer: writtenAnswer.trim().slice(0, 3000),
                },
              }
            )

          geminiDiagnostic = {
            ...geminiDiagnostic,
            invocationCompleted: true,
            invocationCompletedAt: new Date().toISOString(),
            responseSuccess: reviewResult?.success === true,
            responseHasBooleanGrade: typeof reviewResult?.isCorrect === 'boolean',
          }

          if (reviewError) throw reviewError

          if (
            reviewResult?.success === true &&
            typeof reviewResult.isCorrect === 'boolean'
          ) {
            finalIsCorrect = reviewResult.isCorrect
            finalExplanationGrade = {
              ...(explanationGrade || {}),
              isCorrect: reviewResult.isCorrect,
              aiReviewed: true,
              reason: reviewResult.reason || explanationGrade?.reason || '',
              missingKeywords: Array.isArray(reviewResult.missingKeywords)
                ? reviewResult.missingKeywords
                : (explanationGrade?.missingKeywords || []),
              understoodPoints: reviewResult.understoodPoints || '',
              feedback: reviewResult.feedback || '',
              aiExplanation: reviewResult.explanation || '',
              improvedAnswer: reviewResult.improvedAnswer || '',
            }
            geminiDiagnostic = {
              ...geminiDiagnostic,
              resultValid: true,
              outcome: 'gemini_success',
            }
            setGeminiExplanationGrade(finalExplanationGrade)
            console.info('🌱 Geminiによる説明せよ問題の採点・解説:', {
              isCorrect: reviewResult.isCorrect,
              confidence: reviewResult.confidence || null,
            })
          } else {
            throw new Error('Geminiから有効な採点結果が返されませんでした。')
          }
        } catch (reviewError) {
          geminiDiagnostic = {
            ...geminiDiagnostic,
            outcome: 'gemini_fallback',
            errorName: String(reviewError?.name || 'Error').slice(0, 80),
            errorMessage: String(reviewError?.message || reviewError || 'Unknown error').slice(0, 240),
            errorStatus: reviewError?.status || null,
          }
          console.error('説明せよ問題のGemini採点・解説に失敗。ローカル判定へ戻します:', {
            message: reviewError?.message || String(reviewError),
            context: reviewError?.context || null,
            status: reviewError?.status || null,
          })
        }
      } else {
        geminiDiagnostic = {
          ...geminiDiagnostic,
          outcome: 'explanation_branch_skipped',
        }
        console.warn('[StudyAI診断] Gemini採点分岐に入りませんでした:', {
          questionType: geminiDiagnostic.questionType,
          isExplanation: geminiDiagnostic.isExplanation,
          isWritten: geminiDiagnostic.isWritten,
          optionsLength: geminiDiagnostic.optionsLength,
        })
      }

      // AI生成問題も通常問題と同じテーブルに保存し、進捗管理用IDを付与する。
      let savedQuestion = question
      if (onEnsureQuestionSaved) savedQuestion = await onEnsureQuestionSaved(question)
      if (!savedQuestion?.cloudId) throw new Error('問題を保存できなかったため、学習記録を登録できませんでした。')

      const submittedAnswer = isWritten
        ? writtenAnswer.trim()
        : selected.map((optionIndex) => options[optionIndex]).filter(Boolean).join('、')
      const answeredAt = new Date().toISOString()

      const { error } = await supabase
        .from('study_records')
        .insert({
          user_id: userId,
          question_id: savedQuestion.cloudId,
          is_correct: finalIsCorrect,
          question_snapshot: {
            ...savedQuestion,
            _studyAiUserAnswer: submittedAnswer,
            _studyAiIsCorrect: finalIsCorrect,
            _studyAiAnsweredAt: answeredAt,
            _studyAiGeminiDiagnostics: geminiDiagnostic,
          },
        })

      if (error) throw error

      setSubmitted(true)

      if (finalIsCorrect) {
        playSuccessSound()
      }

      onQuestionAnswered?.({ question: savedQuestion, userAnswer: submittedAnswer, isCorrect: finalIsCorrect, answeredAt })

      const learningResult = await onLearningResultSaved?.(savedQuestion, finalIsCorrect)
      if (learningResult === false) throw new Error('学習メモリの保存に失敗しました。')

      const progressResult = await onAnswerSaved?.(savedQuestion, finalIsCorrect)
      if (progressResult === false) throw new Error('回答履歴は保存されましたが、学習進捗の更新に失敗しました。')

      onStudyRecordSaved?.()

    } catch (error) {
      console.error('学習記録の保存に失敗:', error)

      alert(
        '学習記録を保存できませんでした。\n' +
        error.message
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="ai-question-card">
      <div className="ai-question-number">
        {question.isPersonalizedTestQuestion ? (
          <>
            <span>大問{question.questionGroupNo || 1}</span>
            {question.questionGroupTitle && <small>{question.questionGroupTitle}</small>}
            <strong>問{question.questionSubNo || index + 1}</strong>
          </>
        ) : `第${index + 1}問`}
      </div>

      <div className="ai-question-category">
        {question.category ||
          question.subject ||
          '未分類'}
      </div>

      {question.personalizedSelectionReason && (
        <div className="ai-question-personalized-reason">
          <span>🤖 AIが選んだ理由</span>
          <p>{question.personalizedSelectionReason}</p>
        </div>
      )}

      <p className="ai-question-text">
        <MathText text={question.question} />
      </p>

      {isWritten ? (
        <>
          <p className="ai-question-hint">
            {isExplanation ? '必要な内容をすべて含めて説明しよう！' : '答えを入力してみよう！'}
          </p>

          <textarea
            className="ai-written-input"
            value={writtenAnswer}
            onChange={(e) =>
              setWrittenAnswer(e.target.value)
            }
            placeholder="ここに答えを入力..."
            disabled={submitted || saving}
          />
        </>
      ) : (
        <>
          {isMultiple && (
            <p className="ai-question-hint">
              ※正しいと思う選択肢をすべて選んでね。
            </p>
          )}

          <div className="ai-question-options">
            {options.map((option, optionIndex) => {
              const isSelected =
                selected.includes(optionIndex)

              const isCorrectOption =
                correctAnswers.includes(optionIndex) ||
                normalizeAnswer(option) ===
                  normalizeAnswer(question.answer)

              let className = 'ai-question-option'

              if (isSelected) {
                className += ' selected'
              }

              if (submitted && isCorrectOption) {
                className += ' correct'
              }

              if (
                submitted &&
                isSelected &&
                !isCorrectOption
              ) {
                className += ' incorrect'
              }

              return (
                <button
                  key={optionIndex}
                  type="button"
                  className={className}
                  onClick={() =>
                    toggleOption(optionIndex)
                  }
                  disabled={submitted || saving}
                >
                  <span>{optionIndex + 1}.</span>
                  {option}
                </button>
              )
            })}
          </div>
        </>
      )}

      {!submitted ? (
        <button
          type="button"
          className="ai-answer-button"
          onClick={checkAnswer}
          disabled={
            saving ||
            (isWritten
              ? !writtenAnswer.trim()
              : selected.length === 0)
          }
        >
          {saving ? '記録中...' : '回答する'}
        </button>
      ) : (
        <div
          className={`ai-answer-result ${
            isCorrect ? 'correct' : 'incorrect'
          }`}
        >
          <strong>
            {isCorrect ? '🎉 正解！' : '🌱 不正解'}
          </strong>

          {!isCorrect && (
            <p>正解・模範解答：{correctAnswerText}</p>
          )}

          {isExplanation && (
            <div className="ai-explanation">
              <strong>💡 解説</strong>
              {(geminiExplanationGrade || explanationGrade)?.aiReviewed ? (
                <>
                  {(geminiExplanationGrade || {}).understoodPoints && (
                    <p><strong>✅ 正しく説明できている点</strong><br />{(geminiExplanationGrade || {}).understoodPoints}</p>
                  )}
                  {(geminiExplanationGrade || {}).reason && (
                    <p><strong>❗ 判定理由</strong><br />{(geminiExplanationGrade || {}).reason}</p>
                  )}
                  {(geminiExplanationGrade || {}).missingKeywords?.length > 0 && (
                    <p><strong>不足している内容</strong><br />{(geminiExplanationGrade || {}).missingKeywords.join('、')}</p>
                  )}
                  {(geminiExplanationGrade || {}).aiExplanation && (
                    <p><strong>💡 解説</strong><br />{(geminiExplanationGrade || {}).aiExplanation}</p>
                  )}
                  {(geminiExplanationGrade || {}).improvedAnswer && (
                    <p><strong>✍️ 解答例</strong><br />{(geminiExplanationGrade || {}).improvedAnswer}</p>
                  )}
                </>
              ) : (
                <>
                  {!isCorrect && (geminiExplanationGrade || explanationGrade)?.reason && (
                    <p>{(geminiExplanationGrade || explanationGrade).reason}</p>
                  )}
                  {question.explanation && <p><MathText text={question.explanation} /></p>}
                </>
              )}
            </div>
          )}

          {isCorrect && (
            <p>
              よくできたね！この調子で頑張ろう！
            </p>
          )}

          {!isCorrect && question.explanation && (
            <div className="ai-explanation">
              <strong>💡 解説</strong>
              <p><MathText text={question.explanation} /></p>
            </div>
          )}

          {isWritten && !isExplanation && (
            <p>
              ※記述式の判定は、登録された答えとの完全一致で行っているよ。
            </p>
          )}
          {isExplanation && !geminiExplanationGrade?.aiReviewed && (
            <p>※登録された模範解答をもとに判定しているよ。</p>
          )}
        </div>
      )}
    </div>
  )
}

// ===================================
// 7. StudyAI チャット本体
// ===================================

function ChatAI({
  onBack,
  questions = [],
  studyRecords = [],
  activeStudyQuestion = null,
  userId,
  onStudyRecordSaved,
  onEnsureQuestionSaved,
  onAnswerSaved,
}) {
  const initialMessage = {
    role: 'ai',
    text:
      'こんにちは！StudyAIだよ！🌱\n' +
      '勉強の質問や学習相談を気軽にしてね！\n\n' +
      '登録されている問題を使った出題や、学習状況の分析もできるよ！',
  }

  const [messages, setMessages] = useState([
    initialMessage,
  ])
  const [currentSessionId, setCurrentSessionId] = useState(() => createChatSessionId())
  const [chatSessions, setChatSessions] = useState([])
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)

  const messagesRef = useRef(messages)
  const historyLearningUserRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    refreshActiveStudyAISkills().then((skills) => {
      if (!cancelled) console.info('StudyAI 承認済みスキルを読み込みました:', skills.length)
    }).catch((error) => {
      if (!cancelled) console.warn('StudyAI スキルの読み込みをスキップ:', error?.message || error)
    })
    return () => { cancelled = true }
  }, [userId])

  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  const [isLoadingMessages, setIsLoadingMessages] =
    useState(true)

  const [isSending, setIsSending] = useState(false)

  // 実際に進行している処理段階をチャット画面へ表示する。
  const [thinkingStatus, setThinkingStatus] = useState('')
  const [thinkingFile, setThinkingFile] = useState('')

  const [longTermMemory, setLongTermMemory] =
    useState(createEmptyMemory())

  const [isLoadingMemory, setIsLoadingMemory] =
    useState(true)

  const [input, setInput] = useState('')
  const [selectedImage, setSelectedImage] = useState(null)
  const imageInputRef = useRef(null)
  const [isAwaitingTestSubject, setIsAwaitingTestSubject] = useState(false)

  const [latestAnsweredQuestion, setLatestAnsweredQuestion] =
    useState(null)

  const bottomRef = useRef(null)
  const chatMessagesRef = useRef(null)
  const chatPageRef = useRef(null)

  // ショートカットはスクロールでは切り替えず、専用の矢印ボタンでのみ操作する。
  const [isShortcutsVisible, setIsShortcutsVisible] = useState(true)

  const lastShownQuestionsRef = useRef([])
  const shownQuestionIdsRef = useRef(new Set())

  const memorySaveQueueRef = useRef(Promise.resolve())

  // ===================================
  // 8. 過去の会話を読み込む
  // ===================================

  useEffect(() => {
    let isMounted = true

    const loadMessages = async () => {
      if (!userId) {
        setIsLoadingMessages(false)
        return
      }

      setIsLoadingMessages(true)

      try {
        const { data, error } = await supabase
          .from('chat_messages')
          .select(
            'id, role, content, metadata, created_at'
          )
          .eq('user_id', userId)
          .order('created_at', {
            ascending: false,
          })
          .limit(1000)

        if (error) throw error
        if (!isMounted) return

        // AIチャット内で解いた問題の回答状態も、学習記録から復元する。
        // 古いチャット履歴に問題IDが保存されていない場合に備え、問題文でも照合する。
        const { data: answerRecords, error: answerRecordsError } = await supabase
          .from('study_records')
          .select('question_id, is_correct, created_at, question_snapshot')
          .eq('user_id', userId)
          .not('question_id', 'is', null)
          .order('created_at', { ascending: false })
          .limit(1000)

        if (answerRecordsError) {
          console.warn('AIチャットの回答状態を復元できませんでした:', answerRecordsError.message)
        }

        const answerByQuestionId = new Map()
        const answerByQuestionText = new Map()
        ;(answerRecords || []).forEach((record) => {
          const snapshot = record.question_snapshot && typeof record.question_snapshot === 'object'
            ? record.question_snapshot
            : {}
          const savedQuestionText = normalizeText(snapshot.question)
          const savedCategory = normalizeText(snapshot.category || snapshot.subject || '')
          // 回答本文と正誤の両方が明示的に保存された記録だけを復元対象にする。
          // 通常の問題進捗レコードや未回答レコードを、AIチャットの回答済み扱いにしない。
          const savedUserAnswer = String(snapshot._studyAiUserAnswer || '').trim()
          const savedCorrectness = typeof snapshot._studyAiIsCorrect === 'boolean'
            ? snapshot._studyAiIsCorrect
            : (typeof record.is_correct === 'boolean' && savedUserAnswer
              ? record.is_correct
              : null)

          if (!savedUserAnswer || typeof savedCorrectness !== 'boolean') return

          const answerState = {
            _studyAiUserAnswer: savedUserAnswer,
            _studyAiIsCorrect: savedCorrectness,
            _studyAiAnsweredAt: snapshot._studyAiAnsweredAt || record.created_at || null,
            cloudId: record.question_id,
          }

          if (record.question_id !== null && record.question_id !== undefined) {
            const id = String(record.question_id)
            if (!answerByQuestionId.has(id)) answerByQuestionId.set(id, answerState)
          }
          if (savedQuestionText) {
            const signature = savedCategory + '|' + savedQuestionText
            if (!answerByQuestionText.has(signature)) answerByQuestionText.set(signature, answerState)
            if (!answerByQuestionText.has('|' + savedQuestionText)) {
              answerByQuestionText.set('|' + savedQuestionText, answerState)
            }
          }
        })

        const restoreQuestionAnswers = (sessionMessages) => sessionMessages.map((message) => {
          if (message?.type !== 'questions' || !Array.isArray(message.questions)) return message
          return {
            ...message,
            questions: message.questions.map((question) => {
              const questionId = question?.cloudId ?? question?.questionId ?? question?.question_id
              const category = normalizeText(question?.category || question?.subject || '')
              const questionText = normalizeText(question?.question)
              const savedAnswer = (questionId !== null && questionId !== undefined
                ? answerByQuestionId.get(String(questionId))
                : null) ||
                answerByQuestionText.get(category + '|' + questionText) ||
                answerByQuestionText.get('|' + questionText)
              return savedAnswer ? { ...question, ...savedAnswer } : question
            }),
          }
        })

        if (data?.length > 0) {
          // created_at が同一になるユーザー質問・AI回答のペアは、
          // DBの降順取得→reverseだけだと順番が逆転することがある。
          // 時刻で昇順に整列し、同時刻なら必ず user → assistant にする。
          const orderedData = [...data].sort((a, b) => {
            const timeA = new Date(a.created_at || 0).getTime()
            const timeB = new Date(b.created_at || 0).getTime()

            if (timeA !== timeB) return timeA - timeB

            const roleOrder = {
              user: 0,
              assistant: 1,
            }

            return (roleOrder[a.role] ?? 2) - (roleOrder[b.role] ?? 2)
          })

          // session_id がある会話はそのIDで分離する。
          // 旧データ（session_idなし）は45分以上の空白を境に会話を推定し、既存履歴も表示する。
          const grouped = new Map()
          let legacyGroup = null
          let legacyLastTime = 0

          orderedData.forEach((item) => {
            const explicitSessionId = item.metadata?.session_id
            const createdAt = item.created_at || new Date().toISOString()
            const timestamp = new Date(createdAt).getTime() || Date.now()
            let group

            if (explicitSessionId) {
              if (!grouped.has(explicitSessionId)) {
                grouped.set(explicitSessionId, {
                  id: explicitSessionId,
                  messages: [],
                  updatedAt: createdAt,
                })
              }
              group = grouped.get(explicitSessionId)
            } else {
              if (!legacyGroup || timestamp - legacyLastTime > 45 * 60 * 1000) {
                const legacyId = `legacy-${createdAt}-${item.id}`
                legacyGroup = {
                  id: legacyId,
                  messages: [],
                  updatedAt: createdAt,
                }
                grouped.set(legacyId, legacyGroup)
              }
              group = legacyGroup
              legacyLastTime = timestamp
            }

            const message = {
              id: item.id,
              role: item.role === 'assistant' ? 'ai' : 'user',
              text: item.content,
              createdAt,
            }

            if (
              item.metadata?.type === 'questions' &&
              Array.isArray(item.metadata.questions)
            ) {
              message.type = 'questions'
              message.questions = item.metadata.questions
            }

            group.messages.push(message)
            group.updatedAt = createdAt
          })

          const loadedSessions = [...grouped.values()]
            .map((session) => {
              const restoredMessages = restoreQuestionAnswers(session.messages)
              return {
                ...session,
                messages: restoredMessages,
                title: getChatSessionTitle(restoredMessages),
              }
            })
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))

          setChatSessions(loadedSessions)
          const latestSession = loadedSessions[0]

          if (latestSession) {
            setCurrentSessionId(latestSession.id)
            setMessages(latestSession.messages)
            const lastQuestionMessage = [...latestSession.messages].reverse().find(
              (message) => message.role === 'ai' && message.type === 'questions'
            )
            lastShownQuestionsRef.current = lastQuestionMessage?.questions || []
          } else {
            const newId = createChatSessionId()
            setCurrentSessionId(newId)
            setMessages([initialMessage])
          }
        } else {
          const newId = createChatSessionId()
          setCurrentSessionId(newId)
          setChatSessions([])
          setMessages([initialMessage])
        }

      } catch (error) {
        console.error(
          '会話履歴の読み込みに失敗:',
          error
        )

        alert(
          '過去の会話を読み込めませんでした。\n' +
          error.message
        )
      } finally {
        if (isMounted) {
          setIsLoadingMessages(false)
        }
      }
    }

    loadMessages()

    return () => {
      isMounted = false
    }
  }, [userId])

  const startNewChat = () => {
    const nextId = createChatSessionId()
    setCurrentSessionId(nextId)
    setMessages([initialMessage])
    setLatestAnsweredQuestion(null)
    lastShownQuestionsRef.current = []
    setIsHistoryOpen(false)
  }

  const openChatSession = (session) => {
    if (!session) return
    setCurrentSessionId(session.id)
    setMessages(session.messages || [initialMessage])
    const lastQuestionMessage = [...(session.messages || [])].reverse().find(
      (message) => message.role === 'ai' && message.type === 'questions'
    )
    lastShownQuestionsRef.current = lastQuestionMessage?.questions || []
    setLatestAnsweredQuestion(null)
    setIsHistoryOpen(false)
  }

  // 現在の会話のタイトル・最終更新時刻を一覧へ反映する。
  useEffect(() => {
    if (!userId || isLoadingMessages || !currentSessionId) return
    if (!messages.some((message) => message.role === 'user')) return

    setChatSessions((previous) => {
      const existing = previous.find((session) => session.id === currentSessionId)
      const hasNewMessages = !existing || (existing.messages?.length || 0) < messages.length
      const updated = {
        id: currentSessionId,
        title: getChatSessionTitle(messages),
        messages,
        updatedAt: hasNewMessages ? new Date().toISOString() : (existing.updatedAt || new Date().toISOString()),
      }
      return [updated, ...previous.filter((session) => session.id !== currentSessionId)]
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
        .slice(0, 100)
    })
  }, [messages, currentSessionId, userId, isLoadingMessages])

  // 読み込んだ本人の会話履歴を、アプリが利用可能な間に少しずつ個人学習へ反映する。
  // 履歴全文を共有せず、抽出した学習メモだけを本人のpersonal_knowledgeへ保存する。
  useEffect(() => {
    if (!userId || isLoadingMessages) return
    if (historyLearningUserRef.current === userId) return

    historyLearningUserRef.current = userId
    const cancelHistoryLearning = scheduleAutonomousHistoryLearning({
      messages: messagesRef.current,
      maxPairs: 12,
      onProgress: ({ processed, total }) => {
        if (processed === total && total > 0) {
          console.info('🌱 過去の会話から個人用学習メモを整理しました。', { processed, total })
        }
      },
    })

    return cancelHistoryLearning
  }, [userId, isLoadingMessages])

  // ===================================
  // 9. 長期記憶を読み込む
  // ===================================

  useEffect(() => {
    let isMounted = true

    const loadLongTermMemory = async () => {
      if (!userId) {
        setLongTermMemory(createEmptyMemory())
        setIsLoadingMemory(false)
        return
      }

      setIsLoadingMemory(true)

      try {
        const { data, error } = await supabase
          .from('chat_memories')
          .select('memory, updated_at')
          .eq('user_id', userId)
          .maybeSingle()

        if (error) throw error
        if (!isMounted) return

        const loadedMemory = normalizeLongTermMemory(
          data?.memory
        )

        if (data?.updated_at) {
          loadedMemory.updatedAt =
            loadedMemory.updatedAt || data.updated_at
        }

        setLongTermMemory(loadedMemory)

        console.log(
          '🌱 長期記憶を読み込んだよ！',
          loadedMemory
        )

      } catch (error) {
        console.error(
          '長期記憶の読み込みに失敗:',
          error
        )

        if (isMounted) {
          setLongTermMemory(createEmptyMemory())
        }
      } finally {
        if (isMounted) {
          setIsLoadingMemory(false)
        }
      }
    }

    loadLongTermMemory()

    return () => {
      isMounted = false
    }
  }, [userId])

  // ===================================
  // 10. 学習結果を長期記憶に保存
  // ===================================

  const saveLearningMemory = (
    question,
    isCorrect
  ) => {
    if (!userId) {
      return Promise.resolve()
    }

    const saveTask = async () => {
      try {
        const { data, error } = await supabase
          .from('chat_memories')
          .select('memory')
          .eq('user_id', userId)
          .maybeSingle()

        if (error) throw error

        const previousMemory =
          normalizeLongTermMemory(data?.memory)

        const subject = String(
          question?.category ||
          question?.subject ||
          '未分類'
        ).trim()

        const subjectStats = {
          ...previousMemory.subjectStats,
        }

        const currentStats =
          subjectStats[subject] || {
            total: 0,
            correct: 0,
          }

        subjectStats[subject] = {
          total:
            Number(currentStats.total || 0) + 1,

          correct:
            Number(currentStats.correct || 0) +
            (isCorrect ? 1 : 0),
        }

        const answeredAt = new Date().toISOString()

        const recentResults = [
          ...previousMemory.recentResults,
          {
            question: String(
              question?.question || ''
            ).slice(0, 200),

            subject,

            isCorrect: Boolean(isCorrect),

            answeredAt,
          },
        ].slice(-50)

        const newMemory = {
          ...previousMemory,

          totalAnswered:
            previousMemory.totalAnswered + 1,

          totalCorrect:
            previousMemory.totalCorrect +
            (isCorrect ? 1 : 0),

          subjectStats,
          recentResults,

          updatedAt: answeredAt,
        }

        const memoryText = JSON.stringify(newMemory)

        if (data) {
          const { error: updateError } =
            await supabase
              .from('chat_memories')
              .update({
                memory: memoryText,
                updated_at: answeredAt,
              })
              .eq('user_id', userId)

          if (updateError) throw updateError

        } else {
          const { error: insertError } =
            await supabase
              .from('chat_memories')
              .insert({
                user_id: userId,
                memory: memoryText,
                updated_at: answeredAt,
              })

          if (insertError) throw insertError
        }

        setLongTermMemory(newMemory)

        console.log(
          '🌱 学習記憶を保存したよ！',
          newMemory
        )

        return newMemory

      } catch (error) {
        console.error(
          '長期記憶の保存に失敗:',
          error
        )

        throw error
      }
    }

    const queuedTask = memorySaveQueueRef.current.then(
      saveTask,
      saveTask
    )

    memorySaveQueueRef.current = queuedTask.catch(
      (error) => {
        console.error(
          '長期記憶キューの処理に失敗:',
          error
        )
      }
    )

    return queuedTask
  }

  // ===================================
  // 11. 知識データベース
  // ===================================

  const knowledgeBase = useMemo(
    () => createKnowledgeBase(questions),
    [questions]
  )

  // クラウドIDと元の問題IDの両方で検索できるようにする。
  // 旧形式の学習記録には question.id、新形式には question.cloudId が
  // 保存されている場合があるため、片方だけをキーにしない。
  const questionMap = useMemo(() => {
    const map = new Map()

    questions.forEach((question, index) => {
      const identifiers = [
        question?.cloudId,
        question?.id,
        question?.questionId,
        question?.question_id,
      ]

      identifiers.forEach((identifier) => {
        if (identifier === null || identifier === undefined) return
        const key = String(identifier).trim()
        if (!key) return

        // UUIDの大文字・小文字や余分な空白の違いを吸収する。
        map.set(key, question)
        map.set(key.toLowerCase(), question)
      })

      if (identifiers.every((identifier) => identifier == null)) {
        map.set(String(index), question)
      }
    })

    return map
  }, [questions])

  // 過去の出題チャットに保存された問題データを使い、
  // 古い問題IDと現在登録されている問題を問題文ベースで照合する。
  // 同じ問題文が複数ある場合は誤紐付けを防ぐため照合しない。
  const archivedQuestionAliases = useMemo(() => {
    const createSignature = (question, includeDetails = true) => {
      const prompt = normalizeText(question?.question || '')
      if (!prompt) return ''

      const category = normalizeCategory(
        question?.category || question?.subject || ''
      )
      const options = Array.isArray(question?.options)
        ? question.options.map((option) => normalizeText(option)).join('|')
        : ''
      const answer = normalizeText(question?.answer || '')

      return includeDetails
        ? `${category}::${prompt}::${options}::${answer}`
        : `${category}::${prompt}`
    }

    const currentByDetailedSignature = new Map()
    const currentByPromptSignature = new Map()

    const addCandidate = (map, signature, question) => {
      if (!signature) return
      const candidates = map.get(signature) || []
      candidates.push(question)
      map.set(signature, candidates)
    }

    questions.forEach((question) => {
      addCandidate(
        currentByDetailedSignature,
        createSignature(question, true),
        question
      )
      addCandidate(
        currentByPromptSignature,
        createSignature(question, false),
        question
      )
    })

    const aliases = new Map()

    messages.forEach((message) => {
      if (message?.type !== 'questions' || !Array.isArray(message.questions)) return

      message.questions.forEach((archivedQuestion) => {
        const identifiers = [
          archivedQuestion?.cloudId,
          archivedQuestion?.id,
          archivedQuestion?.questionId,
          archivedQuestion?.question_id,
        ].filter((value) => value !== null && value !== undefined && String(value).trim())

        if (!identifiers.length) return

        const detailedMatches =
          currentByDetailedSignature.get(createSignature(archivedQuestion, true)) || []
        const promptMatches =
          currentByPromptSignature.get(createSignature(archivedQuestion, false)) || []

        // 詳細一致を優先。詳細一致が一意でなければ、問題文一致も一意の場合のみ採用。
        const matchedQuestion = detailedMatches.length === 1
          ? detailedMatches[0]
          : detailedMatches.length === 0 && promptMatches.length === 1
            ? promptMatches[0]
            : null

        if (!matchedQuestion) return

        identifiers.forEach((identifier) => {
          const key = String(identifier).trim()
          aliases.set(key, matchedQuestion)
          aliases.set(key.toLowerCase(), matchedQuestion)
        })
      })
    })

    return aliases
  }, [questions, messages])

  // 学習履歴に保存されたIDを、現在の問題ID・過去の出題データの順に照合する。
  const getLinkedQuestion = (record) => {
    // 最優先：回答時点で保存した問題スナップショット。
    // 現在の問題が編集・削除されていても、当時の内容を維持できる。
    const snapshot = record?.question_snapshot
    if (
      snapshot &&
      typeof snapshot === 'object' &&
      String(snapshot.question || '').trim()
    ) {
      return snapshot
    }

    const identifiers = [
      record?.question_id,
      record?.questionId,
      record?.question?.cloudId,
      record?.question?.id,
      record?.questionData?.cloudId,
      record?.questionData?.id,
    ]

    for (const identifier of identifiers) {
      if (identifier === null || identifier === undefined) continue
      const key = String(identifier).trim()
      if (!key) continue

      const linked =
        questionMap.get(key) ||
        questionMap.get(key.toLowerCase()) ||
        archivedQuestionAliases.get(key) ||
        archivedQuestionAliases.get(key.toLowerCase())

      if (linked) return linked
    }

    return record?.questionData || record?.question || null
  }

  // ===================================
  // 12. 教科名からカテゴリーを取得
  // ===================================

  const categoriesForSubject = (
    subject,
    message = ''
  ) => {
    const name = normalizeCategory(subject)

    if (MATH_CATEGORIES.includes(name)) {
      return [name]
    }

    if (name === '数学') {
      const parsed = parseJapaneseRequest(message) || {}

      const parsedMathCategories = Array.isArray(
        parsed.mathCategories
      )
        ? parsed.mathCategories
            .map(normalizeCategory)
            .filter((category) =>
              MATH_CATEGORIES.includes(category)
            )
        : []

      if (parsedMathCategories.length > 0) {
        return [...new Set(parsedMathCategories)]
      }

      return ['__MATH_ALL__']
    }

    if (
      name.includes('漢文') ||
      name.includes('古文')
    ) {
      return ['言語文化']
    }

    if (name === '国語') {
      return [
        '現代の国語',
        '言語文化',
      ]
    }

    if (name === '現代の国語') {
      return ['現代の国語']
    }

    if (name === '言語文化') {
      return ['言語文化']
    }

    if (name === '英コミュ' || name === '英語コミュニケーション') {
      return ['英コミュ']
    }

    if (name === '論評') return ['論評']
    if (name === '英語') return ['英語']
    if (name === '生物') return ['生物']
    if (name === '物理') return ['物理']
    if (name === '化学') return ['化学']
    if (name === '地理') return ['地理']
    if (name === '歴史') return ['歴史']
    if (name === '情報') return ['情報']

    return [name]
  }

  // ===================================
  // 13. メッセージから教科を検出
  // ===================================

  const detectSubjectsFromMessage = (message) => {
    const parsed = parseJapaneseRequest(message) || {}

    const parsedSubjects = Array.isArray(parsed.subjects)
      ? parsed.subjects
      : []

    const mathCategories = Array.isArray(
      parsed.mathCategories
    )
      ? parsed.mathCategories
      : []

    const result = []

    parsedSubjects.forEach((subject) => {
      const normalized = normalizeCategory(subject)

      if (!result.includes(normalized)) {
        result.push(normalized)
      }
    })

    if (
      result.length === 0 &&
      mathCategories.length > 0
    ) {
      result.push('数学')
    }

    return result
  }

  // ===================================
  // 14. 出題対象教科を判定
  // ===================================

  const getRequestedSubjects = (
    message,
    parsedSubjects = []
  ) => {
    const detectedSubjects =
      detectSubjectsFromMessage(message)

    if (detectedSubjects.length > 0) {
      return detectedSubjects
    }

    return Array.isArray(parsedSubjects)
      ? [
          ...new Set(
            parsedSubjects.map(normalizeCategory)
          ),
        ]
      : []
  }

  const detectCategories = (message) => {
    const parsed = parseJapaneseRequest(message) || {}

    const subjects = getRequestedSubjects(
      message,
      parsed.subjects
    )

    if (!subjects.length) return null

    return [
      ...new Set(
        subjects.flatMap((subject) =>
          categoriesForSubject(subject, message)
        )
      ),
    ]
  }

  // ===================================
  // 15. 除外教科を判定
  // ===================================

  const detectExcludedCategories = (message) => {
    const parsed = parseJapaneseRequest(message) || {}

    const excludedSubjects = Array.isArray(
      parsed.excludedSubjects
    )
      ? parsed.excludedSubjects
      : []

    return [
      ...new Set(
        excludedSubjects.flatMap((subject) =>
          categoriesForSubject(subject, message)
        )
      ),
    ]
  }

  // ===================================
  // 16. 問題データの教科を正規化
  // ===================================

  const getQuestionCategory = (question) => {
    const category = String(
      question?.category ?? ''
    ).trim()

    const subject = String(
      question?.subject ?? ''
    ).trim()

    let primaryCategory = category || subject

    if (!primaryCategory) return ''

    let normalized =
      normalizeCategory(primaryCategory)

    const normalizedSubject =
      normalizeCategory(subject)

    if (
      normalized === '数学' &&
      MATH_CATEGORIES.includes(normalizedSubject)
    ) {
      normalized = normalizedSubject
    }

    return normalized
  }

  // ===================================
  // 17. カテゴリー一致判定
  // ===================================

  const matchesCategories = (
    question,
    categories,
    excludedCategories = []
  ) => {
    const actualCategory =
      getQuestionCategory(question)

    if (!actualCategory) return false

    const matchesOne = (actual, target) => {
      const normalizedTarget =
        normalizeCategory(target)

      if (
        normalizeText(target) === '__math_all__' ||
        normalizedTarget === '数学'
      ) {
        return (
          actual === '数学' ||
          MATH_CATEGORIES.includes(
            normalizeCategory(actual)
          )
        )
      }

      return (
        normalizeCategory(actual) === normalizedTarget
      )
    }

    const isExcluded = excludedCategories.some(
      (target) =>
        matchesOne(actualCategory, target)
    )

    if (isExcluded) return false

    if (!categories || categories.length === 0) {
      return true
    }

    return categories.some(
      (target) =>
        matchesOne(actualCategory, target)
    )
  }

  // ===================================
  // 18. 検索キーワードを作成
  // ===================================

  const createSearchQuery = (message) => {
    let text = normalizeText(message)

    text = text.replace(
      /(?:\d{1,3}|二十|十[一二三四五六七八九]?|[一二三四五六七八九])\+?問/g,
      ' '
    )

    const removePhrases = [
      '登録されている問題の中から',
      '登録されている問題から',
      '問題の中から',
      '問題に関する',
      '練習問題を出してください',
      '練習問題を出して',
      '問題を出してください',
      '問題を出して',
      '問題をだして',
      '問題出して',
      '問題だして',
      '問題を作って',
      '問題作って',
      'クイズを出して',
      'クイズ出して',
      '出題してください',
      '出題して',
      '練習問題',
      '問題を',
      '問題',
      '出して',
      'だして',
      'ちょうだい',
      'ください',
      'お願いします',
      'お願い',
      'について教えてください',
      'について教えて',
      'について説明して',
      'について解説して',
      'について',
      'に関する',
      '関する',
      '教えてください',
      '教えて',
      '説明してください',
      '説明して',
      '解説してください',
      '解説して',
      '知りたい',
      '詳しく',
      'とは何ですか',
      'とは',
      'じゃなくて',
      'ではなくて',
      'ではなく',
      'じゃなく',
      '以外',
      '除いて',
      '除く',
      'ずつ',
      'それぞれ',
      '各教科',
      '各科目',
      '簡単な',
      '簡単',
      '易しい',
      'やさしい',
      '難しい',
      '難しめ',
      '難しく',
      '基礎',
      '応用',
      '上級',
      '初級',
      '標準',
      '普通',
    ]

    removePhrases.forEach((phrase) => {
      text = text.replaceAll(
        normalizeText(phrase),
        ' '
      )
    })

    const subjectWords = [
      '数学1',
      '数学2',
      '数学3',
      '数学a',
      '数学b',
      '数学c',
      '数一',
      '数二',
      '数三',
      '数Ⅰ',
      '数Ⅱ',
      '数Ⅲ',
      '数1',
      '数2',
      '数3',
      '数a',
      '数b',
      '数c',
      '生物基礎',
      '物理基礎',
      '化学基礎',
      '情報1',
      '英文法',
      '英語コミュニケーション',
      '英コミュ',
      '論評',
      '現代の国語',
      '現代文',
      '日本史',
      '世界史',
      '数学',
      '国語',
      '漢文',
      '古文',
      '英語',
      '生物',
      '物理',
      '化学',
      '地理',
      '歴史',
      '情報',
    ]

    subjectWords
      .sort((a, b) => b.length - a.length)
      .forEach((word) => {
        text = text.replaceAll(
          normalizeText(word),
          ' '
        )
      })

    text = text
      .replace(/^(?:と|の|を|に|は|が|で|や)+/, '')
      .replace(/(?:と|の|を|に|は|が|で|や)+$/, '')

    text = text.replace(/\s+/g, ' ').trim()

    if (
      !text ||
      /^[と の を に は が で や から まで および 及び]+$/.test(
        text
      )
    ) {
      return ''
    }

    return text
  }

  // ===================================
  // 19. 関連問題を検索
  // ===================================

  const findRelevantQuestions = (
    message,
    limit = 3,
    categoryOverride = null
  ) => {
    const categories =
      categoryOverride ??
      detectCategories(message)

    const excludedCategories =
      detectExcludedCategories(message)

    const query = createSearchQuery(message)

    console.log('🔎 出題リクエスト:', {
      message,
      categories,
      excludedCategories,
      query,
      registeredQuestions: questions.length,
    })

    console.log(
      '📚 登録問題のカテゴリー一覧:',
      [
        ...new Set(
          questions.map((question) =>
            JSON.stringify({
              category: question?.category ?? null,
              subject: question?.subject ?? null,
              normalizedCategories: [
                getQuestionCategory(question),
              ],
            })
          )
        ),
      ]
    )

    console.log(
      '📚 登録問題のサンプル:',
      questions.slice(0, 5)
    )

    const candidates = questions.filter(
      (question) =>
        matchesCategories(
          question,
          categories,
          excludedCategories
        )
    )

    const categoryBreakdown = candidates.reduce(
      (result, question) => {
        const category =
          getQuestionCategory(question) || '未分類'

        result[category] = (result[category] || 0) + 1

        return result
      },
      {}
    )

    console.log(
      '📚 カテゴリー一致問題:',
      candidates.length,
      categoryBreakdown
    )

    if (candidates.length === 0) {
      console.warn(
        '指定された教科の問題が見つからなかったため、別教科からの代用は行いません。'
      )

      return []
    }

    let pool = [...candidates]

    if (query) {
      try {
        const searchResults = searchKnowledgeDetailed(
          knowledgeBase,
          query,
          Math.max(20, candidates.length)
        )

        const relevantIds = new Set(
          (searchResults || [])
            .filter(
              (item) =>
                (item.relevanceScore || 0) > 0
            )
            .map((item) => String(item.id))
        )

        const matchedPool = candidates.filter(
          (question, index) => {
            const keys = [
              question.cloudId,
              question.id,
              question.question,
              index,
            ]
              .filter((value) => value != null)
              .map(String)

            return keys.some((key) =>
              relevantIds.has(key)
            )
          }
        )

        if (matchedPool.length > 0) {
          pool = matchedPool

          console.log(
            'キーワード一致問題:',
            matchedPool.length
          )
        } else {
          console.log(
            'キーワード一致問題なし：カテゴリー一致問題を使用',
            candidates.length
          )
        }
      } catch (error) {
        console.error(
          '知識検索に失敗。カテゴリー一致問題を使用:',
          error
        )
      }
    }

    const unseen = pool.filter(
      (question) =>
        !shownQuestionIdsRef.current.has(
          getQuestionKey(question)
        )
    )

    if (unseen.length > 0) {
      pool = unseen
    } else {
      pool = [...pool]

      pool.forEach((question) => {
        shownQuestionIdsRef.current.delete(
          getQuestionKey(question)
        )
      })
    }

    // 学習履歴を使い、間違いが多い問題を優先する。
    // 未回答問題も候補に残し、同じ問題ばかりにならないようにする。
    const recordsWithCurrentQuestionIds = studyRecords.map((record) => {
      const linkedQuestion = getLinkedQuestion(record)
      const currentQuestionId = linkedQuestion?.cloudId ?? linkedQuestion?.id

      return currentQuestionId != null
        ? { ...record, question_id: String(currentQuestionId) }
        : record
    })

    const adaptivePool = rankAdaptiveQuestions(
      pool,
      recordsWithCurrentQuestionIds,
      pool.length
    )

    return adaptivePool.slice(0, limit)
  }

  // ===================================
  // 20. 学習データ分析
  // ===================================

  const getLearningAnalysis = () => {
    const subjectStats = {}
    const questionStats = {}

    let total = 0
    let correct = 0

    studyRecords.forEach((record) => {
      const question = getLinkedQuestion(record)

      if (!question) return

      const subject =
        getQuestionCategory(question) || '未分類'

      // 古いIDで記録された回答も、現在の問題IDにまとめて集計する。
      const questionId = String(
        question.cloudId ?? question.id ?? record.question_id
      )

      if (!subjectStats[subject]) {
        subjectStats[subject] = {
          total: 0,
          correct: 0,
        }
      }

      if (!questionStats[questionId]) {
        questionStats[questionId] = {
          question,
          total: 0,
          correct: 0,
        }
      }

      total++
      subjectStats[subject].total++
      questionStats[questionId].total++

      if (record.is_correct === true) {
        correct++
        subjectStats[subject].correct++
        questionStats[questionId].correct++
      }
    })

    const subjects = Object.entries(subjectStats)
      .map(([subject, stats]) => ({
        subject,
        total: stats.total,
        correct: stats.correct,
        accuracy: Math.round(
          (stats.correct / stats.total) * 100
        ),
      }))
      .sort(
        (a, b) => a.accuracy - b.accuracy
      )

    const weakQuestions = Object.values(questionStats)
      .map((stats) => ({
        ...stats,
        accuracy: Math.round(
          (stats.correct / stats.total) * 100
        ),
      }))
      .filter((item) => item.total >= 2)
      .sort(
        (a, b) => a.accuracy - b.accuracy
      )

    return {
      total,
      correct,
      incorrect: total - correct,
      accuracy:
        total > 0
          ? Math.round((correct / total) * 100)
          : 0,
      subjects,
      weakQuestions,
    }
  }

  // ===================================
  // 21. 苦手分野の優先順位を取得
  // ===================================

  const getWeaknessPriorities = () => {
    const analysis = getLearningAnalysis()

    const weakSubjects = analysis.subjects
      .filter((item) => item.total >= 2)
      .filter((item) => item.accuracy < 80)
      .sort((a, b) => {
        if (a.accuracy !== b.accuracy) {
          return a.accuracy - b.accuracy
        }

        return b.total - a.total
      })

    const weakQuestions = analysis.weakQuestions
      .filter((item) => item.total >= 2)
      .filter((item) => item.accuracy < 80)
      .sort((a, b) => {
        if (a.accuracy !== b.accuracy) {
          return a.accuracy - b.accuracy
        }

        return b.total - a.total
      })

    return {
      weakSubjects,
      weakQuestions,
      analysis,
    }
  }

  // ===================================
  // 22. 学習状況への回答
  // ===================================

  const createLearningResponse = (message) => {
    const analysis = getLearningAnalysis()
    const categories = detectCategories(message)

    if (analysis.total === 0) {
      return (
        'まだ分析できる学習記録がないみたい！🌱\n\n' +
        'まずは問題を解いてみよう！'
      )
    }

    if (categories) {
      const matchedSubjects =
        analysis.subjects.filter((item) =>
          matchesCategories(
            { category: item.subject },
            categories
          )
        )

      if (matchedSubjects.length === 0) {
        return (
          'その教科の学習記録はまだ見つからなかったよ。\n' +
          'まずはその教科の問題を解いてみよう！'
        )
      }

      return (
        `📊 ${matchedSubjects
          .map((item) => item.subject)
          .join('・')}の分析だよ！\n\n` +
        matchedSubjects
          .map(
            (item) =>
              `📘 ${item.subject}\n` +
              `・回答数：${item.total}問\n` +
              `・正解数：${item.correct}問\n` +
              `・正答率：${item.accuracy}%`
          )
          .join('\n\n')
      )
    }

    const subjectDetails = analysis.subjects
      .map(
        (item) =>
          `・${item.subject}：${item.accuracy}%（${item.correct}/${item.total}問）`
      )
      .join('\n')

    const weakDetails = analysis.subjects
      .filter((item) => item.total >= 2)
      .slice(0, 3)
      .map(
        (item) =>
          `・${item.subject}：正答率${item.accuracy}%`
      )
      .join('\n')

    return (
      `📊 StudyAIの学習分析だよ！🌱\n\n` +
      `【全体の学習状況】\n` +
      `・回答数：${analysis.total}問\n` +
      `・正解数：${analysis.correct}問\n` +
      `・不正解数：${analysis.incorrect}問\n` +
      `・全体の正答率：${analysis.accuracy}%\n\n` +
      `【教科別の正答率】\n` +
      `${subjectDetails || 'まだ教科別の記録がないよ'}\n\n` +
      `【復習をおすすめする教科】\n` +
      `${weakDetails || 'まだ分析できるデータがないよ'}`
    )
  }

  // ===================================
  // 23. 最近の学習傾向分析
  // ===================================

  const createRecentLearningTrendResponse = () => {
    const memory = normalizeLongTermMemory(
      longTermMemory
    )

    const recentResults = memory.recentResults || []
    const subjectStats = memory.subjectStats || {}

    if (
      memory.totalAnswered === 0 ||
      recentResults.length === 0
    ) {
      return (
        'まだ最近の学習傾向を分析できる記録が少ないみたい！🌱\n\n' +
        '問題を解いていくと、得意分野や苦手分野、最近の学習傾向を分析できるようになるよ！'
      )
    }

    const recentCorrect = recentResults.filter(
      (item) => item.isCorrect === true
    ).length

    const recentIncorrect =
      recentResults.length - recentCorrect

    const recentAccuracy = Math.round(
      (recentCorrect / recentResults.length) * 100
    )

    const subjectDetails = Object.entries(subjectStats)
      .map(([subject, stats]) => {
        const total = Number(stats.total) || 0
        const correct = Number(stats.correct) || 0

        return {
          subject,
          total,
          correct,
          incorrect: total - correct,
          accuracy:
            total > 0
              ? Math.round((correct / total) * 100)
              : 0,
        }
      })
      .filter((item) => item.total > 0)
      .sort((a, b) => a.accuracy - b.accuracy)

    const recentSubjects = {}

    recentResults.forEach((item) => {
      const subject = item.subject || '未分類'

      if (!recentSubjects[subject]) {
        recentSubjects[subject] = {
          total: 0,
          correct: 0,
        }
      }

      recentSubjects[subject].total++

      if (item.isCorrect === true) {
        recentSubjects[subject].correct++
      }
    })

    const recentSubjectText = Object.entries(
      recentSubjects
    )
      .map(([subject, stats]) => {
        const accuracy = Math.round(
          (stats.correct / stats.total) * 100
        )

        return (
          `・${subject}：${accuracy}% ` +
          `（${stats.correct}/${stats.total}問）`
        )
      })
      .join('\n')

    const weakSubjects = subjectDetails
      .filter((item) => item.total >= 2)
      .slice(0, 3)

    const weakSubjectText = weakSubjects.length > 0
      ? weakSubjects
          .map(
            (item) =>
              `・${item.subject}：正答率${item.accuracy}%`
          )
          .join('\n')
      : 'まだ教科ごとの傾向を判断するには記録が少ないよ。'

    let advice = ''

    if (recentAccuracy >= 80) {
      advice =
        '最近は正答率が高く、順調に理解できているみたい！応用問題にも少しずつ挑戦してみよう！'
    } else if (recentAccuracy >= 60) {
      advice =
        '基本的な内容は身についてきているね！間違えた問題を中心に復習すると、さらに安定しそうだよ！'
    } else {
      advice =
        '最近は復習すると伸びそうな部分がありそうだよ！間違えた問題の解説を確認して、基礎から整理してみよう！'
    }

    return (
      `📊 最近の学習傾向を分析したよ！🌱\n\n` +
      `【最近の学習結果】\n` +
      `・分析対象：直近${recentResults.length}問\n` +
      `・正解：${recentCorrect}問\n` +
      `・不正解：${recentIncorrect}問\n` +
      `・最近の正答率：${recentAccuracy}%\n\n` +
      `【最近取り組んだ教科】\n` +
      `${recentSubjectText || 'まだ記録がないよ'}\n\n` +
      `【復習をおすすめする教科】\n` +
      `${weakSubjectText}\n\n` +
      `【StudyAIからのアドバイス】\n` +
      `${advice}\n\n` +
      `これまでの累計回答数は${memory.totalAnswered}問だよ！`
    )
  }

  // ===================================
  // 24. 苦手分野分析・復習アドバイス
  // ===================================

  const createWeaknessResponse = (message) => {
    const {
      analysis,
    } = getWeaknessPriorities()

    const categories = detectCategories(message)
    const intelligenceProfile = analyzeLearningProfile(
      longTermMemory,
      studyRecords.map((record) => {
        const linkedQuestion = getLinkedQuestion(record)
        return {
          ...record,
          question: linkedQuestion?.question || record.question || record.question_text || '',
          subject: linkedQuestion ? getQuestionCategory(linkedQuestion) : (record.subject || record.category || '未分類'),
          questionData: linkedQuestion || null,
          difficulty: linkedQuestion?.difficulty || record.difficulty || '未設定',
          type: linkedQuestion?.type || record.type || '未設定',
        }
      })
    )

    if (analysis.total === 0) {
      return (
        '苦手分野を分析するには、まず学習記録が必要だよ！🌱\n\n' +
        '問題を解いていくと、正答率や間違えた問題から苦手分野を見つけられるようになるよ！'
      )
    }

    let subjects = analysis.subjects

    if (categories) {
      subjects = subjects.filter((item) =>
        matchesCategories(
          { category: item.subject },
          categories
        )
      )
    }

    if (subjects.length === 0) {
      return (
        'その教科の学習記録がまだ見つからなかったよ。\n' +
        'まずはその教科の問題を解いてみよう！'
      )
    }

    const prioritizedSubjects = subjects
      .filter((item) => item.total >= 2)
      .sort((a, b) => a.accuracy - b.accuracy)

    const selectedWeakSubjects = prioritizedSubjects
      .filter((item) => item.accuracy < 80)
      .slice(0, 3)

    const selectedWeakQuestions = analysis.weakQuestions
      .filter((item) =>
        matchesCategories(
          item.question,
          categories
        )
      )
      .filter((item) => item.total >= 2)
      .filter((item) => item.accuracy < 80)
      .slice(0, 5)

    const subjectText = selectedWeakSubjects.length > 0
      ? selectedWeakSubjects
          .map((item, index) => {
            let level = '復習おすすめ'

            if (item.accuracy < 40) {
              level = '優先的に復習'
            } else if (item.accuracy < 60) {
              level = '重点的に復習'
            }

            return (
              `${index + 1}. ${item.subject}\n` +
              `   正答率：${item.accuracy}%\n` +
              `   回答数：${item.total}問\n` +
              `   正解数：${item.correct}問\n` +
              `   判定：${level}`
            )
          })
          .join('\n\n')
      : '現在、明確な苦手教科は見つかっていないよ！'

    const questionText = selectedWeakQuestions.length > 0
      ? selectedWeakQuestions
          .map((item, index) => (
            `${index + 1}. ${item.question.question}\n` +
            `   正答率：${item.accuracy}%\n` +
            `   回答数：${item.total}問`
          ))
          .join('\n\n')
      : '同じ問題を複数回解いた記録がまだ少ないよ。'

    const insufficientSubjects = subjects.filter(
      (item) => item.total < 2
    )

    const advice = selectedWeakSubjects.length > 0
      ? (
          `今は「${selectedWeakSubjects[0].subject}」を優先して復習するのがおすすめ！\n` +
          '間違えた問題の解説を読み、もう一度自力で解けるか確認してみよう。'
        )
      : (
          '今のところ大きな苦手分野は見つかっていないよ！\n' +
          '引き続きいろいろな教科の問題に挑戦して、分析データを増やそう！'
        )

    return (
      `🎯 StudyAIの苦手分野分析だよ！🌱\n\n` +
      `【学習データ】\n` +
      `・分析した回答数：${analysis.total}問\n` +
      `・全体の正答率：${analysis.accuracy}%\n\n` +
      `【復習の優先順位】\n` +
      `${subjectText}\n\n` +
      `【特に復習したい問題】\n` +
      `${questionText}\n\n` +
      `【データがまだ少ない教科】\n` +
      `${
        insufficientSubjects.length > 0
          ? insufficientSubjects
              .map((item) =>
                `・${item.subject}：${item.total}問`
              )
              .join('\n')
          : '十分な回答データがあるよ！'
      }\n\n` +
      `【StudyAIからの復習アドバイス】\n` +
      `${advice}\n\n` +
      `「苦手分野の復習問題を出して」と送ると、` +
      `苦手な教科から復習問題を出題できるよ！` +
      `\n\n【単元・知識ごとの分析】\n` +
      (intelligenceProfile.weakTopics.length
        ? intelligenceProfile.weakTopics.slice(0, 5).map((item) =>
            `・${item.topic}：不正解に関連した回数 ${item.mistakes}回`
          ).join('\n')
        : '・単元を特定するには、もう少し学習記録が必要だよ。') +
      `\n\n【復習を優先したい問題】\n` +
      (intelligenceProfile.reviewQueue.some((item) => String(item.question || '').trim())
        ? intelligenceProfile.reviewQueue
            .filter((item) => String(item.question || '').trim())
            .slice(0, 4)
            .map((item) =>
              `・${item.question}（正答率${item.accuracy}%／${item.total}回回答）`
            ).join('\n')
        : intelligenceProfile.reviewQueue.length
          ? '・問題データとの紐づけを確認できない記録があるよ。問題一覧を再読み込みしてね。'
          : '・今の記録からは優先問題を特定できなかったよ。')
    )
  }

  // ===================================
  // 25. 正解を文字列にする
  // ===================================

  const getCorrectAnswerText = (question) => {
    if (
      Array.isArray(question.correctAnswers) &&
      question.correctAnswers.length > 0 &&
      Array.isArray(question.options)
    ) {
      return question.correctAnswers
        .map((index) => question.options[index])
        .filter(Boolean)
        .join('、')
    }

    return String(
      question.answer ||
      '正解が登録されていません'
    )
  }

  // ===================================
  // 26. 問題の解説
  // ===================================

  const createQuestionExplanation = (
    questionRecord
  ) => {
    if (!questionRecord) {
      return (
        'まだ解いた問題が見つからなかったよ。\n' +
        'まず問題を解いてから、もう一度このショートカットを押してね！'
      )
    }

    const question =
      questionRecord.question &&
      typeof questionRecord.question === 'object'
        ? questionRecord.question
        : questionRecord

    const explanation = String(
      question.explanation || ''
    ).trim()

    const answer = getCorrectAnswerText(question)

    const userAnswer =
      questionRecord.userAnswer || '記録なし'

    const hasResult =
      typeof questionRecord.isCorrect === 'boolean'

    return (
      `📘 問題を解説するね！\n\n` +
      `【問題】\n${question.question || '問題文がありません'}\n\n` +
      `【あなたの回答】\n${userAnswer}\n` +
      (hasResult
        ? `【判定】\n${questionRecord.isCorrect ? '正解！' : '不正解'}\n\n`
        : '') +
      `【正解】\n${answer}\n\n` +
      `【解説】\n` +
      `${explanation || 'この問題には登録された解説がまだないよ。問題の内容について、続けて質問してね！'}`
    )
  }

  // ===================================
  // 27. 登録問題についての説明
  // ===================================

  const createKnowledgeResponse = (message) => {
    const results = findRelevantQuestions(
      message,
      3
    )
    const evidencePlan = buildEvidencePlan(
      message,
      knowledgeBase,
      3
    )

    if (results.length === 0) {
      return (
        '登録されている問題の中から、関連する内容を見つけられなかったよ。\n\n' +
        '別の言葉で質問してみてね！'
      )
    }

    const details = results
      .map((question, index) => {
        const explanation = String(
          question.explanation || ''
        ).trim()

        const answer = getCorrectAnswerText(question)

        return (
          `【関連する問題 ${index + 1}】\n` +
          `${question.question}\n\n` +
          `正解：${answer}\n` +
          `解説：${explanation || '解説はまだ登録されていないよ。'}`
        )
      })
      .join('\n\n━━━━━━━━━━━━━━\n\n')

    const confidenceLabel = evidencePlan.confidence === 'high'
      ? '根拠の一致度：高'
      : evidencePlan.confidence === 'medium'
        ? '根拠の一致度：中'
        : '根拠の一致度：低（参考情報として確認してね）'

    return (
      `🔎 登録されている知識から関連する内容を見つけたよ！\n` +
      `${confidenceLabel}\n\n` +
      details
    )
  }

  // ===================================
  // 28. 説明リクエストの判定
  // ===================================

  // 登録問題を検索してほしいと明示された場合だけ、
  // 登録問題データベースを検索する。
  const isRegisteredKnowledgeRequest = (message) => {
    const text = normalizeText(message)

    const keywords = [
      '登録問題',
      '登録されている問題',
      '登録した問題',
      '登録知識',
      '問題一覧',
      '登録内容',
    ]

    return keywords.some((word) =>
      text.includes(normalizeText(word))
    )
  }

  // 「わかりやすく説明して」など、
  // 説明対象が指定されていないリクエストを判定する。
  const isGenericExplanationRequest = (message) => {
    let text = normalizeText(message)

    const removePhrases = [
      'わかりやすく',
      '分かりやすく',
      '詳しく',
      '簡単に',
      '簡潔に',
      '丁寧に',
      'わかりやすい',
      '説明してください',
      '説明して',
      '解説してください',
      '解説して',
      '教えてください',
      '教えて',
      '知りたい',
      'お願い',
      'お願いします',
      'ください',
      'してほしい',
      'して欲しい',
      'して',
      'について',
      'とは',
      'を',
      'の',
      'これ',
      'それ',
      'このこと',
      'そのこと',
      'この内容',
      'その内容',
    ]

    removePhrases.forEach((phrase) => {
      text = text.replaceAll(
        normalizeText(phrase),
        ''
      )
    })

    return text.trim().length === 0
  }

  // ===================================
  // 29. クイックメニュー送信
  // ===================================

  const sendQuickMessage = (message) => {
    if (
      isSending ||
      isLoadingMessages ||
      isLoadingMemory ||
      !userId
    ) {
      return
    }

    setInput(message)
    handleSend(null, message)
  }

  // ===================================
  // 30. メッセージ送信
  // ===================================

  const handleSend = async (
    event,
    presetMessage = null
  ) => {
    event?.preventDefault()

    const message = String(
      presetMessage ?? input
    ).trim()
    const imageToSend = presetMessage ? null : selectedImage

    if (
      (!message && !imageToSend) ||
      isSending ||
      isLoadingMessages ||
      isLoadingMemory
    ) {
      return
    }

    if (!userId) {
      alert('ログイン情報を確認できませんでした。')
      return
    }

    setIsSending(true)
    const thinkingStartedAt = Date.now()
    const showThinking = async (status, file) => {
      setThinkingStatus(status)
      setThinkingFile(file)
      await new Promise((resolve) => setTimeout(resolve, 0))
    }

    await showThinking(
      'メッセージの内容を分析しています…',
      'ChatAI.jsx'
    )

    const userMessage = {
      role: 'user',
      text: message || (imageToSend?.kind === 'image' ? '写真を送信しました。' : 'ファイルを送信しました。'),
      ...(imageToSend?.kind === 'image' ? { imageDataUrl: imageToSend.dataUrl } : {}),
    }

    // 勉強と関係のない下ネタは、知識学習・通常回答・未対応フレーズ報告へ渡さない。
    if (isInappropriateOffTopicMessage(message)) {
      const responseMessage = {
        role: 'ai',
        text:
          'StudyAIは、ピュアな勉強用アシスタントだよ！🌱\n' +
          'そのような内容には反応しないように制限されているよ！！！\n\n' +
          '勉強に関する質問なら、いつでも答えるよ！',
      }

      try {
        const { error } = await supabase
          .from('chat_messages')
          .insert([
            {
              user_id: userId,
              role: 'user',
              content: userMessage.text,
              metadata: { session_id: currentSessionId },
            },
            {
              user_id: userId,
              role: 'assistant',
              content: responseMessage.text,
              metadata: { session_id: currentSessionId },
            },
          ])

        if (error) throw error

        setMessages((prev) => [
          ...prev,
          userMessage,
          responseMessage,
        ])
        setInput('')
      setSelectedImage(null)
      if (imageInputRef.current) imageInputRef.current.value = ''
      } catch (error) {
        console.error('メッセージ保存に失敗:', error)
        alert('メッセージを保存できませんでした。\n' + error.message)
      } finally {
        setIsSending(false)
        setThinkingStatus('')
        setThinkingFile('')
      }

      return
    }

    // 会話の回答が完成した後に、質問と回答をまとめて自律学習へ渡す。
    // これにより、単なる質問文だけでなく復習用メモ候補も作成できる。
    try {
      const parsedRequest =
        parseJapaneseRequest(message, messages) || {}

      const lowerMessage = normalizeText(message)

      const detectedTestSubjects = getRequestedSubjects(
        message,
        Array.isArray(parsedRequest.subjects) ? parsedRequest.subjects : []
      )
      // 明示的な生成表現はローカルで検出し、問題の出題方法はCloudflareに判定させる。
      let isGeminiGenerationRequest =
        /生成/.test(lowerMessage) &&
        !/生成(?:しないで|しなくていい|しなくてよい|不要|中止|やめて)/.test(lowerMessage)

      const isQuestionRoutingCandidate =
        !isWeaknessReviewRequest(message) &&
        !/確認テスト|実力テスト|模擬テスト/.test(lowerMessage) &&
        !/解説|説明|教えて|求めよ|求めて|計算して|解いて|文字で解きたい/.test(lowerMessage) &&
        (
          parsedRequest.intent === 'question' ||
          (parsedRequest.intent === 'follow_up' && Boolean(parsedRequest.conversation?.previousQuestionRequest)) ||
          isQuestionCommand(message) ||
          (/問題|クイズ|出題/.test(lowerMessage) && /生成|作|出して|だして|選んで|ください|お願い/.test(lowerMessage))
        )

      let cloudflareQuestionRoute = null
      if (isQuestionRoutingCandidate) {
        await showThinking(
          'Cloudflareが問題の出し方を判定しています…',
          'StudyAI → Cloudflare Workers AI'
        )

        const classifierConversation = messages
          .slice(-4)
          .filter((item) => item?.role === 'user' || item?.role === 'ai' || item?.role === 'assistant')
          .map((item) => ({
            role: item.role,
            text: String(item.text || '').slice(0, 350),
          }))
          .filter((item) =>
            item.text &&
            !/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/.test(item.text) &&
            !/(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+/i.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )

        try {
          const { data: routeResult, error: routeError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                mode: 'classify_question_route',
                message,
                conversation: classifierConversation,
              },
            })

          if (routeError) throw routeError

          if (
            routeResult?.success === true &&
            routeResult.isQuestionRequest === true &&
            typeof routeResult.useRegisteredQuestions === 'boolean'
          ) {
            isGeminiGenerationRequest = !routeResult.useRegisteredQuestions
            cloudflareQuestionRoute = routeResult.useRegisteredQuestions ? 'registered' : 'generate'
            console.info('Cloudflare question route classified:', {
              route: cloudflareQuestionRoute,
              confidence: routeResult.confidence || 'unknown',
            })
          } else if (routeResult?.success === true && routeResult.isQuestionRequest === false) {
            cloudflareQuestionRoute = 'other'
          } else {
            throw new Error(routeResult?.error || 'Cloudflareの出題判定結果が不正です。')
          }
        } catch (routeError) {
          // 判定AIに接続できない場合は既存のローカル判定を維持し、誤生成を防ぐ。
          console.warn('Cloudflare question route classification failed; using safe local routing:', routeError)
        }
      }

      const isPersonalizedTestRequest = !isGeminiGenerationRequest && (
        isAwaitingTestSubject
          ? detectedTestSubjects.length > 0 || /キャンセル|やめる|取り消し/.test(lowerMessage)
          : /確認テスト|実力テスト|模擬テスト/.test(lowerMessage) &&
            /作|作成|出して|お願い|つくって/.test(lowerMessage)
      )

      const isGeminiQuestionGenerationRequest =
        isGeminiGenerationRequest &&
        /問題|クイズ|出題|テスト/.test(lowerMessage)

      // 「文字で解きたい」は、数値計算なしの物理・熱分野の記述問題を出す専用リクエスト。
      const isTextOnlyHeatRequest =
        lowerMessage.includes('文字で解きたい')

      const isQuestionFollowUp =
        parsedRequest.intent === 'follow_up' &&
        Boolean(
          parsedRequest.conversation
            ?.previousQuestionRequest
        ) &&
        (
          lowerMessage.includes('もっと難しく') ||
          lowerMessage.includes('難しくして') ||
          lowerMessage.includes('簡単にして') ||
          lowerMessage.includes('レベルを上げて') ||
          lowerMessage.includes('同じ条件') ||
          lowerMessage.includes('次は')
        )

      const intent = isQuestionFollowUp
        ? 'question'
        : parsedRequest.intent === 'follow_up'
          ? analyzeIntent(message)
          : parsedRequest.intent

      // Cloudflareが登録済み問題を選ぶと判定した場合だけ、ローカルの問題選択ルートへ送る。
      const questionCommand = !isGeminiGenerationRequest && (
        cloudflareQuestionRoute === 'registered' ||
        parsedRequest.intent === 'question' ||
        isQuestionFollowUp ||
        isQuestionCommand(message) ||
        isTextOnlyHeatRequest
      )

      const isExplanationRequest =
        lowerMessage.includes('解説') ||
        lowerMessage.includes('説明') ||
        lowerMessage.includes('教えて')

      const isRecentTrendRequest =
        isLearningTrendRequest(message)

      const isWeaknessReview =
        isWeaknessReviewRequest(message)

      const isLatestAnsweredRequest =
        lowerMessage.includes('今解いた問題') ||
        lowerMessage.includes('最後に解いた問題') ||
        lowerMessage.includes('直近で解いた問題')

      const isCurrentQuestionRequest = [
        'この問題',
        'その問題',
        'さっきの問題',
        '今の問題',
        'これを解説',
        'この問題の',
      ].some((word) =>
        lowerMessage.includes(normalizeText(word))
      )

      // 数値・条件を含む具体的な計算問題は、直前のAI出題カードではなく
      // 今回ユーザーが送った問題文そのものをGeminiに解かせる。
      const isDirectProblemSolveRequest =
        /(?:求めよ|求めて|計算して|計算せよ|解決して|解いて|解き方を教えて|答えを出して)/.test(lowerMessage) &&
        /[0-9０-９]|画素|fps|ビット|byte|バイト|mb|gb|kg|cm|m\/s|％|%/.test(lowerMessage)

      // アプリの操作方法は、ローカルの推測回答ではなく共通操作ガイドを持つAI経路へ送る。
      const isAppUsageRequest =
        /このアプリの使い方|studyaiの使い方|アプリの使い方|操作方法を教えて/.test(lowerMessage)

      // 保存済みの個人知識を、質問への回答前に検索する。
      // 問題出題や直近問題の解説では既存処理を優先する。
      let retrievedPersonalKnowledge = []

      if (
        !questionCommand &&
        !isAppUsageRequest &&
        !isWeaknessReview &&
        !isLatestAnsweredRequest &&
        !isCurrentQuestionRequest
      ) {
        await showThinking(
          '保存済みの個人知識を検索しています…',
          'ChatAI.jsx → autonomousLearning.js'
        )
        try {
          const memoryResult = await searchPersonalKnowledge({
            query: message,
            limit: 30,
          })

          if (memoryResult?.success) {
            retrievedPersonalKnowledge = (
              memoryResult.data || []
            )
              .filter((item) => item.relevanceScore >= 4)
              .slice(0, 3)
          }
        } catch (memoryError) {
          // 記憶検索が失敗しても、通常のチャットは止めない。
          console.warn(
            '保存済み知識の検索をスキップ:',
            memoryError
          )
        }
      }

      const appendPersonalKnowledge = (answer) => {
        if (!retrievedPersonalKnowledge.length) {
          return answer
        }

        const memoryDetails = retrievedPersonalKnowledge
          .map((item, index) => (
            `・${index + 1}. ${item.content}`
          ))
          .join('\n')

        return (
          answer +
          '\n\n🌱 【以前に学習・保存した関連知識】\n' +
          memoryDetails +
          '\n\nこの記憶も参考にして、必要ならさらに質問してね！'
        )
      }

      // ===================================
      // Level 3：質問分解・知識照合・回答検証
      // ===================================

      let latestReasoningDiagnostics = null

      const createReasonedResponse = async (query) => {
        await showThinking(
          '質問を小さな要素に分解しています…',
          'ChatAI.jsx → reasoningEngine.js'
        )

        const reasoningPlan = buildReasoningPlan(query)

        await showThinking(
          '登録済みの問題・解説と照合しています…',
          'reasoningEngine.js → knowledgeBase.js'
        )

        const evidence = rankReasoningEvidence(
          reasoningPlan,
          knowledgeBase,
          4
        )

        await showThinking(
          '回答の関連性と抜け漏れを確認しています…',
          'reasoningEngine.js → aiEngine.js'
        )

        const localDraft = generateResponse(query, {
          longTermMemory,
          personalKnowledge: retrievedPersonalKnowledge,
          messages,
        })
        const skillResult = applyActiveStudyAISkill(query, localDraft, {
          intent: analyzeIntent(query),
        })
        const draft = skillResult.response
        if (skillResult.applied) {
          console.info('StudyAI 承認済みスキルを適用:', skillResult.skill)
        }

        const answer = appendPersonalKnowledge(
          attachReasoningEvidence(draft, evidence)
        )

        const verification = verifyReasonedAnswer(
          answer,
          reasoningPlan
        )

        latestReasoningDiagnostics = {
          verification,
          keyTerms: reasoningPlan.keyTerms,
          evidenceCount: evidence.length,
        }

        console.info('🌱 StudyAI Level 3 思考結果:', {
          intent: reasoningPlan.intent,
          subQuestionCount: reasoningPlan.subQuestions.length,
          searchTerms: reasoningPlan.keyTerms,
          evidenceCount: evidence.length,
          verification,
        })

        return answer
      }

      let responseMessage
      let usedGeminiForUnknownPhrase = false

      // 暗記モードで現在解いている問題へのヒント依頼は、共有された出題内容を最優先で参照する。
      const isActiveStudyHintRequest =
        Boolean(activeStudyQuestion?.question) &&
        /今解いている問題|今解いてる問題|現在解いている問題|現在の問題|この問題のヒント|ヒントを教えて|ヒントちょうだい|ヒントください/.test(message)

      if (isActiveStudyHintRequest) {
        await showThinking(
          '暗記モードの現在の問題を確認しています…',
          'ChatAI.jsx → 現在の学習問題'
        )

        const activeQuestionPrompt =
          'あなたはStudyAIの学習ヒント担当です。ユーザーが暗記モードで現在解いている問題についてヒントを求めています。必ず以下の現在の問題だけを対象に回答してください。' +
          '\n\n【現在の問題】\n' +
          '問題文：' + String(activeStudyQuestion.question || '').slice(0, 1800) +
          '\nカテゴリー：' + String(activeStudyQuestion.category || '未分類') +
          '\n章：' + String(activeStudyQuestion.chapter || '未設定') +
          '\n問題形式：' + String(activeStudyQuestion.type || 'written') +
          '\n選択肢：' + (Array.isArray(activeStudyQuestion.options) ? activeStudyQuestion.options.join(' / ') : '') +
          '\n正解（ヒント作成の内部参考。ユーザーに直接明かさない）：' + String(activeStudyQuestion.answer || '').slice(0, 1000) +
          '\n解説（ヒント作成の内部参考）：' + String(activeStudyQuestion.explanation || '').slice(0, 1400) +
          '\n\n【回答ルール】\n' +
          '・今の問題に直接関係するヒントだけを出す。別の問題を推測しない。\n' +
          '・最初は答えを明かさず、考える方向や注目する用語を短く示す。\n' +
          '・必要なら「ヒント1」「もう少しヒント」「最後のヒント」のように段階的に説明する。\n' +
          '・ユーザーが答えそのものを明確に求めた場合だけ、答えと理由を説明する。\n' +
          '・問題文が不足している場合は、勝手に補わずその旨を伝える。\n\n' +
          'ユーザーの依頼：' + message

        try {
          const { data: hintResult, error: hintError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                message: activeQuestionPrompt,
                conversation: [],
                allowLearning: false,
              },
            })

          if (hintError) throw hintError
          if (
            !hintResult?.success ||
            typeof hintResult.answer !== 'string' ||
            !hintResult.answer.trim()
          ) {
            throw new Error(hintResult?.error || 'AIからヒントを取得できませんでした。')
          }

          responseMessage = {
            role: 'ai',
            text: '📘 【今解いている問題のヒント】\n' + hintResult.answer.trim(),
          }
        } catch (hintError) {
          console.warn('現在の問題のAIヒント取得に失敗。ローカルAIへ切り替えます:', hintError)
          const localHint = generateResponse(activeQuestionPrompt, {
            longTermMemory,
            messages,
          })
          responseMessage = {
            role: 'ai',
            text: '📘 【今解いている問題のヒント】\n' + localHint,
          }
        }
      }


      // ===================================
      // AIが学習統計と保存済み問題を分析して作る個別確認テスト
      // ===================================
      else if (isPersonalizedTestRequest) {
        if (isAwaitingTestSubject && /キャンセル|やめる|取り消し/.test(lowerMessage)) {
          setIsAwaitingTestSubject(false)
          responseMessage = {
            role: 'ai',
            text: '確認テストの作成をキャンセルしたよ！必要になったら、いつでも「確認テストを作って」と言ってね。🌱',
          }
        } else {
          const targetSubject = detectedTestSubjects[0] || ''
          if (!targetSubject) {
            setIsAwaitingTestSubject(true)
            responseMessage = {
              role: 'ai',
              text: 'もちろん！！🤖🌱\n\n何の教科の確認テストを作る？\n例：生物、物理、数学、歴史、情報、英語 など\n\n教科を教えてくれたら、保存されている問題と学習統計をまとめて分析して、あなた専用の大問5つ程度のテストを作るよ！',
            }
          } else {
            setIsAwaitingTestSubject(false)
            await showThinking(
              targetSubject + 'の保存済み問題と学習統計をすべて照合しています…',
              'ChatAI.jsx → 学習統計分析 → Supabase Edge Function → AI'
            )

            const subjectCategories = categoriesForSubject(targetSubject, message)
            const subjectQuestions = questions.filter((question) =>
              matchesCategories(question, subjectCategories)
            )

            if (!subjectQuestions.length) {
              responseMessage = {
                role: 'ai',
                text: targetSubject + 'の保存済み問題がまだ見つからなかったよ。問題を登録してから、もう一度確認テストを作ってね！',
              }
            } else {
              const analysis = getLearningAnalysis()
              const perQuestionStats = new Map()
              studyRecords.forEach((record) => {
                const linked = getLinkedQuestion(record)
                if (!linked) return
                const key = String(linked.cloudId ?? linked.id ?? linked.question ?? '')
                if (!key) return
                const current = perQuestionStats.get(key) || {
                  subject: getQuestionCategory(linked) || '未分類',
                  attempts: 0,
                  correct: 0,
                  incorrect: 0,
                  lastAnsweredAt: null,
                }
                current.attempts += 1
                if (record.is_correct === true) current.correct += 1
                else current.incorrect += 1
                const answeredAt = record.created_at || record.answered_at || null
                if (answeredAt && (!current.lastAnsweredAt || new Date(answeredAt).getTime() > new Date(current.lastAnsweredAt).getTime())) {
                  current.lastAnsweredAt = answeredAt
                }
                perQuestionStats.set(key, current)
              })

              const questionCatalog = subjectQuestions.map((question, index) => {
                const key = String(question.cloudId ?? question.id ?? question.question ?? '')
                const stats = perQuestionStats.get(key) || { attempts: 0, correct: 0, incorrect: 0, lastAnsweredAt: null }
                return {
                  index,
                  subject: getQuestionCategory(question) || targetSubject,
                  chapter: String(question.chapter || question.unit || question.topic || '').slice(0, 80),
                  type: String(question.type || 'written').slice(0, 24),
                  difficulty: ['basic', 'standard', 'advanced'].includes(question.difficulty) ? question.difficulty : 'standard',
                  question: String(question.question || '').slice(0, 500),
                  options: Array.isArray(question.options) ? question.options.slice(0, 8).map((option) => String(option).slice(0, 100)) : [],
                  answer: String(question.answer || '').slice(0, 250),
                  explanation: String(question.explanation || '').slice(0, 350),
                  requiredKeywords: Array.isArray(question.requiredKeywords) ? question.requiredKeywords.slice(0, 8).map((item) => String(item).slice(0, 60)) : [],
                  stats: {
                    attempts: stats.attempts,
                    correct: stats.correct,
                    incorrect: stats.incorrect,
                    accuracy: stats.attempts ? Math.round(stats.correct / stats.attempts * 100) : null,
                    lastAnsweredAt: stats.lastAnsweredAt,
                  },
                }
              }).filter((item) => item.question && item.answer)

              const learnerStats = {
                totalAnswered: analysis.total,
                totalCorrect: analysis.correct,
                totalIncorrect: analysis.incorrect,
                overallAccuracy: analysis.accuracy,
                subjectStats: analysis.subjects,
                questionStats: Array.from(perQuestionStats.values()).map((item) => ({
                  subject: item.subject || '未分類',
                  attempts: item.attempts,
                  correct: item.correct,
                  incorrect: item.incorrect,
                  accuracy: item.attempts ? Math.round(item.correct / item.attempts * 100) : 0,
                })),
                weakQuestions: analysis.weakQuestions.map((item) => ({
                  subject: getQuestionCategory(item.question) || '未分類',
                  question: String(item.question?.question || '').slice(0, 180),
                  attempts: item.total,
                  correct: item.correct,
                  accuracy: item.accuracy,
                })),
                recentResults: studyRecords.slice(-40).map((record) => {
                  const linked = getLinkedQuestion(record)
                  return {
                    subject: linked ? getQuestionCategory(linked) : (record.subject || record.category || '未分類'),
                    isCorrect: record.is_correct === true,
                    answeredAt: record.created_at || record.answered_at || null,
                  }
                }),
                longTermMemory: {
                  totalAnswered: Number(longTermMemory.totalAnswered) || 0,
                  totalCorrect: Number(longTermMemory.totalCorrect) || 0,
                  subjectStats: longTermMemory.subjectStats || {},
                  recentResults: Array.isArray(longTermMemory.recentResults) ? longTermMemory.recentResults.slice(-30) : [],
                },
              }

              try {
                const { data: testResult, error: testError } = await supabase.functions.invoke(
                  'studyai-gemini-assistant',
                  {
                    body: {
                      mode: 'personalized_test',
                      message,
                      subject: targetSubject,
                      requestedCount: 5,
                      questionCatalog,
                      learnerStats,
                    },
                  }
                )
                if (testError) throw testError
                if (!testResult?.success || !Array.isArray(testResult.selected)) {
                  throw new Error(testResult?.error || 'AIが確認テストを作成できませんでした。')
                }

                // 大問（セクション）ごとに小問をまとめ、定期テストと同じ階層で表示する。
                const selectedQuestions = testResult.selected
                  .map((generatedQuestion) => {
                    const rawSourceIndex = Number(generatedQuestion?.sourceIndex)
                    if (!generatedQuestion?.question || !generatedQuestion?.answer) return null

                    // AIが返すsourceIndexが「絞り込み後の配列位置」でも
                    // 「保存済み問題の元index」でも対応できるように解決する。
                    const catalogEntry =
                      (Number.isInteger(rawSourceIndex) ? questionCatalog[rawSourceIndex] : null) ||
                      questionCatalog.find((entry) => Number(entry.index) === rawSourceIndex) ||
                      null
                    const originalIndex = Number(catalogEntry?.index)
                    const original =
                      (Number.isInteger(originalIndex) ? subjectQuestions[originalIndex] : null) ||
                      (catalogEntry ? subjectQuestions.find((item) =>
                        String(item.cloudId ?? item.id ?? item.question ?? '') ===
                        String(catalogEntry.question || '')
                      ) : null) ||
                      catalogEntry
                    if (!original) {
                      console.warn('AI確認テストの出典問題を解決できませんでした:', {
                        sourceIndex: generatedQuestion?.sourceIndex,
                        catalogLength: questionCatalog.length,
                        savedQuestionCount: subjectQuestions.length,
                      })
                      return null
                    }
                    return {
                      ...original,
                      // 保存済み問題の文章を再利用せず、AIが新規作成した問題・正答・解説で上書きする。
                      question: String(generatedQuestion.question).slice(0, 1200),
                      type: generatedQuestion.type || 'written',
                      options: Array.isArray(generatedQuestion.options) ? generatedQuestion.options : [],
                      answer: String(generatedQuestion.answer).slice(0, 800),
                      correctAnswers: Array.isArray(generatedQuestion.correctAnswers) ? generatedQuestion.correctAnswers : [],
                      explanation: String(generatedQuestion.explanation || '').slice(0, 1800),
                      requiredKeywords: Array.isArray(generatedQuestion.requiredKeywords) ? generatedQuestion.requiredKeywords : [],
                      difficulty: ['basic', 'standard', 'advanced'].includes(generatedQuestion.difficulty)
                        ? generatedQuestion.difficulty
                        : 'standard',
                      isPersonalizedTestQuestion: true,
                      questionGroupNo: Math.max(1, Number(generatedQuestion.groupNo) || 1),
                      questionSubNo: Math.max(1, Number(generatedQuestion.subNo) || 1),
                      questionGroupTitle: String(generatedQuestion.groupTitle || '').slice(0, 80),
                      personalizedSelectionReason: String(generatedQuestion.reason || '').slice(0, 220),
                      personalizedSourceIndex: Number(generatedQuestion.sourceIndex),
                    }
                  })
                  .filter(Boolean)
                  .slice(0, 20)

                if (!selectedQuestions.length) {
                  throw new Error('AIが保存済み問題から有効な問題を選べませんでした。')
                }

                lastShownQuestionsRef.current = selectedQuestions
                selectedQuestions.forEach((question) => shownQuestionIdsRef.current.add(getQuestionKey(question)))
                const groupCount = Math.max(...selectedQuestions.map((question) => question.questionGroupNo || 1))
                const reasons = [...new Map(selectedQuestions.map((question) => [
                  question.questionGroupNo,
                  `大問${question.questionGroupNo}（${question.questionGroupTitle || '総合問題'}）：${String(question.personalizedSelectionReason || '学習状況と重要度を考慮して選定').slice(0, 100)}`,
                ])).values()].join('\n')

                responseMessage = {
                  role: 'ai',
                  type: 'questions',
                  text:
                    `🤖 ${targetSubject}のあなた専用・定期テスト形式を作成したよ！！\n\n` +
                    `保存されている${subjectQuestions.length}問を出題範囲の資料として分析し、問題文・選択肢・解答を新しく作成して${groupCount}つの大問・${selectedQuestions.length}個の小問にしたよ。\n` +
                    '大問の中に「問1」「問2」のような小問が並ぶ、本番の中間・期末テストに近い新作問題だよ。元の問題文をそのまま出しているわけではないよ。\n\n' +
                    `【大問の構成】\n${reasons}\n\n` +
                    '本番のテストのつもりで、一問ずつ解いてみよう！採点結果も次の学習分析に反映されるよ！',
                  questions: selectedQuestions,
                }
                console.info('StudyAI personalized test created:', {
                  subject: targetSubject,
                  savedQuestionCount: subjectQuestions.length,
                  studyRecordCount: studyRecords.length,
                  groupCount,
                  selectedCount: selectedQuestions.length,
                  provider: testResult.generatedBy || 'AI',
                })
              } catch (testError) {
                console.error('個別確認テストの作成に失敗:', testError)
                responseMessage = {
                  role: 'ai',
                  text: 'ごめんね。学習データと保存済み問題をAIに渡したけれど、今回は確認テストを作れなかったよ。少し時間をおいて、もう一度試してね。\n\n' + (testError?.message || ''),
                }
              }
            }
          }
        }
      }

      // ===================================
      // 1. 最近の学習傾向分析
      // ===================================

      else if (isGeminiGenerationRequest) {
        await showThinking(
          'Geminiに生成を依頼しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini'
        )

        const safeConversation = messages
          .slice(-6)
          .filter((item) =>
            item?.role === 'user' || item?.role === 'ai' || item?.role === 'assistant'
          )
          .map((item) => ({
            role: item.role,
            text: String(item.text || '').slice(0, 500),
          }))
          .filter((item) =>
            item.text &&
            !/\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/.test(item.text) &&
            !/(?:password|パスワード|暗証番号)\\s*[:：=]?\\s*\\S+/i.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )

        try {
          if (isGeminiQuestionGenerationRequest) {
            const targetSubject = detectedTestSubjects[0] || getRequestedSubjects(message, [])?.[0] || '総合'
            const targetCategory = detectCategories(message)?.[0] || ''
            const requestedCount = Math.min(getRequestedQuestionCount(message, 3), 5)
            const { data: generationResult, error: generationError } =
              await supabase.functions.invoke('studyai-gemini-assistant', {
                body: {
                  mode: 'generate_questions',
                  message,
                  subject: targetSubject,
                  topic: targetCategory && targetCategory !== '__MATH_ALL__' ? targetCategory : '',
                  count: requestedCount,
                  studyContext: '',
                },
              })

            if (generationError) throw generationError
            const generatedItems = Array.isArray(generationResult?.questions)
              ? generationResult.questions
              : []
            const generatedQuestions = generatedItems
              .filter((item) =>
                typeof item?.question === 'string' &&
                item.question.trim() &&
                typeof item?.answer === 'string' &&
                item.answer.trim()
              )
              .slice(0, requestedCount)
              .map((item, index) => ({
                id: `gemini-${Date.now()}-${index}`,
                category: targetSubject,
                chapter: generationResult.topic || targetCategory || 'AI生成',
                unit: generationResult.topic || targetCategory || 'AI生成',
                type: item.type === 'multiple' && Array.isArray(item.options) && item.options.length
                  ? 'multiple'
                  : 'explain',
                question: item.question.trim(),
                options: Array.isArray(item.options) ? item.options : [],
                answer: item.answer.trim(),
                correctAnswers: Array.isArray(item.correctAnswers) ? item.correctAnswers : [],
                explanation: typeof item.explanation === 'string' ? item.explanation.trim() : '',
                requiredKeywords: Array.isArray(item.required_keywords) ? item.required_keywords : [],
                keywordAliases: item.keyword_aliases && typeof item.keyword_aliases === 'object' ? item.keyword_aliases : {},
                difficulty: ['basic', 'standard', 'advanced'].includes(item.difficulty) ? item.difficulty : 'standard',
                generatedBy: 'gemini',
              }))

            if (!generationResult?.success || generatedQuestions.length === 0) {
              throw new Error(generationResult?.error || 'Geminiから有効な問題を取得できませんでした。')
            }

            lastShownQuestionsRef.current = generatedQuestions
            generatedQuestions.forEach((question) => shownQuestionIdsRef.current.add(getQuestionKey(question)))
            responseMessage = {
              role: 'ai',
              type: 'questions',
              text: `✨ Geminiが${targetSubject}の新しい問題を${generatedQuestions.length}問生成したよ！`,
              questions: generatedQuestions,
            }
            console.info('✨ Geminiが新規問題を生成:', {
              subject: targetSubject,
              count: generatedQuestions.length,
            })
          } else {
            const { data: generationResult, error: generationError } =
              await supabase.functions.invoke('studyai-gemini-assistant', {
                body: {
                  message,
                  conversation: safeConversation,
                  allowLearning: false,
                },
              })

            if (generationError) throw generationError
            if (
              !generationResult?.success ||
              typeof generationResult.answer !== 'string' ||
              !generationResult.answer.trim()
            ) {
              throw new Error(
                generationResult?.error || 'Geminiから生成結果を取得できませんでした。'
              )
            }

            responseMessage = {
              role: 'ai',
              text: generationResult.answer.trim(),
            }
          }
          usedGeminiForUnknownPhrase = true

          console.info('✨ 明示的なAI生成指示をGeminiで処理:', {
            messageLength: message.length,
            conversationCount: safeConversation.length,
            cached: false,
          })
        } catch (generationError) {
          console.error('明示的なGemini生成リクエストに失敗:', generationError)
          responseMessage = {
            role: 'ai',
            text: 'Geminiに生成を依頼したけれど、今回は結果を取得できなかったよ。少し時間をおいて、もう一度「AIに生成して」と送ってね。ローカルの問題検索結果で代用せず、Geminiの応答を待つようにしているよ。',
          }
        }
      } else if (imageToSend) {
        await showThinking('添付資料をGeminiに送信しています…', 'StudyAI → AIエンジン')
        const attachmentBody = imageToSend.kind === 'image'
          ? { image: { mimeType: imageToSend.mimeType, data: imageToSend.base64 } }
          : imageToSend.kind === 'pdf'
            ? { files: [{ name: imageToSend.name, mimeType: imageToSend.mimeType, data: imageToSend.base64 }] }
            : { sourceText: '【' + imageToSend.name + '】\n' + imageToSend.text }
        const { data: imageResult, error: imageError } = await supabase.functions.invoke('studyai-gemini-assistant', {
          body: {
            message: message || (imageToSend.kind === 'image'
              ? '添付した写真の内容を読み取り、学習に役立つように説明してください。'
              : '添付したファイルの内容を読み取り、学習に役立つように説明してください。'),
            ...attachmentBody,
          },
        })
        if (imageError) throw imageError
        if (!imageResult?.success || typeof imageResult.answer !== 'string') throw new Error(imageResult?.error || '添付資料を読み取れませんでした。')
        responseMessage = { role: 'ai', text: imageResult.answer.trim() }
      } else if (isAppUsageRequest) {
        await showThinking(
          'StudyAIの操作ガイドを確認しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini / Groq'
        )
        const safeUsageConversation = messages
          .slice(-6)
          .filter((item) =>
            typeof item?.text === 'string' &&
            !/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )
          .map((item) => ({
            role: item.role === 'ai' ? 'ai' : 'user',
            text: item.text.slice(0, 700),
          }))

        try {
          const { data: usageResult, error: usageError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                message,
                conversation: safeUsageConversation,
                allowLearning: false,
              },
            })

          if (usageError) throw usageError
          if (
            !usageResult?.success ||
            typeof usageResult.answer !== 'string' ||
            !usageResult.answer.trim()
          ) {
            throw new Error(usageResult?.error || '操作ガイドを取得できませんでした。')
          }

          responseMessage = {
            role: 'ai',
            text: usageResult.answer.trim(),
          }
          console.info('StudyAI操作ガイドを共通AI経路で取得:', {
            provider: usageResult.generatedBy || 'gemini_or_groq',
          })
        } catch (usageError) {
          console.warn('StudyAI操作ガイドの取得に失敗:', usageError)
          responseMessage = {
            role: 'ai',
            text: 'ごめんね。今は操作ガイドに接続できなかったよ。少し時間をおいて、もう一度「このアプリの使い方」と聞いてね。',
          }
        }
      } else if (isRecentTrendRequest) {
        await showThinking(
          '学習履歴と出題傾向を分析しています…',
          'ChatAI.jsx'
        )
        responseMessage = {
          role: 'ai',
          text: createRecentLearningTrendResponse(),
        }
      }

      // ===================================
      // 2. ユーザーが直接入力した計算問題をGeminiで解く
      //    直前のAI出題カードを解説対象として誤選択しない。
      // ===================================

      else if (isDirectProblemSolveRequest) {
        await showThinking(
          'AIエンジンが解析しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini'
        )

        const safeConversation = messages
          .slice(-6)
          .filter((item) =>
            item?.type !== 'questions' &&
            (item?.role === 'user' || item?.role === 'ai' || item?.role === 'assistant')
          )
          .map((item) => ({
            role: item.role,
            text: String(item.text || '').slice(0, 500),
          }))
          .filter((item) =>
            item.text &&
            !/\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/.test(item.text) &&
            !/(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+/i.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )

        try {
          const { data: solveResult, error: solveError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                message,
                conversation: safeConversation,
                allowLearning: false,
              },
            })

          if (solveError) throw solveError
          if (
            !solveResult?.success ||
            typeof solveResult.answer !== 'string' ||
            !solveResult.answer.trim()
          ) {
            throw new Error(
              solveResult?.error || 'Geminiから解答を取得できませんでした。'
            )
          }

          responseMessage = {
            role: 'ai',
            text: solveResult.answer.trim(),
          }

          console.info('🌱 具体的な計算問題をGeminiで解答:', {
            messageLength: message.length,
            conversationCount: safeConversation.length,
            cached: solveResult.cached === true,
          })
        } catch (solveError) {
          console.error('計算問題のGemini解答に失敗:', solveError)

          let providerFailure = null
          try {
            const errorResponse = solveError?.context
            if (errorResponse && typeof errorResponse.clone === 'function') {
              providerFailure = await errorResponse.clone().json()
            }
          } catch {
            providerFailure = null
          }

          const providerStatus = Number(providerFailure?.providerStatus || 0)
          const responseStatus = Number(solveError?.context?.status || 0)
          const errorCode = String(providerFailure?.code || '')
          const failureCode = String(providerFailure?.failureCode || '')

          let failureText =
            '問題文は受け取れたけれど、Gemini APIから解答を取得できなかったよ。少し時間をおいて、もう一度試してね。'

          if (
            errorCode === 'STUDYAI_QUOTA_LIMIT' ||
            providerStatus === 429 ||
            responseStatus === 429
          ) {
            failureText =
              'StudyAIまたはGeminiの利用上限に達しているよ。利用枠が回復してから、もう一度試してね。'
          } else if (errorCode === 'STUDYAI_USAGE_MANAGER_UNAVAILABLE') {
            failureText =
              'StudyAIのAPI使用量管理に接続できなかったよ。安全のためGeminiへの送信を停止したので、少し時間をおいて再試行してね。'
          } else if (
            errorCode === 'GEMINI_UPSTREAM_UNAVAILABLE' ||
            providerStatus === 503 ||
            [502, 503, 504].includes(responseStatus)
          ) {
            failureText = failureCode === 'TIMEOUT'
              ? 'Geminiの応答に時間がかかり、複数モデルへの切り替え後も時間内に回答を取得できなかったよ。少し待ってから再試行してね。'
              : 'Geminiの複数モデルへの接続を試したけれど、今回は応答を取得できなかったよ。Google側の一時的な混雑・障害の可能性があるよ。少し待ってから再試行してね。'
          }

          responseMessage = {
            role: 'ai',
            text: failureText,
          }
        }
      }

      // ===================================
      // 3. 問題の解説（登録済み・直近の学習問題）
      // ===================================

      else if (
        isLatestAnsweredRequest ||
        (
          isExplanationRequest &&
          isCurrentQuestionRequest
        )
      ) {
        await showThinking(
          '直近の問題と解説データを確認しています…',
          'ChatAI.jsx'
        )
        const targetQuestion =
          isLatestAnsweredRequest
            ? latestAnsweredQuestion
            : lastShownQuestionsRef.current[0]
              ? {
                  question:
                    lastShownQuestionsRef.current[0],
                }
              : null

        responseMessage = {
          role: 'ai',
          text: createQuestionExplanation(
            targetQuestion
          ),
        }
      }

      // ===================================
      // 3. 問題を出題
      // ===================================

      else if (
        intent === 'question' ||
        questionCommand ||
        isWeaknessReview
      ) {
        await showThinking(
          '条件に合う問題と関連データを検索しています…',
          'ChatAI.jsx → knowledgeBase.js'
        )
        const parsedSubjects =
          Array.isArray(parsedRequest.subjects)
            ? parsedRequest.subjects
            : []

        const requestedSubjects =
          isTextOnlyHeatRequest
            ? ['物理']
            : getRequestedSubjects(
                message,
                parsedSubjects
              )

        const requestedCount = Math.min(
          50,
          Math.max(
            1,
            getRequestedQuestionCount(
              message,
              Number(parsedRequest.questionCount) || 3
            )
          )
        )

        const excludedCategories =
          detectExcludedCategories(message)

        const isPerSubjectRequest =
          requestedSubjects.length > 1 &&
          (
            Boolean(parsedRequest.countPerSubject) ||
            lowerMessage.includes('ずつ')
          )

        let foundQuestions = []
        let weaknessReviewSubjects = []

        if (isTextOnlyHeatRequest) {
          const heatQuestions = questions.filter((question) =>
            question?.category === '物理' &&
            question?.chapter === '熱' &&
            question?.type === 'explain'
          )

          const unseenHeatQuestions = heatQuestions.filter((question) =>
            !shownQuestionIdsRef.current.has(getQuestionKey(question))
          )

          foundQuestions = shuffleQuestions(
            unseenHeatQuestions.length > 0
              ? unseenHeatQuestions
              : heatQuestions
          ).slice(0, requestedCount)

          console.log('📝 物理・熱の文字回答モード:', {
            registeredHeatQuestions: heatQuestions.length,
            selectedQuestions: foundQuestions.length,
          })

        } else if (isWeaknessReview) {
          const {
            weakSubjects,
            analysis,
          } = getWeaknessPriorities()

          weaknessReviewSubjects =
            weakSubjects.slice(0, 2)

          if (analysis.total === 0) {
            responseMessage = {
              role: 'ai',
              text:
                '苦手分野を分析するための学習記録がまだないよ！🌱\n\n' +
                'まずは問題を解いてみよう！学習記録が増えると、自動で苦手な教科を見つけられるようになるよ！',
            }

          } else if (
            weaknessReviewSubjects.length === 0
          ) {
            responseMessage = {
              role: 'ai',
              text:
                '今の学習記録では、正答率が低い教科は見つからなかったよ！🎉\n\n' +
                '今の調子で学習を続けていこう！\n' +
                'もっと難しい問題に挑戦するのもおすすめだよ！',
            }

          } else {
            const reviewCategories = [
              ...new Set(
                weaknessReviewSubjects.flatMap(
                  (item) =>
                    categoriesForSubject(
                      item.subject,
                      message
                    )
                )
              ),
            ]

            console.log(
              '🎯 苦手分野の復習出題:',
              weaknessReviewSubjects
            )

            foundQuestions = findRelevantQuestions(
              '',
              requestedCount,
              reviewCategories
            )
          }

        } else if (isPerSubjectRequest) {
          console.log(
            '📚 教科別出題モード:',
            requestedSubjects,
            '各教科の出題数:',
            requestedCount
          )

          const questionsBySubject = []
          const usedQuestionKeys = new Set()

          for (const subject of requestedSubjects) {
            const categories =
              categoriesForSubject(
                subject,
                message
              )

            console.log(
              `🔍 ${subject}の検索カテゴリー:`,
              categories
            )

            const subjectQuestions =
              findRelevantQuestions(
                message,
                requestedCount,
                categories
              )

            const uniqueSubjectQuestions =
              subjectQuestions.filter((question) => {
                const key = getQuestionKey(question)

                if (usedQuestionKeys.has(key)) {
                  return false
                }

                usedQuestionKeys.add(key)
                return true
              })

            questionsBySubject.push(
              ...uniqueSubjectQuestions
            )

            console.log(
              `✅ ${subject}: ${uniqueSubjectQuestions.length}問取得`
            )
          }

          foundQuestions = questionsBySubject

        } else {
          const categories = detectCategories(message)

          foundQuestions = findRelevantQuestions(
            message,
            requestedCount,
            categories
          )
        }

        // Geminiによる新規問題生成は、ユーザーが「生成して」と明示した場合だけ実行。
        // 科目は今回のメッセージから決定し、過去の会話に出た物理などを誤って引き継がない。
        if (
          foundQuestions.length === 0 &&
          !isWeaknessReview &&
          isGeminiQuestionGenerationRequest
        ) {
          const targetSubject = requestedSubjects[0] || ''
          const targetCategory = detectCategories(message)?.[0] || ''
          if (targetSubject) {
            await showThinking(
              `保存済み問題がないため、Geminiに${targetSubject}の問題を生成してもらっています…`,
              'ChatAI.jsx → Supabase Edge Function → Gemini'
            )

            try {
              const { data: generatedResult, error: generatedError } =
                await supabase.functions.invoke('studyai-gemini-assistant', {
                  body: {
                    mode: 'generate_questions',
                    message,
                    subject: targetSubject,
                    topic: targetCategory && targetCategory !== '__MATH_ALL__' ? targetCategory : '',
                    count: Math.min(requestedCount, 5),
                    studyContext: '',
                  },
                })

              if (generatedError) throw generatedError

              const generatedItems = Array.isArray(generatedResult?.questions)
                ? generatedResult.questions
                : []

              foundQuestions = generatedItems
                .filter((item) =>
                  typeof item?.question === 'string' &&
                  item.question.trim() &&
                  typeof item?.answer === 'string' &&
                  item.answer.trim()
                )
                .slice(0, requestedCount)
                .map((item, index) => ({
                  id: `gemini-${Date.now()}-${index}`,
                  category: targetSubject,
                  chapter: generatedResult.topic || targetCategory || 'AI生成',
                  unit: generatedResult.topic || targetCategory || 'AI生成',
                  type: item.type === 'multiple' && Array.isArray(item.options) && item.options.length
                    ? 'multiple'
                    : 'explain',
                  question: item.question.trim(),
                  options: Array.isArray(item.options) ? item.options : [],
                  answer: item.answer.trim(),
                  correctAnswers: Array.isArray(item.correctAnswers) ? item.correctAnswers : [],
                  explanation: typeof item.explanation === 'string' ? item.explanation.trim() : '',
                  requiredKeywords: Array.isArray(item.required_keywords) ? item.required_keywords : [],
                  keywordAliases: item.keyword_aliases && typeof item.keyword_aliases === 'object' ? item.keyword_aliases : {},
                  difficulty: ['basic', 'standard', 'advanced'].includes(item.difficulty) ? item.difficulty : 'standard',
                  generatedBy: 'gemini',
                }))

              if (foundQuestions.length > 0) {
                console.info('🌱 明示的な生成指示によりGeminiが問題を生成:', {
                  subject: targetSubject,
                  topic: generatedResult.topic || targetCategory || null,
                  count: foundQuestions.length,
                })
              }
            } catch (generationError) {
              console.error('Geminiの問題生成に失敗:', generationError)
            }
          }
        }

        if (foundQuestions.length > 0) {
          lastShownQuestionsRef.current =
            foundQuestions

          foundQuestions.forEach((question) => {
            shownQuestionIdsRef.current.add(
              getQuestionKey(question)
            )
          })

          let resultText

          if (isTextOnlyHeatRequest) {
            resultText =
              '数値計算なしの、物理「熱」の記述問題を選んだよ！🌡️\n' +
              '公式に数値を当てはめる問題ではなく、熱の仕組みや理由を文章で説明する問題だよ。\n\n' +
              '答えは自分の言葉で文章にして入力してね！'
          } else if (foundQuestions.some((question) => question.generatedBy === 'gemini')) {
            resultText =
              `保存済みの問題が見つからなかったので、Geminiが${foundQuestions[0]?.category || '指定教科'}「${foundQuestions[0]?.chapter || '学習中の単元'}」の問題を新しく作成したよ！🤖🌱\n` +
              `今回は${foundQuestions.length}問だよ。答えは文章で入力してね！`
          } else if (isWeaknessReview) {
            resultText =
              `🎯 苦手分野から復習問題を選んだよ！🌱\n\n` +
              `【今回の復習対象】\n` +
              weaknessReviewSubjects
                .map(
                  (item) =>
                    `・${item.subject}：正答率${item.accuracy}%`
                )
                .join('\n') +
              `\n\n` +
              `今回は${foundQuestions.length}問だよ！\n` +
              '一問ずつじっくり解いてみよう！'
          } else if (isPerSubjectRequest) {
            resultText = (
              `登録されている問題から${foundQuestions.length}問選んだよ！🌱\n` +
              requestedSubjects
                .map((subject) => {
                  const categories =
                    categoriesForSubject(
                      subject,
                      message
                    )

                  const count =
                    foundQuestions.filter((question) =>
                      matchesCategories(
                        question,
                        categories,
                        excludedCategories
                      )
                    ).length

                  return `・${subject}：${count}問`
                })
                .join('\n') +
              '\n\n答えを入力して回答してみてね！'
            )
          } else {
            resultText =
              `登録されている問題から${foundQuestions.length}問選んだよ！🌱\n` +
              '答えを入力して回答してみてね！'
          }

          responseMessage = {
            role: 'ai',
            type: 'questions',
            text: resultText,
            questions: foundQuestions,
          }

        } else if (!responseMessage) {
          responseMessage = {
            role: 'ai',
            text: isWeaknessReview
              ? (
                  '苦手な教科は見つかったけれど、その教科の登録問題がまだ見つからなかったよ。🌱\n\n' +
                  '問題を登録してから、もう一度復習問題を出してみてね！'
                )
              : (
                  'ごめんね！条件に合う問題が見つからなかったよ。\n\n' +
                  '次の点を確認してみてね！\n' +
                  '・指定した教科の問題が登録されているか\n' +
                  '・問題のカテゴリーが正しく設定されているか\n' +
                  '・除外条件によって候補がなくなっていないか'
                ),
          }
        }
      }

      // ===================================
      // 4. 苦手分野分析
      // ===================================

      else if (
        intent === 'weakness' ||
        lowerMessage.includes('苦手') ||
        lowerMessage.includes('弱点')
      ) {
        await showThinking(
          '学習記録から苦手分野を分析しています…',
          'ChatAI.jsx'
        )
        responseMessage = {
          role: 'ai',
          text: createWeaknessResponse(message),
        }
      }

      // ===================================
      // 5. 学習状況・登録問題分析
      // ===================================

      else if (
        intent === 'analysis' ||
        lowerMessage.includes('正答率') ||
        lowerMessage.includes('成績')
      ) {
        await showThinking(
          '学習データと登録問題を集計しています…',
          lowerMessage.includes('教科別') || lowerMessage.includes('学習結果')
            ? 'ChatAI.jsx → aiEngine.js'
            : 'ChatAI.jsx → studyIntelligence.js'
        )
        if (
          lowerMessage.includes('教科別') ||
          lowerMessage.includes('学習結果')
        ) {
          responseMessage = {
            role: 'ai',
            text: await createReasonedResponse(message),
          }

        } else {
          const knowledgeAnalysis =
            analyzeKnowledge(knowledgeBase)

          const subjectText = Object.entries(
            knowledgeAnalysis.subjects || {}
          )
            .map(
              ([subject, count]) =>
                `・${subject}：${count}問`
            )
            .join('\n')

          const intelligenceReport = createStudyIntelligenceReport({
            memory: longTermMemory,
            records: studyRecords.map((record) => {
              const linkedQuestion = getLinkedQuestion(record)
              return {
                ...record,
                question: linkedQuestion?.question || record.question || record.question_text || '',
                subject: linkedQuestion
                  ? getQuestionCategory(linkedQuestion)
                  : (record.subject || record.category || '未分類'),
                questionData: linkedQuestion || null,
                difficulty: linkedQuestion?.difficulty || record.difficulty || '未設定',
                type: linkedQuestion?.type || record.type || '未設定',
              }
            }),
            questions,
          })

          responseMessage = {
            role: 'ai',
            text:
              intelligenceReport.text +
              `\n\n【教科別の登録数】\n` +
              `${subjectText || 'まだ問題が登録されていないよ'}\n\n` +
              `━━━━━━━━━━━━━━\n\n` +
              createLearningResponse(message),
          }
        }
      }

      // ===================================
      // 6. 登録問題・一般的な説明リクエスト
      // ===================================

      else if (
        isExplanationRequest ||
        intent === 'explain'
      ) {
        const explanationFile = isRegisteredKnowledgeRequest(message)
          ? 'ChatAI.jsx → knowledgeBase.js / studyIntelligence.js'
          : isGenericExplanationRequest(message)
            ? 'ChatAI.jsx'
            : 'ChatAI.jsx → aiEngine.js'
        await showThinking(
          '質問に関連する知識を確認しています…',
          explanationFile
        )
        if (isRegisteredKnowledgeRequest(message)) {
          // 登録問題について明示的に聞かれた場合だけ検索する。
          responseMessage = {
            role: 'ai',
            text: createKnowledgeResponse(message),
          }

        } else if (
          isGenericExplanationRequest(message)
        ) {
          // 説明対象が指定されていない場合は確認する。
          responseMessage = {
            role: 'ai',
            text:
              'もちろん！🌱 わかりやすく説明するよ！\n\n' +
              '何について説明してほしい？\n' +
              '教科・単元・知りたい内容などを送ってね！\n\n' +
              '例えば、\n' +
              '・二次関数のグラフについて\n' +
              '・英語の現在完了形について\n' +
              '・細胞分裂の仕組みについて\n\n' +
              'という感じで送ってくれれば大丈夫だよ！',
          }

        } else {
          // 説明したい内容が指定されている場合は、
          // 登録問題を勝手に検索せず、通常の説明処理へ渡す。
          responseMessage = {
            role: 'ai',
            text: await createReasonedResponse(message),
          }
        }
      }

      // ===================================
      // 7. 通常の質問
      // ===================================

      else {
        await showThinking(
          '回答を組み立てています…',
          'ChatAI.jsx → aiEngine.js'
        )
        responseMessage = {
          role: 'ai',
          text: await createReasonedResponse(message),
        }
      }

      // ===================================
      // Gemini：未知フレーズの回答と知識化
      // ===================================

      const isGenericFallback =
        responseMessage?.role === 'ai' &&
        typeof responseMessage.text === 'string' &&
        (
          responseMessage.text.includes(
            '質問の内容に合わせて、できるだけわかりやすく答えるよ！'
          ) ||
          responseMessage.text.includes(
            '説明したい単元や用語をもう少し具体的に教えてね。'
          )
        )

      const isContextlessExplanation = isGenericExplanationRequest(message)

      if (isGenericFallback || isContextlessExplanation) {
        usedGeminiForUnknownPhrase = isGenericFallback

        await showThinking(
          '質問の意図と会話の流れを確認しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini'
        )

        try {
          // 必要最小限の直近会話だけを渡し、トークン消費を抑える。
          // 個人情報らしい行は送信前に除外する。
          const safeConversation = messages
            .slice(-4)
            .filter((item) =>
              item?.role === 'user' ||
              item?.role === 'ai' ||
              item?.role === 'assistant'
            )
            .map((item) => ({
              role: item.role,
              text: String(item.text || '').slice(0, 400),
            }))
            .filter((item) =>
              item.text &&
              !/\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/.test(item.text) &&
              !/(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+/i.test(item.text) &&
              !/\b\d{10,}\b/.test(item.text)
            )

          const { data: geminiResult, error: geminiError } =
            await supabase.functions.invoke(
              'studyai-gemini-assistant',
              {
                body: {
                  message,
                  conversation: safeConversation,
                  allowLearning: !isContextlessExplanation,
                },
              }
            )

          if (geminiError) throw geminiError

          if (
            geminiResult?.success &&
            typeof geminiResult.answer === 'string' &&
            geminiResult.answer.trim()
          ) {
            responseMessage = {
              ...responseMessage,
              role: 'ai',
              text: geminiResult.answer.trim(),
            }

            console.info('🌱 Gemini回答を取得:', {
              cached: geminiResult.cached === true,
              learned: geminiResult.learned === true,
              confidence: geminiResult.confidence || null,
            })
          } else {
            throw new Error(
              geminiResult?.error || 'Geminiから回答を取得できませんでした。'
            )
          }
        } catch (geminiError) {
          console.warn('Gemini補助を利用できませんでした:', geminiError)

          responseMessage = {
            ...responseMessage,
            role: 'ai',
            text: isContextlessExplanation
              ? 'どの内容を詳しく知りたい？直前の話の続きなら、そのまま説明するよ。'
              : 'ごめんね。今は回答を取得できなかったみたい。少し時間をおいて、もう一度試してみてね。',
          }
        }
      }

      // ===================================
      // 未対応フレーズをログイン中のアカウントへ報告
      // ===================================

      // AIが一般的な確認文しか返せなかった場合を、
      // 現時点での「未対応フレーズ」として扱う。
      const isUnknownPhrase =
        usedGeminiForUnknownPhrase ||
        (
          responseMessage?.role === 'ai' &&
          typeof responseMessage.text === 'string' &&
          (
          responseMessage.text.includes(
            '質問の内容に合わせて、できるだけわかりやすく答えるよ！'
          ) ||
          responseMessage.text.includes(
            '説明したい単元や用語をもう少し具体的に教えてね。'
          )
          )
        )

      const improvementCandidates = detectImprovementOpportunities({
        query: message,
        answer: responseMessage?.text,
        verification: latestReasoningDiagnostics?.verification,
        keyTerms: latestReasoningDiagnostics?.keyTerms,
        isExplanationRequest,
        isUnknownPhrase,
      })

      if (improvementCandidates.length > 0) {
        try {
          const observations = improvementCandidates.map((candidate) => ({
            user_id: userId,
            signal_type: candidate.signalType,
            priority: candidate.priority,
            title: candidate.title,
            summary: candidate.summary,
            metrics: candidate.metrics,
          }))

          const { error: observationError } = await supabase
            .from('ai_improvement_observations')
            .insert(observations)

          if (observationError) throw observationError

          console.info('🌱 Step 4：改善候補を検出・保存したよ！', {
            count: observations.length,
            signals: improvementCandidates.map((item) => item.signalType),
          })
        } catch (observationError) {
          // 診断保存の失敗で、通常の回答や会話保存を止めない。
          console.warn('改善候補の保存をスキップ:', observationError)
        }
      }

      if (isUnknownPhrase) {
        try {
          const {
            data: { user: authenticatedUser },
            error: authError,
          } = await supabase.auth.getUser()

          // ログイン中の本人のセッションを確認してから報告する。
          if (
            !authError &&
            authenticatedUser?.id &&
            authenticatedUser.id === userId
          ) {
            const { data: reportResult, error: reportError } =
              await supabase.functions.invoke(
                'report-unknown-phrase',
                {
                  body: {
                    phrase: message,
                  },
                }
              )

            if (reportError) throw reportError
            if (!reportResult?.success) {
              throw new Error(
                reportResult?.error ||
                  'AI報告の保存に失敗しました。'
              )
            }

            console.info('✅ 未対応フレーズをAI報告に保存したよ。', {
              reportId: reportResult.reportId,
            })
          } else {
            console.warn(
              '未対応フレーズは、ログイン状態を確認できなかったため報告しなかったよ。'
            )
          }
        } catch (reportError) {
          // 報告処理に失敗しても、通常のチャットは続行する。
          console.error(
            'AI報告の保存に失敗:',
            reportError
          )
        }
      }

      // ===================================
      // 自律知能：会話から個人用知識を自動整理
      // ===================================
      // 生の会話履歴を他ユーザーへ共有せず、本人の個人知識だけを更新する。
      void runAutonomousIntelligenceCycle({
        userMessage: message,
        assistantMessage: responseMessage?.text || '',
      }).then((learningResult) => {
        if (learningResult?.savedKnowledge || learningResult?.explicitLearning?.savedCount > 0) {
          console.info('🌱 自律知能：会話から学習メモを更新しました。', {
            savedKnowledge: learningResult.savedKnowledge,
            explicitSavedCount: learningResult.explicitLearning?.savedCount || 0,
          })
        }
        if (learningResult?.errors?.length) {
          console.warn('自律学習の一部をスキップしました。', learningResult.errors)
        }
      }).catch((learningError) => {
        console.warn('自律学習をスキップしました。チャット回答は維持します。', learningError)
      })

      // すぐに回答できた場合だけ、思考表示を最低700ms保つ。
      const minimumThinkingMs = 700
      const remainingThinkingMs = minimumThinkingMs - (Date.now() - thinkingStartedAt)
      if (remainingThinkingMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, remainingThinkingMs))
      }
      await showThinking('回答を仕上げています…', 'ChatAI.jsx')

      // ===================================
      // 31. Supabaseに会話を保存
      // ===================================

      const assistantMetadata = {
        session_id: currentSessionId,
        ...(responseMessage.type === 'questions'
          ? {
              type: 'questions',
              questions: responseMessage.questions,
            }
          : {}),
      }

      const {
        data: savedMessages,
        error: saveError,
      } = await supabase
        .from('chat_messages')
        .insert([
          {
            user_id: userId,
            role: 'user',
            content: userMessage.text,
            metadata: { session_id: currentSessionId },
          },
          {
            user_id: userId,
            role: 'assistant',
            content: responseMessage.text,
            metadata: assistantMetadata,
          },
        ])
        .select('id, role, metadata')

      if (saveError) throw saveError

      setMessages((prev) => [
        ...prev,
        userMessage,
        responseMessage,
      ])

      setInput('')

    } catch (error) {
      console.error(
        'メッセージ送信に失敗:',
        error
      )

      alert(
        'メッセージを送信できませんでした。\n' +
        error.message
      )
    } finally {
      setIsSending(false)
      setThinkingStatus('')
      setThinkingFile('')
    }
  }

  // ===================================
  // 32. 自動スクロール
  // ===================================

  useEffect(() => {
    // 外側のページまで scrollIntoView で動かさず、
    // チャット履歴コンテナの中だけを最下部へ移動する。
    const container = chatMessagesRef.current
    if (!container) return
    container.scrollTo({
      top: container.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages, isSending, thinkingStatus, thinkingFile])

  // iOS PWA: キーボード中もAIチャットの入力欄と会話末尾を可視領域に固定する。
  useEffect(() => {
    const chatPage = chatPageRef.current
    const portal = chatPage?.parentElement

    // AIチャットPortal以外には一切適用しない。
    if (!portal?.classList.contains('chat-ai-portal')) return

    const visualViewport = window.visualViewport
    let animationFrame = 0

    const updateVisibleViewport = (pinMessagesToBottom = false) => {
      if (animationFrame) {
        window.cancelAnimationFrame(animationFrame)
      }

      animationFrame = window.requestAnimationFrame(() => {
        animationFrame = 0

        const viewport = window.visualViewport
        const top = viewport ? Math.max(0, viewport.offsetTop || 0) : 0
        const height = viewport?.height || window.innerHeight
        if (!Number.isFinite(height) || height <= 0) return

        const layoutHeight = window.innerHeight || document.documentElement.clientHeight
        const bottomGap = Math.max(0, layoutHeight - (top + height))

        portal.style.setProperty('--studyai-chat-viewport-top', `${top}px`)
        portal.style.setProperty('--studyai-chat-viewport-height', `${height}px`)
        portal.style.setProperty('--studyai-chat-viewport-bottom-gap', `${bottomGap}px`)

        // キーボード開閉で会話欄の高さが変わった時だけ、末尾を再表示する。
        // 通常のVisualViewportスクロールではユーザーの閲覧位置を奪わない。
        if (pinMessagesToBottom) {
          const messages = chatMessagesRef.current
          if (messages) messages.scrollTop = messages.scrollHeight
        }
      })
    }

    const handleViewportResize = () => updateVisibleViewport(true)
    const handleViewportScroll = () => updateVisibleViewport(false)

    // 初期配置も同期し、表示直後から同じ計算式を使う。
    updateVisibleViewport(true)

    visualViewport?.addEventListener('resize', handleViewportResize)
    visualViewport?.addEventListener('scroll', handleViewportScroll)
    window.addEventListener('resize', handleViewportResize)
    window.addEventListener('orientationchange', handleViewportResize)

    return () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame)

      visualViewport?.removeEventListener('resize', handleViewportResize)
      visualViewport?.removeEventListener('scroll', handleViewportScroll)
      window.removeEventListener('resize', handleViewportResize)
      window.removeEventListener('orientationchange', handleViewportResize)

      portal.style.removeProperty('--studyai-chat-viewport-top')
      portal.style.removeProperty('--studyai-chat-viewport-height')
      portal.style.removeProperty('--studyai-chat-viewport-bottom-gap')
    }
  }, []);useState, useRef, useEffect, useMemo } from 'react'
import { supabase } from './supabase'
import {
  generateResponse,
  analyzeIntent,
  parseJapaneseRequest,
  isWrittenAnswerCorrect,
} from './ai/aiEngine'
import {
  createKnowledgeBase,
  searchKnowledgeDetailed,
  analyzeKnowledge,
} from './ai/knowledgeBase'
import {
  runAutonomousIntelligenceCycle,
  scheduleAutonomousHistoryLearning,
} from './ai/autonomousIntelligence'
import {
  searchPersonalKnowledge,
} from './ai/autonomousLearning'
import {
  createStudyIntelligenceReport,
  analyzeLearningProfile,
  rankAdaptiveQuestions,
  buildEvidencePlan,
} from './ai/studyIntelligence'
import './ChatAI.css'
import MathText from './components/MathText'
import { gradeExplanationAnswer } from './ai/explanationGrader'
import {
  buildReasoningPlan,
  rankReasoningEvidence,
  attachReasoningEvidence,
  verifyReasonedAnswer,
} from './ai/reasoningEngine'
import { playSuccessSound } from './ai/successSound'
import { detectImprovementOpportunities } from './ai/selfImprovement'
import { applyActiveStudyAISkill, refreshActiveStudyAISkills } from './ai/skillRuntime'


function ChatRobotIcon() {
  return (
    <svg className="chat-robot-icon" viewBox="0 0 64 64" role="img" aria-label="StudyAIロボット">
      <defs>
        <linearGradient id="chatRobotShell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9d9d2" />
        </linearGradient>
        <linearGradient id="chatRobotGreen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8cf6bb" />
          <stop offset="1" stopColor="#079653" />
        </linearGradient>
      </defs>
      <path d="M17 23 31 14l18 9-16 8z" fill="#173f32" stroke="#58d995" strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="m31 14 18 9-5 3-18-9z" fill="#315e4b"/>
      <path d="M30 17 43 9l12 6-13 8z" fill="#12382d" stroke="#6be5a2" strokeWidth="1.5"/>
      <path d="m43 9 12 6-3 2-12-6z" fill="#6be5a2"/>
      <path d="M49 16v10" stroke="#42c982" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M17 29c0-7 6-12 15-12h3c9 0 15 5 15 12v13c0 8-6 13-15 13h-3c-9 0-15-5-15-13z" fill="url(#chatRobotShell)" stroke="#7aab94" strokeWidth="1.6"/>
      <path d="M22 32c0-5 4-8 10-8h4c6 0 10 3 10 8v8c0 5-4 8-10 8h-4c-6 0-10-3-10-8z" fill="#102f2b" stroke="#4fdc9a" strokeWidth="1.5"/>
      <path d="M28 36q3-4 6 0M38 36q3-4 6 0" fill="none" stroke="#8effc3" strokeWidth="2.6" strokeLinecap="round"/>
      <path d="M12 32c0-5 2-8 6-8M52 24c4 0 6 3 6 8" fill="none" stroke="url(#chatRobotGreen)" strokeWidth="3.5" strokeLinecap="round"/>
      <circle cx="13" cy="34" r="3.5" fill="#e8fff2" stroke="#18a967" strokeWidth="2"/>
      <circle cx="55" cy="34" r="3.5" fill="#e8fff2" stroke="#18a967" strokeWidth="2"/>
      <path d="M23 53 18 59h28l-5-6" fill="#e7f5ed" stroke="#72a88b" strokeWidth="1.3" strokeLinejoin="round"/>
      <path d="M21 55 32 50l11 5-11 7z" fill="#075f3b" stroke="#63e5a0" strokeWidth="1.4" strokeLinejoin="round"/>
      <path d="m32 50 11 5-11 7z" fill="#16a765"/>
      <path d="m8 14 1.4 3.6L13 19l-3.6 1.4L8 24l-1.4-3.6L3 19l3.6-1.4zM55 43l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#4bdc98"/>
    </svg>
  )
}

async function prepareChatAttachment(file) {
  if (!file) throw new Error('ファイルを選択してください。')
  const name = String(file.name || 'attachment').slice(0, 100)
  const lowerName = name.toLowerCase()

  if (file.type?.startsWith('image/')) {
    if (file.size > 12 * 1024 * 1024) throw new Error('画像は12MB以下のものを選択してください。')
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) { bitmap.close?.(); throw new Error('画像を処理できませんでした。') }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close?.()
    const dataUrl = canvas.toDataURL('image/jpeg', 0.55)
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
    if (base64.length > 850000) throw new Error('画像を十分に圧縮できませんでした。別の画像を選んでください。')
    return { kind: 'image', dataUrl, base64, mimeType: 'image/jpeg', name }
  }

  if (file.type === 'application/pdf' || lowerName.endsWith('.pdf')) {
    if (file.size > 5 * 1024 * 1024) throw new Error('PDFは5MB以下のファイルを選択してください。')
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(new Error('PDFを読み込めませんでした。'))
      reader.readAsDataURL(file)
    })
    const base64 = String(dataUrl).slice(String(dataUrl).indexOf(',') + 1)
    return { kind: 'pdf', base64, mimeType: 'application/pdf', name }
  }

  if (file.type?.startsWith('text/') || /\.(txt|md|csv)$/i.test(lowerName)) {
    if (file.size > 1 * 1024 * 1024) throw new Error('テキストファイルは1MB以下にしてください。')
    const text = (await file.text()).slice(0, 12000)
    if (!text.trim()) throw new Error('ファイルから文字を読み取れませんでした。')
    if (/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/.test(text)) throw new Error('資料にメールアドレスが含まれています。個人情報を除いてください。')
    return { kind: 'text', text, name }
  }

  throw new Error('対応形式は写真、PDF、TXT、MD、CSVです。')
}

// ===================================
// 1. 共通ユーティリティ
// ===================================

const createChatSessionId = () => {
  try {
    return globalThis.crypto?.randomUUID?.() || `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  } catch {
    return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  }
}

const getChatSessionTitle = (messages = []) => {
  const firstUserMessage = messages.find((message) => message.role === 'user')
  const title = String(firstUserMessage?.text || '').replace(/\s+/g, ' ').trim()
  return title ? (title.length > 34 ? `${title.slice(0, 34)}…` : title) : '新しいチャット'
}

const formatChatSessionDate = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (sameDay) return '今日'
  if (date.toDateString() === yesterday.toDateString()) return '昨日'
  return `${date.getMonth() + 1}/${date.getDate()}`
}

const normalizeText = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ 　\t\n\r]/g, '')

const normalizeAnswer = (value) =>
  normalizeText(value).trim()


// 勉強と関係のない下品な言葉・性的な表現は通常処理に渡さない。
// NFKC正規化により、全角英数字などの表記揺れもある程度吸収する。
// 空白や一部の区切り記号を除いた文字列も確認し、崩した表記にも対応する。
// 性教育・生物など、学習目的が明確な質問は通常どおり扱う。
const isInappropriateOffTopicMessage = (message) => {
  const text = normalizeText(message)
  const compactText = text.replace(/[・.,，。!！?？…〜~_＊*\-]/g, '')

  const educationalContext =
    /性教育|生殖|受精|妊娠|避妊|性感染症|性に関する学習|性的同意|保健の授業/.test(text)

  if (educationalContext) return false

  const inappropriatePatterns = [
    // 排泄物に関する下品な表現
    /うんこ|ウンコ|うんち|ウンチ|うんちっち|うんぴ|くそ|クソ/,
    // 性器などを指す俗称・表記揺れ
    /ちんちん|ちんこ|ちんぽ|チンチン|チンコ|チンポ|おちんちん|おちんこ|まんこ|マンコ|おっぱい|乳首/,
    // 性的な話題・行為を表す表現
    /下ネタ|エロい|エロ|えっち|エッチ|セックス|フェラ|クンニ|自慰|オナニー|シコシコ|ポルノ|アダルト動画|av女優|av男優|hentai|porn/,
    // 数字で表される俗語。単独の数字列として現れる場合に限定する。
    /(?:^|[^0-9])4545(?:$|[^0-9])/,
    // 成人向けネットミーム・俗語。一般的な単語の誤検出を避け、固有の語句を中心に判定する。
    /野獣先輩|田所浩二|真夏の夜の淫夢|淫夢語録|淫夢ネタ|いいよこいよ|やりますねぇ|まずうちさぁ|胸にかけて胸に|こ↑こ↓|810先輩/,
    // 数字のネットミームは、数字単独または「先輩」などとの組み合わせに限定する。
    /(?:^|[^0-9])114514(?:$|[^0-9])/,
  ]

  return inappropriatePatterns.some((pattern) =>
    pattern.test(text) || pattern.test(compactText)
  )
}

const MATH_CATEGORIES = [
  '数1',
  '数2',
  '数3',
  '数a',
  '数b',
  '数c',
]

const createEmptyMemory = () => ({
  totalAnswered: 0,
  totalCorrect: 0,
  subjectStats: {},
  recentResults: [],
  updatedAt: null,
})

const normalizeLongTermMemory = (value) => {
  let memory = value

  if (typeof memory === 'string') {
    try {
      memory = JSON.parse(memory)
    } catch {
      return createEmptyMemory()
    }
  }

  if (
    !memory ||
    typeof memory !== 'object' ||
    Array.isArray(memory)
  ) {
    return createEmptyMemory()
  }

  const subjectStats =
    memory.subjectStats &&
    typeof memory.subjectStats === 'object' &&
    !Array.isArray(memory.subjectStats)
      ? memory.subjectStats
      : {}

  const recentResults = Array.isArray(
    memory.recentResults
  )
    ? memory.recentResults.slice(-50)
    : []

  return {
    ...createEmptyMemory(),
    ...memory,
    totalAnswered: Math.max(
      0,
      Number(memory.totalAnswered) || 0
    ),
    totalCorrect: Math.max(
      0,
      Number(memory.totalCorrect) || 0
    ),
    subjectStats,
    recentResults,
  }
}

const normalizeCategory = (value) => {
  const text = normalizeText(value)

  const aliases = {
    '数一': '数1',
    '数学1': '数1',
    '数i': '数1',
    '数学i': '数1',
    '数学a': '数a',
    '数a': '数a',
    '数二': '数2',
    '数学2': '数2',
    '数ii': '数2',
    '数学ii': '数2',
    '数三': '数3',
    '数学3': '数3',
    '数iii': '数3',
    '数学iii': '数3',
    '数学b': '数b',
    '数b': '数b',
    '数学c': '数c',
    '数c': '数c',
    '現代文': '現代の国語',
    '英語コミュニケーション': '英コミュ',
    '英コミュ': '英コミュ',
    '論評': '論評',
    '日本史': '歴史',
    '世界史': '歴史',
    '英文法': '英語',
    '生物基礎': '生物',
    '物理基礎': '物理',
    '化学基礎': '化学',
    '情報1': '情報',
    '情報i': '情報',
  }

  return aliases[text] || text
}

const getQuestionKey = (question, index = '') =>
  String(
    question?.cloudId ??
    question?.id ??
    question?.question ??
    index
  )

const shuffleQuestions = (items) => {
  const shuffled = [...items]

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))

    ;[shuffled[i], shuffled[j]] = [
      shuffled[j],
      shuffled[i],
    ]
  }

  return shuffled
}

// ===================================
// 2. 出題リクエスト判定
// ===================================

const isQuestionCommand = (message) => {
  const text = normalizeText(message)

  const questionWords = [
    '問題',
    'クイズ',
    '出題',
    '練習',
    'テスト',
  ]

  const actionWords = [
    '出して',
    'だして',
    'ください',
    'ちょうだい',
    '作って',
    'つくって',
    '作成して',
    '解きたい',
    'やりたい',
    '挑戦したい',
    'お願い',
    'おねがい',
    '欲しい',
    'ほしい',
    'だせ',
    '出せ',
    'だして',
    '出題しろ',
    '出題して',
  ]

  const hasQuestionWord = questionWords.some(
    (word) => text.includes(normalizeText(word))
  )

  const hasActionWord = actionWords.some(
    (word) => text.includes(normalizeText(word))
  )

  return hasQuestionWord && hasActionWord
}

// ===================================
// 3. 最近の学習傾向リクエスト判定
// ===================================

const isLearningTrendRequest = (message) => {
  const text = normalizeText(message)

  const trendWords = [
    '最近の学習傾向',
    '学習傾向',
    '最近の勉強傾向',
    '最近の学習状況',
    '最近の勉強状況',
    '最近どんな問題',
    '最近何を勉強',
    '最近の成績',
    '学習の傾向',
    '勉強の傾向',
    '直近の学習',
    '直近の勉強',
    '直近の成績',
    '最近の学習結果',
    '最近の勉強結果',
  ]

  return trendWords.some((word) =>
    text.includes(normalizeText(word))
  )
}

// ===================================
// 4. 苦手分野の復習出題リクエスト判定
// ===================================

const isWeaknessReviewRequest = (message) => {
  const text = normalizeText(message)

  const keywords = [
    '苦手分野の復習問題',
    '苦手な分野の復習問題',
    '弱点の復習問題',
    '苦手な教科の問題',
    '苦手分野を復習',
    '弱点を復習',
    '苦手なところを復習',
    '間違えた問題を復習',
    '苦手な問題を出して',
    '弱点の問題を出して',
  ]

  return keywords.some((word) =>
    text.includes(normalizeText(word))
  )
}

// ===================================
// 5. 出題数取得
// ===================================

const getRequestedQuestionCount = (
  message,
  defaultCount = 3
) => {
  const text = normalizeText(message)

  const digitMatch = text.match(/(\d{1,3})\+?問/)

  if (digitMatch) {
    return Math.min(
      50,
      Math.max(1, Number(digitMatch[1]))
    )
  }

  const kanjiDigits = {
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
  }

  const kanjiMatch = text.match(
    /([一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])問/
  )

  if (!kanjiMatch) return defaultCount

  const numberText = kanjiMatch[1]

  let count

  if (numberText.includes('十')) {
    const [tens, ones] = numberText.split('十')

    count =
      (tens ? kanjiDigits[tens] : 1) * 10 +
      (ones ? kanjiDigits[ones] : 0)
  } else {
    count = kanjiDigits[numberText]
  }

  return Math.min(
    50,
    Math.max(1, count || defaultCount)
  )
}

// ===================================
// 6. 問題カード
// ===================================

function QuestionCard({
  question,
  index,
  userId,
  onStudyRecordSaved,
  onLearningResultSaved,
  onQuestionAnswered,
  onEnsureQuestionSaved,
  onAnswerSaved,
}) {
  const [selected, setSelected] = useState(() => {
    const savedAnswer = String(question?._studyAiUserAnswer || '')
    if (!savedAnswer || question.type === 'written' || question.type === 'explain' || !Array.isArray(question.options) || question.options.length === 0) return []
    const answers = savedAnswer.split('、').map((value) => normalizeAnswer(value)).filter(Boolean)
    return question.options
      .map((option, optionIndex) => answers.includes(normalizeAnswer(option)) ? optionIndex : -1)
      .filter((optionIndex) => optionIndex >= 0)
  })
  const [writtenAnswer, setWrittenAnswer] = useState(() => String(question?._studyAiUserAnswer || ''))
  const [submitted, setSubmitted] = useState(() => typeof question?._studyAiIsCorrect === 'boolean')
  const [saving, setSaving] = useState(false)
  const [geminiExplanationGrade, setGeminiExplanationGrade] = useState(null)

  const options = Array.isArray(question.options)
    ? question.options
    : []

  const storedCorrectAnswers = Array.isArray(
    question.correctAnswers
  )
    ? question.correctAnswers
    : []

  // 選択肢の並び順が保存・表示の間で変わっても、
  // answer に記録された正解文から現在の選択肢番号を再計算する。
  // すべての正解文が一意に選択肢へ一致した場合だけ採用し、
  // 一致しない場合は従来の correctAnswers を使う。
  const correctAnswersFromText = (() => {
    if (
      question.type !== 'multiple' ||
      typeof question.answer !== 'string' ||
      !question.answer.includes('、')
    ) {
      return []
    }

    const answerParts = question.answer
      .split('、')
      .map((part) => normalizeAnswer(part))
      .filter(Boolean)

    if (answerParts.length < 2) return []

    const matchedIndexes = answerParts.map((answerPart) => {
      const matches = options
        .map((option, optionIndex) => ({
          optionIndex,
          normalized: normalizeAnswer(option),
        }))
        .filter((item) => item.normalized === answerPart)

      return matches.length === 1 ? matches[0].optionIndex : -1
    })

    if (
      matchedIndexes.some((index) => index < 0) ||
      new Set(matchedIndexes).size !== matchedIndexes.length
    ) {
      return []
    }

    return matchedIndexes
  })()

  const correctAnswers = correctAnswersFromText.length > 0
    ? correctAnswersFromText
    : storedCorrectAnswers

  const isExplanation = question.type === 'explain'
  const isWritten =
    question.type === 'written' ||
    isExplanation ||
    options.length === 0

  const explanationGrade = isExplanation
    ? gradeExplanationAnswer(question, writtenAnswer)
    : null

  const isMultiple = question.type === 'multiple'

  const toggleOption = (optionIndex) => {
    if (submitted || saving) return

    if (isMultiple) {
      setSelected((prev) =>
        prev.includes(optionIndex)
          ? prev.filter((item) => item !== optionIndex)
          : [...prev, optionIndex]
      )
    } else {
      setSelected([optionIndex])
    }
  }

  const isCorrect = (() => {
    // 保存済みの採点結果を優先し、画面を移動して戻っても判定を変えない。
    if (submitted && typeof question?._studyAiIsCorrect === 'boolean') {
      return question._studyAiIsCorrect
    }

    if (isExplanation) {
      return (geminiExplanationGrade?.isCorrect ?? explanationGrade?.isCorrect) === true
    }

    if (isWritten) {
      return isWrittenAnswerCorrect(
        writtenAnswer,
        question.answer
      )
    }

    if (correctAnswers.length > 0) {
      return (
        selected.length === correctAnswers.length &&
        selected.every((value) =>
          correctAnswers.includes(value)
        )
      )
    }

    const selectedAnswer =
      selected.length > 0
        ? options[selected[0]]
        : ''

    return (
      normalizeAnswer(selectedAnswer) ===
      normalizeAnswer(question.answer)
    )
  })()

  const correctAnswerText = (() => {
    if (
      correctAnswers.length > 0 &&
      options.length > 0
    ) {
      return correctAnswers
        .map((answerIndex) => options[answerIndex])
        .filter(Boolean)
        .join('、')
    }

    return String(
      question.answer || '正解が登録されていません'
    )
  })()

  const checkAnswer = async () => {
    if (submitted || saving) return

    if (isWritten && !writtenAnswer.trim()) return
    if (!isWritten && selected.length === 0) return

    if (!userId) {
      alert('ログイン情報を確認できませんでした。')
      return
    }

    setSaving(true)

    try {
      // 説明問題のGemini呼び出し経路を、学習記録に安全な診断情報として残す。
      // 解答本文や個人情報は診断情報に含めない。
      let geminiDiagnostic = {
        questionType: String(question?.type ?? 'undefined'),
        isExplanation,
        isWritten,
        optionsLength: options.length,
        branchEntered: false,
        invocationStarted: false,
        invocationCompleted: false,
        resultValid: false,
        outcome: 'not_started',
        recordedAt: new Date().toISOString(),
      }

      let finalIsCorrect = isCorrect
      let finalExplanationGrade = explanationGrade

      if (isExplanation) {
        geminiDiagnostic = {
          ...geminiDiagnostic,
          branchEntered: true,
          invocationStarted: true,
          outcome: 'invoking',
          invocationStartedAt: new Date().toISOString(),
        }
        console.info('[StudyAI診断] 説明問題のGemini採点を開始:', {
          questionType: geminiDiagnostic.questionType,
          isExplanation: geminiDiagnostic.isExplanation,
          isWritten: geminiDiagnostic.isWritten,
          optionsLength: geminiDiagnostic.optionsLength,
        })

        try {
          const { data: reviewResult, error: reviewError } =
            await supabase.functions.invoke(
              'studyai-gemini-assistant',
              {
                body: {
                  mode: 'explanation_grade',
                  question: String(question.question || '').slice(0, 1800),
                  referenceAnswer: String(question.answer || '').slice(0, 1800),
                  explanation: String(question.explanation || '').slice(0, 1800),
                  requiredKeywords: explanationGrade?.missingKeywords || [],
                  userAnswer: writtenAnswer.trim().slice(0, 3000),
                },
              }
            )

          geminiDiagnostic = {
            ...geminiDiagnostic,
            invocationCompleted: true,
            invocationCompletedAt: new Date().toISOString(),
            responseSuccess: reviewResult?.success === true,
            responseHasBooleanGrade: typeof reviewResult?.isCorrect === 'boolean',
          }

          if (reviewError) throw reviewError

          if (
            reviewResult?.success === true &&
            typeof reviewResult.isCorrect === 'boolean'
          ) {
            finalIsCorrect = reviewResult.isCorrect
            finalExplanationGrade = {
              ...(explanationGrade || {}),
              isCorrect: reviewResult.isCorrect,
              aiReviewed: true,
              reason: reviewResult.reason || explanationGrade?.reason || '',
              missingKeywords: Array.isArray(reviewResult.missingKeywords)
                ? reviewResult.missingKeywords
                : (explanationGrade?.missingKeywords || []),
              understoodPoints: reviewResult.understoodPoints || '',
              feedback: reviewResult.feedback || '',
              aiExplanation: reviewResult.explanation || '',
              improvedAnswer: reviewResult.improvedAnswer || '',
            }
            geminiDiagnostic = {
              ...geminiDiagnostic,
              resultValid: true,
              outcome: 'gemini_success',
            }
            setGeminiExplanationGrade(finalExplanationGrade)
            console.info('🌱 Geminiによる説明せよ問題の採点・解説:', {
              isCorrect: reviewResult.isCorrect,
              confidence: reviewResult.confidence || null,
            })
          } else {
            throw new Error('Geminiから有効な採点結果が返されませんでした。')
          }
        } catch (reviewError) {
          geminiDiagnostic = {
            ...geminiDiagnostic,
            outcome: 'gemini_fallback',
            errorName: String(reviewError?.name || 'Error').slice(0, 80),
            errorMessage: String(reviewError?.message || reviewError || 'Unknown error').slice(0, 240),
            errorStatus: reviewError?.status || null,
          }
          console.error('説明せよ問題のGemini採点・解説に失敗。ローカル判定へ戻します:', {
            message: reviewError?.message || String(reviewError),
            context: reviewError?.context || null,
            status: reviewError?.status || null,
          })
        }
      } else {
        geminiDiagnostic = {
          ...geminiDiagnostic,
          outcome: 'explanation_branch_skipped',
        }
        console.warn('[StudyAI診断] Gemini採点分岐に入りませんでした:', {
          questionType: geminiDiagnostic.questionType,
          isExplanation: geminiDiagnostic.isExplanation,
          isWritten: geminiDiagnostic.isWritten,
          optionsLength: geminiDiagnostic.optionsLength,
        })
      }

      // AI生成問題も通常問題と同じテーブルに保存し、進捗管理用IDを付与する。
      let savedQuestion = question
      if (onEnsureQuestionSaved) savedQuestion = await onEnsureQuestionSaved(question)
      if (!savedQuestion?.cloudId) throw new Error('問題を保存できなかったため、学習記録を登録できませんでした。')

      const submittedAnswer = isWritten
        ? writtenAnswer.trim()
        : selected.map((optionIndex) => options[optionIndex]).filter(Boolean).join('、')
      const answeredAt = new Date().toISOString()

      const { error } = await supabase
        .from('study_records')
        .insert({
          user_id: userId,
          question_id: savedQuestion.cloudId,
          is_correct: finalIsCorrect,
          question_snapshot: {
            ...savedQuestion,
            _studyAiUserAnswer: submittedAnswer,
            _studyAiIsCorrect: finalIsCorrect,
            _studyAiAnsweredAt: answeredAt,
            _studyAiGeminiDiagnostics: geminiDiagnostic,
          },
        })

      if (error) throw error

      setSubmitted(true)

      if (finalIsCorrect) {
        playSuccessSound()
      }

      onQuestionAnswered?.({ question: savedQuestion, userAnswer: submittedAnswer, isCorrect: finalIsCorrect, answeredAt })

      const learningResult = await onLearningResultSaved?.(savedQuestion, finalIsCorrect)
      if (learningResult === false) throw new Error('学習メモリの保存に失敗しました。')

      const progressResult = await onAnswerSaved?.(savedQuestion, finalIsCorrect)
      if (progressResult === false) throw new Error('回答履歴は保存されましたが、学習進捗の更新に失敗しました。')

      onStudyRecordSaved?.()

    } catch (error) {
      console.error('学習記録の保存に失敗:', error)

      alert(
        '学習記録を保存できませんでした。\n' +
        error.message
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="ai-question-card">
      <div className="ai-question-number">
        {question.isPersonalizedTestQuestion ? (
          <>
            <span>大問{question.questionGroupNo || 1}</span>
            {question.questionGroupTitle && <small>{question.questionGroupTitle}</small>}
            <strong>問{question.questionSubNo || index + 1}</strong>
          </>
        ) : `第${index + 1}問`}
      </div>

      <div className="ai-question-category">
        {question.category ||
          question.subject ||
          '未分類'}
      </div>

      {question.personalizedSelectionReason && (
        <div className="ai-question-personalized-reason">
          <span>🤖 AIが選んだ理由</span>
          <p>{question.personalizedSelectionReason}</p>
        </div>
      )}

      <p className="ai-question-text">
        <MathText text={question.question} />
      </p>

      {isWritten ? (
        <>
          <p className="ai-question-hint">
            {isExplanation ? '必要な内容をすべて含めて説明しよう！' : '答えを入力してみよう！'}
          </p>

          <textarea
            className="ai-written-input"
            value={writtenAnswer}
            onChange={(e) =>
              setWrittenAnswer(e.target.value)
            }
            placeholder="ここに答えを入力..."
            disabled={submitted || saving}
          />
        </>
      ) : (
        <>
          {isMultiple && (
            <p className="ai-question-hint">
              ※正しいと思う選択肢をすべて選んでね。
            </p>
          )}

          <div className="ai-question-options">
            {options.map((option, optionIndex) => {
              const isSelected =
                selected.includes(optionIndex)

              const isCorrectOption =
                correctAnswers.includes(optionIndex) ||
                normalizeAnswer(option) ===
                  normalizeAnswer(question.answer)

              let className = 'ai-question-option'

              if (isSelected) {
                className += ' selected'
              }

              if (submitted && isCorrectOption) {
                className += ' correct'
              }

              if (
                submitted &&
                isSelected &&
                !isCorrectOption
              ) {
                className += ' incorrect'
              }

              return (
                <button
                  key={optionIndex}
                  type="button"
                  className={className}
                  onClick={() =>
                    toggleOption(optionIndex)
                  }
                  disabled={submitted || saving}
                >
                  <span>{optionIndex + 1}.</span>
                  {option}
                </button>
              )
            })}
          </div>
        </>
      )}

      {!submitted ? (
        <button
          type="button"
          className="ai-answer-button"
          onClick={checkAnswer}
          disabled={
            saving ||
            (isWritten
              ? !writtenAnswer.trim()
              : selected.length === 0)
          }
        >
          {saving ? '記録中...' : '回答する'}
        </button>
      ) : (
        <div
          className={`ai-answer-result ${
            isCorrect ? 'correct' : 'incorrect'
          }`}
        >
          <strong>
            {isCorrect ? '🎉 正解！' : '🌱 不正解'}
          </strong>

          {!isCorrect && (
            <p>正解・模範解答：{correctAnswerText}</p>
          )}

          {isExplanation && (
            <div className="ai-explanation">
              <strong>💡 解説</strong>
              {(geminiExplanationGrade || explanationGrade)?.aiReviewed ? (
                <>
                  {(geminiExplanationGrade || {}).understoodPoints && (
                    <p><strong>✅ 正しく説明できている点</strong><br />{(geminiExplanationGrade || {}).understoodPoints}</p>
                  )}
                  {(geminiExplanationGrade || {}).reason && (
                    <p><strong>❗ 判定理由</strong><br />{(geminiExplanationGrade || {}).reason}</p>
                  )}
                  {(geminiExplanationGrade || {}).missingKeywords?.length > 0 && (
                    <p><strong>不足している内容</strong><br />{(geminiExplanationGrade || {}).missingKeywords.join('、')}</p>
                  )}
                  {(geminiExplanationGrade || {}).aiExplanation && (
                    <p><strong>💡 解説</strong><br />{(geminiExplanationGrade || {}).aiExplanation}</p>
                  )}
                  {(geminiExplanationGrade || {}).improvedAnswer && (
                    <p><strong>✍️ 解答例</strong><br />{(geminiExplanationGrade || {}).improvedAnswer}</p>
                  )}
                </>
              ) : (
                <>
                  {!isCorrect && (geminiExplanationGrade || explanationGrade)?.reason && (
                    <p>{(geminiExplanationGrade || explanationGrade).reason}</p>
                  )}
                  {question.explanation && <p><MathText text={question.explanation} /></p>}
                </>
              )}
            </div>
          )}

          {isCorrect && (
            <p>
              よくできたね！この調子で頑張ろう！
            </p>
          )}

          {!isCorrect && question.explanation && (
            <div className="ai-explanation">
              <strong>💡 解説</strong>
              <p><MathText text={question.explanation} /></p>
            </div>
          )}

          {isWritten && !isExplanation && (
            <p>
              ※記述式の判定は、登録された答えとの完全一致で行っているよ。
            </p>
          )}
          {isExplanation && !geminiExplanationGrade?.aiReviewed && (
            <p>※登録された模範解答をもとに判定しているよ。</p>
          )}
        </div>
      )}
    </div>
  )
}

// ===================================
// 7. StudyAI チャット本体
// ===================================

function ChatAI({
  onBack,
  questions = [],
  studyRecords = [],
  activeStudyQuestion = null,
  userId,
  onStudyRecordSaved,
  onEnsureQuestionSaved,
  onAnswerSaved,
}) {
  const initialMessage = {
    role: 'ai',
    text:
      'こんにちは！StudyAIだよ！🌱\n' +
      '勉強の質問や学習相談を気軽にしてね！\n\n' +
      '登録されている問題を使った出題や、学習状況の分析もできるよ！',
  }

  const [messages, setMessages] = useState([
    initialMessage,
  ])
  const [currentSessionId, setCurrentSessionId] = useState(() => createChatSessionId())
  const [chatSessions, setChatSessions] = useState([])
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)

  const messagesRef = useRef(messages)
  const historyLearningUserRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    refreshActiveStudyAISkills().then((skills) => {
      if (!cancelled) console.info('StudyAI 承認済みスキルを読み込みました:', skills.length)
    }).catch((error) => {
      if (!cancelled) console.warn('StudyAI スキルの読み込みをスキップ:', error?.message || error)
    })
    return () => { cancelled = true }
  }, [userId])

  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  const [isLoadingMessages, setIsLoadingMessages] =
    useState(true)

  const [isSending, setIsSending] = useState(false)

  // 実際に進行している処理段階をチャット画面へ表示する。
  const [thinkingStatus, setThinkingStatus] = useState('')
  const [thinkingFile, setThinkingFile] = useState('')

  const [longTermMemory, setLongTermMemory] =
    useState(createEmptyMemory())

  const [isLoadingMemory, setIsLoadingMemory] =
    useState(true)

  const [input, setInput] = useState('')
  const [selectedImage, setSelectedImage] = useState(null)
  const imageInputRef = useRef(null)
  const [isAwaitingTestSubject, setIsAwaitingTestSubject] = useState(false)

  const [latestAnsweredQuestion, setLatestAnsweredQuestion] =
    useState(null)

  const bottomRef = useRef(null)
  const chatMessagesRef = useRef(null)
  const chatPageRef = useRef(null)

  // ショートカットはスクロールでは切り替えず、専用の矢印ボタンでのみ操作する。
  const [isShortcutsVisible, setIsShortcutsVisible] = useState(true)

  const lastShownQuestionsRef = useRef([])
  const shownQuestionIdsRef = useRef(new Set())

  const memorySaveQueueRef = useRef(Promise.resolve())

  // ===================================
  // 8. 過去の会話を読み込む
  // ===================================

  useEffect(() => {
    let isMounted = true

    const loadMessages = async () => {
      if (!userId) {
        setIsLoadingMessages(false)
        return
      }

      setIsLoadingMessages(true)

      try {
        const { data, error } = await supabase
          .from('chat_messages')
          .select(
            'id, role, content, metadata, created_at'
          )
          .eq('user_id', userId)
          .order('created_at', {
            ascending: false,
          })
          .limit(1000)

        if (error) throw error
        if (!isMounted) return

        // AIチャット内で解いた問題の回答状態も、学習記録から復元する。
        // 古いチャット履歴に問題IDが保存されていない場合に備え、問題文でも照合する。
        const { data: answerRecords, error: answerRecordsError } = await supabase
          .from('study_records')
          .select('question_id, is_correct, created_at, question_snapshot')
          .eq('user_id', userId)
          .not('question_id', 'is', null)
          .order('created_at', { ascending: false })
          .limit(1000)

        if (answerRecordsError) {
          console.warn('AIチャットの回答状態を復元できませんでした:', answerRecordsError.message)
        }

        const answerByQuestionId = new Map()
        const answerByQuestionText = new Map()
        ;(answerRecords || []).forEach((record) => {
          const snapshot = record.question_snapshot && typeof record.question_snapshot === 'object'
            ? record.question_snapshot
            : {}
          const savedQuestionText = normalizeText(snapshot.question)
          const savedCategory = normalizeText(snapshot.category || snapshot.subject || '')
          // 回答本文と正誤の両方が明示的に保存された記録だけを復元対象にする。
          // 通常の問題進捗レコードや未回答レコードを、AIチャットの回答済み扱いにしない。
          const savedUserAnswer = String(snapshot._studyAiUserAnswer || '').trim()
          const savedCorrectness = typeof snapshot._studyAiIsCorrect === 'boolean'
            ? snapshot._studyAiIsCorrect
            : (typeof record.is_correct === 'boolean' && savedUserAnswer
              ? record.is_correct
              : null)

          if (!savedUserAnswer || typeof savedCorrectness !== 'boolean') return

          const answerState = {
            _studyAiUserAnswer: savedUserAnswer,
            _studyAiIsCorrect: savedCorrectness,
            _studyAiAnsweredAt: snapshot._studyAiAnsweredAt || record.created_at || null,
            cloudId: record.question_id,
          }

          if (record.question_id !== null && record.question_id !== undefined) {
            const id = String(record.question_id)
            if (!answerByQuestionId.has(id)) answerByQuestionId.set(id, answerState)
          }
          if (savedQuestionText) {
            const signature = savedCategory + '|' + savedQuestionText
            if (!answerByQuestionText.has(signature)) answerByQuestionText.set(signature, answerState)
            if (!answerByQuestionText.has('|' + savedQuestionText)) {
              answerByQuestionText.set('|' + savedQuestionText, answerState)
            }
          }
        })

        const restoreQuestionAnswers = (sessionMessages) => sessionMessages.map((message) => {
          if (message?.type !== 'questions' || !Array.isArray(message.questions)) return message
          return {
            ...message,
            questions: message.questions.map((question) => {
              const questionId = question?.cloudId ?? question?.questionId ?? question?.question_id
              const category = normalizeText(question?.category || question?.subject || '')
              const questionText = normalizeText(question?.question)
              const savedAnswer = (questionId !== null && questionId !== undefined
                ? answerByQuestionId.get(String(questionId))
                : null) ||
                answerByQuestionText.get(category + '|' + questionText) ||
                answerByQuestionText.get('|' + questionText)
              return savedAnswer ? { ...question, ...savedAnswer } : question
            }),
          }
        })

        if (data?.length > 0) {
          // created_at が同一になるユーザー質問・AI回答のペアは、
          // DBの降順取得→reverseだけだと順番が逆転することがある。
          // 時刻で昇順に整列し、同時刻なら必ず user → assistant にする。
          const orderedData = [...data].sort((a, b) => {
            const timeA = new Date(a.created_at || 0).getTime()
            const timeB = new Date(b.created_at || 0).getTime()

            if (timeA !== timeB) return timeA - timeB

            const roleOrder = {
              user: 0,
              assistant: 1,
            }

            return (roleOrder[a.role] ?? 2) - (roleOrder[b.role] ?? 2)
          })

          // session_id がある会話はそのIDで分離する。
          // 旧データ（session_idなし）は45分以上の空白を境に会話を推定し、既存履歴も表示する。
          const grouped = new Map()
          let legacyGroup = null
          let legacyLastTime = 0

          orderedData.forEach((item) => {
            const explicitSessionId = item.metadata?.session_id
            const createdAt = item.created_at || new Date().toISOString()
            const timestamp = new Date(createdAt).getTime() || Date.now()
            let group

            if (explicitSessionId) {
              if (!grouped.has(explicitSessionId)) {
                grouped.set(explicitSessionId, {
                  id: explicitSessionId,
                  messages: [],
                  updatedAt: createdAt,
                })
              }
              group = grouped.get(explicitSessionId)
            } else {
              if (!legacyGroup || timestamp - legacyLastTime > 45 * 60 * 1000) {
                const legacyId = `legacy-${createdAt}-${item.id}`
                legacyGroup = {
                  id: legacyId,
                  messages: [],
                  updatedAt: createdAt,
                }
                grouped.set(legacyId, legacyGroup)
              }
              group = legacyGroup
              legacyLastTime = timestamp
            }

            const message = {
              id: item.id,
              role: item.role === 'assistant' ? 'ai' : 'user',
              text: item.content,
              createdAt,
            }

            if (
              item.metadata?.type === 'questions' &&
              Array.isArray(item.metadata.questions)
            ) {
              message.type = 'questions'
              message.questions = item.metadata.questions
            }

            group.messages.push(message)
            group.updatedAt = createdAt
          })

          const loadedSessions = [...grouped.values()]
            .map((session) => {
              const restoredMessages = restoreQuestionAnswers(session.messages)
              return {
                ...session,
                messages: restoredMessages,
                title: getChatSessionTitle(restoredMessages),
              }
            })
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))

          setChatSessions(loadedSessions)
          const latestSession = loadedSessions[0]

          if (latestSession) {
            setCurrentSessionId(latestSession.id)
            setMessages(latestSession.messages)
            const lastQuestionMessage = [...latestSession.messages].reverse().find(
              (message) => message.role === 'ai' && message.type === 'questions'
            )
            lastShownQuestionsRef.current = lastQuestionMessage?.questions || []
          } else {
            const newId = createChatSessionId()
            setCurrentSessionId(newId)
            setMessages([initialMessage])
          }
        } else {
          const newId = createChatSessionId()
          setCurrentSessionId(newId)
          setChatSessions([])
          setMessages([initialMessage])
        }

      } catch (error) {
        console.error(
          '会話履歴の読み込みに失敗:',
          error
        )

        alert(
          '過去の会話を読み込めませんでした。\n' +
          error.message
        )
      } finally {
        if (isMounted) {
          setIsLoadingMessages(false)
        }
      }
    }

    loadMessages()

    return () => {
      isMounted = false
    }
  }, [userId])

  const startNewChat = () => {
    const nextId = createChatSessionId()
    setCurrentSessionId(nextId)
    setMessages([initialMessage])
    setLatestAnsweredQuestion(null)
    lastShownQuestionsRef.current = []
    setIsHistoryOpen(false)
  }

  const openChatSession = (session) => {
    if (!session) return
    setCurrentSessionId(session.id)
    setMessages(session.messages || [initialMessage])
    const lastQuestionMessage = [...(session.messages || [])].reverse().find(
      (message) => message.role === 'ai' && message.type === 'questions'
    )
    lastShownQuestionsRef.current = lastQuestionMessage?.questions || []
    setLatestAnsweredQuestion(null)
    setIsHistoryOpen(false)
  }

  // 現在の会話のタイトル・最終更新時刻を一覧へ反映する。
  useEffect(() => {
    if (!userId || isLoadingMessages || !currentSessionId) return
    if (!messages.some((message) => message.role === 'user')) return

    setChatSessions((previous) => {
      const existing = previous.find((session) => session.id === currentSessionId)
      const hasNewMessages = !existing || (existing.messages?.length || 0) < messages.length
      const updated = {
        id: currentSessionId,
        title: getChatSessionTitle(messages),
        messages,
        updatedAt: hasNewMessages ? new Date().toISOString() : (existing.updatedAt || new Date().toISOString()),
      }
      return [updated, ...previous.filter((session) => session.id !== currentSessionId)]
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
        .slice(0, 100)
    })
  }, [messages, currentSessionId, userId, isLoadingMessages])

  // 読み込んだ本人の会話履歴を、アプリが利用可能な間に少しずつ個人学習へ反映する。
  // 履歴全文を共有せず、抽出した学習メモだけを本人のpersonal_knowledgeへ保存する。
  useEffect(() => {
    if (!userId || isLoadingMessages) return
    if (historyLearningUserRef.current === userId) return

    historyLearningUserRef.current = userId
    const cancelHistoryLearning = scheduleAutonomousHistoryLearning({
      messages: messagesRef.current,
      maxPairs: 12,
      onProgress: ({ processed, total }) => {
        if (processed === total && total > 0) {
          console.info('🌱 過去の会話から個人用学習メモを整理しました。', { processed, total })
        }
      },
    })

    return cancelHistoryLearning
  }, [userId, isLoadingMessages])

  // ===================================
  // 9. 長期記憶を読み込む
  // ===================================

  useEffect(() => {
    let isMounted = true

    const loadLongTermMemory = async () => {
      if (!userId) {
        setLongTermMemory(createEmptyMemory())
        setIsLoadingMemory(false)
        return
      }

      setIsLoadingMemory(true)

      try {
        const { data, error } = await supabase
          .from('chat_memories')
          .select('memory, updated_at')
          .eq('user_id', userId)
          .maybeSingle()

        if (error) throw error
        if (!isMounted) return

        const loadedMemory = normalizeLongTermMemory(
          data?.memory
        )

        if (data?.updated_at) {
          loadedMemory.updatedAt =
            loadedMemory.updatedAt || data.updated_at
        }

        setLongTermMemory(loadedMemory)

        console.log(
          '🌱 長期記憶を読み込んだよ！',
          loadedMemory
        )

      } catch (error) {
        console.error(
          '長期記憶の読み込みに失敗:',
          error
        )

        if (isMounted) {
          setLongTermMemory(createEmptyMemory())
        }
      } finally {
        if (isMounted) {
          setIsLoadingMemory(false)
        }
      }
    }

    loadLongTermMemory()

    return () => {
      isMounted = false
    }
  }, [userId])

  // ===================================
  // 10. 学習結果を長期記憶に保存
  // ===================================

  const saveLearningMemory = (
    question,
    isCorrect
  ) => {
    if (!userId) {
      return Promise.resolve()
    }

    const saveTask = async () => {
      try {
        const { data, error } = await supabase
          .from('chat_memories')
          .select('memory')
          .eq('user_id', userId)
          .maybeSingle()

        if (error) throw error

        const previousMemory =
          normalizeLongTermMemory(data?.memory)

        const subject = String(
          question?.category ||
          question?.subject ||
          '未分類'
        ).trim()

        const subjectStats = {
          ...previousMemory.subjectStats,
        }

        const currentStats =
          subjectStats[subject] || {
            total: 0,
            correct: 0,
          }

        subjectStats[subject] = {
          total:
            Number(currentStats.total || 0) + 1,

          correct:
            Number(currentStats.correct || 0) +
            (isCorrect ? 1 : 0),
        }

        const answeredAt = new Date().toISOString()

        const recentResults = [
          ...previousMemory.recentResults,
          {
            question: String(
              question?.question || ''
            ).slice(0, 200),

            subject,

            isCorrect: Boolean(isCorrect),

            answeredAt,
          },
        ].slice(-50)

        const newMemory = {
          ...previousMemory,

          totalAnswered:
            previousMemory.totalAnswered + 1,

          totalCorrect:
            previousMemory.totalCorrect +
            (isCorrect ? 1 : 0),

          subjectStats,
          recentResults,

          updatedAt: answeredAt,
        }

        const memoryText = JSON.stringify(newMemory)

        if (data) {
          const { error: updateError } =
            await supabase
              .from('chat_memories')
              .update({
                memory: memoryText,
                updated_at: answeredAt,
              })
              .eq('user_id', userId)

          if (updateError) throw updateError

        } else {
          const { error: insertError } =
            await supabase
              .from('chat_memories')
              .insert({
                user_id: userId,
                memory: memoryText,
                updated_at: answeredAt,
              })

          if (insertError) throw insertError
        }

        setLongTermMemory(newMemory)

        console.log(
          '🌱 学習記憶を保存したよ！',
          newMemory
        )

        return newMemory

      } catch (error) {
        console.error(
          '長期記憶の保存に失敗:',
          error
        )

        throw error
      }
    }

    const queuedTask = memorySaveQueueRef.current.then(
      saveTask,
      saveTask
    )

    memorySaveQueueRef.current = queuedTask.catch(
      (error) => {
        console.error(
          '長期記憶キューの処理に失敗:',
          error
        )
      }
    )

    return queuedTask
  }

  // ===================================
  // 11. 知識データベース
  // ===================================

  const knowledgeBase = useMemo(
    () => createKnowledgeBase(questions),
    [questions]
  )

  // クラウドIDと元の問題IDの両方で検索できるようにする。
  // 旧形式の学習記録には question.id、新形式には question.cloudId が
  // 保存されている場合があるため、片方だけをキーにしない。
  const questionMap = useMemo(() => {
    const map = new Map()

    questions.forEach((question, index) => {
      const identifiers = [
        question?.cloudId,
        question?.id,
        question?.questionId,
        question?.question_id,
      ]

      identifiers.forEach((identifier) => {
        if (identifier === null || identifier === undefined) return
        const key = String(identifier).trim()
        if (!key) return

        // UUIDの大文字・小文字や余分な空白の違いを吸収する。
        map.set(key, question)
        map.set(key.toLowerCase(), question)
      })

      if (identifiers.every((identifier) => identifier == null)) {
        map.set(String(index), question)
      }
    })

    return map
  }, [questions])

  // 過去の出題チャットに保存された問題データを使い、
  // 古い問題IDと現在登録されている問題を問題文ベースで照合する。
  // 同じ問題文が複数ある場合は誤紐付けを防ぐため照合しない。
  const archivedQuestionAliases = useMemo(() => {
    const createSignature = (question, includeDetails = true) => {
      const prompt = normalizeText(question?.question || '')
      if (!prompt) return ''

      const category = normalizeCategory(
        question?.category || question?.subject || ''
      )
      const options = Array.isArray(question?.options)
        ? question.options.map((option) => normalizeText(option)).join('|')
        : ''
      const answer = normalizeText(question?.answer || '')

      return includeDetails
        ? `${category}::${prompt}::${options}::${answer}`
        : `${category}::${prompt}`
    }

    const currentByDetailedSignature = new Map()
    const currentByPromptSignature = new Map()

    const addCandidate = (map, signature, question) => {
      if (!signature) return
      const candidates = map.get(signature) || []
      candidates.push(question)
      map.set(signature, candidates)
    }

    questions.forEach((question) => {
      addCandidate(
        currentByDetailedSignature,
        createSignature(question, true),
        question
      )
      addCandidate(
        currentByPromptSignature,
        createSignature(question, false),
        question
      )
    })

    const aliases = new Map()

    messages.forEach((message) => {
      if (message?.type !== 'questions' || !Array.isArray(message.questions)) return

      message.questions.forEach((archivedQuestion) => {
        const identifiers = [
          archivedQuestion?.cloudId,
          archivedQuestion?.id,
          archivedQuestion?.questionId,
          archivedQuestion?.question_id,
        ].filter((value) => value !== null && value !== undefined && String(value).trim())

        if (!identifiers.length) return

        const detailedMatches =
          currentByDetailedSignature.get(createSignature(archivedQuestion, true)) || []
        const promptMatches =
          currentByPromptSignature.get(createSignature(archivedQuestion, false)) || []

        // 詳細一致を優先。詳細一致が一意でなければ、問題文一致も一意の場合のみ採用。
        const matchedQuestion = detailedMatches.length === 1
          ? detailedMatches[0]
          : detailedMatches.length === 0 && promptMatches.length === 1
            ? promptMatches[0]
            : null

        if (!matchedQuestion) return

        identifiers.forEach((identifier) => {
          const key = String(identifier).trim()
          aliases.set(key, matchedQuestion)
          aliases.set(key.toLowerCase(), matchedQuestion)
        })
      })
    })

    return aliases
  }, [questions, messages])

  // 学習履歴に保存されたIDを、現在の問題ID・過去の出題データの順に照合する。
  const getLinkedQuestion = (record) => {
    // 最優先：回答時点で保存した問題スナップショット。
    // 現在の問題が編集・削除されていても、当時の内容を維持できる。
    const snapshot = record?.question_snapshot
    if (
      snapshot &&
      typeof snapshot === 'object' &&
      String(snapshot.question || '').trim()
    ) {
      return snapshot
    }

    const identifiers = [
      record?.question_id,
      record?.questionId,
      record?.question?.cloudId,
      record?.question?.id,
      record?.questionData?.cloudId,
      record?.questionData?.id,
    ]

    for (const identifier of identifiers) {
      if (identifier === null || identifier === undefined) continue
      const key = String(identifier).trim()
      if (!key) continue

      const linked =
        questionMap.get(key) ||
        questionMap.get(key.toLowerCase()) ||
        archivedQuestionAliases.get(key) ||
        archivedQuestionAliases.get(key.toLowerCase())

      if (linked) return linked
    }

    return record?.questionData || record?.question || null
  }

  // ===================================
  // 12. 教科名からカテゴリーを取得
  // ===================================

  const categoriesForSubject = (
    subject,
    message = ''
  ) => {
    const name = normalizeCategory(subject)

    if (MATH_CATEGORIES.includes(name)) {
      return [name]
    }

    if (name === '数学') {
      const parsed = parseJapaneseRequest(message) || {}

      const parsedMathCategories = Array.isArray(
        parsed.mathCategories
      )
        ? parsed.mathCategories
            .map(normalizeCategory)
            .filter((category) =>
              MATH_CATEGORIES.includes(category)
            )
        : []

      if (parsedMathCategories.length > 0) {
        return [...new Set(parsedMathCategories)]
      }

      return ['__MATH_ALL__']
    }

    if (
      name.includes('漢文') ||
      name.includes('古文')
    ) {
      return ['言語文化']
    }

    if (name === '国語') {
      return [
        '現代の国語',
        '言語文化',
      ]
    }

    if (name === '現代の国語') {
      return ['現代の国語']
    }

    if (name === '言語文化') {
      return ['言語文化']
    }

    if (name === '英コミュ' || name === '英語コミュニケーション') {
      return ['英コミュ']
    }

    if (name === '論評') return ['論評']
    if (name === '英語') return ['英語']
    if (name === '生物') return ['生物']
    if (name === '物理') return ['物理']
    if (name === '化学') return ['化学']
    if (name === '地理') return ['地理']
    if (name === '歴史') return ['歴史']
    if (name === '情報') return ['情報']

    return [name]
  }

  // ===================================
  // 13. メッセージから教科を検出
  // ===================================

  const detectSubjectsFromMessage = (message) => {
    const parsed = parseJapaneseRequest(message) || {}

    const parsedSubjects = Array.isArray(parsed.subjects)
      ? parsed.subjects
      : []

    const mathCategories = Array.isArray(
      parsed.mathCategories
    )
      ? parsed.mathCategories
      : []

    const result = []

    parsedSubjects.forEach((subject) => {
      const normalized = normalizeCategory(subject)

      if (!result.includes(normalized)) {
        result.push(normalized)
      }
    })

    if (
      result.length === 0 &&
      mathCategories.length > 0
    ) {
      result.push('数学')
    }

    return result
  }

  // ===================================
  // 14. 出題対象教科を判定
  // ===================================

  const getRequestedSubjects = (
    message,
    parsedSubjects = []
  ) => {
    const detectedSubjects =
      detectSubjectsFromMessage(message)

    if (detectedSubjects.length > 0) {
      return detectedSubjects
    }

    return Array.isArray(parsedSubjects)
      ? [
          ...new Set(
            parsedSubjects.map(normalizeCategory)
          ),
        ]
      : []
  }

  const detectCategories = (message) => {
    const parsed = parseJapaneseRequest(message) || {}

    const subjects = getRequestedSubjects(
      message,
      parsed.subjects
    )

    if (!subjects.length) return null

    return [
      ...new Set(
        subjects.flatMap((subject) =>
          categoriesForSubject(subject, message)
        )
      ),
    ]
  }

  // ===================================
  // 15. 除外教科を判定
  // ===================================

  const detectExcludedCategories = (message) => {
    const parsed = parseJapaneseRequest(message) || {}

    const excludedSubjects = Array.isArray(
      parsed.excludedSubjects
    )
      ? parsed.excludedSubjects
      : []

    return [
      ...new Set(
        excludedSubjects.flatMap((subject) =>
          categoriesForSubject(subject, message)
        )
      ),
    ]
  }

  // ===================================
  // 16. 問題データの教科を正規化
  // ===================================

  const getQuestionCategory = (question) => {
    const category = String(
      question?.category ?? ''
    ).trim()

    const subject = String(
      question?.subject ?? ''
    ).trim()

    let primaryCategory = category || subject

    if (!primaryCategory) return ''

    let normalized =
      normalizeCategory(primaryCategory)

    const normalizedSubject =
      normalizeCategory(subject)

    if (
      normalized === '数学' &&
      MATH_CATEGORIES.includes(normalizedSubject)
    ) {
      normalized = normalizedSubject
    }

    return normalized
  }

  // ===================================
  // 17. カテゴリー一致判定
  // ===================================

  const matchesCategories = (
    question,
    categories,
    excludedCategories = []
  ) => {
    const actualCategory =
      getQuestionCategory(question)

    if (!actualCategory) return false

    const matchesOne = (actual, target) => {
      const normalizedTarget =
        normalizeCategory(target)

      if (
        normalizeText(target) === '__math_all__' ||
        normalizedTarget === '数学'
      ) {
        return (
          actual === '数学' ||
          MATH_CATEGORIES.includes(
            normalizeCategory(actual)
          )
        )
      }

      return (
        normalizeCategory(actual) === normalizedTarget
      )
    }

    const isExcluded = excludedCategories.some(
      (target) =>
        matchesOne(actualCategory, target)
    )

    if (isExcluded) return false

    if (!categories || categories.length === 0) {
      return true
    }

    return categories.some(
      (target) =>
        matchesOne(actualCategory, target)
    )
  }

  // ===================================
  // 18. 検索キーワードを作成
  // ===================================

  const createSearchQuery = (message) => {
    let text = normalizeText(message)

    text = text.replace(
      /(?:\d{1,3}|二十|十[一二三四五六七八九]?|[一二三四五六七八九])\+?問/g,
      ' '
    )

    const removePhrases = [
      '登録されている問題の中から',
      '登録されている問題から',
      '問題の中から',
      '問題に関する',
      '練習問題を出してください',
      '練習問題を出して',
      '問題を出してください',
      '問題を出して',
      '問題をだして',
      '問題出して',
      '問題だして',
      '問題を作って',
      '問題作って',
      'クイズを出して',
      'クイズ出して',
      '出題してください',
      '出題して',
      '練習問題',
      '問題を',
      '問題',
      '出して',
      'だして',
      'ちょうだい',
      'ください',
      'お願いします',
      'お願い',
      'について教えてください',
      'について教えて',
      'について説明して',
      'について解説して',
      'について',
      'に関する',
      '関する',
      '教えてください',
      '教えて',
      '説明してください',
      '説明して',
      '解説してください',
      '解説して',
      '知りたい',
      '詳しく',
      'とは何ですか',
      'とは',
      'じゃなくて',
      'ではなくて',
      'ではなく',
      'じゃなく',
      '以外',
      '除いて',
      '除く',
      'ずつ',
      'それぞれ',
      '各教科',
      '各科目',
      '簡単な',
      '簡単',
      '易しい',
      'やさしい',
      '難しい',
      '難しめ',
      '難しく',
      '基礎',
      '応用',
      '上級',
      '初級',
      '標準',
      '普通',
    ]

    removePhrases.forEach((phrase) => {
      text = text.replaceAll(
        normalizeText(phrase),
        ' '
      )
    })

    const subjectWords = [
      '数学1',
      '数学2',
      '数学3',
      '数学a',
      '数学b',
      '数学c',
      '数一',
      '数二',
      '数三',
      '数Ⅰ',
      '数Ⅱ',
      '数Ⅲ',
      '数1',
      '数2',
      '数3',
      '数a',
      '数b',
      '数c',
      '生物基礎',
      '物理基礎',
      '化学基礎',
      '情報1',
      '英文法',
      '英語コミュニケーション',
      '英コミュ',
      '論評',
      '現代の国語',
      '現代文',
      '日本史',
      '世界史',
      '数学',
      '国語',
      '漢文',
      '古文',
      '英語',
      '生物',
      '物理',
      '化学',
      '地理',
      '歴史',
      '情報',
    ]

    subjectWords
      .sort((a, b) => b.length - a.length)
      .forEach((word) => {
        text = text.replaceAll(
          normalizeText(word),
          ' '
        )
      })

    text = text
      .replace(/^(?:と|の|を|に|は|が|で|や)+/, '')
      .replace(/(?:と|の|を|に|は|が|で|や)+$/, '')

    text = text.replace(/\s+/g, ' ').trim()

    if (
      !text ||
      /^[と の を に は が で や から まで および 及び]+$/.test(
        text
      )
    ) {
      return ''
    }

    return text
  }

  // ===================================
  // 19. 関連問題を検索
  // ===================================

  const findRelevantQuestions = (
    message,
    limit = 3,
    categoryOverride = null
  ) => {
    const categories =
      categoryOverride ??
      detectCategories(message)

    const excludedCategories =
      detectExcludedCategories(message)

    const query = createSearchQuery(message)

    console.log('🔎 出題リクエスト:', {
      message,
      categories,
      excludedCategories,
      query,
      registeredQuestions: questions.length,
    })

    console.log(
      '📚 登録問題のカテゴリー一覧:',
      [
        ...new Set(
          questions.map((question) =>
            JSON.stringify({
              category: question?.category ?? null,
              subject: question?.subject ?? null,
              normalizedCategories: [
                getQuestionCategory(question),
              ],
            })
          )
        ),
      ]
    )

    console.log(
      '📚 登録問題のサンプル:',
      questions.slice(0, 5)
    )

    const candidates = questions.filter(
      (question) =>
        matchesCategories(
          question,
          categories,
          excludedCategories
        )
    )

    const categoryBreakdown = candidates.reduce(
      (result, question) => {
        const category =
          getQuestionCategory(question) || '未分類'

        result[category] = (result[category] || 0) + 1

        return result
      },
      {}
    )

    console.log(
      '📚 カテゴリー一致問題:',
      candidates.length,
      categoryBreakdown
    )

    if (candidates.length === 0) {
      console.warn(
        '指定された教科の問題が見つからなかったため、別教科からの代用は行いません。'
      )

      return []
    }

    let pool = [...candidates]

    if (query) {
      try {
        const searchResults = searchKnowledgeDetailed(
          knowledgeBase,
          query,
          Math.max(20, candidates.length)
        )

        const relevantIds = new Set(
          (searchResults || [])
            .filter(
              (item) =>
                (item.relevanceScore || 0) > 0
            )
            .map((item) => String(item.id))
        )

        const matchedPool = candidates.filter(
          (question, index) => {
            const keys = [
              question.cloudId,
              question.id,
              question.question,
              index,
            ]
              .filter((value) => value != null)
              .map(String)

            return keys.some((key) =>
              relevantIds.has(key)
            )
          }
        )

        if (matchedPool.length > 0) {
          pool = matchedPool

          console.log(
            'キーワード一致問題:',
            matchedPool.length
          )
        } else {
          console.log(
            'キーワード一致問題なし：カテゴリー一致問題を使用',
            candidates.length
          )
        }
      } catch (error) {
        console.error(
          '知識検索に失敗。カテゴリー一致問題を使用:',
          error
        )
      }
    }

    const unseen = pool.filter(
      (question) =>
        !shownQuestionIdsRef.current.has(
          getQuestionKey(question)
        )
    )

    if (unseen.length > 0) {
      pool = unseen
    } else {
      pool = [...pool]

      pool.forEach((question) => {
        shownQuestionIdsRef.current.delete(
          getQuestionKey(question)
        )
      })
    }

    // 学習履歴を使い、間違いが多い問題を優先する。
    // 未回答問題も候補に残し、同じ問題ばかりにならないようにする。
    const recordsWithCurrentQuestionIds = studyRecords.map((record) => {
      const linkedQuestion = getLinkedQuestion(record)
      const currentQuestionId = linkedQuestion?.cloudId ?? linkedQuestion?.id

      return currentQuestionId != null
        ? { ...record, question_id: String(currentQuestionId) }
        : record
    })

    const adaptivePool = rankAdaptiveQuestions(
      pool,
      recordsWithCurrentQuestionIds,
      pool.length
    )

    return adaptivePool.slice(0, limit)
  }

  // ===================================
  // 20. 学習データ分析
  // ===================================

  const getLearningAnalysis = () => {
    const subjectStats = {}
    const questionStats = {}

    let total = 0
    let correct = 0

    studyRecords.forEach((record) => {
      const question = getLinkedQuestion(record)

      if (!question) return

      const subject =
        getQuestionCategory(question) || '未分類'

      // 古いIDで記録された回答も、現在の問題IDにまとめて集計する。
      const questionId = String(
        question.cloudId ?? question.id ?? record.question_id
      )

      if (!subjectStats[subject]) {
        subjectStats[subject] = {
          total: 0,
          correct: 0,
        }
      }

      if (!questionStats[questionId]) {
        questionStats[questionId] = {
          question,
          total: 0,
          correct: 0,
        }
      }

      total++
      subjectStats[subject].total++
      questionStats[questionId].total++

      if (record.is_correct === true) {
        correct++
        subjectStats[subject].correct++
        questionStats[questionId].correct++
      }
    })

    const subjects = Object.entries(subjectStats)
      .map(([subject, stats]) => ({
        subject,
        total: stats.total,
        correct: stats.correct,
        accuracy: Math.round(
          (stats.correct / stats.total) * 100
        ),
      }))
      .sort(
        (a, b) => a.accuracy - b.accuracy
      )

    const weakQuestions = Object.values(questionStats)
      .map((stats) => ({
        ...stats,
        accuracy: Math.round(
          (stats.correct / stats.total) * 100
        ),
      }))
      .filter((item) => item.total >= 2)
      .sort(
        (a, b) => a.accuracy - b.accuracy
      )

    return {
      total,
      correct,
      incorrect: total - correct,
      accuracy:
        total > 0
          ? Math.round((correct / total) * 100)
          : 0,
      subjects,
      weakQuestions,
    }
  }

  // ===================================
  // 21. 苦手分野の優先順位を取得
  // ===================================

  const getWeaknessPriorities = () => {
    const analysis = getLearningAnalysis()

    const weakSubjects = analysis.subjects
      .filter((item) => item.total >= 2)
      .filter((item) => item.accuracy < 80)
      .sort((a, b) => {
        if (a.accuracy !== b.accuracy) {
          return a.accuracy - b.accuracy
        }

        return b.total - a.total
      })

    const weakQuestions = analysis.weakQuestions
      .filter((item) => item.total >= 2)
      .filter((item) => item.accuracy < 80)
      .sort((a, b) => {
        if (a.accuracy !== b.accuracy) {
          return a.accuracy - b.accuracy
        }

        return b.total - a.total
      })

    return {
      weakSubjects,
      weakQuestions,
      analysis,
    }
  }

  // ===================================
  // 22. 学習状況への回答
  // ===================================

  const createLearningResponse = (message) => {
    const analysis = getLearningAnalysis()
    const categories = detectCategories(message)

    if (analysis.total === 0) {
      return (
        'まだ分析できる学習記録がないみたい！🌱\n\n' +
        'まずは問題を解いてみよう！'
      )
    }

    if (categories) {
      const matchedSubjects =
        analysis.subjects.filter((item) =>
          matchesCategories(
            { category: item.subject },
            categories
          )
        )

      if (matchedSubjects.length === 0) {
        return (
          'その教科の学習記録はまだ見つからなかったよ。\n' +
          'まずはその教科の問題を解いてみよう！'
        )
      }

      return (
        `📊 ${matchedSubjects
          .map((item) => item.subject)
          .join('・')}の分析だよ！\n\n` +
        matchedSubjects
          .map(
            (item) =>
              `📘 ${item.subject}\n` +
              `・回答数：${item.total}問\n` +
              `・正解数：${item.correct}問\n` +
              `・正答率：${item.accuracy}%`
          )
          .join('\n\n')
      )
    }

    const subjectDetails = analysis.subjects
      .map(
        (item) =>
          `・${item.subject}：${item.accuracy}%（${item.correct}/${item.total}問）`
      )
      .join('\n')

    const weakDetails = analysis.subjects
      .filter((item) => item.total >= 2)
      .slice(0, 3)
      .map(
        (item) =>
          `・${item.subject}：正答率${item.accuracy}%`
      )
      .join('\n')

    return (
      `📊 StudyAIの学習分析だよ！🌱\n\n` +
      `【全体の学習状況】\n` +
      `・回答数：${analysis.total}問\n` +
      `・正解数：${analysis.correct}問\n` +
      `・不正解数：${analysis.incorrect}問\n` +
      `・全体の正答率：${analysis.accuracy}%\n\n` +
      `【教科別の正答率】\n` +
      `${subjectDetails || 'まだ教科別の記録がないよ'}\n\n` +
      `【復習をおすすめする教科】\n` +
      `${weakDetails || 'まだ分析できるデータがないよ'}`
    )
  }

  // ===================================
  // 23. 最近の学習傾向分析
  // ===================================

  const createRecentLearningTrendResponse = () => {
    const memory = normalizeLongTermMemory(
      longTermMemory
    )

    const recentResults = memory.recentResults || []
    const subjectStats = memory.subjectStats || {}

    if (
      memory.totalAnswered === 0 ||
      recentResults.length === 0
    ) {
      return (
        'まだ最近の学習傾向を分析できる記録が少ないみたい！🌱\n\n' +
        '問題を解いていくと、得意分野や苦手分野、最近の学習傾向を分析できるようになるよ！'
      )
    }

    const recentCorrect = recentResults.filter(
      (item) => item.isCorrect === true
    ).length

    const recentIncorrect =
      recentResults.length - recentCorrect

    const recentAccuracy = Math.round(
      (recentCorrect / recentResults.length) * 100
    )

    const subjectDetails = Object.entries(subjectStats)
      .map(([subject, stats]) => {
        const total = Number(stats.total) || 0
        const correct = Number(stats.correct) || 0

        return {
          subject,
          total,
          correct,
          incorrect: total - correct,
          accuracy:
            total > 0
              ? Math.round((correct / total) * 100)
              : 0,
        }
      })
      .filter((item) => item.total > 0)
      .sort((a, b) => a.accuracy - b.accuracy)

    const recentSubjects = {}

    recentResults.forEach((item) => {
      const subject = item.subject || '未分類'

      if (!recentSubjects[subject]) {
        recentSubjects[subject] = {
          total: 0,
          correct: 0,
        }
      }

      recentSubjects[subject].total++

      if (item.isCorrect === true) {
        recentSubjects[subject].correct++
      }
    })

    const recentSubjectText = Object.entries(
      recentSubjects
    )
      .map(([subject, stats]) => {
        const accuracy = Math.round(
          (stats.correct / stats.total) * 100
        )

        return (
          `・${subject}：${accuracy}% ` +
          `（${stats.correct}/${stats.total}問）`
        )
      })
      .join('\n')

    const weakSubjects = subjectDetails
      .filter((item) => item.total >= 2)
      .slice(0, 3)

    const weakSubjectText = weakSubjects.length > 0
      ? weakSubjects
          .map(
            (item) =>
              `・${item.subject}：正答率${item.accuracy}%`
          )
          .join('\n')
      : 'まだ教科ごとの傾向を判断するには記録が少ないよ。'

    let advice = ''

    if (recentAccuracy >= 80) {
      advice =
        '最近は正答率が高く、順調に理解できているみたい！応用問題にも少しずつ挑戦してみよう！'
    } else if (recentAccuracy >= 60) {
      advice =
        '基本的な内容は身についてきているね！間違えた問題を中心に復習すると、さらに安定しそうだよ！'
    } else {
      advice =
        '最近は復習すると伸びそうな部分がありそうだよ！間違えた問題の解説を確認して、基礎から整理してみよう！'
    }

    return (
      `📊 最近の学習傾向を分析したよ！🌱\n\n` +
      `【最近の学習結果】\n` +
      `・分析対象：直近${recentResults.length}問\n` +
      `・正解：${recentCorrect}問\n` +
      `・不正解：${recentIncorrect}問\n` +
      `・最近の正答率：${recentAccuracy}%\n\n` +
      `【最近取り組んだ教科】\n` +
      `${recentSubjectText || 'まだ記録がないよ'}\n\n` +
      `【復習をおすすめする教科】\n` +
      `${weakSubjectText}\n\n` +
      `【StudyAIからのアドバイス】\n` +
      `${advice}\n\n` +
      `これまでの累計回答数は${memory.totalAnswered}問だよ！`
    )
  }

  // ===================================
  // 24. 苦手分野分析・復習アドバイス
  // ===================================

  const createWeaknessResponse = (message) => {
    const {
      analysis,
    } = getWeaknessPriorities()

    const categories = detectCategories(message)
    const intelligenceProfile = analyzeLearningProfile(
      longTermMemory,
      studyRecords.map((record) => {
        const linkedQuestion = getLinkedQuestion(record)
        return {
          ...record,
          question: linkedQuestion?.question || record.question || record.question_text || '',
          subject: linkedQuestion ? getQuestionCategory(linkedQuestion) : (record.subject || record.category || '未分類'),
          questionData: linkedQuestion || null,
          difficulty: linkedQuestion?.difficulty || record.difficulty || '未設定',
          type: linkedQuestion?.type || record.type || '未設定',
        }
      })
    )

    if (analysis.total === 0) {
      return (
        '苦手分野を分析するには、まず学習記録が必要だよ！🌱\n\n' +
        '問題を解いていくと、正答率や間違えた問題から苦手分野を見つけられるようになるよ！'
      )
    }

    let subjects = analysis.subjects

    if (categories) {
      subjects = subjects.filter((item) =>
        matchesCategories(
          { category: item.subject },
          categories
        )
      )
    }

    if (subjects.length === 0) {
      return (
        'その教科の学習記録がまだ見つからなかったよ。\n' +
        'まずはその教科の問題を解いてみよう！'
      )
    }

    const prioritizedSubjects = subjects
      .filter((item) => item.total >= 2)
      .sort((a, b) => a.accuracy - b.accuracy)

    const selectedWeakSubjects = prioritizedSubjects
      .filter((item) => item.accuracy < 80)
      .slice(0, 3)

    const selectedWeakQuestions = analysis.weakQuestions
      .filter((item) =>
        matchesCategories(
          item.question,
          categories
        )
      )
      .filter((item) => item.total >= 2)
      .filter((item) => item.accuracy < 80)
      .slice(0, 5)

    const subjectText = selectedWeakSubjects.length > 0
      ? selectedWeakSubjects
          .map((item, index) => {
            let level = '復習おすすめ'

            if (item.accuracy < 40) {
              level = '優先的に復習'
            } else if (item.accuracy < 60) {
              level = '重点的に復習'
            }

            return (
              `${index + 1}. ${item.subject}\n` +
              `   正答率：${item.accuracy}%\n` +
              `   回答数：${item.total}問\n` +
              `   正解数：${item.correct}問\n` +
              `   判定：${level}`
            )
          })
          .join('\n\n')
      : '現在、明確な苦手教科は見つかっていないよ！'

    const questionText = selectedWeakQuestions.length > 0
      ? selectedWeakQuestions
          .map((item, index) => (
            `${index + 1}. ${item.question.question}\n` +
            `   正答率：${item.accuracy}%\n` +
            `   回答数：${item.total}問`
          ))
          .join('\n\n')
      : '同じ問題を複数回解いた記録がまだ少ないよ。'

    const insufficientSubjects = subjects.filter(
      (item) => item.total < 2
    )

    const advice = selectedWeakSubjects.length > 0
      ? (
          `今は「${selectedWeakSubjects[0].subject}」を優先して復習するのがおすすめ！\n` +
          '間違えた問題の解説を読み、もう一度自力で解けるか確認してみよう。'
        )
      : (
          '今のところ大きな苦手分野は見つかっていないよ！\n' +
          '引き続きいろいろな教科の問題に挑戦して、分析データを増やそう！'
        )

    return (
      `🎯 StudyAIの苦手分野分析だよ！🌱\n\n` +
      `【学習データ】\n` +
      `・分析した回答数：${analysis.total}問\n` +
      `・全体の正答率：${analysis.accuracy}%\n\n` +
      `【復習の優先順位】\n` +
      `${subjectText}\n\n` +
      `【特に復習したい問題】\n` +
      `${questionText}\n\n` +
      `【データがまだ少ない教科】\n` +
      `${
        insufficientSubjects.length > 0
          ? insufficientSubjects
              .map((item) =>
                `・${item.subject}：${item.total}問`
              )
              .join('\n')
          : '十分な回答データがあるよ！'
      }\n\n` +
      `【StudyAIからの復習アドバイス】\n` +
      `${advice}\n\n` +
      `「苦手分野の復習問題を出して」と送ると、` +
      `苦手な教科から復習問題を出題できるよ！` +
      `\n\n【単元・知識ごとの分析】\n` +
      (intelligenceProfile.weakTopics.length
        ? intelligenceProfile.weakTopics.slice(0, 5).map((item) =>
            `・${item.topic}：不正解に関連した回数 ${item.mistakes}回`
          ).join('\n')
        : '・単元を特定するには、もう少し学習記録が必要だよ。') +
      `\n\n【復習を優先したい問題】\n` +
      (intelligenceProfile.reviewQueue.some((item) => String(item.question || '').trim())
        ? intelligenceProfile.reviewQueue
            .filter((item) => String(item.question || '').trim())
            .slice(0, 4)
            .map((item) =>
              `・${item.question}（正答率${item.accuracy}%／${item.total}回回答）`
            ).join('\n')
        : intelligenceProfile.reviewQueue.length
          ? '・問題データとの紐づけを確認できない記録があるよ。問題一覧を再読み込みしてね。'
          : '・今の記録からは優先問題を特定できなかったよ。')
    )
  }

  // ===================================
  // 25. 正解を文字列にする
  // ===================================

  const getCorrectAnswerText = (question) => {
    if (
      Array.isArray(question.correctAnswers) &&
      question.correctAnswers.length > 0 &&
      Array.isArray(question.options)
    ) {
      return question.correctAnswers
        .map((index) => question.options[index])
        .filter(Boolean)
        .join('、')
    }

    return String(
      question.answer ||
      '正解が登録されていません'
    )
  }

  // ===================================
  // 26. 問題の解説
  // ===================================

  const createQuestionExplanation = (
    questionRecord
  ) => {
    if (!questionRecord) {
      return (
        'まだ解いた問題が見つからなかったよ。\n' +
        'まず問題を解いてから、もう一度このショートカットを押してね！'
      )
    }

    const question =
      questionRecord.question &&
      typeof questionRecord.question === 'object'
        ? questionRecord.question
        : questionRecord

    const explanation = String(
      question.explanation || ''
    ).trim()

    const answer = getCorrectAnswerText(question)

    const userAnswer =
      questionRecord.userAnswer || '記録なし'

    const hasResult =
      typeof questionRecord.isCorrect === 'boolean'

    return (
      `📘 問題を解説するね！\n\n` +
      `【問題】\n${question.question || '問題文がありません'}\n\n` +
      `【あなたの回答】\n${userAnswer}\n` +
      (hasResult
        ? `【判定】\n${questionRecord.isCorrect ? '正解！' : '不正解'}\n\n`
        : '') +
      `【正解】\n${answer}\n\n` +
      `【解説】\n` +
      `${explanation || 'この問題には登録された解説がまだないよ。問題の内容について、続けて質問してね！'}`
    )
  }

  // ===================================
  // 27. 登録問題についての説明
  // ===================================

  const createKnowledgeResponse = (message) => {
    const results = findRelevantQuestions(
      message,
      3
    )
    const evidencePlan = buildEvidencePlan(
      message,
      knowledgeBase,
      3
    )

    if (results.length === 0) {
      return (
        '登録されている問題の中から、関連する内容を見つけられなかったよ。\n\n' +
        '別の言葉で質問してみてね！'
      )
    }

    const details = results
      .map((question, index) => {
        const explanation = String(
          question.explanation || ''
        ).trim()

        const answer = getCorrectAnswerText(question)

        return (
          `【関連する問題 ${index + 1}】\n` +
          `${question.question}\n\n` +
          `正解：${answer}\n` +
          `解説：${explanation || '解説はまだ登録されていないよ。'}`
        )
      })
      .join('\n\n━━━━━━━━━━━━━━\n\n')

    const confidenceLabel = evidencePlan.confidence === 'high'
      ? '根拠の一致度：高'
      : evidencePlan.confidence === 'medium'
        ? '根拠の一致度：中'
        : '根拠の一致度：低（参考情報として確認してね）'

    return (
      `🔎 登録されている知識から関連する内容を見つけたよ！\n` +
      `${confidenceLabel}\n\n` +
      details
    )
  }

  // ===================================
  // 28. 説明リクエストの判定
  // ===================================

  // 登録問題を検索してほしいと明示された場合だけ、
  // 登録問題データベースを検索する。
  const isRegisteredKnowledgeRequest = (message) => {
    const text = normalizeText(message)

    const keywords = [
      '登録問題',
      '登録されている問題',
      '登録した問題',
      '登録知識',
      '問題一覧',
      '登録内容',
    ]

    return keywords.some((word) =>
      text.includes(normalizeText(word))
    )
  }

  // 「わかりやすく説明して」など、
  // 説明対象が指定されていないリクエストを判定する。
  const isGenericExplanationRequest = (message) => {
    let text = normalizeText(message)

    const removePhrases = [
      'わかりやすく',
      '分かりやすく',
      '詳しく',
      '簡単に',
      '簡潔に',
      '丁寧に',
      'わかりやすい',
      '説明してください',
      '説明して',
      '解説してください',
      '解説して',
      '教えてください',
      '教えて',
      '知りたい',
      'お願い',
      'お願いします',
      'ください',
      'してほしい',
      'して欲しい',
      'して',
      'について',
      'とは',
      'を',
      'の',
      'これ',
      'それ',
      'このこと',
      'そのこと',
      'この内容',
      'その内容',
    ]

    removePhrases.forEach((phrase) => {
      text = text.replaceAll(
        normalizeText(phrase),
        ''
      )
    })

    return text.trim().length === 0
  }

  // ===================================
  // 29. クイックメニュー送信
  // ===================================

  const sendQuickMessage = (message) => {
    if (
      isSending ||
      isLoadingMessages ||
      isLoadingMemory ||
      !userId
    ) {
      return
    }

    setInput(message)
    handleSend(null, message)
  }

  // ===================================
  // 30. メッセージ送信
  // ===================================

  const handleSend = async (
    event,
    presetMessage = null
  ) => {
    event?.preventDefault()

    const message = String(
      presetMessage ?? input
    ).trim()
    const imageToSend = presetMessage ? null : selectedImage

    if (
      (!message && !imageToSend) ||
      isSending ||
      isLoadingMessages ||
      isLoadingMemory
    ) {
      return
    }

    if (!userId) {
      alert('ログイン情報を確認できませんでした。')
      return
    }

    setIsSending(true)
    const thinkingStartedAt = Date.now()
    const showThinking = async (status, file) => {
      setThinkingStatus(status)
      setThinkingFile(file)
      await new Promise((resolve) => setTimeout(resolve, 0))
    }

    await showThinking(
      'メッセージの内容を分析しています…',
      'ChatAI.jsx'
    )

    const userMessage = {
      role: 'user',
      text: message || (imageToSend?.kind === 'image' ? '写真を送信しました。' : 'ファイルを送信しました。'),
      ...(imageToSend?.kind === 'image' ? { imageDataUrl: imageToSend.dataUrl } : {}),
    }

    // 勉強と関係のない下ネタは、知識学習・通常回答・未対応フレーズ報告へ渡さない。
    if (isInappropriateOffTopicMessage(message)) {
      const responseMessage = {
        role: 'ai',
        text:
          'StudyAIは、ピュアな勉強用アシスタントだよ！🌱\n' +
          'そのような内容には反応しないように制限されているよ！！！\n\n' +
          '勉強に関する質問なら、いつでも答えるよ！',
      }

      try {
        const { error } = await supabase
          .from('chat_messages')
          .insert([
            {
              user_id: userId,
              role: 'user',
              content: userMessage.text,
              metadata: { session_id: currentSessionId },
            },
            {
              user_id: userId,
              role: 'assistant',
              content: responseMessage.text,
              metadata: { session_id: currentSessionId },
            },
          ])

        if (error) throw error

        setMessages((prev) => [
          ...prev,
          userMessage,
          responseMessage,
        ])
        setInput('')
      setSelectedImage(null)
      if (imageInputRef.current) imageInputRef.current.value = ''
      } catch (error) {
        console.error('メッセージ保存に失敗:', error)
        alert('メッセージを保存できませんでした。\n' + error.message)
      } finally {
        setIsSending(false)
        setThinkingStatus('')
        setThinkingFile('')
      }

      return
    }

    // 会話の回答が完成した後に、質問と回答をまとめて自律学習へ渡す。
    // これにより、単なる質問文だけでなく復習用メモ候補も作成できる。
    try {
      const parsedRequest =
        parseJapaneseRequest(message, messages) || {}

      const lowerMessage = normalizeText(message)

      const detectedTestSubjects = getRequestedSubjects(
        message,
        Array.isArray(parsedRequest.subjects) ? parsedRequest.subjects : []
      )
      // 明示的な生成表現はローカルで検出し、問題の出題方法はCloudflareに判定させる。
      let isGeminiGenerationRequest =
        /生成/.test(lowerMessage) &&
        !/生成(?:しないで|しなくていい|しなくてよい|不要|中止|やめて)/.test(lowerMessage)

      const isQuestionRoutingCandidate =
        !isWeaknessReviewRequest(message) &&
        !/確認テスト|実力テスト|模擬テスト/.test(lowerMessage) &&
        !/解説|説明|教えて|求めよ|求めて|計算して|解いて|文字で解きたい/.test(lowerMessage) &&
        (
          parsedRequest.intent === 'question' ||
          (parsedRequest.intent === 'follow_up' && Boolean(parsedRequest.conversation?.previousQuestionRequest)) ||
          isQuestionCommand(message) ||
          (/問題|クイズ|出題/.test(lowerMessage) && /生成|作|出して|だして|選んで|ください|お願い/.test(lowerMessage))
        )

      let cloudflareQuestionRoute = null
      if (isQuestionRoutingCandidate) {
        await showThinking(
          'Cloudflareが問題の出し方を判定しています…',
          'StudyAI → Cloudflare Workers AI'
        )

        const classifierConversation = messages
          .slice(-4)
          .filter((item) => item?.role === 'user' || item?.role === 'ai' || item?.role === 'assistant')
          .map((item) => ({
            role: item.role,
            text: String(item.text || '').slice(0, 350),
          }))
          .filter((item) =>
            item.text &&
            !/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/.test(item.text) &&
            !/(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+/i.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )

        try {
          const { data: routeResult, error: routeError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                mode: 'classify_question_route',
                message,
                conversation: classifierConversation,
              },
            })

          if (routeError) throw routeError

          if (
            routeResult?.success === true &&
            routeResult.isQuestionRequest === true &&
            typeof routeResult.useRegisteredQuestions === 'boolean'
          ) {
            isGeminiGenerationRequest = !routeResult.useRegisteredQuestions
            cloudflareQuestionRoute = routeResult.useRegisteredQuestions ? 'registered' : 'generate'
            console.info('Cloudflare question route classified:', {
              route: cloudflareQuestionRoute,
              confidence: routeResult.confidence || 'unknown',
            })
          } else if (routeResult?.success === true && routeResult.isQuestionRequest === false) {
            cloudflareQuestionRoute = 'other'
          } else {
            throw new Error(routeResult?.error || 'Cloudflareの出題判定結果が不正です。')
          }
        } catch (routeError) {
          // 判定AIに接続できない場合は既存のローカル判定を維持し、誤生成を防ぐ。
          console.warn('Cloudflare question route classification failed; using safe local routing:', routeError)
        }
      }

      const isPersonalizedTestRequest = !isGeminiGenerationRequest && (
        isAwaitingTestSubject
          ? detectedTestSubjects.length > 0 || /キャンセル|やめる|取り消し/.test(lowerMessage)
          : /確認テスト|実力テスト|模擬テスト/.test(lowerMessage) &&
            /作|作成|出して|お願い|つくって/.test(lowerMessage)
      )

      const isGeminiQuestionGenerationRequest =
        isGeminiGenerationRequest &&
        /問題|クイズ|出題|テスト/.test(lowerMessage)

      // 「文字で解きたい」は、数値計算なしの物理・熱分野の記述問題を出す専用リクエスト。
      const isTextOnlyHeatRequest =
        lowerMessage.includes('文字で解きたい')

      const isQuestionFollowUp =
        parsedRequest.intent === 'follow_up' &&
        Boolean(
          parsedRequest.conversation
            ?.previousQuestionRequest
        ) &&
        (
          lowerMessage.includes('もっと難しく') ||
          lowerMessage.includes('難しくして') ||
          lowerMessage.includes('簡単にして') ||
          lowerMessage.includes('レベルを上げて') ||
          lowerMessage.includes('同じ条件') ||
          lowerMessage.includes('次は')
        )

      const intent = isQuestionFollowUp
        ? 'question'
        : parsedRequest.intent === 'follow_up'
          ? analyzeIntent(message)
          : parsedRequest.intent

      // Cloudflareが登録済み問題を選ぶと判定した場合だけ、ローカルの問題選択ルートへ送る。
      const questionCommand = !isGeminiGenerationRequest && (
        cloudflareQuestionRoute === 'registered' ||
        parsedRequest.intent === 'question' ||
        isQuestionFollowUp ||
        isQuestionCommand(message) ||
        isTextOnlyHeatRequest
      )

      const isExplanationRequest =
        lowerMessage.includes('解説') ||
        lowerMessage.includes('説明') ||
        lowerMessage.includes('教えて')

      const isRecentTrendRequest =
        isLearningTrendRequest(message)

      const isWeaknessReview =
        isWeaknessReviewRequest(message)

      const isLatestAnsweredRequest =
        lowerMessage.includes('今解いた問題') ||
        lowerMessage.includes('最後に解いた問題') ||
        lowerMessage.includes('直近で解いた問題')

      const isCurrentQuestionRequest = [
        'この問題',
        'その問題',
        'さっきの問題',
        '今の問題',
        'これを解説',
        'この問題の',
      ].some((word) =>
        lowerMessage.includes(normalizeText(word))
      )

      // 数値・条件を含む具体的な計算問題は、直前のAI出題カードではなく
      // 今回ユーザーが送った問題文そのものをGeminiに解かせる。
      const isDirectProblemSolveRequest =
        /(?:求めよ|求めて|計算して|計算せよ|解決して|解いて|解き方を教えて|答えを出して)/.test(lowerMessage) &&
        /[0-9０-９]|画素|fps|ビット|byte|バイト|mb|gb|kg|cm|m\/s|％|%/.test(lowerMessage)

      // アプリの操作方法は、ローカルの推測回答ではなく共通操作ガイドを持つAI経路へ送る。
      const isAppUsageRequest =
        /このアプリの使い方|studyaiの使い方|アプリの使い方|操作方法を教えて/.test(lowerMessage)

      // 保存済みの個人知識を、質問への回答前に検索する。
      // 問題出題や直近問題の解説では既存処理を優先する。
      let retrievedPersonalKnowledge = []

      if (
        !questionCommand &&
        !isAppUsageRequest &&
        !isWeaknessReview &&
        !isLatestAnsweredRequest &&
        !isCurrentQuestionRequest
      ) {
        await showThinking(
          '保存済みの個人知識を検索しています…',
          'ChatAI.jsx → autonomousLearning.js'
        )
        try {
          const memoryResult = await searchPersonalKnowledge({
            query: message,
            limit: 30,
          })

          if (memoryResult?.success) {
            retrievedPersonalKnowledge = (
              memoryResult.data || []
            )
              .filter((item) => item.relevanceScore >= 4)
              .slice(0, 3)
          }
        } catch (memoryError) {
          // 記憶検索が失敗しても、通常のチャットは止めない。
          console.warn(
            '保存済み知識の検索をスキップ:',
            memoryError
          )
        }
      }

      const appendPersonalKnowledge = (answer) => {
        if (!retrievedPersonalKnowledge.length) {
          return answer
        }

        const memoryDetails = retrievedPersonalKnowledge
          .map((item, index) => (
            `・${index + 1}. ${item.content}`
          ))
          .join('\n')

        return (
          answer +
          '\n\n🌱 【以前に学習・保存した関連知識】\n' +
          memoryDetails +
          '\n\nこの記憶も参考にして、必要ならさらに質問してね！'
        )
      }

      // ===================================
      // Level 3：質問分解・知識照合・回答検証
      // ===================================

      let latestReasoningDiagnostics = null

      const createReasonedResponse = async (query) => {
        await showThinking(
          '質問を小さな要素に分解しています…',
          'ChatAI.jsx → reasoningEngine.js'
        )

        const reasoningPlan = buildReasoningPlan(query)

        await showThinking(
          '登録済みの問題・解説と照合しています…',
          'reasoningEngine.js → knowledgeBase.js'
        )

        const evidence = rankReasoningEvidence(
          reasoningPlan,
          knowledgeBase,
          4
        )

        await showThinking(
          '回答の関連性と抜け漏れを確認しています…',
          'reasoningEngine.js → aiEngine.js'
        )

        const localDraft = generateResponse(query, {
          longTermMemory,
          personalKnowledge: retrievedPersonalKnowledge,
          messages,
        })
        const skillResult = applyActiveStudyAISkill(query, localDraft, {
          intent: analyzeIntent(query),
        })
        const draft = skillResult.response
        if (skillResult.applied) {
          console.info('StudyAI 承認済みスキルを適用:', skillResult.skill)
        }

        const answer = appendPersonalKnowledge(
          attachReasoningEvidence(draft, evidence)
        )

        const verification = verifyReasonedAnswer(
          answer,
          reasoningPlan
        )

        latestReasoningDiagnostics = {
          verification,
          keyTerms: reasoningPlan.keyTerms,
          evidenceCount: evidence.length,
        }

        console.info('🌱 StudyAI Level 3 思考結果:', {
          intent: reasoningPlan.intent,
          subQuestionCount: reasoningPlan.subQuestions.length,
          searchTerms: reasoningPlan.keyTerms,
          evidenceCount: evidence.length,
          verification,
        })

        return answer
      }

      let responseMessage
      let usedGeminiForUnknownPhrase = false

      // 暗記モードで現在解いている問題へのヒント依頼は、共有された出題内容を最優先で参照する。
      const isActiveStudyHintRequest =
        Boolean(activeStudyQuestion?.question) &&
        /今解いている問題|今解いてる問題|現在解いている問題|現在の問題|この問題のヒント|ヒントを教えて|ヒントちょうだい|ヒントください/.test(message)

      if (isActiveStudyHintRequest) {
        await showThinking(
          '暗記モードの現在の問題を確認しています…',
          'ChatAI.jsx → 現在の学習問題'
        )

        const activeQuestionPrompt =
          'あなたはStudyAIの学習ヒント担当です。ユーザーが暗記モードで現在解いている問題についてヒントを求めています。必ず以下の現在の問題だけを対象に回答してください。' +
          '\n\n【現在の問題】\n' +
          '問題文：' + String(activeStudyQuestion.question || '').slice(0, 1800) +
          '\nカテゴリー：' + String(activeStudyQuestion.category || '未分類') +
          '\n章：' + String(activeStudyQuestion.chapter || '未設定') +
          '\n問題形式：' + String(activeStudyQuestion.type || 'written') +
          '\n選択肢：' + (Array.isArray(activeStudyQuestion.options) ? activeStudyQuestion.options.join(' / ') : '') +
          '\n正解（ヒント作成の内部参考。ユーザーに直接明かさない）：' + String(activeStudyQuestion.answer || '').slice(0, 1000) +
          '\n解説（ヒント作成の内部参考）：' + String(activeStudyQuestion.explanation || '').slice(0, 1400) +
          '\n\n【回答ルール】\n' +
          '・今の問題に直接関係するヒントだけを出す。別の問題を推測しない。\n' +
          '・最初は答えを明かさず、考える方向や注目する用語を短く示す。\n' +
          '・必要なら「ヒント1」「もう少しヒント」「最後のヒント」のように段階的に説明する。\n' +
          '・ユーザーが答えそのものを明確に求めた場合だけ、答えと理由を説明する。\n' +
          '・問題文が不足している場合は、勝手に補わずその旨を伝える。\n\n' +
          'ユーザーの依頼：' + message

        try {
          const { data: hintResult, error: hintError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                message: activeQuestionPrompt,
                conversation: [],
                allowLearning: false,
              },
            })

          if (hintError) throw hintError
          if (
            !hintResult?.success ||
            typeof hintResult.answer !== 'string' ||
            !hintResult.answer.trim()
          ) {
            throw new Error(hintResult?.error || 'AIからヒントを取得できませんでした。')
          }

          responseMessage = {
            role: 'ai',
            text: '📘 【今解いている問題のヒント】\n' + hintResult.answer.trim(),
          }
        } catch (hintError) {
          console.warn('現在の問題のAIヒント取得に失敗。ローカルAIへ切り替えます:', hintError)
          const localHint = generateResponse(activeQuestionPrompt, {
            longTermMemory,
            messages,
          })
          responseMessage = {
            role: 'ai',
            text: '📘 【今解いている問題のヒント】\n' + localHint,
          }
        }
      }


      // ===================================
      // AIが学習統計と保存済み問題を分析して作る個別確認テスト
      // ===================================
      else if (isPersonalizedTestRequest) {
        if (isAwaitingTestSubject && /キャンセル|やめる|取り消し/.test(lowerMessage)) {
          setIsAwaitingTestSubject(false)
          responseMessage = {
            role: 'ai',
            text: '確認テストの作成をキャンセルしたよ！必要になったら、いつでも「確認テストを作って」と言ってね。🌱',
          }
        } else {
          const targetSubject = detectedTestSubjects[0] || ''
          if (!targetSubject) {
            setIsAwaitingTestSubject(true)
            responseMessage = {
              role: 'ai',
              text: 'もちろん！！🤖🌱\n\n何の教科の確認テストを作る？\n例：生物、物理、数学、歴史、情報、英語 など\n\n教科を教えてくれたら、保存されている問題と学習統計をまとめて分析して、あなた専用の大問5つ程度のテストを作るよ！',
            }
          } else {
            setIsAwaitingTestSubject(false)
            await showThinking(
              targetSubject + 'の保存済み問題と学習統計をすべて照合しています…',
              'ChatAI.jsx → 学習統計分析 → Supabase Edge Function → AI'
            )

            const subjectCategories = categoriesForSubject(targetSubject, message)
            const subjectQuestions = questions.filter((question) =>
              matchesCategories(question, subjectCategories)
            )

            if (!subjectQuestions.length) {
              responseMessage = {
                role: 'ai',
                text: targetSubject + 'の保存済み問題がまだ見つからなかったよ。問題を登録してから、もう一度確認テストを作ってね！',
              }
            } else {
              const analysis = getLearningAnalysis()
              const perQuestionStats = new Map()
              studyRecords.forEach((record) => {
                const linked = getLinkedQuestion(record)
                if (!linked) return
                const key = String(linked.cloudId ?? linked.id ?? linked.question ?? '')
                if (!key) return
                const current = perQuestionStats.get(key) || {
                  subject: getQuestionCategory(linked) || '未分類',
                  attempts: 0,
                  correct: 0,
                  incorrect: 0,
                  lastAnsweredAt: null,
                }
                current.attempts += 1
                if (record.is_correct === true) current.correct += 1
                else current.incorrect += 1
                const answeredAt = record.created_at || record.answered_at || null
                if (answeredAt && (!current.lastAnsweredAt || new Date(answeredAt).getTime() > new Date(current.lastAnsweredAt).getTime())) {
                  current.lastAnsweredAt = answeredAt
                }
                perQuestionStats.set(key, current)
              })

              const questionCatalog = subjectQuestions.map((question, index) => {
                const key = String(question.cloudId ?? question.id ?? question.question ?? '')
                const stats = perQuestionStats.get(key) || { attempts: 0, correct: 0, incorrect: 0, lastAnsweredAt: null }
                return {
                  index,
                  subject: getQuestionCategory(question) || targetSubject,
                  chapter: String(question.chapter || question.unit || question.topic || '').slice(0, 80),
                  type: String(question.type || 'written').slice(0, 24),
                  difficulty: ['basic', 'standard', 'advanced'].includes(question.difficulty) ? question.difficulty : 'standard',
                  question: String(question.question || '').slice(0, 500),
                  options: Array.isArray(question.options) ? question.options.slice(0, 8).map((option) => String(option).slice(0, 100)) : [],
                  answer: String(question.answer || '').slice(0, 250),
                  explanation: String(question.explanation || '').slice(0, 350),
                  requiredKeywords: Array.isArray(question.requiredKeywords) ? question.requiredKeywords.slice(0, 8).map((item) => String(item).slice(0, 60)) : [],
                  stats: {
                    attempts: stats.attempts,
                    correct: stats.correct,
                    incorrect: stats.incorrect,
                    accuracy: stats.attempts ? Math.round(stats.correct / stats.attempts * 100) : null,
                    lastAnsweredAt: stats.lastAnsweredAt,
                  },
                }
              }).filter((item) => item.question && item.answer)

              const learnerStats = {
                totalAnswered: analysis.total,
                totalCorrect: analysis.correct,
                totalIncorrect: analysis.incorrect,
                overallAccuracy: analysis.accuracy,
                subjectStats: analysis.subjects,
                questionStats: Array.from(perQuestionStats.values()).map((item) => ({
                  subject: item.subject || '未分類',
                  attempts: item.attempts,
                  correct: item.correct,
                  incorrect: item.incorrect,
                  accuracy: item.attempts ? Math.round(item.correct / item.attempts * 100) : 0,
                })),
                weakQuestions: analysis.weakQuestions.map((item) => ({
                  subject: getQuestionCategory(item.question) || '未分類',
                  question: String(item.question?.question || '').slice(0, 180),
                  attempts: item.total,
                  correct: item.correct,
                  accuracy: item.accuracy,
                })),
                recentResults: studyRecords.slice(-40).map((record) => {
                  const linked = getLinkedQuestion(record)
                  return {
                    subject: linked ? getQuestionCategory(linked) : (record.subject || record.category || '未分類'),
                    isCorrect: record.is_correct === true,
                    answeredAt: record.created_at || record.answered_at || null,
                  }
                }),
                longTermMemory: {
                  totalAnswered: Number(longTermMemory.totalAnswered) || 0,
                  totalCorrect: Number(longTermMemory.totalCorrect) || 0,
                  subjectStats: longTermMemory.subjectStats || {},
                  recentResults: Array.isArray(longTermMemory.recentResults) ? longTermMemory.recentResults.slice(-30) : [],
                },
              }

              try {
                const { data: testResult, error: testError } = await supabase.functions.invoke(
                  'studyai-gemini-assistant',
                  {
                    body: {
                      mode: 'personalized_test',
                      message,
                      subject: targetSubject,
                      requestedCount: 5,
                      questionCatalog,
                      learnerStats,
                    },
                  }
                )
                if (testError) throw testError
                if (!testResult?.success || !Array.isArray(testResult.selected)) {
                  throw new Error(testResult?.error || 'AIが確認テストを作成できませんでした。')
                }

                // 大問（セクション）ごとに小問をまとめ、定期テストと同じ階層で表示する。
                const selectedQuestions = testResult.selected
                  .map((generatedQuestion) => {
                    const rawSourceIndex = Number(generatedQuestion?.sourceIndex)
                    if (!generatedQuestion?.question || !generatedQuestion?.answer) return null

                    // AIが返すsourceIndexが「絞り込み後の配列位置」でも
                    // 「保存済み問題の元index」でも対応できるように解決する。
                    const catalogEntry =
                      (Number.isInteger(rawSourceIndex) ? questionCatalog[rawSourceIndex] : null) ||
                      questionCatalog.find((entry) => Number(entry.index) === rawSourceIndex) ||
                      null
                    const originalIndex = Number(catalogEntry?.index)
                    const original =
                      (Number.isInteger(originalIndex) ? subjectQuestions[originalIndex] : null) ||
                      (catalogEntry ? subjectQuestions.find((item) =>
                        String(item.cloudId ?? item.id ?? item.question ?? '') ===
                        String(catalogEntry.question || '')
                      ) : null) ||
                      catalogEntry
                    if (!original) {
                      console.warn('AI確認テストの出典問題を解決できませんでした:', {
                        sourceIndex: generatedQuestion?.sourceIndex,
                        catalogLength: questionCatalog.length,
                        savedQuestionCount: subjectQuestions.length,
                      })
                      return null
                    }
                    return {
                      ...original,
                      // 保存済み問題の文章を再利用せず、AIが新規作成した問題・正答・解説で上書きする。
                      question: String(generatedQuestion.question).slice(0, 1200),
                      type: generatedQuestion.type || 'written',
                      options: Array.isArray(generatedQuestion.options) ? generatedQuestion.options : [],
                      answer: String(generatedQuestion.answer).slice(0, 800),
                      correctAnswers: Array.isArray(generatedQuestion.correctAnswers) ? generatedQuestion.correctAnswers : [],
                      explanation: String(generatedQuestion.explanation || '').slice(0, 1800),
                      requiredKeywords: Array.isArray(generatedQuestion.requiredKeywords) ? generatedQuestion.requiredKeywords : [],
                      difficulty: ['basic', 'standard', 'advanced'].includes(generatedQuestion.difficulty)
                        ? generatedQuestion.difficulty
                        : 'standard',
                      isPersonalizedTestQuestion: true,
                      questionGroupNo: Math.max(1, Number(generatedQuestion.groupNo) || 1),
                      questionSubNo: Math.max(1, Number(generatedQuestion.subNo) || 1),
                      questionGroupTitle: String(generatedQuestion.groupTitle || '').slice(0, 80),
                      personalizedSelectionReason: String(generatedQuestion.reason || '').slice(0, 220),
                      personalizedSourceIndex: Number(generatedQuestion.sourceIndex),
                    }
                  })
                  .filter(Boolean)
                  .slice(0, 20)

                if (!selectedQuestions.length) {
                  throw new Error('AIが保存済み問題から有効な問題を選べませんでした。')
                }

                lastShownQuestionsRef.current = selectedQuestions
                selectedQuestions.forEach((question) => shownQuestionIdsRef.current.add(getQuestionKey(question)))
                const groupCount = Math.max(...selectedQuestions.map((question) => question.questionGroupNo || 1))
                const reasons = [...new Map(selectedQuestions.map((question) => [
                  question.questionGroupNo,
                  `大問${question.questionGroupNo}（${question.questionGroupTitle || '総合問題'}）：${String(question.personalizedSelectionReason || '学習状況と重要度を考慮して選定').slice(0, 100)}`,
                ])).values()].join('\n')

                responseMessage = {
                  role: 'ai',
                  type: 'questions',
                  text:
                    `🤖 ${targetSubject}のあなた専用・定期テスト形式を作成したよ！！\n\n` +
                    `保存されている${subjectQuestions.length}問を出題範囲の資料として分析し、問題文・選択肢・解答を新しく作成して${groupCount}つの大問・${selectedQuestions.length}個の小問にしたよ。\n` +
                    '大問の中に「問1」「問2」のような小問が並ぶ、本番の中間・期末テストに近い新作問題だよ。元の問題文をそのまま出しているわけではないよ。\n\n' +
                    `【大問の構成】\n${reasons}\n\n` +
                    '本番のテストのつもりで、一問ずつ解いてみよう！採点結果も次の学習分析に反映されるよ！',
                  questions: selectedQuestions,
                }
                console.info('StudyAI personalized test created:', {
                  subject: targetSubject,
                  savedQuestionCount: subjectQuestions.length,
                  studyRecordCount: studyRecords.length,
                  groupCount,
                  selectedCount: selectedQuestions.length,
                  provider: testResult.generatedBy || 'AI',
                })
              } catch (testError) {
                console.error('個別確認テストの作成に失敗:', testError)
                responseMessage = {
                  role: 'ai',
                  text: 'ごめんね。学習データと保存済み問題をAIに渡したけれど、今回は確認テストを作れなかったよ。少し時間をおいて、もう一度試してね。\n\n' + (testError?.message || ''),
                }
              }
            }
          }
        }
      }

      // ===================================
      // 1. 最近の学習傾向分析
      // ===================================

      else if (isGeminiGenerationRequest) {
        await showThinking(
          'Geminiに生成を依頼しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini'
        )

        const safeConversation = messages
          .slice(-6)
          .filter((item) =>
            item?.role === 'user' || item?.role === 'ai' || item?.role === 'assistant'
          )
          .map((item) => ({
            role: item.role,
            text: String(item.text || '').slice(0, 500),
          }))
          .filter((item) =>
            item.text &&
            !/\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/.test(item.text) &&
            !/(?:password|パスワード|暗証番号)\\s*[:：=]?\\s*\\S+/i.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )

        try {
          if (isGeminiQuestionGenerationRequest) {
            const targetSubject = detectedTestSubjects[0] || getRequestedSubjects(message, [])?.[0] || '総合'
            const targetCategory = detectCategories(message)?.[0] || ''
            const requestedCount = Math.min(getRequestedQuestionCount(message, 3), 5)
            const { data: generationResult, error: generationError } =
              await supabase.functions.invoke('studyai-gemini-assistant', {
                body: {
                  mode: 'generate_questions',
                  message,
                  subject: targetSubject,
                  topic: targetCategory && targetCategory !== '__MATH_ALL__' ? targetCategory : '',
                  count: requestedCount,
                  studyContext: '',
                },
              })

            if (generationError) throw generationError
            const generatedItems = Array.isArray(generationResult?.questions)
              ? generationResult.questions
              : []
            const generatedQuestions = generatedItems
              .filter((item) =>
                typeof item?.question === 'string' &&
                item.question.trim() &&
                typeof item?.answer === 'string' &&
                item.answer.trim()
              )
              .slice(0, requestedCount)
              .map((item, index) => ({
                id: `gemini-${Date.now()}-${index}`,
                category: targetSubject,
                chapter: generationResult.topic || targetCategory || 'AI生成',
                unit: generationResult.topic || targetCategory || 'AI生成',
                type: item.type === 'multiple' && Array.isArray(item.options) && item.options.length
                  ? 'multiple'
                  : 'explain',
                question: item.question.trim(),
                options: Array.isArray(item.options) ? item.options : [],
                answer: item.answer.trim(),
                correctAnswers: Array.isArray(item.correctAnswers) ? item.correctAnswers : [],
                explanation: typeof item.explanation === 'string' ? item.explanation.trim() : '',
                requiredKeywords: Array.isArray(item.required_keywords) ? item.required_keywords : [],
                keywordAliases: item.keyword_aliases && typeof item.keyword_aliases === 'object' ? item.keyword_aliases : {},
                difficulty: ['basic', 'standard', 'advanced'].includes(item.difficulty) ? item.difficulty : 'standard',
                generatedBy: 'gemini',
              }))

            if (!generationResult?.success || generatedQuestions.length === 0) {
              throw new Error(generationResult?.error || 'Geminiから有効な問題を取得できませんでした。')
            }

            lastShownQuestionsRef.current = generatedQuestions
            generatedQuestions.forEach((question) => shownQuestionIdsRef.current.add(getQuestionKey(question)))
            responseMessage = {
              role: 'ai',
              type: 'questions',
              text: `✨ Geminiが${targetSubject}の新しい問題を${generatedQuestions.length}問生成したよ！`,
              questions: generatedQuestions,
            }
            console.info('✨ Geminiが新規問題を生成:', {
              subject: targetSubject,
              count: generatedQuestions.length,
            })
          } else {
            const { data: generationResult, error: generationError } =
              await supabase.functions.invoke('studyai-gemini-assistant', {
                body: {
                  message,
                  conversation: safeConversation,
                  allowLearning: false,
                },
              })

            if (generationError) throw generationError
            if (
              !generationResult?.success ||
              typeof generationResult.answer !== 'string' ||
              !generationResult.answer.trim()
            ) {
              throw new Error(
                generationResult?.error || 'Geminiから生成結果を取得できませんでした。'
              )
            }

            responseMessage = {
              role: 'ai',
              text: generationResult.answer.trim(),
            }
          }
          usedGeminiForUnknownPhrase = true

          console.info('✨ 明示的なAI生成指示をGeminiで処理:', {
            messageLength: message.length,
            conversationCount: safeConversation.length,
            cached: false,
          })
        } catch (generationError) {
          console.error('明示的なGemini生成リクエストに失敗:', generationError)
          responseMessage = {
            role: 'ai',
            text: 'Geminiに生成を依頼したけれど、今回は結果を取得できなかったよ。少し時間をおいて、もう一度「AIに生成して」と送ってね。ローカルの問題検索結果で代用せず、Geminiの応答を待つようにしているよ。',
          }
        }
      } else if (imageToSend) {
        await showThinking('添付資料をGeminiに送信しています…', 'StudyAI → AIエンジン')
        const attachmentBody = imageToSend.kind === 'image'
          ? { image: { mimeType: imageToSend.mimeType, data: imageToSend.base64 } }
          : imageToSend.kind === 'pdf'
            ? { files: [{ name: imageToSend.name, mimeType: imageToSend.mimeType, data: imageToSend.base64 }] }
            : { sourceText: '【' + imageToSend.name + '】\n' + imageToSend.text }
        const { data: imageResult, error: imageError } = await supabase.functions.invoke('studyai-gemini-assistant', {
          body: {
            message: message || (imageToSend.kind === 'image'
              ? '添付した写真の内容を読み取り、学習に役立つように説明してください。'
              : '添付したファイルの内容を読み取り、学習に役立つように説明してください。'),
            ...attachmentBody,
          },
        })
        if (imageError) throw imageError
        if (!imageResult?.success || typeof imageResult.answer !== 'string') throw new Error(imageResult?.error || '添付資料を読み取れませんでした。')
        responseMessage = { role: 'ai', text: imageResult.answer.trim() }
      } else if (isAppUsageRequest) {
        await showThinking(
          'StudyAIの操作ガイドを確認しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini / Groq'
        )
        const safeUsageConversation = messages
          .slice(-6)
          .filter((item) =>
            typeof item?.text === 'string' &&
            !/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )
          .map((item) => ({
            role: item.role === 'ai' ? 'ai' : 'user',
            text: item.text.slice(0, 700),
          }))

        try {
          const { data: usageResult, error: usageError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                message,
                conversation: safeUsageConversation,
                allowLearning: false,
              },
            })

          if (usageError) throw usageError
          if (
            !usageResult?.success ||
            typeof usageResult.answer !== 'string' ||
            !usageResult.answer.trim()
          ) {
            throw new Error(usageResult?.error || '操作ガイドを取得できませんでした。')
          }

          responseMessage = {
            role: 'ai',
            text: usageResult.answer.trim(),
          }
          console.info('StudyAI操作ガイドを共通AI経路で取得:', {
            provider: usageResult.generatedBy || 'gemini_or_groq',
          })
        } catch (usageError) {
          console.warn('StudyAI操作ガイドの取得に失敗:', usageError)
          responseMessage = {
            role: 'ai',
            text: 'ごめんね。今は操作ガイドに接続できなかったよ。少し時間をおいて、もう一度「このアプリの使い方」と聞いてね。',
          }
        }
      } else if (isRecentTrendRequest) {
        await showThinking(
          '学習履歴と出題傾向を分析しています…',
          'ChatAI.jsx'
        )
        responseMessage = {
          role: 'ai',
          text: createRecentLearningTrendResponse(),
        }
      }

      // ===================================
      // 2. ユーザーが直接入力した計算問題をGeminiで解く
      //    直前のAI出題カードを解説対象として誤選択しない。
      // ===================================

      else if (isDirectProblemSolveRequest) {
        await showThinking(
          'AIエンジンが解析しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini'
        )

        const safeConversation = messages
          .slice(-6)
          .filter((item) =>
            item?.type !== 'questions' &&
            (item?.role === 'user' || item?.role === 'ai' || item?.role === 'assistant')
          )
          .map((item) => ({
            role: item.role,
            text: String(item.text || '').slice(0, 500),
          }))
          .filter((item) =>
            item.text &&
            !/\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/.test(item.text) &&
            !/(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+/i.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )

        try {
          const { data: solveResult, error: solveError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                message,
                conversation: safeConversation,
                allowLearning: false,
              },
            })

          if (solveError) throw solveError
          if (
            !solveResult?.success ||
            typeof solveResult.answer !== 'string' ||
            !solveResult.answer.trim()
          ) {
            throw new Error(
              solveResult?.error || 'Geminiから解答を取得できませんでした。'
            )
          }

          responseMessage = {
            role: 'ai',
            text: solveResult.answer.trim(),
          }

          console.info('🌱 具体的な計算問題をGeminiで解答:', {
            messageLength: message.length,
            conversationCount: safeConversation.length,
            cached: solveResult.cached === true,
          })
        } catch (solveError) {
          console.error('計算問題のGemini解答に失敗:', solveError)

          let providerFailure = null
          try {
            const errorResponse = solveError?.context
            if (errorResponse && typeof errorResponse.clone === 'function') {
              providerFailure = await errorResponse.clone().json()
            }
          } catch {
            providerFailure = null
          }

          const providerStatus = Number(providerFailure?.providerStatus || 0)
          const responseStatus = Number(solveError?.context?.status || 0)
          const errorCode = String(providerFailure?.code || '')
          const failureCode = String(providerFailure?.failureCode || '')

          let failureText =
            '問題文は受け取れたけれど、Gemini APIから解答を取得できなかったよ。少し時間をおいて、もう一度試してね。'

          if (
            errorCode === 'STUDYAI_QUOTA_LIMIT' ||
            providerStatus === 429 ||
            responseStatus === 429
          ) {
            failureText =
              'StudyAIまたはGeminiの利用上限に達しているよ。利用枠が回復してから、もう一度試してね。'
          } else if (errorCode === 'STUDYAI_USAGE_MANAGER_UNAVAILABLE') {
            failureText =
              'StudyAIのAPI使用量管理に接続できなかったよ。安全のためGeminiへの送信を停止したので、少し時間をおいて再試行してね。'
          } else if (
            errorCode === 'GEMINI_UPSTREAM_UNAVAILABLE' ||
            providerStatus === 503 ||
            [502, 503, 504].includes(responseStatus)
          ) {
            failureText = failureCode === 'TIMEOUT'
              ? 'Geminiの応答に時間がかかり、複数モデルへの切り替え後も時間内に回答を取得できなかったよ。少し待ってから再試行してね。'
              : 'Geminiの複数モデルへの接続を試したけれど、今回は応答を取得できなかったよ。Google側の一時的な混雑・障害の可能性があるよ。少し待ってから再試行してね。'
          }

          responseMessage = {
            role: 'ai',
            text: failureText,
          }
        }
      }

      // ===================================
      // 3. 問題の解説（登録済み・直近の学習問題）
      // ===================================

      else if (
        isLatestAnsweredRequest ||
        (
          isExplanationRequest &&
          isCurrentQuestionRequest
        )
      ) {
        await showThinking(
          '直近の問題と解説データを確認しています…',
          'ChatAI.jsx'
        )
        const targetQuestion =
          isLatestAnsweredRequest
            ? latestAnsweredQuestion
            : lastShownQuestionsRef.current[0]
              ? {
                  question:
                    lastShownQuestionsRef.current[0],
                }
              : null

        responseMessage = {
          role: 'ai',
          text: createQuestionExplanation(
            targetQuestion
          ),
        }
      }

      // ===================================
      // 3. 問題を出題
      // ===================================

      else if (
        intent === 'question' ||
        questionCommand ||
        isWeaknessReview
      ) {
        await showThinking(
          '条件に合う問題と関連データを検索しています…',
          'ChatAI.jsx → knowledgeBase.js'
        )
        const parsedSubjects =
          Array.isArray(parsedRequest.subjects)
            ? parsedRequest.subjects
            : []

        const requestedSubjects =
          isTextOnlyHeatRequest
            ? ['物理']
            : getRequestedSubjects(
                message,
                parsedSubjects
              )

        const requestedCount = Math.min(
          50,
          Math.max(
            1,
            getRequestedQuestionCount(
              message,
              Number(parsedRequest.questionCount) || 3
            )
          )
        )

        const excludedCategories =
          detectExcludedCategories(message)

        const isPerSubjectRequest =
          requestedSubjects.length > 1 &&
          (
            Boolean(parsedRequest.countPerSubject) ||
            lowerMessage.includes('ずつ')
          )

        let foundQuestions = []
        let weaknessReviewSubjects = []

        if (isTextOnlyHeatRequest) {
          const heatQuestions = questions.filter((question) =>
            question?.category === '物理' &&
            question?.chapter === '熱' &&
            question?.type === 'explain'
          )

          const unseenHeatQuestions = heatQuestions.filter((question) =>
            !shownQuestionIdsRef.current.has(getQuestionKey(question))
          )

          foundQuestions = shuffleQuestions(
            unseenHeatQuestions.length > 0
              ? unseenHeatQuestions
              : heatQuestions
          ).slice(0, requestedCount)

          console.log('📝 物理・熱の文字回答モード:', {
            registeredHeatQuestions: heatQuestions.length,
            selectedQuestions: foundQuestions.length,
          })

        } else if (isWeaknessReview) {
          const {
            weakSubjects,
            analysis,
          } = getWeaknessPriorities()

          weaknessReviewSubjects =
            weakSubjects.slice(0, 2)

          if (analysis.total === 0) {
            responseMessage = {
              role: 'ai',
              text:
                '苦手分野を分析するための学習記録がまだないよ！🌱\n\n' +
                'まずは問題を解いてみよう！学習記録が増えると、自動で苦手な教科を見つけられるようになるよ！',
            }

          } else if (
            weaknessReviewSubjects.length === 0
          ) {
            responseMessage = {
              role: 'ai',
              text:
                '今の学習記録では、正答率が低い教科は見つからなかったよ！🎉\n\n' +
                '今の調子で学習を続けていこう！\n' +
                'もっと難しい問題に挑戦するのもおすすめだよ！',
            }

          } else {
            const reviewCategories = [
              ...new Set(
                weaknessReviewSubjects.flatMap(
                  (item) =>
                    categoriesForSubject(
                      item.subject,
                      message
                    )
                )
              ),
            ]

            console.log(
              '🎯 苦手分野の復習出題:',
              weaknessReviewSubjects
            )

            foundQuestions = findRelevantQuestions(
              '',
              requestedCount,
              reviewCategories
            )
          }

        } else if (isPerSubjectRequest) {
          console.log(
            '📚 教科別出題モード:',
            requestedSubjects,
            '各教科の出題数:',
            requestedCount
          )

          const questionsBySubject = []
          const usedQuestionKeys = new Set()

          for (const subject of requestedSubjects) {
            const categories =
              categoriesForSubject(
                subject,
                message
              )

            console.log(
              `🔍 ${subject}の検索カテゴリー:`,
              categories
            )

            const subjectQuestions =
              findRelevantQuestions(
                message,
                requestedCount,
                categories
              )

            const uniqueSubjectQuestions =
              subjectQuestions.filter((question) => {
                const key = getQuestionKey(question)

                if (usedQuestionKeys.has(key)) {
                  return false
                }

                usedQuestionKeys.add(key)
                return true
              })

            questionsBySubject.push(
              ...uniqueSubjectQuestions
            )

            console.log(
              `✅ ${subject}: ${uniqueSubjectQuestions.length}問取得`
            )
          }

          foundQuestions = questionsBySubject

        } else {
          const categories = detectCategories(message)

          foundQuestions = findRelevantQuestions(
            message,
            requestedCount,
            categories
          )
        }

        // Geminiによる新規問題生成は、ユーザーが「生成して」と明示した場合だけ実行。
        // 科目は今回のメッセージから決定し、過去の会話に出た物理などを誤って引き継がない。
        if (
          foundQuestions.length === 0 &&
          !isWeaknessReview &&
          isGeminiQuestionGenerationRequest
        ) {
          const targetSubject = requestedSubjects[0] || ''
          const targetCategory = detectCategories(message)?.[0] || ''
          if (targetSubject) {
            await showThinking(
              `保存済み問題がないため、Geminiに${targetSubject}の問題を生成してもらっています…`,
              'ChatAI.jsx → Supabase Edge Function → Gemini'
            )

            try {
              const { data: generatedResult, error: generatedError } =
                await supabase.functions.invoke('studyai-gemini-assistant', {
                  body: {
                    mode: 'generate_questions',
                    message,
                    subject: targetSubject,
                    topic: targetCategory && targetCategory !== '__MATH_ALL__' ? targetCategory : '',
                    count: Math.min(requestedCount, 5),
                    studyContext: '',
                  },
                })

              if (generatedError) throw generatedError

              const generatedItems = Array.isArray(generatedResult?.questions)
                ? generatedResult.questions
                : []

              foundQuestions = generatedItems
                .filter((item) =>
                  typeof item?.question === 'string' &&
                  item.question.trim() &&
                  typeof item?.answer === 'string' &&
                  item.answer.trim()
                )
                .slice(0, requestedCount)
                .map((item, index) => ({
                  id: `gemini-${Date.now()}-${index}`,
                  category: targetSubject,
                  chapter: generatedResult.topic || targetCategory || 'AI生成',
                  unit: generatedResult.topic || targetCategory || 'AI生成',
                  type: item.type === 'multiple' && Array.isArray(item.options) && item.options.length
                    ? 'multiple'
                    : 'explain',
                  question: item.question.trim(),
                  options: Array.isArray(item.options) ? item.options : [],
                  answer: item.answer.trim(),
                  correctAnswers: Array.isArray(item.correctAnswers) ? item.correctAnswers : [],
                  explanation: typeof item.explanation === 'string' ? item.explanation.trim() : '',
                  requiredKeywords: Array.isArray(item.required_keywords) ? item.required_keywords : [],
                  keywordAliases: item.keyword_aliases && typeof item.keyword_aliases === 'object' ? item.keyword_aliases : {},
                  difficulty: ['basic', 'standard', 'advanced'].includes(item.difficulty) ? item.difficulty : 'standard',
                  generatedBy: 'gemini',
                }))

              if (foundQuestions.length > 0) {
                console.info('🌱 明示的な生成指示によりGeminiが問題を生成:', {
                  subject: targetSubject,
                  topic: generatedResult.topic || targetCategory || null,
                  count: foundQuestions.length,
                })
              }
            } catch (generationError) {
              console.error('Geminiの問題生成に失敗:', generationError)
            }
          }
        }

        if (foundQuestions.length > 0) {
          lastShownQuestionsRef.current =
            foundQuestions

          foundQuestions.forEach((question) => {
            shownQuestionIdsRef.current.add(
              getQuestionKey(question)
            )
          })

          let resultText

          if (isTextOnlyHeatRequest) {
            resultText =
              '数値計算なしの、物理「熱」の記述問題を選んだよ！🌡️\n' +
              '公式に数値を当てはめる問題ではなく、熱の仕組みや理由を文章で説明する問題だよ。\n\n' +
              '答えは自分の言葉で文章にして入力してね！'
          } else if (foundQuestions.some((question) => question.generatedBy === 'gemini')) {
            resultText =
              `保存済みの問題が見つからなかったので、Geminiが${foundQuestions[0]?.category || '指定教科'}「${foundQuestions[0]?.chapter || '学習中の単元'}」の問題を新しく作成したよ！🤖🌱\n` +
              `今回は${foundQuestions.length}問だよ。答えは文章で入力してね！`
          } else if (isWeaknessReview) {
            resultText =
              `🎯 苦手分野から復習問題を選んだよ！🌱\n\n` +
              `【今回の復習対象】\n` +
              weaknessReviewSubjects
                .map(
                  (item) =>
                    `・${item.subject}：正答率${item.accuracy}%`
                )
                .join('\n') +
              `\n\n` +
              `今回は${foundQuestions.length}問だよ！\n` +
              '一問ずつじっくり解いてみよう！'
          } else if (isPerSubjectRequest) {
            resultText = (
              `登録されている問題から${foundQuestions.length}問選んだよ！🌱\n` +
              requestedSubjects
                .map((subject) => {
                  const categories =
                    categoriesForSubject(
                      subject,
                      message
                    )

                  const count =
                    foundQuestions.filter((question) =>
                      matchesCategories(
                        question,
                        categories,
                        excludedCategories
                      )
                    ).length

                  return `・${subject}：${count}問`
                })
                .join('\n') +
              '\n\n答えを入力して回答してみてね！'
            )
          } else {
            resultText =
              `登録されている問題から${foundQuestions.length}問選んだよ！🌱\n` +
              '答えを入力して回答してみてね！'
          }

          responseMessage = {
            role: 'ai',
            type: 'questions',
            text: resultText,
            questions: foundQuestions,
          }

        } else if (!responseMessage) {
          responseMessage = {
            role: 'ai',
            text: isWeaknessReview
              ? (
                  '苦手な教科は見つかったけれど、その教科の登録問題がまだ見つからなかったよ。🌱\n\n' +
                  '問題を登録してから、もう一度復習問題を出してみてね！'
                )
              : (
                  'ごめんね！条件に合う問題が見つからなかったよ。\n\n' +
                  '次の点を確認してみてね！\n' +
                  '・指定した教科の問題が登録されているか\n' +
                  '・問題のカテゴリーが正しく設定されているか\n' +
                  '・除外条件によって候補がなくなっていないか'
                ),
          }
        }
      }

      // ===================================
      // 4. 苦手分野分析
      // ===================================

      else if (
        intent === 'weakness' ||
        lowerMessage.includes('苦手') ||
        lowerMessage.includes('弱点')
      ) {
        await showThinking(
          '学習記録から苦手分野を分析しています…',
          'ChatAI.jsx'
        )
        responseMessage = {
          role: 'ai',
          text: createWeaknessResponse(message),
        }
      }

      // ===================================
      // 5. 学習状況・登録問題分析
      // ===================================

      else if (
        intent === 'analysis' ||
        lowerMessage.includes('正答率') ||
        lowerMessage.includes('成績')
      ) {
        await showThinking(
          '学習データと登録問題を集計しています…',
          lowerMessage.includes('教科別') || lowerMessage.includes('学習結果')
            ? 'ChatAI.jsx → aiEngine.js'
            : 'ChatAI.jsx → studyIntelligence.js'
        )
        if (
          lowerMessage.includes('教科別') ||
          lowerMessage.includes('学習結果')
        ) {
          responseMessage = {
            role: 'ai',
            text: await createReasonedResponse(message),
          }

        } else {
          const knowledgeAnalysis =
            analyzeKnowledge(knowledgeBase)

          const subjectText = Object.entries(
            knowledgeAnalysis.subjects || {}
          )
            .map(
              ([subject, count]) =>
                `・${subject}：${count}問`
            )
            .join('\n')

          const intelligenceReport = createStudyIntelligenceReport({
            memory: longTermMemory,
            records: studyRecords.map((record) => {
              const linkedQuestion = getLinkedQuestion(record)
              return {
                ...record,
                question: linkedQuestion?.question || record.question || record.question_text || '',
                subject: linkedQuestion
                  ? getQuestionCategory(linkedQuestion)
                  : (record.subject || record.category || '未分類'),
                questionData: linkedQuestion || null,
                difficulty: linkedQuestion?.difficulty || record.difficulty || '未設定',
                type: linkedQuestion?.type || record.type || '未設定',
              }
            }),
            questions,
          })

          responseMessage = {
            role: 'ai',
            text:
              intelligenceReport.text +
              `\n\n【教科別の登録数】\n` +
              `${subjectText || 'まだ問題が登録されていないよ'}\n\n` +
              `━━━━━━━━━━━━━━\n\n` +
              createLearningResponse(message),
          }
        }
      }

      // ===================================
      // 6. 登録問題・一般的な説明リクエスト
      // ===================================

      else if (
        isExplanationRequest ||
        intent === 'explain'
      ) {
        const explanationFile = isRegisteredKnowledgeRequest(message)
          ? 'ChatAI.jsx → knowledgeBase.js / studyIntelligence.js'
          : isGenericExplanationRequest(message)
            ? 'ChatAI.jsx'
            : 'ChatAI.jsx → aiEngine.js'
        await showThinking(
          '質問に関連する知識を確認しています…',
          explanationFile
        )
        if (isRegisteredKnowledgeRequest(message)) {
          // 登録問題について明示的に聞かれた場合だけ検索する。
          responseMessage = {
            role: 'ai',
            text: createKnowledgeResponse(message),
          }

        } else if (
          isGenericExplanationRequest(message)
        ) {
          // 説明対象が指定されていない場合は確認する。
          responseMessage = {
            role: 'ai',
            text:
              'もちろん！🌱 わかりやすく説明するよ！\n\n' +
              '何について説明してほしい？\n' +
              '教科・単元・知りたい内容などを送ってね！\n\n' +
              '例えば、\n' +
              '・二次関数のグラフについて\n' +
              '・英語の現在完了形について\n' +
              '・細胞分裂の仕組みについて\n\n' +
              'という感じで送ってくれれば大丈夫だよ！',
          }

        } else {
          // 説明したい内容が指定されている場合は、
          // 登録問題を勝手に検索せず、通常の説明処理へ渡す。
          responseMessage = {
            role: 'ai',
            text: await createReasonedResponse(message),
          }
        }
      }

      // ===================================
      // 7. 通常の質問
      // ===================================

      else {
        await showThinking(
          '回答を組み立てています…',
          'ChatAI.jsx → aiEngine.js'
        )
        responseMessage = {
          role: 'ai',
          text: await createReasonedResponse(message),
        }
      }

      // ===================================
      // Gemini：未知フレーズの回答と知識化
      // ===================================

      const isGenericFallback =
        responseMessage?.role === 'ai' &&
        typeof responseMessage.text === 'string' &&
        (
          responseMessage.text.includes(
            '質問の内容に合わせて、できるだけわかりやすく答えるよ！'
          ) ||
          responseMessage.text.includes(
            '説明したい単元や用語をもう少し具体的に教えてね。'
          )
        )

      const isContextlessExplanation = isGenericExplanationRequest(message)

      if (isGenericFallback || isContextlessExplanation) {
        usedGeminiForUnknownPhrase = isGenericFallback

        await showThinking(
          '質問の意図と会話の流れを確認しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini'
        )

        try {
          // 必要最小限の直近会話だけを渡し、トークン消費を抑える。
          // 個人情報らしい行は送信前に除外する。
          const safeConversation = messages
            .slice(-4)
            .filter((item) =>
              item?.role === 'user' ||
              item?.role === 'ai' ||
              item?.role === 'assistant'
            )
            .map((item) => ({
              role: item.role,
              text: String(item.text || '').slice(0, 400),
            }))
            .filter((item) =>
              item.text &&
              !/\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/.test(item.text) &&
              !/(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+/i.test(item.text) &&
              !/\b\d{10,}\b/.test(item.text)
            )

          const { data: geminiResult, error: geminiError } =
            await supabase.functions.invoke(
              'studyai-gemini-assistant',
              {
                body: {
                  message,
                  conversation: safeConversation,
                  allowLearning: !isContextlessExplanation,
                },
              }
            )

          if (geminiError) throw geminiError

          if (
            geminiResult?.success &&
            typeof geminiResult.answer === 'string' &&
            geminiResult.answer.trim()
          ) {
            responseMessage = {
              ...responseMessage,
              role: 'ai',
              text: geminiResult.answer.trim(),
            }

            console.info('🌱 Gemini回答を取得:', {
              cached: geminiResult.cached === true,
              learned: geminiResult.learned === true,
              confidence: geminiResult.confidence || null,
            })
          } else {
            throw new Error(
              geminiResult?.error || 'Geminiから回答を取得できませんでした。'
            )
          }
        } catch (geminiError) {
          console.warn('Gemini補助を利用できませんでした:', geminiError)

          responseMessage = {
            ...responseMessage,
            role: 'ai',
            text: isContextlessExplanation
              ? 'どの内容を詳しく知りたい？直前の話の続きなら、そのまま説明するよ。'
              : 'ごめんね。今は回答を取得できなかったみたい。少し時間をおいて、もう一度試してみてね。',
          }
        }
      }

      // ===================================
      // 未対応フレーズをログイン中のアカウントへ報告
      // ===================================

      // AIが一般的な確認文しか返せなかった場合を、
      // 現時点での「未対応フレーズ」として扱う。
      const isUnknownPhrase =
        usedGeminiForUnknownPhrase ||
        (
          responseMessage?.role === 'ai' &&
          typeof responseMessage.text === 'string' &&
          (
          responseMessage.text.includes(
            '質問の内容に合わせて、できるだけわかりやすく答えるよ！'
          ) ||
          responseMessage.text.includes(
            '説明したい単元や用語をもう少し具体的に教えてね。'
          )
          )
        )

      const improvementCandidates = detectImprovementOpportunities({
        query: message,
        answer: responseMessage?.text,
        verification: latestReasoningDiagnostics?.verification,
        keyTerms: latestReasoningDiagnostics?.keyTerms,
        isExplanationRequest,
        isUnknownPhrase,
      })

      if (improvementCandidates.length > 0) {
        try {
          const observations = improvementCandidates.map((candidate) => ({
            user_id: userId,
            signal_type: candidate.signalType,
            priority: candidate.priority,
            title: candidate.title,
            summary: candidate.summary,
            metrics: candidate.metrics,
          }))

          const { error: observationError } = await supabase
            .from('ai_improvement_observations')
            .insert(observations)

          if (observationError) throw observationError

          console.info('🌱 Step 4：改善候補を検出・保存したよ！', {
            count: observations.length,
            signals: improvementCandidates.map((item) => item.signalType),
          })
        } catch (observationError) {
          // 診断保存の失敗で、通常の回答や会話保存を止めない。
          console.warn('改善候補の保存をスキップ:', observationError)
        }
      }

      if (isUnknownPhrase) {
        try {
          const {
            data: { user: authenticatedUser },
            error: authError,
          } = await supabase.auth.getUser()

          // ログイン中の本人のセッションを確認してから報告する。
          if (
            !authError &&
            authenticatedUser?.id &&
            authenticatedUser.id === userId
          ) {
            const { data: reportResult, error: reportError } =
              await supabase.functions.invoke(
                'report-unknown-phrase',
                {
                  body: {
                    phrase: message,
                  },
                }
              )

            if (reportError) throw reportError
            if (!reportResult?.success) {
              throw new Error(
                reportResult?.error ||
                  'AI報告の保存に失敗しました。'
              )
            }

            console.info('✅ 未対応フレーズをAI報告に保存したよ。', {
              reportId: reportResult.reportId,
            })
          } else {
            console.warn(
              '未対応フレーズは、ログイン状態を確認できなかったため報告しなかったよ。'
            )
          }
        } catch (reportError) {
          // 報告処理に失敗しても、通常のチャットは続行する。
          console.error(
            'AI報告の保存に失敗:',
            reportError
          )
        }
      }

      // ===================================
      // 自律知能：会話から個人用知識を自動整理
      // ===================================
      // 生の会話履歴を他ユーザーへ共有せず、本人の個人知識だけを更新する。
      void runAutonomousIntelligenceCycle({
        userMessage: message,
        assistantMessage: responseMessage?.text || '',
      }).then((learningResult) => {
        if (learningResult?.savedKnowledge || learningResult?.explicitLearning?.savedCount > 0) {
          console.info('🌱 自律知能：会話から学習メモを更新しました。', {
            savedKnowledge: learningResult.savedKnowledge,
            explicitSavedCount: learningResult.explicitLearning?.savedCount || 0,
          })
        }
        if (learningResult?.errors?.length) {
          console.warn('自律学習の一部をスキップしました。', learningResult.errors)
        }
      }).catch((learningError) => {
        console.warn('自律学習をスキップしました。チャット回答は維持します。', learningError)
      })

      // すぐに回答できた場合だけ、思考表示を最低700ms保つ。
      const minimumThinkingMs = 700
      const remainingThinkingMs = minimumThinkingMs - (Date.now() - thinkingStartedAt)
      if (remainingThinkingMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, remainingThinkingMs))
      }
      await showThinking('回答を仕上げています…', 'ChatAI.jsx')

      // ===================================
      // 31. Supabaseに会話を保存
      // ===================================

      const assistantMetadata = {
        session_id: currentSessionId,
        ...(responseMessage.type === 'questions'
          ? {
              type: 'questions',
              questions: responseMessage.questions,
            }
          : {}),
      }

      const {
        data: savedMessages,
        error: saveError,
      } = await supabase
        .from('chat_messages')
        .insert([
          {
            user_id: userId,
            role: 'user',
            content: userMessage.text,
            metadata: { session_id: currentSessionId },
          },
          {
            user_id: userId,
            role: 'assistant',
            content: responseMessage.text,
            metadata: assistantMetadata,
          },
        ])
        .select('id, role, metadata')

      if (saveError) throw saveError

      setMessages((prev) => [
        ...prev,
        userMessage,
        responseMessage,
      ])

      setInput('')

    } catch (error) {
      console.error(
        'メッセージ送信に失敗:',
        error
      )

      alert(
        'メッセージを送信できませんでした。\n' +
        error.message
      )
    } finally {
      setIsSending(false)
      setThinkingStatus('')
      setThinkingFile('')
    }
  }

  // ===================================
  // 32. 自動スクロール
  // ===================================

  useEffect(() => {
    // 外側のページまで scrollIntoView で動かさず、
    // チャット履歴コンテナの中だけを最下部へ移動する。
    const container = chatMessagesRef.current
    if (!container) return
    container.scrollTo({
      top: container.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages, isSending, thinkingStatus, thinkingFile])

  // iOS PWA: キーボード中もAIチャットの入力欄と会話末尾を可視領域に固定する。
  useEffect(() => {
    const chatPage = chatPageRef.current
    const portal = chatPage?.parentElement

    // AIチャットPortal以外には一切適用しない。
    if (!portal?.classList.contains('chat-ai-portal')) return

    const visualViewport = window.visualViewport
    let animationFrame = 0

    const updateVisibleViewport = (pinMessagesToBottom = false) => {
      if (animationFrame) {
        window.cancelAnimationFrame(animationFrame)
      }

      animationFrame = window.requestAnimationFrame(() => {
        animationFrame = 0

        const viewport = window.visualViewport
        const top = viewport ? Math.max(0, viewport.offsetTop || 0) : 0
        const height = viewport?.height || window.innerHeight
        if (!Number.isFinite(height) || height <= 0) return

        const layoutHeight = window.innerHeight || document.documentElement.clientHeight
        const bottomGap = Math.max(0, layoutHeight - (top + height))

        portal.style.setProperty('--studyai-chat-viewport-top', `${top}px`)
        portal.style.setProperty('--studyai-chat-viewport-height', `${height}px`)
        portal.style.setProperty('--studyai-chat-viewport-bottom-gap', `${bottomGap}px`)

        // キーボード開閉で会話欄の高さが変わった時だけ、末尾を再表示する。
        // 通常のVisualViewportスクロールではユーザーの閲覧位置を奪わない。
        if (pinMessagesToBottom) {
          const messages = chatMessagesRef.current
          if (messages) messages.scrollTop = messages.scrollHeight
        }
      })
    }

    const handleViewportResize = () => updateVisibleViewport(true)
    const handleViewportScroll = () => updateVisibleViewport(false)

    // 初期配置も同期し、表示直後から同じ計算式を使う。
    updateVisibleViewport(true)

    visualViewport?.addEventListener('resize', handleViewportResize)
    visualViewport?.addEventListener('scroll', handleViewportScroll)
    window.addEventListener('resize', handleViewportResize)
    window.addEventListener('orientationchange', handleViewportResize)

    return () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame)

      visualViewport?.removeEventListener('resize', handleViewportResize)
      visualViewport?.removeEventListener('scroll', handleViewportScroll)
      window.removeEventListener('resize', handleViewportResize)
      window.removeEventListener('orientationchange', handleViewportResize)

      portal.style.removeProperty('--studyai-chat-viewport-top')
      portal.style.removeProperty('--studyai-chat-viewport-height')
      portal.style.removeProperty('--studyai-chat-viewport-bottom-gap')
    }
  }, []);useState, useRef, useEffect, useMemo } from 'react'
import { supabase } from './supabase'
import {
  generateResponse,
  analyzeIntent,
  parseJapaneseRequest,
  isWrittenAnswerCorrect,
} from './ai/aiEngine'
import {
  createKnowledgeBase,
  searchKnowledgeDetailed,
  analyzeKnowledge,
} from './ai/knowledgeBase'
import {
  runAutonomousIntelligenceCycle,
  scheduleAutonomousHistoryLearning,
} from './ai/autonomousIntelligence'
import {
  searchPersonalKnowledge,
} from './ai/autonomousLearning'
import {
  createStudyIntelligenceReport,
  analyzeLearningProfile,
  rankAdaptiveQuestions,
  buildEvidencePlan,
} from './ai/studyIntelligence'
import './ChatAI.css'
import MathText from './components/MathText'
import { gradeExplanationAnswer } from './ai/explanationGrader'
import {
  buildReasoningPlan,
  rankReasoningEvidence,
  attachReasoningEvidence,
  verifyReasonedAnswer,
} from './ai/reasoningEngine'
import { playSuccessSound } from './ai/successSound'
import { detectImprovementOpportunities } from './ai/selfImprovement'
import { applyActiveStudyAISkill, refreshActiveStudyAISkills } from './ai/skillRuntime'


function ChatRobotIcon() {
  return (
    <svg className="chat-robot-icon" viewBox="0 0 64 64" role="img" aria-label="StudyAIロボット">
      <defs>
        <linearGradient id="chatRobotShell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9d9d2" />
        </linearGradient>
        <linearGradient id="chatRobotGreen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8cf6bb" />
          <stop offset="1" stopColor="#079653" />
        </linearGradient>
      </defs>
      <path d="M17 23 31 14l18 9-16 8z" fill="#173f32" stroke="#58d995" strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="m31 14 18 9-5 3-18-9z" fill="#315e4b"/>
      <path d="M30 17 43 9l12 6-13 8z" fill="#12382d" stroke="#6be5a2" strokeWidth="1.5"/>
      <path d="m43 9 12 6-3 2-12-6z" fill="#6be5a2"/>
      <path d="M49 16v10" stroke="#42c982" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M17 29c0-7 6-12 15-12h3c9 0 15 5 15 12v13c0 8-6 13-15 13h-3c-9 0-15-5-15-13z" fill="url(#chatRobotShell)" stroke="#7aab94" strokeWidth="1.6"/>
      <path d="M22 32c0-5 4-8 10-8h4c6 0 10 3 10 8v8c0 5-4 8-10 8h-4c-6 0-10-3-10-8z" fill="#102f2b" stroke="#4fdc9a" strokeWidth="1.5"/>
      <path d="M28 36q3-4 6 0M38 36q3-4 6 0" fill="none" stroke="#8effc3" strokeWidth="2.6" strokeLinecap="round"/>
      <path d="M12 32c0-5 2-8 6-8M52 24c4 0 6 3 6 8" fill="none" stroke="url(#chatRobotGreen)" strokeWidth="3.5" strokeLinecap="round"/>
      <circle cx="13" cy="34" r="3.5" fill="#e8fff2" stroke="#18a967" strokeWidth="2"/>
      <circle cx="55" cy="34" r="3.5" fill="#e8fff2" stroke="#18a967" strokeWidth="2"/>
      <path d="M23 53 18 59h28l-5-6" fill="#e7f5ed" stroke="#72a88b" strokeWidth="1.3" strokeLinejoin="round"/>
      <path d="M21 55 32 50l11 5-11 7z" fill="#075f3b" stroke="#63e5a0" strokeWidth="1.4" strokeLinejoin="round"/>
      <path d="m32 50 11 5-11 7z" fill="#16a765"/>
      <path d="m8 14 1.4 3.6L13 19l-3.6 1.4L8 24l-1.4-3.6L3 19l3.6-1.4zM55 43l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#4bdc98"/>
    </svg>
  )
}

async function prepareChatAttachment(file) {
  if (!file) throw new Error('ファイルを選択してください。')
  const name = String(file.name || 'attachment').slice(0, 100)
  const lowerName = name.toLowerCase()

  if (file.type?.startsWith('image/')) {
    if (file.size > 12 * 1024 * 1024) throw new Error('画像は12MB以下のものを選択してください。')
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) { bitmap.close?.(); throw new Error('画像を処理できませんでした。') }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close?.()
    const dataUrl = canvas.toDataURL('image/jpeg', 0.55)
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
    if (base64.length > 850000) throw new Error('画像を十分に圧縮できませんでした。別の画像を選んでください。')
    return { kind: 'image', dataUrl, base64, mimeType: 'image/jpeg', name }
  }

  if (file.type === 'application/pdf' || lowerName.endsWith('.pdf')) {
    if (file.size > 5 * 1024 * 1024) throw new Error('PDFは5MB以下のファイルを選択してください。')
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(new Error('PDFを読み込めませんでした。'))
      reader.readAsDataURL(file)
    })
    const base64 = String(dataUrl).slice(String(dataUrl).indexOf(',') + 1)
    return { kind: 'pdf', base64, mimeType: 'application/pdf', name }
  }

  if (file.type?.startsWith('text/') || /\.(txt|md|csv)$/i.test(lowerName)) {
    if (file.size > 1 * 1024 * 1024) throw new Error('テキストファイルは1MB以下にしてください。')
    const text = (await file.text()).slice(0, 12000)
    if (!text.trim()) throw new Error('ファイルから文字を読み取れませんでした。')
    if (/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/.test(text)) throw new Error('資料にメールアドレスが含まれています。個人情報を除いてください。')
    return { kind: 'text', text, name }
  }

  throw new Error('対応形式は写真、PDF、TXT、MD、CSVです。')
}

// ===================================
// 1. 共通ユーティリティ
// ===================================

const createChatSessionId = () => {
  try {
    return globalThis.crypto?.randomUUID?.() || `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  } catch {
    return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  }
}

const getChatSessionTitle = (messages = []) => {
  const firstUserMessage = messages.find((message) => message.role === 'user')
  const title = String(firstUserMessage?.text || '').replace(/\s+/g, ' ').trim()
  return title ? (title.length > 34 ? `${title.slice(0, 34)}…` : title) : '新しいチャット'
}

const formatChatSessionDate = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (sameDay) return '今日'
  if (date.toDateString() === yesterday.toDateString()) return '昨日'
  return `${date.getMonth() + 1}/${date.getDate()}`
}

const normalizeText = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ 　\t\n\r]/g, '')

const normalizeAnswer = (value) =>
  normalizeText(value).trim()


// 勉強と関係のない下品な言葉・性的な表現は通常処理に渡さない。
// NFKC正規化により、全角英数字などの表記揺れもある程度吸収する。
// 空白や一部の区切り記号を除いた文字列も確認し、崩した表記にも対応する。
// 性教育・生物など、学習目的が明確な質問は通常どおり扱う。
const isInappropriateOffTopicMessage = (message) => {
  const text = normalizeText(message)
  const compactText = text.replace(/[・.,，。!！?？…〜~_＊*\-]/g, '')

  const educationalContext =
    /性教育|生殖|受精|妊娠|避妊|性感染症|性に関する学習|性的同意|保健の授業/.test(text)

  if (educationalContext) return false

  const inappropriatePatterns = [
    // 排泄物に関する下品な表現
    /うんこ|ウンコ|うんち|ウンチ|うんちっち|うんぴ|くそ|クソ/,
    // 性器などを指す俗称・表記揺れ
    /ちんちん|ちんこ|ちんぽ|チンチン|チンコ|チンポ|おちんちん|おちんこ|まんこ|マンコ|おっぱい|乳首/,
    // 性的な話題・行為を表す表現
    /下ネタ|エロい|エロ|えっち|エッチ|セックス|フェラ|クンニ|自慰|オナニー|シコシコ|ポルノ|アダルト動画|av女優|av男優|hentai|porn/,
    // 数字で表される俗語。単独の数字列として現れる場合に限定する。
    /(?:^|[^0-9])4545(?:$|[^0-9])/,
    // 成人向けネットミーム・俗語。一般的な単語の誤検出を避け、固有の語句を中心に判定する。
    /野獣先輩|田所浩二|真夏の夜の淫夢|淫夢語録|淫夢ネタ|いいよこいよ|やりますねぇ|まずうちさぁ|胸にかけて胸に|こ↑こ↓|810先輩/,
    // 数字のネットミームは、数字単独または「先輩」などとの組み合わせに限定する。
    /(?:^|[^0-9])114514(?:$|[^0-9])/,
  ]

  return inappropriatePatterns.some((pattern) =>
    pattern.test(text) || pattern.test(compactText)
  )
}

const MATH_CATEGORIES = [
  '数1',
  '数2',
  '数3',
  '数a',
  '数b',
  '数c',
]

const createEmptyMemory = () => ({
  totalAnswered: 0,
  totalCorrect: 0,
  subjectStats: {},
  recentResults: [],
  updatedAt: null,
})

const normalizeLongTermMemory = (value) => {
  let memory = value

  if (typeof memory === 'string') {
    try {
      memory = JSON.parse(memory)
    } catch {
      return createEmptyMemory()
    }
  }

  if (
    !memory ||
    typeof memory !== 'object' ||
    Array.isArray(memory)
  ) {
    return createEmptyMemory()
  }

  const subjectStats =
    memory.subjectStats &&
    typeof memory.subjectStats === 'object' &&
    !Array.isArray(memory.subjectStats)
      ? memory.subjectStats
      : {}

  const recentResults = Array.isArray(
    memory.recentResults
  )
    ? memory.recentResults.slice(-50)
    : []

  return {
    ...createEmptyMemory(),
    ...memory,
    totalAnswered: Math.max(
      0,
      Number(memory.totalAnswered) || 0
    ),
    totalCorrect: Math.max(
      0,
      Number(memory.totalCorrect) || 0
    ),
    subjectStats,
    recentResults,
  }
}

const normalizeCategory = (value) => {
  const text = normalizeText(value)

  const aliases = {
    '数一': '数1',
    '数学1': '数1',
    '数i': '数1',
    '数学i': '数1',
    '数学a': '数a',
    '数a': '数a',
    '数二': '数2',
    '数学2': '数2',
    '数ii': '数2',
    '数学ii': '数2',
    '数三': '数3',
    '数学3': '数3',
    '数iii': '数3',
    '数学iii': '数3',
    '数学b': '数b',
    '数b': '数b',
    '数学c': '数c',
    '数c': '数c',
    '現代文': '現代の国語',
    '英語コミュニケーション': '英コミュ',
    '英コミュ': '英コミュ',
    '論評': '論評',
    '日本史': '歴史',
    '世界史': '歴史',
    '英文法': '英語',
    '生物基礎': '生物',
    '物理基礎': '物理',
    '化学基礎': '化学',
    '情報1': '情報',
    '情報i': '情報',
  }

  return aliases[text] || text
}

const getQuestionKey = (question, index = '') =>
  String(
    question?.cloudId ??
    question?.id ??
    question?.question ??
    index
  )

const shuffleQuestions = (items) => {
  const shuffled = [...items]

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))

    ;[shuffled[i], shuffled[j]] = [
      shuffled[j],
      shuffled[i],
    ]
  }

  return shuffled
}

// ===================================
// 2. 出題リクエスト判定
// ===================================

const isQuestionCommand = (message) => {
  const text = normalizeText(message)

  const questionWords = [
    '問題',
    'クイズ',
    '出題',
    '練習',
    'テスト',
  ]

  const actionWords = [
    '出して',
    'だして',
    'ください',
    'ちょうだい',
    '作って',
    'つくって',
    '作成して',
    '解きたい',
    'やりたい',
    '挑戦したい',
    'お願い',
    'おねがい',
    '欲しい',
    'ほしい',
    'だせ',
    '出せ',
    'だして',
    '出題しろ',
    '出題して',
  ]

  const hasQuestionWord = questionWords.some(
    (word) => text.includes(normalizeText(word))
  )

  const hasActionWord = actionWords.some(
    (word) => text.includes(normalizeText(word))
  )

  return hasQuestionWord && hasActionWord
}

// ===================================
// 3. 最近の学習傾向リクエスト判定
// ===================================

const isLearningTrendRequest = (message) => {
  const text = normalizeText(message)

  const trendWords = [
    '最近の学習傾向',
    '学習傾向',
    '最近の勉強傾向',
    '最近の学習状況',
    '最近の勉強状況',
    '最近どんな問題',
    '最近何を勉強',
    '最近の成績',
    '学習の傾向',
    '勉強の傾向',
    '直近の学習',
    '直近の勉強',
    '直近の成績',
    '最近の学習結果',
    '最近の勉強結果',
  ]

  return trendWords.some((word) =>
    text.includes(normalizeText(word))
  )
}

// ===================================
// 4. 苦手分野の復習出題リクエスト判定
// ===================================

const isWeaknessReviewRequest = (message) => {
  const text = normalizeText(message)

  const keywords = [
    '苦手分野の復習問題',
    '苦手な分野の復習問題',
    '弱点の復習問題',
    '苦手な教科の問題',
    '苦手分野を復習',
    '弱点を復習',
    '苦手なところを復習',
    '間違えた問題を復習',
    '苦手な問題を出して',
    '弱点の問題を出して',
  ]

  return keywords.some((word) =>
    text.includes(normalizeText(word))
  )
}

// ===================================
// 5. 出題数取得
// ===================================

const getRequestedQuestionCount = (
  message,
  defaultCount = 3
) => {
  const text = normalizeText(message)

  const digitMatch = text.match(/(\d{1,3})\+?問/)

  if (digitMatch) {
    return Math.min(
      50,
      Math.max(1, Number(digitMatch[1]))
    )
  }

  const kanjiDigits = {
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
  }

  const kanjiMatch = text.match(
    /([一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])問/
  )

  if (!kanjiMatch) return defaultCount

  const numberText = kanjiMatch[1]

  let count

  if (numberText.includes('十')) {
    const [tens, ones] = numberText.split('十')

    count =
      (tens ? kanjiDigits[tens] : 1) * 10 +
      (ones ? kanjiDigits[ones] : 0)
  } else {
    count = kanjiDigits[numberText]
  }

  return Math.min(
    50,
    Math.max(1, count || defaultCount)
  )
}

// ===================================
// 6. 問題カード
// ===================================

function QuestionCard({
  question,
  index,
  userId,
  onStudyRecordSaved,
  onLearningResultSaved,
  onQuestionAnswered,
  onEnsureQuestionSaved,
  onAnswerSaved,
}) {
  const [selected, setSelected] = useState(() => {
    const savedAnswer = String(question?._studyAiUserAnswer || '')
    if (!savedAnswer || question.type === 'written' || question.type === 'explain' || !Array.isArray(question.options) || question.options.length === 0) return []
    const answers = savedAnswer.split('、').map((value) => normalizeAnswer(value)).filter(Boolean)
    return question.options
      .map((option, optionIndex) => answers.includes(normalizeAnswer(option)) ? optionIndex : -1)
      .filter((optionIndex) => optionIndex >= 0)
  })
  const [writtenAnswer, setWrittenAnswer] = useState(() => String(question?._studyAiUserAnswer || ''))
  const [submitted, setSubmitted] = useState(() => typeof question?._studyAiIsCorrect === 'boolean')
  const [saving, setSaving] = useState(false)
  const [geminiExplanationGrade, setGeminiExplanationGrade] = useState(null)

  const options = Array.isArray(question.options)
    ? question.options
    : []

  const storedCorrectAnswers = Array.isArray(
    question.correctAnswers
  )
    ? question.correctAnswers
    : []

  // 選択肢の並び順が保存・表示の間で変わっても、
  // answer に記録された正解文から現在の選択肢番号を再計算する。
  // すべての正解文が一意に選択肢へ一致した場合だけ採用し、
  // 一致しない場合は従来の correctAnswers を使う。
  const correctAnswersFromText = (() => {
    if (
      question.type !== 'multiple' ||
      typeof question.answer !== 'string' ||
      !question.answer.includes('、')
    ) {
      return []
    }

    const answerParts = question.answer
      .split('、')
      .map((part) => normalizeAnswer(part))
      .filter(Boolean)

    if (answerParts.length < 2) return []

    const matchedIndexes = answerParts.map((answerPart) => {
      const matches = options
        .map((option, optionIndex) => ({
          optionIndex,
          normalized: normalizeAnswer(option),
        }))
        .filter((item) => item.normalized === answerPart)

      return matches.length === 1 ? matches[0].optionIndex : -1
    })

    if (
      matchedIndexes.some((index) => index < 0) ||
      new Set(matchedIndexes).size !== matchedIndexes.length
    ) {
      return []
    }

    return matchedIndexes
  })()

  const correctAnswers = correctAnswersFromText.length > 0
    ? correctAnswersFromText
    : storedCorrectAnswers

  const isExplanation = question.type === 'explain'
  const isWritten =
    question.type === 'written' ||
    isExplanation ||
    options.length === 0

  const explanationGrade = isExplanation
    ? gradeExplanationAnswer(question, writtenAnswer)
    : null

  const isMultiple = question.type === 'multiple'

  const toggleOption = (optionIndex) => {
    if (submitted || saving) return

    if (isMultiple) {
      setSelected((prev) =>
        prev.includes(optionIndex)
          ? prev.filter((item) => item !== optionIndex)
          : [...prev, optionIndex]
      )
    } else {
      setSelected([optionIndex])
    }
  }

  const isCorrect = (() => {
    // 保存済みの採点結果を優先し、画面を移動して戻っても判定を変えない。
    if (submitted && typeof question?._studyAiIsCorrect === 'boolean') {
      return question._studyAiIsCorrect
    }

    if (isExplanation) {
      return (geminiExplanationGrade?.isCorrect ?? explanationGrade?.isCorrect) === true
    }

    if (isWritten) {
      return isWrittenAnswerCorrect(
        writtenAnswer,
        question.answer
      )
    }

    if (correctAnswers.length > 0) {
      return (
        selected.length === correctAnswers.length &&
        selected.every((value) =>
          correctAnswers.includes(value)
        )
      )
    }

    const selectedAnswer =
      selected.length > 0
        ? options[selected[0]]
        : ''

    return (
      normalizeAnswer(selectedAnswer) ===
      normalizeAnswer(question.answer)
    )
  })()

  const correctAnswerText = (() => {
    if (
      correctAnswers.length > 0 &&
      options.length > 0
    ) {
      return correctAnswers
        .map((answerIndex) => options[answerIndex])
        .filter(Boolean)
        .join('、')
    }

    return String(
      question.answer || '正解が登録されていません'
    )
  })()

  const checkAnswer = async () => {
    if (submitted || saving) return

    if (isWritten && !writtenAnswer.trim()) return
    if (!isWritten && selected.length === 0) return

    if (!userId) {
      alert('ログイン情報を確認できませんでした。')
      return
    }

    setSaving(true)

    try {
      // 説明問題のGemini呼び出し経路を、学習記録に安全な診断情報として残す。
      // 解答本文や個人情報は診断情報に含めない。
      let geminiDiagnostic = {
        questionType: String(question?.type ?? 'undefined'),
        isExplanation,
        isWritten,
        optionsLength: options.length,
        branchEntered: false,
        invocationStarted: false,
        invocationCompleted: false,
        resultValid: false,
        outcome: 'not_started',
        recordedAt: new Date().toISOString(),
      }

      let finalIsCorrect = isCorrect
      let finalExplanationGrade = explanationGrade

      if (isExplanation) {
        geminiDiagnostic = {
          ...geminiDiagnostic,
          branchEntered: true,
          invocationStarted: true,
          outcome: 'invoking',
          invocationStartedAt: new Date().toISOString(),
        }
        console.info('[StudyAI診断] 説明問題のGemini採点を開始:', {
          questionType: geminiDiagnostic.questionType,
          isExplanation: geminiDiagnostic.isExplanation,
          isWritten: geminiDiagnostic.isWritten,
          optionsLength: geminiDiagnostic.optionsLength,
        })

        try {
          const { data: reviewResult, error: reviewError } =
            await supabase.functions.invoke(
              'studyai-gemini-assistant',
              {
                body: {
                  mode: 'explanation_grade',
                  question: String(question.question || '').slice(0, 1800),
                  referenceAnswer: String(question.answer || '').slice(0, 1800),
                  explanation: String(question.explanation || '').slice(0, 1800),
                  requiredKeywords: explanationGrade?.missingKeywords || [],
                  userAnswer: writtenAnswer.trim().slice(0, 3000),
                },
              }
            )

          geminiDiagnostic = {
            ...geminiDiagnostic,
            invocationCompleted: true,
            invocationCompletedAt: new Date().toISOString(),
            responseSuccess: reviewResult?.success === true,
            responseHasBooleanGrade: typeof reviewResult?.isCorrect === 'boolean',
          }

          if (reviewError) throw reviewError

          if (
            reviewResult?.success === true &&
            typeof reviewResult.isCorrect === 'boolean'
          ) {
            finalIsCorrect = reviewResult.isCorrect
            finalExplanationGrade = {
              ...(explanationGrade || {}),
              isCorrect: reviewResult.isCorrect,
              aiReviewed: true,
              reason: reviewResult.reason || explanationGrade?.reason || '',
              missingKeywords: Array.isArray(reviewResult.missingKeywords)
                ? reviewResult.missingKeywords
                : (explanationGrade?.missingKeywords || []),
              understoodPoints: reviewResult.understoodPoints || '',
              feedback: reviewResult.feedback || '',
              aiExplanation: reviewResult.explanation || '',
              improvedAnswer: reviewResult.improvedAnswer || '',
            }
            geminiDiagnostic = {
              ...geminiDiagnostic,
              resultValid: true,
              outcome: 'gemini_success',
            }
            setGeminiExplanationGrade(finalExplanationGrade)
            console.info('🌱 Geminiによる説明せよ問題の採点・解説:', {
              isCorrect: reviewResult.isCorrect,
              confidence: reviewResult.confidence || null,
            })
          } else {
            throw new Error('Geminiから有効な採点結果が返されませんでした。')
          }
        } catch (reviewError) {
          geminiDiagnostic = {
            ...geminiDiagnostic,
            outcome: 'gemini_fallback',
            errorName: String(reviewError?.name || 'Error').slice(0, 80),
            errorMessage: String(reviewError?.message || reviewError || 'Unknown error').slice(0, 240),
            errorStatus: reviewError?.status || null,
          }
          console.error('説明せよ問題のGemini採点・解説に失敗。ローカル判定へ戻します:', {
            message: reviewError?.message || String(reviewError),
            context: reviewError?.context || null,
            status: reviewError?.status || null,
          })
        }
      } else {
        geminiDiagnostic = {
          ...geminiDiagnostic,
          outcome: 'explanation_branch_skipped',
        }
        console.warn('[StudyAI診断] Gemini採点分岐に入りませんでした:', {
          questionType: geminiDiagnostic.questionType,
          isExplanation: geminiDiagnostic.isExplanation,
          isWritten: geminiDiagnostic.isWritten,
          optionsLength: geminiDiagnostic.optionsLength,
        })
      }

      // AI生成問題も通常問題と同じテーブルに保存し、進捗管理用IDを付与する。
      let savedQuestion = question
      if (onEnsureQuestionSaved) savedQuestion = await onEnsureQuestionSaved(question)
      if (!savedQuestion?.cloudId) throw new Error('問題を保存できなかったため、学習記録を登録できませんでした。')

      const submittedAnswer = isWritten
        ? writtenAnswer.trim()
        : selected.map((optionIndex) => options[optionIndex]).filter(Boolean).join('、')
      const answeredAt = new Date().toISOString()

      const { error } = await supabase
        .from('study_records')
        .insert({
          user_id: userId,
          question_id: savedQuestion.cloudId,
          is_correct: finalIsCorrect,
          question_snapshot: {
            ...savedQuestion,
            _studyAiUserAnswer: submittedAnswer,
            _studyAiIsCorrect: finalIsCorrect,
            _studyAiAnsweredAt: answeredAt,
            _studyAiGeminiDiagnostics: geminiDiagnostic,
          },
        })

      if (error) throw error

      setSubmitted(true)

      if (finalIsCorrect) {
        playSuccessSound()
      }

      onQuestionAnswered?.({ question: savedQuestion, userAnswer: submittedAnswer, isCorrect: finalIsCorrect, answeredAt })

      const learningResult = await onLearningResultSaved?.(savedQuestion, finalIsCorrect)
      if (learningResult === false) throw new Error('学習メモリの保存に失敗しました。')

      const progressResult = await onAnswerSaved?.(savedQuestion, finalIsCorrect)
      if (progressResult === false) throw new Error('回答履歴は保存されましたが、学習進捗の更新に失敗しました。')

      onStudyRecordSaved?.()

    } catch (error) {
      console.error('学習記録の保存に失敗:', error)

      alert(
        '学習記録を保存できませんでした。\n' +
        error.message
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="ai-question-card">
      <div className="ai-question-number">
        {question.isPersonalizedTestQuestion ? (
          <>
            <span>大問{question.questionGroupNo || 1}</span>
            {question.questionGroupTitle && <small>{question.questionGroupTitle}</small>}
            <strong>問{question.questionSubNo || index + 1}</strong>
          </>
        ) : `第${index + 1}問`}
      </div>

      <div className="ai-question-category">
        {question.category ||
          question.subject ||
          '未分類'}
      </div>

      {question.personalizedSelectionReason && (
        <div className="ai-question-personalized-reason">
          <span>🤖 AIが選んだ理由</span>
          <p>{question.personalizedSelectionReason}</p>
        </div>
      )}

      <p className="ai-question-text">
        <MathText text={question.question} />
      </p>

      {isWritten ? (
        <>
          <p className="ai-question-hint">
            {isExplanation ? '必要な内容をすべて含めて説明しよう！' : '答えを入力してみよう！'}
          </p>

          <textarea
            className="ai-written-input"
            value={writtenAnswer}
            onChange={(e) =>
              setWrittenAnswer(e.target.value)
            }
            placeholder="ここに答えを入力..."
            disabled={submitted || saving}
          />
        </>
      ) : (
        <>
          {isMultiple && (
            <p className="ai-question-hint">
              ※正しいと思う選択肢をすべて選んでね。
            </p>
          )}

          <div className="ai-question-options">
            {options.map((option, optionIndex) => {
              const isSelected =
                selected.includes(optionIndex)

              const isCorrectOption =
                correctAnswers.includes(optionIndex) ||
                normalizeAnswer(option) ===
                  normalizeAnswer(question.answer)

              let className = 'ai-question-option'

              if (isSelected) {
                className += ' selected'
              }

              if (submitted && isCorrectOption) {
                className += ' correct'
              }

              if (
                submitted &&
                isSelected &&
                !isCorrectOption
              ) {
                className += ' incorrect'
              }

              return (
                <button
                  key={optionIndex}
                  type="button"
                  className={className}
                  onClick={() =>
                    toggleOption(optionIndex)
                  }
                  disabled={submitted || saving}
                >
                  <span>{optionIndex + 1}.</span>
                  {option}
                </button>
              )
            })}
          </div>
        </>
      )}

      {!submitted ? (
        <button
          type="button"
          className="ai-answer-button"
          onClick={checkAnswer}
          disabled={
            saving ||
            (isWritten
              ? !writtenAnswer.trim()
              : selected.length === 0)
          }
        >
          {saving ? '記録中...' : '回答する'}
        </button>
      ) : (
        <div
          className={`ai-answer-result ${
            isCorrect ? 'correct' : 'incorrect'
          }`}
        >
          <strong>
            {isCorrect ? '🎉 正解！' : '🌱 不正解'}
          </strong>

          {!isCorrect && (
            <p>正解・模範解答：{correctAnswerText}</p>
          )}

          {isExplanation && (
            <div className="ai-explanation">
              <strong>💡 解説</strong>
              {(geminiExplanationGrade || explanationGrade)?.aiReviewed ? (
                <>
                  {(geminiExplanationGrade || {}).understoodPoints && (
                    <p><strong>✅ 正しく説明できている点</strong><br />{(geminiExplanationGrade || {}).understoodPoints}</p>
                  )}
                  {(geminiExplanationGrade || {}).reason && (
                    <p><strong>❗ 判定理由</strong><br />{(geminiExplanationGrade || {}).reason}</p>
                  )}
                  {(geminiExplanationGrade || {}).missingKeywords?.length > 0 && (
                    <p><strong>不足している内容</strong><br />{(geminiExplanationGrade || {}).missingKeywords.join('、')}</p>
                  )}
                  {(geminiExplanationGrade || {}).aiExplanation && (
                    <p><strong>💡 解説</strong><br />{(geminiExplanationGrade || {}).aiExplanation}</p>
                  )}
                  {(geminiExplanationGrade || {}).improvedAnswer && (
                    <p><strong>✍️ 解答例</strong><br />{(geminiExplanationGrade || {}).improvedAnswer}</p>
                  )}
                </>
              ) : (
                <>
                  {!isCorrect && (geminiExplanationGrade || explanationGrade)?.reason && (
                    <p>{(geminiExplanationGrade || explanationGrade).reason}</p>
                  )}
                  {question.explanation && <p><MathText text={question.explanation} /></p>}
                </>
              )}
            </div>
          )}

          {isCorrect && (
            <p>
              よくできたね！この調子で頑張ろう！
            </p>
          )}

          {!isCorrect && question.explanation && (
            <div className="ai-explanation">
              <strong>💡 解説</strong>
              <p><MathText text={question.explanation} /></p>
            </div>
          )}

          {isWritten && !isExplanation && (
            <p>
              ※記述式の判定は、登録された答えとの完全一致で行っているよ。
            </p>
          )}
          {isExplanation && !geminiExplanationGrade?.aiReviewed && (
            <p>※登録された模範解答をもとに判定しているよ。</p>
          )}
        </div>
      )}
    </div>
  )
}

// ===================================
// 7. StudyAI チャット本体
// ===================================

function ChatAI({
  onBack,
  questions = [],
  studyRecords = [],
  activeStudyQuestion = null,
  userId,
  onStudyRecordSaved,
  onEnsureQuestionSaved,
  onAnswerSaved,
}) {
  const initialMessage = {
    role: 'ai',
    text:
      'こんにちは！StudyAIだよ！🌱\n' +
      '勉強の質問や学習相談を気軽にしてね！\n\n' +
      '登録されている問題を使った出題や、学習状況の分析もできるよ！',
  }

  const [messages, setMessages] = useState([
    initialMessage,
  ])
  const [currentSessionId, setCurrentSessionId] = useState(() => createChatSessionId())
  const [chatSessions, setChatSessions] = useState([])
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)

  const messagesRef = useRef(messages)
  const historyLearningUserRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    refreshActiveStudyAISkills().then((skills) => {
      if (!cancelled) console.info('StudyAI 承認済みスキルを読み込みました:', skills.length)
    }).catch((error) => {
      if (!cancelled) console.warn('StudyAI スキルの読み込みをスキップ:', error?.message || error)
    })
    return () => { cancelled = true }
  }, [userId])

  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  const [isLoadingMessages, setIsLoadingMessages] =
    useState(true)

  const [isSending, setIsSending] = useState(false)

  // 実際に進行している処理段階をチャット画面へ表示する。
  const [thinkingStatus, setThinkingStatus] = useState('')
  const [thinkingFile, setThinkingFile] = useState('')

  const [longTermMemory, setLongTermMemory] =
    useState(createEmptyMemory())

  const [isLoadingMemory, setIsLoadingMemory] =
    useState(true)

  const [input, setInput] = useState('')
  const [selectedImage, setSelectedImage] = useState(null)
  const imageInputRef = useRef(null)
  const [isAwaitingTestSubject, setIsAwaitingTestSubject] = useState(false)

  const [latestAnsweredQuestion, setLatestAnsweredQuestion] =
    useState(null)

  const bottomRef = useRef(null)
  const chatMessagesRef = useRef(null)
  const chatPageRef = useRef(null)

  // ショートカットはスクロールでは切り替えず、専用の矢印ボタンでのみ操作する。
  const [isShortcutsVisible, setIsShortcutsVisible] = useState(true)

  const lastShownQuestionsRef = useRef([])
  const shownQuestionIdsRef = useRef(new Set())

  const memorySaveQueueRef = useRef(Promise.resolve())

  // ===================================
  // 8. 過去の会話を読み込む
  // ===================================

  useEffect(() => {
    let isMounted = true

    const loadMessages = async () => {
      if (!userId) {
        setIsLoadingMessages(false)
        return
      }

      setIsLoadingMessages(true)

      try {
        const { data, error } = await supabase
          .from('chat_messages')
          .select(
            'id, role, content, metadata, created_at'
          )
          .eq('user_id', userId)
          .order('created_at', {
            ascending: false,
          })
          .limit(1000)

        if (error) throw error
        if (!isMounted) return

        // AIチャット内で解いた問題の回答状態も、学習記録から復元する。
        // 古いチャット履歴に問題IDが保存されていない場合に備え、問題文でも照合する。
        const { data: answerRecords, error: answerRecordsError } = await supabase
          .from('study_records')
          .select('question_id, is_correct, created_at, question_snapshot')
          .eq('user_id', userId)
          .not('question_id', 'is', null)
          .order('created_at', { ascending: false })
          .limit(1000)

        if (answerRecordsError) {
          console.warn('AIチャットの回答状態を復元できませんでした:', answerRecordsError.message)
        }

        const answerByQuestionId = new Map()
        const answerByQuestionText = new Map()
        ;(answerRecords || []).forEach((record) => {
          const snapshot = record.question_snapshot && typeof record.question_snapshot === 'object'
            ? record.question_snapshot
            : {}
          const savedQuestionText = normalizeText(snapshot.question)
          const savedCategory = normalizeText(snapshot.category || snapshot.subject || '')
          // 回答本文と正誤の両方が明示的に保存された記録だけを復元対象にする。
          // 通常の問題進捗レコードや未回答レコードを、AIチャットの回答済み扱いにしない。
          const savedUserAnswer = String(snapshot._studyAiUserAnswer || '').trim()
          const savedCorrectness = typeof snapshot._studyAiIsCorrect === 'boolean'
            ? snapshot._studyAiIsCorrect
            : (typeof record.is_correct === 'boolean' && savedUserAnswer
              ? record.is_correct
              : null)

          if (!savedUserAnswer || typeof savedCorrectness !== 'boolean') return

          const answerState = {
            _studyAiUserAnswer: savedUserAnswer,
            _studyAiIsCorrect: savedCorrectness,
            _studyAiAnsweredAt: snapshot._studyAiAnsweredAt || record.created_at || null,
            cloudId: record.question_id,
          }

          if (record.question_id !== null && record.question_id !== undefined) {
            const id = String(record.question_id)
            if (!answerByQuestionId.has(id)) answerByQuestionId.set(id, answerState)
          }
          if (savedQuestionText) {
            const signature = savedCategory + '|' + savedQuestionText
            if (!answerByQuestionText.has(signature)) answerByQuestionText.set(signature, answerState)
            if (!answerByQuestionText.has('|' + savedQuestionText)) {
              answerByQuestionText.set('|' + savedQuestionText, answerState)
            }
          }
        })

        const restoreQuestionAnswers = (sessionMessages) => sessionMessages.map((message) => {
          if (message?.type !== 'questions' || !Array.isArray(message.questions)) return message
          return {
            ...message,
            questions: message.questions.map((question) => {
              const questionId = question?.cloudId ?? question?.questionId ?? question?.question_id
              const category = normalizeText(question?.category || question?.subject || '')
              const questionText = normalizeText(question?.question)
              const savedAnswer = (questionId !== null && questionId !== undefined
                ? answerByQuestionId.get(String(questionId))
                : null) ||
                answerByQuestionText.get(category + '|' + questionText) ||
                answerByQuestionText.get('|' + questionText)
              return savedAnswer ? { ...question, ...savedAnswer } : question
            }),
          }
        })

        if (data?.length > 0) {
          // created_at が同一になるユーザー質問・AI回答のペアは、
          // DBの降順取得→reverseだけだと順番が逆転することがある。
          // 時刻で昇順に整列し、同時刻なら必ず user → assistant にする。
          const orderedData = [...data].sort((a, b) => {
            const timeA = new Date(a.created_at || 0).getTime()
            const timeB = new Date(b.created_at || 0).getTime()

            if (timeA !== timeB) return timeA - timeB

            const roleOrder = {
              user: 0,
              assistant: 1,
            }

            return (roleOrder[a.role] ?? 2) - (roleOrder[b.role] ?? 2)
          })

          // session_id がある会話はそのIDで分離する。
          // 旧データ（session_idなし）は45分以上の空白を境に会話を推定し、既存履歴も表示する。
          const grouped = new Map()
          let legacyGroup = null
          let legacyLastTime = 0

          orderedData.forEach((item) => {
            const explicitSessionId = item.metadata?.session_id
            const createdAt = item.created_at || new Date().toISOString()
            const timestamp = new Date(createdAt).getTime() || Date.now()
            let group

            if (explicitSessionId) {
              if (!grouped.has(explicitSessionId)) {
                grouped.set(explicitSessionId, {
                  id: explicitSessionId,
                  messages: [],
                  updatedAt: createdAt,
                })
              }
              group = grouped.get(explicitSessionId)
            } else {
              if (!legacyGroup || timestamp - legacyLastTime > 45 * 60 * 1000) {
                const legacyId = `legacy-${createdAt}-${item.id}`
                legacyGroup = {
                  id: legacyId,
                  messages: [],
                  updatedAt: createdAt,
                }
                grouped.set(legacyId, legacyGroup)
              }
              group = legacyGroup
              legacyLastTime = timestamp
            }

            const message = {
              id: item.id,
              role: item.role === 'assistant' ? 'ai' : 'user',
              text: item.content,
              createdAt,
            }

            if (
              item.metadata?.type === 'questions' &&
              Array.isArray(item.metadata.questions)
            ) {
              message.type = 'questions'
              message.questions = item.metadata.questions
            }

            group.messages.push(message)
            group.updatedAt = createdAt
          })

          const loadedSessions = [...grouped.values()]
            .map((session) => {
              const restoredMessages = restoreQuestionAnswers(session.messages)
              return {
                ...session,
                messages: restoredMessages,
                title: getChatSessionTitle(restoredMessages),
              }
            })
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))

          setChatSessions(loadedSessions)
          const latestSession = loadedSessions[0]

          if (latestSession) {
            setCurrentSessionId(latestSession.id)
            setMessages(latestSession.messages)
            const lastQuestionMessage = [...latestSession.messages].reverse().find(
              (message) => message.role === 'ai' && message.type === 'questions'
            )
            lastShownQuestionsRef.current = lastQuestionMessage?.questions || []
          } else {
            const newId = createChatSessionId()
            setCurrentSessionId(newId)
            setMessages([initialMessage])
          }
        } else {
          const newId = createChatSessionId()
          setCurrentSessionId(newId)
          setChatSessions([])
          setMessages([initialMessage])
        }

      } catch (error) {
        console.error(
          '会話履歴の読み込みに失敗:',
          error
        )

        alert(
          '過去の会話を読み込めませんでした。\n' +
          error.message
        )
      } finally {
        if (isMounted) {
          setIsLoadingMessages(false)
        }
      }
    }

    loadMessages()

    return () => {
      isMounted = false
    }
  }, [userId])

  const startNewChat = () => {
    const nextId = createChatSessionId()
    setCurrentSessionId(nextId)
    setMessages([initialMessage])
    setLatestAnsweredQuestion(null)
    lastShownQuestionsRef.current = []
    setIsHistoryOpen(false)
  }

  const openChatSession = (session) => {
    if (!session) return
    setCurrentSessionId(session.id)
    setMessages(session.messages || [initialMessage])
    const lastQuestionMessage = [...(session.messages || [])].reverse().find(
      (message) => message.role === 'ai' && message.type === 'questions'
    )
    lastShownQuestionsRef.current = lastQuestionMessage?.questions || []
    setLatestAnsweredQuestion(null)
    setIsHistoryOpen(false)
  }

  // 現在の会話のタイトル・最終更新時刻を一覧へ反映する。
  useEffect(() => {
    if (!userId || isLoadingMessages || !currentSessionId) return
    if (!messages.some((message) => message.role === 'user')) return

    setChatSessions((previous) => {
      const existing = previous.find((session) => session.id === currentSessionId)
      const hasNewMessages = !existing || (existing.messages?.length || 0) < messages.length
      const updated = {
        id: currentSessionId,
        title: getChatSessionTitle(messages),
        messages,
        updatedAt: hasNewMessages ? new Date().toISOString() : (existing.updatedAt || new Date().toISOString()),
      }
      return [updated, ...previous.filter((session) => session.id !== currentSessionId)]
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
        .slice(0, 100)
    })
  }, [messages, currentSessionId, userId, isLoadingMessages])

  // 読み込んだ本人の会話履歴を、アプリが利用可能な間に少しずつ個人学習へ反映する。
  // 履歴全文を共有せず、抽出した学習メモだけを本人のpersonal_knowledgeへ保存する。
  useEffect(() => {
    if (!userId || isLoadingMessages) return
    if (historyLearningUserRef.current === userId) return

    historyLearningUserRef.current = userId
    const cancelHistoryLearning = scheduleAutonomousHistoryLearning({
      messages: messagesRef.current,
      maxPairs: 12,
      onProgress: ({ processed, total }) => {
        if (processed === total && total > 0) {
          console.info('🌱 過去の会話から個人用学習メモを整理しました。', { processed, total })
        }
      },
    })

    return cancelHistoryLearning
  }, [userId, isLoadingMessages])

  // ===================================
  // 9. 長期記憶を読み込む
  // ===================================

  useEffect(() => {
    let isMounted = true

    const loadLongTermMemory = async () => {
      if (!userId) {
        setLongTermMemory(createEmptyMemory())
        setIsLoadingMemory(false)
        return
      }

      setIsLoadingMemory(true)

      try {
        const { data, error } = await supabase
          .from('chat_memories')
          .select('memory, updated_at')
          .eq('user_id', userId)
          .maybeSingle()

        if (error) throw error
        if (!isMounted) return

        const loadedMemory = normalizeLongTermMemory(
          data?.memory
        )

        if (data?.updated_at) {
          loadedMemory.updatedAt =
            loadedMemory.updatedAt || data.updated_at
        }

        setLongTermMemory(loadedMemory)

        console.log(
          '🌱 長期記憶を読み込んだよ！',
          loadedMemory
        )

      } catch (error) {
        console.error(
          '長期記憶の読み込みに失敗:',
          error
        )

        if (isMounted) {
          setLongTermMemory(createEmptyMemory())
        }
      } finally {
        if (isMounted) {
          setIsLoadingMemory(false)
        }
      }
    }

    loadLongTermMemory()

    return () => {
      isMounted = false
    }
  }, [userId])

  // ===================================
  // 10. 学習結果を長期記憶に保存
  // ===================================

  const saveLearningMemory = (
    question,
    isCorrect
  ) => {
    if (!userId) {
      return Promise.resolve()
    }

    const saveTask = async () => {
      try {
        const { data, error } = await supabase
          .from('chat_memories')
          .select('memory')
          .eq('user_id', userId)
          .maybeSingle()

        if (error) throw error

        const previousMemory =
          normalizeLongTermMemory(data?.memory)

        const subject = String(
          question?.category ||
          question?.subject ||
          '未分類'
        ).trim()

        const subjectStats = {
          ...previousMemory.subjectStats,
        }

        const currentStats =
          subjectStats[subject] || {
            total: 0,
            correct: 0,
          }

        subjectStats[subject] = {
          total:
            Number(currentStats.total || 0) + 1,

          correct:
            Number(currentStats.correct || 0) +
            (isCorrect ? 1 : 0),
        }

        const answeredAt = new Date().toISOString()

        const recentResults = [
          ...previousMemory.recentResults,
          {
            question: String(
              question?.question || ''
            ).slice(0, 200),

            subject,

            isCorrect: Boolean(isCorrect),

            answeredAt,
          },
        ].slice(-50)

        const newMemory = {
          ...previousMemory,

          totalAnswered:
            previousMemory.totalAnswered + 1,

          totalCorrect:
            previousMemory.totalCorrect +
            (isCorrect ? 1 : 0),

          subjectStats,
          recentResults,

          updatedAt: answeredAt,
        }

        const memoryText = JSON.stringify(newMemory)

        if (data) {
          const { error: updateError } =
            await supabase
              .from('chat_memories')
              .update({
                memory: memoryText,
                updated_at: answeredAt,
              })
              .eq('user_id', userId)

          if (updateError) throw updateError

        } else {
          const { error: insertError } =
            await supabase
              .from('chat_memories')
              .insert({
                user_id: userId,
                memory: memoryText,
                updated_at: answeredAt,
              })

          if (insertError) throw insertError
        }

        setLongTermMemory(newMemory)

        console.log(
          '🌱 学習記憶を保存したよ！',
          newMemory
        )

        return newMemory

      } catch (error) {
        console.error(
          '長期記憶の保存に失敗:',
          error
        )

        throw error
      }
    }

    const queuedTask = memorySaveQueueRef.current.then(
      saveTask,
      saveTask
    )

    memorySaveQueueRef.current = queuedTask.catch(
      (error) => {
        console.error(
          '長期記憶キューの処理に失敗:',
          error
        )
      }
    )

    return queuedTask
  }

  // ===================================
  // 11. 知識データベース
  // ===================================

  const knowledgeBase = useMemo(
    () => createKnowledgeBase(questions),
    [questions]
  )

  // クラウドIDと元の問題IDの両方で検索できるようにする。
  // 旧形式の学習記録には question.id、新形式には question.cloudId が
  // 保存されている場合があるため、片方だけをキーにしない。
  const questionMap = useMemo(() => {
    const map = new Map()

    questions.forEach((question, index) => {
      const identifiers = [
        question?.cloudId,
        question?.id,
        question?.questionId,
        question?.question_id,
      ]

      identifiers.forEach((identifier) => {
        if (identifier === null || identifier === undefined) return
        const key = String(identifier).trim()
        if (!key) return

        // UUIDの大文字・小文字や余分な空白の違いを吸収する。
        map.set(key, question)
        map.set(key.toLowerCase(), question)
      })

      if (identifiers.every((identifier) => identifier == null)) {
        map.set(String(index), question)
      }
    })

    return map
  }, [questions])

  // 過去の出題チャットに保存された問題データを使い、
  // 古い問題IDと現在登録されている問題を問題文ベースで照合する。
  // 同じ問題文が複数ある場合は誤紐付けを防ぐため照合しない。
  const archivedQuestionAliases = useMemo(() => {
    const createSignature = (question, includeDetails = true) => {
      const prompt = normalizeText(question?.question || '')
      if (!prompt) return ''

      const category = normalizeCategory(
        question?.category || question?.subject || ''
      )
      const options = Array.isArray(question?.options)
        ? question.options.map((option) => normalizeText(option)).join('|')
        : ''
      const answer = normalizeText(question?.answer || '')

      return includeDetails
        ? `${category}::${prompt}::${options}::${answer}`
        : `${category}::${prompt}`
    }

    const currentByDetailedSignature = new Map()
    const currentByPromptSignature = new Map()

    const addCandidate = (map, signature, question) => {
      if (!signature) return
      const candidates = map.get(signature) || []
      candidates.push(question)
      map.set(signature, candidates)
    }

    questions.forEach((question) => {
      addCandidate(
        currentByDetailedSignature,
        createSignature(question, true),
        question
      )
      addCandidate(
        currentByPromptSignature,
        createSignature(question, false),
        question
      )
    })

    const aliases = new Map()

    messages.forEach((message) => {
      if (message?.type !== 'questions' || !Array.isArray(message.questions)) return

      message.questions.forEach((archivedQuestion) => {
        const identifiers = [
          archivedQuestion?.cloudId,
          archivedQuestion?.id,
          archivedQuestion?.questionId,
          archivedQuestion?.question_id,
        ].filter((value) => value !== null && value !== undefined && String(value).trim())

        if (!identifiers.length) return

        const detailedMatches =
          currentByDetailedSignature.get(createSignature(archivedQuestion, true)) || []
        const promptMatches =
          currentByPromptSignature.get(createSignature(archivedQuestion, false)) || []

        // 詳細一致を優先。詳細一致が一意でなければ、問題文一致も一意の場合のみ採用。
        const matchedQuestion = detailedMatches.length === 1
          ? detailedMatches[0]
          : detailedMatches.length === 0 && promptMatches.length === 1
            ? promptMatches[0]
            : null

        if (!matchedQuestion) return

        identifiers.forEach((identifier) => {
          const key = String(identifier).trim()
          aliases.set(key, matchedQuestion)
          aliases.set(key.toLowerCase(), matchedQuestion)
        })
      })
    })

    return aliases
  }, [questions, messages])

  // 学習履歴に保存されたIDを、現在の問題ID・過去の出題データの順に照合する。
  const getLinkedQuestion = (record) => {
    // 最優先：回答時点で保存した問題スナップショット。
    // 現在の問題が編集・削除されていても、当時の内容を維持できる。
    const snapshot = record?.question_snapshot
    if (
      snapshot &&
      typeof snapshot === 'object' &&
      String(snapshot.question || '').trim()
    ) {
      return snapshot
    }

    const identifiers = [
      record?.question_id,
      record?.questionId,
      record?.question?.cloudId,
      record?.question?.id,
      record?.questionData?.cloudId,
      record?.questionData?.id,
    ]

    for (const identifier of identifiers) {
      if (identifier === null || identifier === undefined) continue
      const key = String(identifier).trim()
      if (!key) continue

      const linked =
        questionMap.get(key) ||
        questionMap.get(key.toLowerCase()) ||
        archivedQuestionAliases.get(key) ||
        archivedQuestionAliases.get(key.toLowerCase())

      if (linked) return linked
    }

    return record?.questionData || record?.question || null
  }

  // ===================================
  // 12. 教科名からカテゴリーを取得
  // ===================================

  const categoriesForSubject = (
    subject,
    message = ''
  ) => {
    const name = normalizeCategory(subject)

    if (MATH_CATEGORIES.includes(name)) {
      return [name]
    }

    if (name === '数学') {
      const parsed = parseJapaneseRequest(message) || {}

      const parsedMathCategories = Array.isArray(
        parsed.mathCategories
      )
        ? parsed.mathCategories
            .map(normalizeCategory)
            .filter((category) =>
              MATH_CATEGORIES.includes(category)
            )
        : []

      if (parsedMathCategories.length > 0) {
        return [...new Set(parsedMathCategories)]
      }

      return ['__MATH_ALL__']
    }

    if (
      name.includes('漢文') ||
      name.includes('古文')
    ) {
      return ['言語文化']
    }

    if (name === '国語') {
      return [
        '現代の国語',
        '言語文化',
      ]
    }

    if (name === '現代の国語') {
      return ['現代の国語']
    }

    if (name === '言語文化') {
      return ['言語文化']
    }

    if (name === '英コミュ' || name === '英語コミュニケーション') {
      return ['英コミュ']
    }

    if (name === '論評') return ['論評']
    if (name === '英語') return ['英語']
    if (name === '生物') return ['生物']
    if (name === '物理') return ['物理']
    if (name === '化学') return ['化学']
    if (name === '地理') return ['地理']
    if (name === '歴史') return ['歴史']
    if (name === '情報') return ['情報']

    return [name]
  }

  // ===================================
  // 13. メッセージから教科を検出
  // ===================================

  const detectSubjectsFromMessage = (message) => {
    const parsed = parseJapaneseRequest(message) || {}

    const parsedSubjects = Array.isArray(parsed.subjects)
      ? parsed.subjects
      : []

    const mathCategories = Array.isArray(
      parsed.mathCategories
    )
      ? parsed.mathCategories
      : []

    const result = []

    parsedSubjects.forEach((subject) => {
      const normalized = normalizeCategory(subject)

      if (!result.includes(normalized)) {
        result.push(normalized)
      }
    })

    if (
      result.length === 0 &&
      mathCategories.length > 0
    ) {
      result.push('数学')
    }

    return result
  }

  // ===================================
  // 14. 出題対象教科を判定
  // ===================================

  const getRequestedSubjects = (
    message,
    parsedSubjects = []
  ) => {
    const detectedSubjects =
      detectSubjectsFromMessage(message)

    if (detectedSubjects.length > 0) {
      return detectedSubjects
    }

    return Array.isArray(parsedSubjects)
      ? [
          ...new Set(
            parsedSubjects.map(normalizeCategory)
          ),
        ]
      : []
  }

  const detectCategories = (message) => {
    const parsed = parseJapaneseRequest(message) || {}

    const subjects = getRequestedSubjects(
      message,
      parsed.subjects
    )

    if (!subjects.length) return null

    return [
      ...new Set(
        subjects.flatMap((subject) =>
          categoriesForSubject(subject, message)
        )
      ),
    ]
  }

  // ===================================
  // 15. 除外教科を判定
  // ===================================

  const detectExcludedCategories = (message) => {
    const parsed = parseJapaneseRequest(message) || {}

    const excludedSubjects = Array.isArray(
      parsed.excludedSubjects
    )
      ? parsed.excludedSubjects
      : []

    return [
      ...new Set(
        excludedSubjects.flatMap((subject) =>
          categoriesForSubject(subject, message)
        )
      ),
    ]
  }

  // ===================================
  // 16. 問題データの教科を正規化
  // ===================================

  const getQuestionCategory = (question) => {
    const category = String(
      question?.category ?? ''
    ).trim()

    const subject = String(
      question?.subject ?? ''
    ).trim()

    let primaryCategory = category || subject

    if (!primaryCategory) return ''

    let normalized =
      normalizeCategory(primaryCategory)

    const normalizedSubject =
      normalizeCategory(subject)

    if (
      normalized === '数学' &&
      MATH_CATEGORIES.includes(normalizedSubject)
    ) {
      normalized = normalizedSubject
    }

    return normalized
  }

  // ===================================
  // 17. カテゴリー一致判定
  // ===================================

  const matchesCategories = (
    question,
    categories,
    excludedCategories = []
  ) => {
    const actualCategory =
      getQuestionCategory(question)

    if (!actualCategory) return false

    const matchesOne = (actual, target) => {
      const normalizedTarget =
        normalizeCategory(target)

      if (
        normalizeText(target) === '__math_all__' ||
        normalizedTarget === '数学'
      ) {
        return (
          actual === '数学' ||
          MATH_CATEGORIES.includes(
            normalizeCategory(actual)
          )
        )
      }

      return (
        normalizeCategory(actual) === normalizedTarget
      )
    }

    const isExcluded = excludedCategories.some(
      (target) =>
        matchesOne(actualCategory, target)
    )

    if (isExcluded) return false

    if (!categories || categories.length === 0) {
      return true
    }

    return categories.some(
      (target) =>
        matchesOne(actualCategory, target)
    )
  }

  // ===================================
  // 18. 検索キーワードを作成
  // ===================================

  const createSearchQuery = (message) => {
    let text = normalizeText(message)

    text = text.replace(
      /(?:\d{1,3}|二十|十[一二三四五六七八九]?|[一二三四五六七八九])\+?問/g,
      ' '
    )

    const removePhrases = [
      '登録されている問題の中から',
      '登録されている問題から',
      '問題の中から',
      '問題に関する',
      '練習問題を出してください',
      '練習問題を出して',
      '問題を出してください',
      '問題を出して',
      '問題をだして',
      '問題出して',
      '問題だして',
      '問題を作って',
      '問題作って',
      'クイズを出して',
      'クイズ出して',
      '出題してください',
      '出題して',
      '練習問題',
      '問題を',
      '問題',
      '出して',
      'だして',
      'ちょうだい',
      'ください',
      'お願いします',
      'お願い',
      'について教えてください',
      'について教えて',
      'について説明して',
      'について解説して',
      'について',
      'に関する',
      '関する',
      '教えてください',
      '教えて',
      '説明してください',
      '説明して',
      '解説してください',
      '解説して',
      '知りたい',
      '詳しく',
      'とは何ですか',
      'とは',
      'じゃなくて',
      'ではなくて',
      'ではなく',
      'じゃなく',
      '以外',
      '除いて',
      '除く',
      'ずつ',
      'それぞれ',
      '各教科',
      '各科目',
      '簡単な',
      '簡単',
      '易しい',
      'やさしい',
      '難しい',
      '難しめ',
      '難しく',
      '基礎',
      '応用',
      '上級',
      '初級',
      '標準',
      '普通',
    ]

    removePhrases.forEach((phrase) => {
      text = text.replaceAll(
        normalizeText(phrase),
        ' '
      )
    })

    const subjectWords = [
      '数学1',
      '数学2',
      '数学3',
      '数学a',
      '数学b',
      '数学c',
      '数一',
      '数二',
      '数三',
      '数Ⅰ',
      '数Ⅱ',
      '数Ⅲ',
      '数1',
      '数2',
      '数3',
      '数a',
      '数b',
      '数c',
      '生物基礎',
      '物理基礎',
      '化学基礎',
      '情報1',
      '英文法',
      '英語コミュニケーション',
      '英コミュ',
      '論評',
      '現代の国語',
      '現代文',
      '日本史',
      '世界史',
      '数学',
      '国語',
      '漢文',
      '古文',
      '英語',
      '生物',
      '物理',
      '化学',
      '地理',
      '歴史',
      '情報',
    ]

    subjectWords
      .sort((a, b) => b.length - a.length)
      .forEach((word) => {
        text = text.replaceAll(
          normalizeText(word),
          ' '
        )
      })

    text = text
      .replace(/^(?:と|の|を|に|は|が|で|や)+/, '')
      .replace(/(?:と|の|を|に|は|が|で|や)+$/, '')

    text = text.replace(/\s+/g, ' ').trim()

    if (
      !text ||
      /^[と の を に は が で や から まで および 及び]+$/.test(
        text
      )
    ) {
      return ''
    }

    return text
  }

  // ===================================
  // 19. 関連問題を検索
  // ===================================

  const findRelevantQuestions = (
    message,
    limit = 3,
    categoryOverride = null
  ) => {
    const categories =
      categoryOverride ??
      detectCategories(message)

    const excludedCategories =
      detectExcludedCategories(message)

    const query = createSearchQuery(message)

    console.log('🔎 出題リクエスト:', {
      message,
      categories,
      excludedCategories,
      query,
      registeredQuestions: questions.length,
    })

    console.log(
      '📚 登録問題のカテゴリー一覧:',
      [
        ...new Set(
          questions.map((question) =>
            JSON.stringify({
              category: question?.category ?? null,
              subject: question?.subject ?? null,
              normalizedCategories: [
                getQuestionCategory(question),
              ],
            })
          )
        ),
      ]
    )

    console.log(
      '📚 登録問題のサンプル:',
      questions.slice(0, 5)
    )

    const candidates = questions.filter(
      (question) =>
        matchesCategories(
          question,
          categories,
          excludedCategories
        )
    )

    const categoryBreakdown = candidates.reduce(
      (result, question) => {
        const category =
          getQuestionCategory(question) || '未分類'

        result[category] = (result[category] || 0) + 1

        return result
      },
      {}
    )

    console.log(
      '📚 カテゴリー一致問題:',
      candidates.length,
      categoryBreakdown
    )

    if (candidates.length === 0) {
      console.warn(
        '指定された教科の問題が見つからなかったため、別教科からの代用は行いません。'
      )

      return []
    }

    let pool = [...candidates]

    if (query) {
      try {
        const searchResults = searchKnowledgeDetailed(
          knowledgeBase,
          query,
          Math.max(20, candidates.length)
        )

        const relevantIds = new Set(
          (searchResults || [])
            .filter(
              (item) =>
                (item.relevanceScore || 0) > 0
            )
            .map((item) => String(item.id))
        )

        const matchedPool = candidates.filter(
          (question, index) => {
            const keys = [
              question.cloudId,
              question.id,
              question.question,
              index,
            ]
              .filter((value) => value != null)
              .map(String)

            return keys.some((key) =>
              relevantIds.has(key)
            )
          }
        )

        if (matchedPool.length > 0) {
          pool = matchedPool

          console.log(
            'キーワード一致問題:',
            matchedPool.length
          )
        } else {
          console.log(
            'キーワード一致問題なし：カテゴリー一致問題を使用',
            candidates.length
          )
        }
      } catch (error) {
        console.error(
          '知識検索に失敗。カテゴリー一致問題を使用:',
          error
        )
      }
    }

    const unseen = pool.filter(
      (question) =>
        !shownQuestionIdsRef.current.has(
          getQuestionKey(question)
        )
    )

    if (unseen.length > 0) {
      pool = unseen
    } else {
      pool = [...pool]

      pool.forEach((question) => {
        shownQuestionIdsRef.current.delete(
          getQuestionKey(question)
        )
      })
    }

    // 学習履歴を使い、間違いが多い問題を優先する。
    // 未回答問題も候補に残し、同じ問題ばかりにならないようにする。
    const recordsWithCurrentQuestionIds = studyRecords.map((record) => {
      const linkedQuestion = getLinkedQuestion(record)
      const currentQuestionId = linkedQuestion?.cloudId ?? linkedQuestion?.id

      return currentQuestionId != null
        ? { ...record, question_id: String(currentQuestionId) }
        : record
    })

    const adaptivePool = rankAdaptiveQuestions(
      pool,
      recordsWithCurrentQuestionIds,
      pool.length
    )

    return adaptivePool.slice(0, limit)
  }

  // ===================================
  // 20. 学習データ分析
  // ===================================

  const getLearningAnalysis = () => {
    const subjectStats = {}
    const questionStats = {}

    let total = 0
    let correct = 0

    studyRecords.forEach((record) => {
      const question = getLinkedQuestion(record)

      if (!question) return

      const subject =
        getQuestionCategory(question) || '未分類'

      // 古いIDで記録された回答も、現在の問題IDにまとめて集計する。
      const questionId = String(
        question.cloudId ?? question.id ?? record.question_id
      )

      if (!subjectStats[subject]) {
        subjectStats[subject] = {
          total: 0,
          correct: 0,
        }
      }

      if (!questionStats[questionId]) {
        questionStats[questionId] = {
          question,
          total: 0,
          correct: 0,
        }
      }

      total++
      subjectStats[subject].total++
      questionStats[questionId].total++

      if (record.is_correct === true) {
        correct++
        subjectStats[subject].correct++
        questionStats[questionId].correct++
      }
    })

    const subjects = Object.entries(subjectStats)
      .map(([subject, stats]) => ({
        subject,
        total: stats.total,
        correct: stats.correct,
        accuracy: Math.round(
          (stats.correct / stats.total) * 100
        ),
      }))
      .sort(
        (a, b) => a.accuracy - b.accuracy
      )

    const weakQuestions = Object.values(questionStats)
      .map((stats) => ({
        ...stats,
        accuracy: Math.round(
          (stats.correct / stats.total) * 100
        ),
      }))
      .filter((item) => item.total >= 2)
      .sort(
        (a, b) => a.accuracy - b.accuracy
      )

    return {
      total,
      correct,
      incorrect: total - correct,
      accuracy:
        total > 0
          ? Math.round((correct / total) * 100)
          : 0,
      subjects,
      weakQuestions,
    }
  }

  // ===================================
  // 21. 苦手分野の優先順位を取得
  // ===================================

  const getWeaknessPriorities = () => {
    const analysis = getLearningAnalysis()

    const weakSubjects = analysis.subjects
      .filter((item) => item.total >= 2)
      .filter((item) => item.accuracy < 80)
      .sort((a, b) => {
        if (a.accuracy !== b.accuracy) {
          return a.accuracy - b.accuracy
        }

        return b.total - a.total
      })

    const weakQuestions = analysis.weakQuestions
      .filter((item) => item.total >= 2)
      .filter((item) => item.accuracy < 80)
      .sort((a, b) => {
        if (a.accuracy !== b.accuracy) {
          return a.accuracy - b.accuracy
        }

        return b.total - a.total
      })

    return {
      weakSubjects,
      weakQuestions,
      analysis,
    }
  }

  // ===================================
  // 22. 学習状況への回答
  // ===================================

  const createLearningResponse = (message) => {
    const analysis = getLearningAnalysis()
    const categories = detectCategories(message)

    if (analysis.total === 0) {
      return (
        'まだ分析できる学習記録がないみたい！🌱\n\n' +
        'まずは問題を解いてみよう！'
      )
    }

    if (categories) {
      const matchedSubjects =
        analysis.subjects.filter((item) =>
          matchesCategories(
            { category: item.subject },
            categories
          )
        )

      if (matchedSubjects.length === 0) {
        return (
          'その教科の学習記録はまだ見つからなかったよ。\n' +
          'まずはその教科の問題を解いてみよう！'
        )
      }

      return (
        `📊 ${matchedSubjects
          .map((item) => item.subject)
          .join('・')}の分析だよ！\n\n` +
        matchedSubjects
          .map(
            (item) =>
              `📘 ${item.subject}\n` +
              `・回答数：${item.total}問\n` +
              `・正解数：${item.correct}問\n` +
              `・正答率：${item.accuracy}%`
          )
          .join('\n\n')
      )
    }

    const subjectDetails = analysis.subjects
      .map(
        (item) =>
          `・${item.subject}：${item.accuracy}%（${item.correct}/${item.total}問）`
      )
      .join('\n')

    const weakDetails = analysis.subjects
      .filter((item) => item.total >= 2)
      .slice(0, 3)
      .map(
        (item) =>
          `・${item.subject}：正答率${item.accuracy}%`
      )
      .join('\n')

    return (
      `📊 StudyAIの学習分析だよ！🌱\n\n` +
      `【全体の学習状況】\n` +
      `・回答数：${analysis.total}問\n` +
      `・正解数：${analysis.correct}問\n` +
      `・不正解数：${analysis.incorrect}問\n` +
      `・全体の正答率：${analysis.accuracy}%\n\n` +
      `【教科別の正答率】\n` +
      `${subjectDetails || 'まだ教科別の記録がないよ'}\n\n` +
      `【復習をおすすめする教科】\n` +
      `${weakDetails || 'まだ分析できるデータがないよ'}`
    )
  }

  // ===================================
  // 23. 最近の学習傾向分析
  // ===================================

  const createRecentLearningTrendResponse = () => {
    const memory = normalizeLongTermMemory(
      longTermMemory
    )

    const recentResults = memory.recentResults || []
    const subjectStats = memory.subjectStats || {}

    if (
      memory.totalAnswered === 0 ||
      recentResults.length === 0
    ) {
      return (
        'まだ最近の学習傾向を分析できる記録が少ないみたい！🌱\n\n' +
        '問題を解いていくと、得意分野や苦手分野、最近の学習傾向を分析できるようになるよ！'
      )
    }

    const recentCorrect = recentResults.filter(
      (item) => item.isCorrect === true
    ).length

    const recentIncorrect =
      recentResults.length - recentCorrect

    const recentAccuracy = Math.round(
      (recentCorrect / recentResults.length) * 100
    )

    const subjectDetails = Object.entries(subjectStats)
      .map(([subject, stats]) => {
        const total = Number(stats.total) || 0
        const correct = Number(stats.correct) || 0

        return {
          subject,
          total,
          correct,
          incorrect: total - correct,
          accuracy:
            total > 0
              ? Math.round((correct / total) * 100)
              : 0,
        }
      })
      .filter((item) => item.total > 0)
      .sort((a, b) => a.accuracy - b.accuracy)

    const recentSubjects = {}

    recentResults.forEach((item) => {
      const subject = item.subject || '未分類'

      if (!recentSubjects[subject]) {
        recentSubjects[subject] = {
          total: 0,
          correct: 0,
        }
      }

      recentSubjects[subject].total++

      if (item.isCorrect === true) {
        recentSubjects[subject].correct++
      }
    })

    const recentSubjectText = Object.entries(
      recentSubjects
    )
      .map(([subject, stats]) => {
        const accuracy = Math.round(
          (stats.correct / stats.total) * 100
        )

        return (
          `・${subject}：${accuracy}% ` +
          `（${stats.correct}/${stats.total}問）`
        )
      })
      .join('\n')

    const weakSubjects = subjectDetails
      .filter((item) => item.total >= 2)
      .slice(0, 3)

    const weakSubjectText = weakSubjects.length > 0
      ? weakSubjects
          .map(
            (item) =>
              `・${item.subject}：正答率${item.accuracy}%`
          )
          .join('\n')
      : 'まだ教科ごとの傾向を判断するには記録が少ないよ。'

    let advice = ''

    if (recentAccuracy >= 80) {
      advice =
        '最近は正答率が高く、順調に理解できているみたい！応用問題にも少しずつ挑戦してみよう！'
    } else if (recentAccuracy >= 60) {
      advice =
        '基本的な内容は身についてきているね！間違えた問題を中心に復習すると、さらに安定しそうだよ！'
    } else {
      advice =
        '最近は復習すると伸びそうな部分がありそうだよ！間違えた問題の解説を確認して、基礎から整理してみよう！'
    }

    return (
      `📊 最近の学習傾向を分析したよ！🌱\n\n` +
      `【最近の学習結果】\n` +
      `・分析対象：直近${recentResults.length}問\n` +
      `・正解：${recentCorrect}問\n` +
      `・不正解：${recentIncorrect}問\n` +
      `・最近の正答率：${recentAccuracy}%\n\n` +
      `【最近取り組んだ教科】\n` +
      `${recentSubjectText || 'まだ記録がないよ'}\n\n` +
      `【復習をおすすめする教科】\n` +
      `${weakSubjectText}\n\n` +
      `【StudyAIからのアドバイス】\n` +
      `${advice}\n\n` +
      `これまでの累計回答数は${memory.totalAnswered}問だよ！`
    )
  }

  // ===================================
  // 24. 苦手分野分析・復習アドバイス
  // ===================================

  const createWeaknessResponse = (message) => {
    const {
      analysis,
    } = getWeaknessPriorities()

    const categories = detectCategories(message)
    const intelligenceProfile = analyzeLearningProfile(
      longTermMemory,
      studyRecords.map((record) => {
        const linkedQuestion = getLinkedQuestion(record)
        return {
          ...record,
          question: linkedQuestion?.question || record.question || record.question_text || '',
          subject: linkedQuestion ? getQuestionCategory(linkedQuestion) : (record.subject || record.category || '未分類'),
          questionData: linkedQuestion || null,
          difficulty: linkedQuestion?.difficulty || record.difficulty || '未設定',
          type: linkedQuestion?.type || record.type || '未設定',
        }
      })
    )

    if (analysis.total === 0) {
      return (
        '苦手分野を分析するには、まず学習記録が必要だよ！🌱\n\n' +
        '問題を解いていくと、正答率や間違えた問題から苦手分野を見つけられるようになるよ！'
      )
    }

    let subjects = analysis.subjects

    if (categories) {
      subjects = subjects.filter((item) =>
        matchesCategories(
          { category: item.subject },
          categories
        )
      )
    }

    if (subjects.length === 0) {
      return (
        'その教科の学習記録がまだ見つからなかったよ。\n' +
        'まずはその教科の問題を解いてみよう！'
      )
    }

    const prioritizedSubjects = subjects
      .filter((item) => item.total >= 2)
      .sort((a, b) => a.accuracy - b.accuracy)

    const selectedWeakSubjects = prioritizedSubjects
      .filter((item) => item.accuracy < 80)
      .slice(0, 3)

    const selectedWeakQuestions = analysis.weakQuestions
      .filter((item) =>
        matchesCategories(
          item.question,
          categories
        )
      )
      .filter((item) => item.total >= 2)
      .filter((item) => item.accuracy < 80)
      .slice(0, 5)

    const subjectText = selectedWeakSubjects.length > 0
      ? selectedWeakSubjects
          .map((item, index) => {
            let level = '復習おすすめ'

            if (item.accuracy < 40) {
              level = '優先的に復習'
            } else if (item.accuracy < 60) {
              level = '重点的に復習'
            }

            return (
              `${index + 1}. ${item.subject}\n` +
              `   正答率：${item.accuracy}%\n` +
              `   回答数：${item.total}問\n` +
              `   正解数：${item.correct}問\n` +
              `   判定：${level}`
            )
          })
          .join('\n\n')
      : '現在、明確な苦手教科は見つかっていないよ！'

    const questionText = selectedWeakQuestions.length > 0
      ? selectedWeakQuestions
          .map((item, index) => (
            `${index + 1}. ${item.question.question}\n` +
            `   正答率：${item.accuracy}%\n` +
            `   回答数：${item.total}問`
          ))
          .join('\n\n')
      : '同じ問題を複数回解いた記録がまだ少ないよ。'

    const insufficientSubjects = subjects.filter(
      (item) => item.total < 2
    )

    const advice = selectedWeakSubjects.length > 0
      ? (
          `今は「${selectedWeakSubjects[0].subject}」を優先して復習するのがおすすめ！\n` +
          '間違えた問題の解説を読み、もう一度自力で解けるか確認してみよう。'
        )
      : (
          '今のところ大きな苦手分野は見つかっていないよ！\n' +
          '引き続きいろいろな教科の問題に挑戦して、分析データを増やそう！'
        )

    return (
      `🎯 StudyAIの苦手分野分析だよ！🌱\n\n` +
      `【学習データ】\n` +
      `・分析した回答数：${analysis.total}問\n` +
      `・全体の正答率：${analysis.accuracy}%\n\n` +
      `【復習の優先順位】\n` +
      `${subjectText}\n\n` +
      `【特に復習したい問題】\n` +
      `${questionText}\n\n` +
      `【データがまだ少ない教科】\n` +
      `${
        insufficientSubjects.length > 0
          ? insufficientSubjects
              .map((item) =>
                `・${item.subject}：${item.total}問`
              )
              .join('\n')
          : '十分な回答データがあるよ！'
      }\n\n` +
      `【StudyAIからの復習アドバイス】\n` +
      `${advice}\n\n` +
      `「苦手分野の復習問題を出して」と送ると、` +
      `苦手な教科から復習問題を出題できるよ！` +
      `\n\n【単元・知識ごとの分析】\n` +
      (intelligenceProfile.weakTopics.length
        ? intelligenceProfile.weakTopics.slice(0, 5).map((item) =>
            `・${item.topic}：不正解に関連した回数 ${item.mistakes}回`
          ).join('\n')
        : '・単元を特定するには、もう少し学習記録が必要だよ。') +
      `\n\n【復習を優先したい問題】\n` +
      (intelligenceProfile.reviewQueue.some((item) => String(item.question || '').trim())
        ? intelligenceProfile.reviewQueue
            .filter((item) => String(item.question || '').trim())
            .slice(0, 4)
            .map((item) =>
              `・${item.question}（正答率${item.accuracy}%／${item.total}回回答）`
            ).join('\n')
        : intelligenceProfile.reviewQueue.length
          ? '・問題データとの紐づけを確認できない記録があるよ。問題一覧を再読み込みしてね。'
          : '・今の記録からは優先問題を特定できなかったよ。')
    )
  }

  // ===================================
  // 25. 正解を文字列にする
  // ===================================

  const getCorrectAnswerText = (question) => {
    if (
      Array.isArray(question.correctAnswers) &&
      question.correctAnswers.length > 0 &&
      Array.isArray(question.options)
    ) {
      return question.correctAnswers
        .map((index) => question.options[index])
        .filter(Boolean)
        .join('、')
    }

    return String(
      question.answer ||
      '正解が登録されていません'
    )
  }

  // ===================================
  // 26. 問題の解説
  // ===================================

  const createQuestionExplanation = (
    questionRecord
  ) => {
    if (!questionRecord) {
      return (
        'まだ解いた問題が見つからなかったよ。\n' +
        'まず問題を解いてから、もう一度このショートカットを押してね！'
      )
    }

    const question =
      questionRecord.question &&
      typeof questionRecord.question === 'object'
        ? questionRecord.question
        : questionRecord

    const explanation = String(
      question.explanation || ''
    ).trim()

    const answer = getCorrectAnswerText(question)

    const userAnswer =
      questionRecord.userAnswer || '記録なし'

    const hasResult =
      typeof questionRecord.isCorrect === 'boolean'

    return (
      `📘 問題を解説するね！\n\n` +
      `【問題】\n${question.question || '問題文がありません'}\n\n` +
      `【あなたの回答】\n${userAnswer}\n` +
      (hasResult
        ? `【判定】\n${questionRecord.isCorrect ? '正解！' : '不正解'}\n\n`
        : '') +
      `【正解】\n${answer}\n\n` +
      `【解説】\n` +
      `${explanation || 'この問題には登録された解説がまだないよ。問題の内容について、続けて質問してね！'}`
    )
  }

  // ===================================
  // 27. 登録問題についての説明
  // ===================================

  const createKnowledgeResponse = (message) => {
    const results = findRelevantQuestions(
      message,
      3
    )
    const evidencePlan = buildEvidencePlan(
      message,
      knowledgeBase,
      3
    )

    if (results.length === 0) {
      return (
        '登録されている問題の中から、関連する内容を見つけられなかったよ。\n\n' +
        '別の言葉で質問してみてね！'
      )
    }

    const details = results
      .map((question, index) => {
        const explanation = String(
          question.explanation || ''
        ).trim()

        const answer = getCorrectAnswerText(question)

        return (
          `【関連する問題 ${index + 1}】\n` +
          `${question.question}\n\n` +
          `正解：${answer}\n` +
          `解説：${explanation || '解説はまだ登録されていないよ。'}`
        )
      })
      .join('\n\n━━━━━━━━━━━━━━\n\n')

    const confidenceLabel = evidencePlan.confidence === 'high'
      ? '根拠の一致度：高'
      : evidencePlan.confidence === 'medium'
        ? '根拠の一致度：中'
        : '根拠の一致度：低（参考情報として確認してね）'

    return (
      `🔎 登録されている知識から関連する内容を見つけたよ！\n` +
      `${confidenceLabel}\n\n` +
      details
    )
  }

  // ===================================
  // 28. 説明リクエストの判定
  // ===================================

  // 登録問題を検索してほしいと明示された場合だけ、
  // 登録問題データベースを検索する。
  const isRegisteredKnowledgeRequest = (message) => {
    const text = normalizeText(message)

    const keywords = [
      '登録問題',
      '登録されている問題',
      '登録した問題',
      '登録知識',
      '問題一覧',
      '登録内容',
    ]

    return keywords.some((word) =>
      text.includes(normalizeText(word))
    )
  }

  // 「わかりやすく説明して」など、
  // 説明対象が指定されていないリクエストを判定する。
  const isGenericExplanationRequest = (message) => {
    let text = normalizeText(message)

    const removePhrases = [
      'わかりやすく',
      '分かりやすく',
      '詳しく',
      '簡単に',
      '簡潔に',
      '丁寧に',
      'わかりやすい',
      '説明してください',
      '説明して',
      '解説してください',
      '解説して',
      '教えてください',
      '教えて',
      '知りたい',
      'お願い',
      'お願いします',
      'ください',
      'してほしい',
      'して欲しい',
      'して',
      'について',
      'とは',
      'を',
      'の',
      'これ',
      'それ',
      'このこと',
      'そのこと',
      'この内容',
      'その内容',
    ]

    removePhrases.forEach((phrase) => {
      text = text.replaceAll(
        normalizeText(phrase),
        ''
      )
    })

    return text.trim().length === 0
  }

  // ===================================
  // 29. クイックメニュー送信
  // ===================================

  const sendQuickMessage = (message) => {
    if (
      isSending ||
      isLoadingMessages ||
      isLoadingMemory ||
      !userId
    ) {
      return
    }

    setInput(message)
    handleSend(null, message)
  }

  // ===================================
  // 30. メッセージ送信
  // ===================================

  const handleSend = async (
    event,
    presetMessage = null
  ) => {
    event?.preventDefault()

    const message = String(
      presetMessage ?? input
    ).trim()
    const imageToSend = presetMessage ? null : selectedImage

    if (
      (!message && !imageToSend) ||
      isSending ||
      isLoadingMessages ||
      isLoadingMemory
    ) {
      return
    }

    if (!userId) {
      alert('ログイン情報を確認できませんでした。')
      return
    }

    setIsSending(true)
    const thinkingStartedAt = Date.now()
    const showThinking = async (status, file) => {
      setThinkingStatus(status)
      setThinkingFile(file)
      await new Promise((resolve) => setTimeout(resolve, 0))
    }

    await showThinking(
      'メッセージの内容を分析しています…',
      'ChatAI.jsx'
    )

    const userMessage = {
      role: 'user',
      text: message || (imageToSend?.kind === 'image' ? '写真を送信しました。' : 'ファイルを送信しました。'),
      ...(imageToSend?.kind === 'image' ? { imageDataUrl: imageToSend.dataUrl } : {}),
    }

    // 勉強と関係のない下ネタは、知識学習・通常回答・未対応フレーズ報告へ渡さない。
    if (isInappropriateOffTopicMessage(message)) {
      const responseMessage = {
        role: 'ai',
        text:
          'StudyAIは、ピュアな勉強用アシスタントだよ！🌱\n' +
          'そのような内容には反応しないように制限されているよ！！！\n\n' +
          '勉強に関する質問なら、いつでも答えるよ！',
      }

      try {
        const { error } = await supabase
          .from('chat_messages')
          .insert([
            {
              user_id: userId,
              role: 'user',
              content: userMessage.text,
              metadata: { session_id: currentSessionId },
            },
            {
              user_id: userId,
              role: 'assistant',
              content: responseMessage.text,
              metadata: { session_id: currentSessionId },
            },
          ])

        if (error) throw error

        setMessages((prev) => [
          ...prev,
          userMessage,
          responseMessage,
        ])
        setInput('')
      setSelectedImage(null)
      if (imageInputRef.current) imageInputRef.current.value = ''
      } catch (error) {
        console.error('メッセージ保存に失敗:', error)
        alert('メッセージを保存できませんでした。\n' + error.message)
      } finally {
        setIsSending(false)
        setThinkingStatus('')
        setThinkingFile('')
      }

      return
    }

    // 会話の回答が完成した後に、質問と回答をまとめて自律学習へ渡す。
    // これにより、単なる質問文だけでなく復習用メモ候補も作成できる。
    try {
      const parsedRequest =
        parseJapaneseRequest(message, messages) || {}

      const lowerMessage = normalizeText(message)

      const detectedTestSubjects = getRequestedSubjects(
        message,
        Array.isArray(parsedRequest.subjects) ? parsedRequest.subjects : []
      )
      // 明示的な生成表現はローカルで検出し、問題の出題方法はCloudflareに判定させる。
      let isGeminiGenerationRequest =
        /生成/.test(lowerMessage) &&
        !/生成(?:しないで|しなくていい|しなくてよい|不要|中止|やめて)/.test(lowerMessage)

      const isQuestionRoutingCandidate =
        !isWeaknessReviewRequest(message) &&
        !/確認テスト|実力テスト|模擬テスト/.test(lowerMessage) &&
        !/解説|説明|教えて|求めよ|求めて|計算して|解いて|文字で解きたい/.test(lowerMessage) &&
        (
          parsedRequest.intent === 'question' ||
          (parsedRequest.intent === 'follow_up' && Boolean(parsedRequest.conversation?.previousQuestionRequest)) ||
          isQuestionCommand(message) ||
          (/問題|クイズ|出題/.test(lowerMessage) && /生成|作|出して|だして|選んで|ください|お願い/.test(lowerMessage))
        )

      let cloudflareQuestionRoute = null
      if (isQuestionRoutingCandidate) {
        await showThinking(
          'Cloudflareが問題の出し方を判定しています…',
          'StudyAI → Cloudflare Workers AI'
        )

        const classifierConversation = messages
          .slice(-4)
          .filter((item) => item?.role === 'user' || item?.role === 'ai' || item?.role === 'assistant')
          .map((item) => ({
            role: item.role,
            text: String(item.text || '').slice(0, 350),
          }))
          .filter((item) =>
            item.text &&
            !/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/.test(item.text) &&
            !/(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+/i.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )

        try {
          const { data: routeResult, error: routeError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                mode: 'classify_question_route',
                message,
                conversation: classifierConversation,
              },
            })

          if (routeError) throw routeError

          if (
            routeResult?.success === true &&
            routeResult.isQuestionRequest === true &&
            typeof routeResult.useRegisteredQuestions === 'boolean'
          ) {
            isGeminiGenerationRequest = !routeResult.useRegisteredQuestions
            cloudflareQuestionRoute = routeResult.useRegisteredQuestions ? 'registered' : 'generate'
            console.info('Cloudflare question route classified:', {
              route: cloudflareQuestionRoute,
              confidence: routeResult.confidence || 'unknown',
            })
          } else if (routeResult?.success === true && routeResult.isQuestionRequest === false) {
            cloudflareQuestionRoute = 'other'
          } else {
            throw new Error(routeResult?.error || 'Cloudflareの出題判定結果が不正です。')
          }
        } catch (routeError) {
          // 判定AIに接続できない場合は既存のローカル判定を維持し、誤生成を防ぐ。
          console.warn('Cloudflare question route classification failed; using safe local routing:', routeError)
        }
      }

      const isPersonalizedTestRequest = !isGeminiGenerationRequest && (
        isAwaitingTestSubject
          ? detectedTestSubjects.length > 0 || /キャンセル|やめる|取り消し/.test(lowerMessage)
          : /確認テスト|実力テスト|模擬テスト/.test(lowerMessage) &&
            /作|作成|出して|お願い|つくって/.test(lowerMessage)
      )

      const isGeminiQuestionGenerationRequest =
        isGeminiGenerationRequest &&
        /問題|クイズ|出題|テスト/.test(lowerMessage)

      // 「文字で解きたい」は、数値計算なしの物理・熱分野の記述問題を出す専用リクエスト。
      const isTextOnlyHeatRequest =
        lowerMessage.includes('文字で解きたい')

      const isQuestionFollowUp =
        parsedRequest.intent === 'follow_up' &&
        Boolean(
          parsedRequest.conversation
            ?.previousQuestionRequest
        ) &&
        (
          lowerMessage.includes('もっと難しく') ||
          lowerMessage.includes('難しくして') ||
          lowerMessage.includes('簡単にして') ||
          lowerMessage.includes('レベルを上げて') ||
          lowerMessage.includes('同じ条件') ||
          lowerMessage.includes('次は')
        )

      const intent = isQuestionFollowUp
        ? 'question'
        : parsedRequest.intent === 'follow_up'
          ? analyzeIntent(message)
          : parsedRequest.intent

      // Cloudflareが登録済み問題を選ぶと判定した場合だけ、ローカルの問題選択ルートへ送る。
      const questionCommand = !isGeminiGenerationRequest && (
        cloudflareQuestionRoute === 'registered' ||
        parsedRequest.intent === 'question' ||
        isQuestionFollowUp ||
        isQuestionCommand(message) ||
        isTextOnlyHeatRequest
      )

      const isExplanationRequest =
        lowerMessage.includes('解説') ||
        lowerMessage.includes('説明') ||
        lowerMessage.includes('教えて')

      const isRecentTrendRequest =
        isLearningTrendRequest(message)

      const isWeaknessReview =
        isWeaknessReviewRequest(message)

      const isLatestAnsweredRequest =
        lowerMessage.includes('今解いた問題') ||
        lowerMessage.includes('最後に解いた問題') ||
        lowerMessage.includes('直近で解いた問題')

      const isCurrentQuestionRequest = [
        'この問題',
        'その問題',
        'さっきの問題',
        '今の問題',
        'これを解説',
        'この問題の',
      ].some((word) =>
        lowerMessage.includes(normalizeText(word))
      )

      // 数値・条件を含む具体的な計算問題は、直前のAI出題カードではなく
      // 今回ユーザーが送った問題文そのものをGeminiに解かせる。
      const isDirectProblemSolveRequest =
        /(?:求めよ|求めて|計算して|計算せよ|解決して|解いて|解き方を教えて|答えを出して)/.test(lowerMessage) &&
        /[0-9０-９]|画素|fps|ビット|byte|バイト|mb|gb|kg|cm|m\/s|％|%/.test(lowerMessage)

      // アプリの操作方法は、ローカルの推測回答ではなく共通操作ガイドを持つAI経路へ送る。
      const isAppUsageRequest =
        /このアプリの使い方|studyaiの使い方|アプリの使い方|操作方法を教えて/.test(lowerMessage)

      // 保存済みの個人知識を、質問への回答前に検索する。
      // 問題出題や直近問題の解説では既存処理を優先する。
      let retrievedPersonalKnowledge = []

      if (
        !questionCommand &&
        !isAppUsageRequest &&
        !isWeaknessReview &&
        !isLatestAnsweredRequest &&
        !isCurrentQuestionRequest
      ) {
        await showThinking(
          '保存済みの個人知識を検索しています…',
          'ChatAI.jsx → autonomousLearning.js'
        )
        try {
          const memoryResult = await searchPersonalKnowledge({
            query: message,
            limit: 30,
          })

          if (memoryResult?.success) {
            retrievedPersonalKnowledge = (
              memoryResult.data || []
            )
              .filter((item) => item.relevanceScore >= 4)
              .slice(0, 3)
          }
        } catch (memoryError) {
          // 記憶検索が失敗しても、通常のチャットは止めない。
          console.warn(
            '保存済み知識の検索をスキップ:',
            memoryError
          )
        }
      }

      const appendPersonalKnowledge = (answer) => {
        if (!retrievedPersonalKnowledge.length) {
          return answer
        }

        const memoryDetails = retrievedPersonalKnowledge
          .map((item, index) => (
            `・${index + 1}. ${item.content}`
          ))
          .join('\n')

        return (
          answer +
          '\n\n🌱 【以前に学習・保存した関連知識】\n' +
          memoryDetails +
          '\n\nこの記憶も参考にして、必要ならさらに質問してね！'
        )
      }

      // ===================================
      // Level 3：質問分解・知識照合・回答検証
      // ===================================

      let latestReasoningDiagnostics = null

      const createReasonedResponse = async (query) => {
        await showThinking(
          '質問を小さな要素に分解しています…',
          'ChatAI.jsx → reasoningEngine.js'
        )

        const reasoningPlan = buildReasoningPlan(query)

        await showThinking(
          '登録済みの問題・解説と照合しています…',
          'reasoningEngine.js → knowledgeBase.js'
        )

        const evidence = rankReasoningEvidence(
          reasoningPlan,
          knowledgeBase,
          4
        )

        await showThinking(
          '回答の関連性と抜け漏れを確認しています…',
          'reasoningEngine.js → aiEngine.js'
        )

        const localDraft = generateResponse(query, {
          longTermMemory,
          personalKnowledge: retrievedPersonalKnowledge,
          messages,
        })
        const skillResult = applyActiveStudyAISkill(query, localDraft, {
          intent: analyzeIntent(query),
        })
        const draft = skillResult.response
        if (skillResult.applied) {
          console.info('StudyAI 承認済みスキルを適用:', skillResult.skill)
        }

        const answer = appendPersonalKnowledge(
          attachReasoningEvidence(draft, evidence)
        )

        const verification = verifyReasonedAnswer(
          answer,
          reasoningPlan
        )

        latestReasoningDiagnostics = {
          verification,
          keyTerms: reasoningPlan.keyTerms,
          evidenceCount: evidence.length,
        }

        console.info('🌱 StudyAI Level 3 思考結果:', {
          intent: reasoningPlan.intent,
          subQuestionCount: reasoningPlan.subQuestions.length,
          searchTerms: reasoningPlan.keyTerms,
          evidenceCount: evidence.length,
          verification,
        })

        return answer
      }

      let responseMessage
      let usedGeminiForUnknownPhrase = false

      // 暗記モードで現在解いている問題へのヒント依頼は、共有された出題内容を最優先で参照する。
      const isActiveStudyHintRequest =
        Boolean(activeStudyQuestion?.question) &&
        /今解いている問題|今解いてる問題|現在解いている問題|現在の問題|この問題のヒント|ヒントを教えて|ヒントちょうだい|ヒントください/.test(message)

      if (isActiveStudyHintRequest) {
        await showThinking(
          '暗記モードの現在の問題を確認しています…',
          'ChatAI.jsx → 現在の学習問題'
        )

        const activeQuestionPrompt =
          'あなたはStudyAIの学習ヒント担当です。ユーザーが暗記モードで現在解いている問題についてヒントを求めています。必ず以下の現在の問題だけを対象に回答してください。' +
          '\n\n【現在の問題】\n' +
          '問題文：' + String(activeStudyQuestion.question || '').slice(0, 1800) +
          '\nカテゴリー：' + String(activeStudyQuestion.category || '未分類') +
          '\n章：' + String(activeStudyQuestion.chapter || '未設定') +
          '\n問題形式：' + String(activeStudyQuestion.type || 'written') +
          '\n選択肢：' + (Array.isArray(activeStudyQuestion.options) ? activeStudyQuestion.options.join(' / ') : '') +
          '\n正解（ヒント作成の内部参考。ユーザーに直接明かさない）：' + String(activeStudyQuestion.answer || '').slice(0, 1000) +
          '\n解説（ヒント作成の内部参考）：' + String(activeStudyQuestion.explanation || '').slice(0, 1400) +
          '\n\n【回答ルール】\n' +
          '・今の問題に直接関係するヒントだけを出す。別の問題を推測しない。\n' +
          '・最初は答えを明かさず、考える方向や注目する用語を短く示す。\n' +
          '・必要なら「ヒント1」「もう少しヒント」「最後のヒント」のように段階的に説明する。\n' +
          '・ユーザーが答えそのものを明確に求めた場合だけ、答えと理由を説明する。\n' +
          '・問題文が不足している場合は、勝手に補わずその旨を伝える。\n\n' +
          'ユーザーの依頼：' + message

        try {
          const { data: hintResult, error: hintError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                message: activeQuestionPrompt,
                conversation: [],
                allowLearning: false,
              },
            })

          if (hintError) throw hintError
          if (
            !hintResult?.success ||
            typeof hintResult.answer !== 'string' ||
            !hintResult.answer.trim()
          ) {
            throw new Error(hintResult?.error || 'AIからヒントを取得できませんでした。')
          }

          responseMessage = {
            role: 'ai',
            text: '📘 【今解いている問題のヒント】\n' + hintResult.answer.trim(),
          }
        } catch (hintError) {
          console.warn('現在の問題のAIヒント取得に失敗。ローカルAIへ切り替えます:', hintError)
          const localHint = generateResponse(activeQuestionPrompt, {
            longTermMemory,
            messages,
          })
          responseMessage = {
            role: 'ai',
            text: '📘 【今解いている問題のヒント】\n' + localHint,
          }
        }
      }


      // ===================================
      // AIが学習統計と保存済み問題を分析して作る個別確認テスト
      // ===================================
      else if (isPersonalizedTestRequest) {
        if (isAwaitingTestSubject && /キャンセル|やめる|取り消し/.test(lowerMessage)) {
          setIsAwaitingTestSubject(false)
          responseMessage = {
            role: 'ai',
            text: '確認テストの作成をキャンセルしたよ！必要になったら、いつでも「確認テストを作って」と言ってね。🌱',
          }
        } else {
          const targetSubject = detectedTestSubjects[0] || ''
          if (!targetSubject) {
            setIsAwaitingTestSubject(true)
            responseMessage = {
              role: 'ai',
              text: 'もちろん！！🤖🌱\n\n何の教科の確認テストを作る？\n例：生物、物理、数学、歴史、情報、英語 など\n\n教科を教えてくれたら、保存されている問題と学習統計をまとめて分析して、あなた専用の大問5つ程度のテストを作るよ！',
            }
          } else {
            setIsAwaitingTestSubject(false)
            await showThinking(
              targetSubject + 'の保存済み問題と学習統計をすべて照合しています…',
              'ChatAI.jsx → 学習統計分析 → Supabase Edge Function → AI'
            )

            const subjectCategories = categoriesForSubject(targetSubject, message)
            const subjectQuestions = questions.filter((question) =>
              matchesCategories(question, subjectCategories)
            )

            if (!subjectQuestions.length) {
              responseMessage = {
                role: 'ai',
                text: targetSubject + 'の保存済み問題がまだ見つからなかったよ。問題を登録してから、もう一度確認テストを作ってね！',
              }
            } else {
              const analysis = getLearningAnalysis()
              const perQuestionStats = new Map()
              studyRecords.forEach((record) => {
                const linked = getLinkedQuestion(record)
                if (!linked) return
                const key = String(linked.cloudId ?? linked.id ?? linked.question ?? '')
                if (!key) return
                const current = perQuestionStats.get(key) || {
                  subject: getQuestionCategory(linked) || '未分類',
                  attempts: 0,
                  correct: 0,
                  incorrect: 0,
                  lastAnsweredAt: null,
                }
                current.attempts += 1
                if (record.is_correct === true) current.correct += 1
                else current.incorrect += 1
                const answeredAt = record.created_at || record.answered_at || null
                if (answeredAt && (!current.lastAnsweredAt || new Date(answeredAt).getTime() > new Date(current.lastAnsweredAt).getTime())) {
                  current.lastAnsweredAt = answeredAt
                }
                perQuestionStats.set(key, current)
              })

              const questionCatalog = subjectQuestions.map((question, index) => {
                const key = String(question.cloudId ?? question.id ?? question.question ?? '')
                const stats = perQuestionStats.get(key) || { attempts: 0, correct: 0, incorrect: 0, lastAnsweredAt: null }
                return {
                  index,
                  subject: getQuestionCategory(question) || targetSubject,
                  chapter: String(question.chapter || question.unit || question.topic || '').slice(0, 80),
                  type: String(question.type || 'written').slice(0, 24),
                  difficulty: ['basic', 'standard', 'advanced'].includes(question.difficulty) ? question.difficulty : 'standard',
                  question: String(question.question || '').slice(0, 500),
                  options: Array.isArray(question.options) ? question.options.slice(0, 8).map((option) => String(option).slice(0, 100)) : [],
                  answer: String(question.answer || '').slice(0, 250),
                  explanation: String(question.explanation || '').slice(0, 350),
                  requiredKeywords: Array.isArray(question.requiredKeywords) ? question.requiredKeywords.slice(0, 8).map((item) => String(item).slice(0, 60)) : [],
                  stats: {
                    attempts: stats.attempts,
                    correct: stats.correct,
                    incorrect: stats.incorrect,
                    accuracy: stats.attempts ? Math.round(stats.correct / stats.attempts * 100) : null,
                    lastAnsweredAt: stats.lastAnsweredAt,
                  },
                }
              }).filter((item) => item.question && item.answer)

              const learnerStats = {
                totalAnswered: analysis.total,
                totalCorrect: analysis.correct,
                totalIncorrect: analysis.incorrect,
                overallAccuracy: analysis.accuracy,
                subjectStats: analysis.subjects,
                questionStats: Array.from(perQuestionStats.values()).map((item) => ({
                  subject: item.subject || '未分類',
                  attempts: item.attempts,
                  correct: item.correct,
                  incorrect: item.incorrect,
                  accuracy: item.attempts ? Math.round(item.correct / item.attempts * 100) : 0,
                })),
                weakQuestions: analysis.weakQuestions.map((item) => ({
                  subject: getQuestionCategory(item.question) || '未分類',
                  question: String(item.question?.question || '').slice(0, 180),
                  attempts: item.total,
                  correct: item.correct,
                  accuracy: item.accuracy,
                })),
                recentResults: studyRecords.slice(-40).map((record) => {
                  const linked = getLinkedQuestion(record)
                  return {
                    subject: linked ? getQuestionCategory(linked) : (record.subject || record.category || '未分類'),
                    isCorrect: record.is_correct === true,
                    answeredAt: record.created_at || record.answered_at || null,
                  }
                }),
                longTermMemory: {
                  totalAnswered: Number(longTermMemory.totalAnswered) || 0,
                  totalCorrect: Number(longTermMemory.totalCorrect) || 0,
                  subjectStats: longTermMemory.subjectStats || {},
                  recentResults: Array.isArray(longTermMemory.recentResults) ? longTermMemory.recentResults.slice(-30) : [],
                },
              }

              try {
                const { data: testResult, error: testError } = await supabase.functions.invoke(
                  'studyai-gemini-assistant',
                  {
                    body: {
                      mode: 'personalized_test',
                      message,
                      subject: targetSubject,
                      requestedCount: 5,
                      questionCatalog,
                      learnerStats,
                    },
                  }
                )
                if (testError) throw testError
                if (!testResult?.success || !Array.isArray(testResult.selected)) {
                  throw new Error(testResult?.error || 'AIが確認テストを作成できませんでした。')
                }

                // 大問（セクション）ごとに小問をまとめ、定期テストと同じ階層で表示する。
                const selectedQuestions = testResult.selected
                  .map((generatedQuestion) => {
                    const rawSourceIndex = Number(generatedQuestion?.sourceIndex)
                    if (!generatedQuestion?.question || !generatedQuestion?.answer) return null

                    // AIが返すsourceIndexが「絞り込み後の配列位置」でも
                    // 「保存済み問題の元index」でも対応できるように解決する。
                    const catalogEntry =
                      (Number.isInteger(rawSourceIndex) ? questionCatalog[rawSourceIndex] : null) ||
                      questionCatalog.find((entry) => Number(entry.index) === rawSourceIndex) ||
                      null
                    const originalIndex = Number(catalogEntry?.index)
                    const original =
                      (Number.isInteger(originalIndex) ? subjectQuestions[originalIndex] : null) ||
                      (catalogEntry ? subjectQuestions.find((item) =>
                        String(item.cloudId ?? item.id ?? item.question ?? '') ===
                        String(catalogEntry.question || '')
                      ) : null) ||
                      catalogEntry
                    if (!original) {
                      console.warn('AI確認テストの出典問題を解決できませんでした:', {
                        sourceIndex: generatedQuestion?.sourceIndex,
                        catalogLength: questionCatalog.length,
                        savedQuestionCount: subjectQuestions.length,
                      })
                      return null
                    }
                    return {
                      ...original,
                      // 保存済み問題の文章を再利用せず、AIが新規作成した問題・正答・解説で上書きする。
                      question: String(generatedQuestion.question).slice(0, 1200),
                      type: generatedQuestion.type || 'written',
                      options: Array.isArray(generatedQuestion.options) ? generatedQuestion.options : [],
                      answer: String(generatedQuestion.answer).slice(0, 800),
                      correctAnswers: Array.isArray(generatedQuestion.correctAnswers) ? generatedQuestion.correctAnswers : [],
                      explanation: String(generatedQuestion.explanation || '').slice(0, 1800),
                      requiredKeywords: Array.isArray(generatedQuestion.requiredKeywords) ? generatedQuestion.requiredKeywords : [],
                      difficulty: ['basic', 'standard', 'advanced'].includes(generatedQuestion.difficulty)
                        ? generatedQuestion.difficulty
                        : 'standard',
                      isPersonalizedTestQuestion: true,
                      questionGroupNo: Math.max(1, Number(generatedQuestion.groupNo) || 1),
                      questionSubNo: Math.max(1, Number(generatedQuestion.subNo) || 1),
                      questionGroupTitle: String(generatedQuestion.groupTitle || '').slice(0, 80),
                      personalizedSelectionReason: String(generatedQuestion.reason || '').slice(0, 220),
                      personalizedSourceIndex: Number(generatedQuestion.sourceIndex),
                    }
                  })
                  .filter(Boolean)
                  .slice(0, 20)

                if (!selectedQuestions.length) {
                  throw new Error('AIが保存済み問題から有効な問題を選べませんでした。')
                }

                lastShownQuestionsRef.current = selectedQuestions
                selectedQuestions.forEach((question) => shownQuestionIdsRef.current.add(getQuestionKey(question)))
                const groupCount = Math.max(...selectedQuestions.map((question) => question.questionGroupNo || 1))
                const reasons = [...new Map(selectedQuestions.map((question) => [
                  question.questionGroupNo,
                  `大問${question.questionGroupNo}（${question.questionGroupTitle || '総合問題'}）：${String(question.personalizedSelectionReason || '学習状況と重要度を考慮して選定').slice(0, 100)}`,
                ])).values()].join('\n')

                responseMessage = {
                  role: 'ai',
                  type: 'questions',
                  text:
                    `🤖 ${targetSubject}のあなた専用・定期テスト形式を作成したよ！！\n\n` +
                    `保存されている${subjectQuestions.length}問を出題範囲の資料として分析し、問題文・選択肢・解答を新しく作成して${groupCount}つの大問・${selectedQuestions.length}個の小問にしたよ。\n` +
                    '大問の中に「問1」「問2」のような小問が並ぶ、本番の中間・期末テストに近い新作問題だよ。元の問題文をそのまま出しているわけではないよ。\n\n' +
                    `【大問の構成】\n${reasons}\n\n` +
                    '本番のテストのつもりで、一問ずつ解いてみよう！採点結果も次の学習分析に反映されるよ！',
                  questions: selectedQuestions,
                }
                console.info('StudyAI personalized test created:', {
                  subject: targetSubject,
                  savedQuestionCount: subjectQuestions.length,
                  studyRecordCount: studyRecords.length,
                  groupCount,
                  selectedCount: selectedQuestions.length,
                  provider: testResult.generatedBy || 'AI',
                })
              } catch (testError) {
                console.error('個別確認テストの作成に失敗:', testError)
                responseMessage = {
                  role: 'ai',
                  text: 'ごめんね。学習データと保存済み問題をAIに渡したけれど、今回は確認テストを作れなかったよ。少し時間をおいて、もう一度試してね。\n\n' + (testError?.message || ''),
                }
              }
            }
          }
        }
      }

      // ===================================
      // 1. 最近の学習傾向分析
      // ===================================

      else if (isGeminiGenerationRequest) {
        await showThinking(
          'Geminiに生成を依頼しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini'
        )

        const safeConversation = messages
          .slice(-6)
          .filter((item) =>
            item?.role === 'user' || item?.role === 'ai' || item?.role === 'assistant'
          )
          .map((item) => ({
            role: item.role,
            text: String(item.text || '').slice(0, 500),
          }))
          .filter((item) =>
            item.text &&
            !/\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/.test(item.text) &&
            !/(?:password|パスワード|暗証番号)\\s*[:：=]?\\s*\\S+/i.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )

        try {
          if (isGeminiQuestionGenerationRequest) {
            const targetSubject = detectedTestSubjects[0] || getRequestedSubjects(message, [])?.[0] || '総合'
            const targetCategory = detectCategories(message)?.[0] || ''
            const requestedCount = Math.min(getRequestedQuestionCount(message, 3), 5)
            const { data: generationResult, error: generationError } =
              await supabase.functions.invoke('studyai-gemini-assistant', {
                body: {
                  mode: 'generate_questions',
                  message,
                  subject: targetSubject,
                  topic: targetCategory && targetCategory !== '__MATH_ALL__' ? targetCategory : '',
                  count: requestedCount,
                  studyContext: '',
                },
              })

            if (generationError) throw generationError
            const generatedItems = Array.isArray(generationResult?.questions)
              ? generationResult.questions
              : []
            const generatedQuestions = generatedItems
              .filter((item) =>
                typeof item?.question === 'string' &&
                item.question.trim() &&
                typeof item?.answer === 'string' &&
                item.answer.trim()
              )
              .slice(0, requestedCount)
              .map((item, index) => ({
                id: `gemini-${Date.now()}-${index}`,
                category: targetSubject,
                chapter: generationResult.topic || targetCategory || 'AI生成',
                unit: generationResult.topic || targetCategory || 'AI生成',
                type: item.type === 'multiple' && Array.isArray(item.options) && item.options.length
                  ? 'multiple'
                  : 'explain',
                question: item.question.trim(),
                options: Array.isArray(item.options) ? item.options : [],
                answer: item.answer.trim(),
                correctAnswers: Array.isArray(item.correctAnswers) ? item.correctAnswers : [],
                explanation: typeof item.explanation === 'string' ? item.explanation.trim() : '',
                requiredKeywords: Array.isArray(item.required_keywords) ? item.required_keywords : [],
                keywordAliases: item.keyword_aliases && typeof item.keyword_aliases === 'object' ? item.keyword_aliases : {},
                difficulty: ['basic', 'standard', 'advanced'].includes(item.difficulty) ? item.difficulty : 'standard',
                generatedBy: 'gemini',
              }))

            if (!generationResult?.success || generatedQuestions.length === 0) {
              throw new Error(generationResult?.error || 'Geminiから有効な問題を取得できませんでした。')
            }

            lastShownQuestionsRef.current = generatedQuestions
            generatedQuestions.forEach((question) => shownQuestionIdsRef.current.add(getQuestionKey(question)))
            responseMessage = {
              role: 'ai',
              type: 'questions',
              text: `✨ Geminiが${targetSubject}の新しい問題を${generatedQuestions.length}問生成したよ！`,
              questions: generatedQuestions,
            }
            console.info('✨ Geminiが新規問題を生成:', {
              subject: targetSubject,
              count: generatedQuestions.length,
            })
          } else {
            const { data: generationResult, error: generationError } =
              await supabase.functions.invoke('studyai-gemini-assistant', {
                body: {
                  message,
                  conversation: safeConversation,
                  allowLearning: false,
                },
              })

            if (generationError) throw generationError
            if (
              !generationResult?.success ||
              typeof generationResult.answer !== 'string' ||
              !generationResult.answer.trim()
            ) {
              throw new Error(
                generationResult?.error || 'Geminiから生成結果を取得できませんでした。'
              )
            }

            responseMessage = {
              role: 'ai',
              text: generationResult.answer.trim(),
            }
          }
          usedGeminiForUnknownPhrase = true

          console.info('✨ 明示的なAI生成指示をGeminiで処理:', {
            messageLength: message.length,
            conversationCount: safeConversation.length,
            cached: false,
          })
        } catch (generationError) {
          console.error('明示的なGemini生成リクエストに失敗:', generationError)
          responseMessage = {
            role: 'ai',
            text: 'Geminiに生成を依頼したけれど、今回は結果を取得できなかったよ。少し時間をおいて、もう一度「AIに生成して」と送ってね。ローカルの問題検索結果で代用せず、Geminiの応答を待つようにしているよ。',
          }
        }
      } else if (imageToSend) {
        await showThinking('添付資料をGeminiに送信しています…', 'StudyAI → AIエンジン')
        const attachmentBody = imageToSend.kind === 'image'
          ? { image: { mimeType: imageToSend.mimeType, data: imageToSend.base64 } }
          : imageToSend.kind === 'pdf'
            ? { files: [{ name: imageToSend.name, mimeType: imageToSend.mimeType, data: imageToSend.base64 }] }
            : { sourceText: '【' + imageToSend.name + '】\n' + imageToSend.text }
        const { data: imageResult, error: imageError } = await supabase.functions.invoke('studyai-gemini-assistant', {
          body: {
            message: message || (imageToSend.kind === 'image'
              ? '添付した写真の内容を読み取り、学習に役立つように説明してください。'
              : '添付したファイルの内容を読み取り、学習に役立つように説明してください。'),
            ...attachmentBody,
          },
        })
        if (imageError) throw imageError
        if (!imageResult?.success || typeof imageResult.answer !== 'string') throw new Error(imageResult?.error || '添付資料を読み取れませんでした。')
        responseMessage = { role: 'ai', text: imageResult.answer.trim() }
      } else if (isAppUsageRequest) {
        await showThinking(
          'StudyAIの操作ガイドを確認しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini / Groq'
        )
        const safeUsageConversation = messages
          .slice(-6)
          .filter((item) =>
            typeof item?.text === 'string' &&
            !/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )
          .map((item) => ({
            role: item.role === 'ai' ? 'ai' : 'user',
            text: item.text.slice(0, 700),
          }))

        try {
          const { data: usageResult, error: usageError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                message,
                conversation: safeUsageConversation,
                allowLearning: false,
              },
            })

          if (usageError) throw usageError
          if (
            !usageResult?.success ||
            typeof usageResult.answer !== 'string' ||
            !usageResult.answer.trim()
          ) {
            throw new Error(usageResult?.error || '操作ガイドを取得できませんでした。')
          }

          responseMessage = {
            role: 'ai',
            text: usageResult.answer.trim(),
          }
          console.info('StudyAI操作ガイドを共通AI経路で取得:', {
            provider: usageResult.generatedBy || 'gemini_or_groq',
          })
        } catch (usageError) {
          console.warn('StudyAI操作ガイドの取得に失敗:', usageError)
          responseMessage = {
            role: 'ai',
            text: 'ごめんね。今は操作ガイドに接続できなかったよ。少し時間をおいて、もう一度「このアプリの使い方」と聞いてね。',
          }
        }
      } else if (isRecentTrendRequest) {
        await showThinking(
          '学習履歴と出題傾向を分析しています…',
          'ChatAI.jsx'
        )
        responseMessage = {
          role: 'ai',
          text: createRecentLearningTrendResponse(),
        }
      }

      // ===================================
      // 2. ユーザーが直接入力した計算問題をGeminiで解く
      //    直前のAI出題カードを解説対象として誤選択しない。
      // ===================================

      else if (isDirectProblemSolveRequest) {
        await showThinking(
          'AIエンジンが解析しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini'
        )

        const safeConversation = messages
          .slice(-6)
          .filter((item) =>
            item?.type !== 'questions' &&
            (item?.role === 'user' || item?.role === 'ai' || item?.role === 'assistant')
          )
          .map((item) => ({
            role: item.role,
            text: String(item.text || '').slice(0, 500),
          }))
          .filter((item) =>
            item.text &&
            !/\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/.test(item.text) &&
            !/(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+/i.test(item.text) &&
            !/\b\d{10,}\b/.test(item.text)
          )

        try {
          const { data: solveResult, error: solveError } =
            await supabase.functions.invoke('studyai-gemini-assistant', {
              body: {
                message,
                conversation: safeConversation,
                allowLearning: false,
              },
            })

          if (solveError) throw solveError
          if (
            !solveResult?.success ||
            typeof solveResult.answer !== 'string' ||
            !solveResult.answer.trim()
          ) {
            throw new Error(
              solveResult?.error || 'Geminiから解答を取得できませんでした。'
            )
          }

          responseMessage = {
            role: 'ai',
            text: solveResult.answer.trim(),
          }

          console.info('🌱 具体的な計算問題をGeminiで解答:', {
            messageLength: message.length,
            conversationCount: safeConversation.length,
            cached: solveResult.cached === true,
          })
        } catch (solveError) {
          console.error('計算問題のGemini解答に失敗:', solveError)

          let providerFailure = null
          try {
            const errorResponse = solveError?.context
            if (errorResponse && typeof errorResponse.clone === 'function') {
              providerFailure = await errorResponse.clone().json()
            }
          } catch {
            providerFailure = null
          }

          const providerStatus = Number(providerFailure?.providerStatus || 0)
          const responseStatus = Number(solveError?.context?.status || 0)
          const errorCode = String(providerFailure?.code || '')
          const failureCode = String(providerFailure?.failureCode || '')

          let failureText =
            '問題文は受け取れたけれど、Gemini APIから解答を取得できなかったよ。少し時間をおいて、もう一度試してね。'

          if (
            errorCode === 'STUDYAI_QUOTA_LIMIT' ||
            providerStatus === 429 ||
            responseStatus === 429
          ) {
            failureText =
              'StudyAIまたはGeminiの利用上限に達しているよ。利用枠が回復してから、もう一度試してね。'
          } else if (errorCode === 'STUDYAI_USAGE_MANAGER_UNAVAILABLE') {
            failureText =
              'StudyAIのAPI使用量管理に接続できなかったよ。安全のためGeminiへの送信を停止したので、少し時間をおいて再試行してね。'
          } else if (
            errorCode === 'GEMINI_UPSTREAM_UNAVAILABLE' ||
            providerStatus === 503 ||
            [502, 503, 504].includes(responseStatus)
          ) {
            failureText = failureCode === 'TIMEOUT'
              ? 'Geminiの応答に時間がかかり、複数モデルへの切り替え後も時間内に回答を取得できなかったよ。少し待ってから再試行してね。'
              : 'Geminiの複数モデルへの接続を試したけれど、今回は応答を取得できなかったよ。Google側の一時的な混雑・障害の可能性があるよ。少し待ってから再試行してね。'
          }

          responseMessage = {
            role: 'ai',
            text: failureText,
          }
        }
      }

      // ===================================
      // 3. 問題の解説（登録済み・直近の学習問題）
      // ===================================

      else if (
        isLatestAnsweredRequest ||
        (
          isExplanationRequest &&
          isCurrentQuestionRequest
        )
      ) {
        await showThinking(
          '直近の問題と解説データを確認しています…',
          'ChatAI.jsx'
        )
        const targetQuestion =
          isLatestAnsweredRequest
            ? latestAnsweredQuestion
            : lastShownQuestionsRef.current[0]
              ? {
                  question:
                    lastShownQuestionsRef.current[0],
                }
              : null

        responseMessage = {
          role: 'ai',
          text: createQuestionExplanation(
            targetQuestion
          ),
        }
      }

      // ===================================
      // 3. 問題を出題
      // ===================================

      else if (
        intent === 'question' ||
        questionCommand ||
        isWeaknessReview
      ) {
        await showThinking(
          '条件に合う問題と関連データを検索しています…',
          'ChatAI.jsx → knowledgeBase.js'
        )
        const parsedSubjects =
          Array.isArray(parsedRequest.subjects)
            ? parsedRequest.subjects
            : []

        const requestedSubjects =
          isTextOnlyHeatRequest
            ? ['物理']
            : getRequestedSubjects(
                message,
                parsedSubjects
              )

        const requestedCount = Math.min(
          50,
          Math.max(
            1,
            getRequestedQuestionCount(
              message,
              Number(parsedRequest.questionCount) || 3
            )
          )
        )

        const excludedCategories =
          detectExcludedCategories(message)

        const isPerSubjectRequest =
          requestedSubjects.length > 1 &&
          (
            Boolean(parsedRequest.countPerSubject) ||
            lowerMessage.includes('ずつ')
          )

        let foundQuestions = []
        let weaknessReviewSubjects = []

        if (isTextOnlyHeatRequest) {
          const heatQuestions = questions.filter((question) =>
            question?.category === '物理' &&
            question?.chapter === '熱' &&
            question?.type === 'explain'
          )

          const unseenHeatQuestions = heatQuestions.filter((question) =>
            !shownQuestionIdsRef.current.has(getQuestionKey(question))
          )

          foundQuestions = shuffleQuestions(
            unseenHeatQuestions.length > 0
              ? unseenHeatQuestions
              : heatQuestions
          ).slice(0, requestedCount)

          console.log('📝 物理・熱の文字回答モード:', {
            registeredHeatQuestions: heatQuestions.length,
            selectedQuestions: foundQuestions.length,
          })

        } else if (isWeaknessReview) {
          const {
            weakSubjects,
            analysis,
          } = getWeaknessPriorities()

          weaknessReviewSubjects =
            weakSubjects.slice(0, 2)

          if (analysis.total === 0) {
            responseMessage = {
              role: 'ai',
              text:
                '苦手分野を分析するための学習記録がまだないよ！🌱\n\n' +
                'まずは問題を解いてみよう！学習記録が増えると、自動で苦手な教科を見つけられるようになるよ！',
            }

          } else if (
            weaknessReviewSubjects.length === 0
          ) {
            responseMessage = {
              role: 'ai',
              text:
                '今の学習記録では、正答率が低い教科は見つからなかったよ！🎉\n\n' +
                '今の調子で学習を続けていこう！\n' +
                'もっと難しい問題に挑戦するのもおすすめだよ！',
            }

          } else {
            const reviewCategories = [
              ...new Set(
                weaknessReviewSubjects.flatMap(
                  (item) =>
                    categoriesForSubject(
                      item.subject,
                      message
                    )
                )
              ),
            ]

            console.log(
              '🎯 苦手分野の復習出題:',
              weaknessReviewSubjects
            )

            foundQuestions = findRelevantQuestions(
              '',
              requestedCount,
              reviewCategories
            )
          }

        } else if (isPerSubjectRequest) {
          console.log(
            '📚 教科別出題モード:',
            requestedSubjects,
            '各教科の出題数:',
            requestedCount
          )

          const questionsBySubject = []
          const usedQuestionKeys = new Set()

          for (const subject of requestedSubjects) {
            const categories =
              categoriesForSubject(
                subject,
                message
              )

            console.log(
              `🔍 ${subject}の検索カテゴリー:`,
              categories
            )

            const subjectQuestions =
              findRelevantQuestions(
                message,
                requestedCount,
                categories
              )

            const uniqueSubjectQuestions =
              subjectQuestions.filter((question) => {
                const key = getQuestionKey(question)

                if (usedQuestionKeys.has(key)) {
                  return false
                }

                usedQuestionKeys.add(key)
                return true
              })

            questionsBySubject.push(
              ...uniqueSubjectQuestions
            )

            console.log(
              `✅ ${subject}: ${uniqueSubjectQuestions.length}問取得`
            )
          }

          foundQuestions = questionsBySubject

        } else {
          const categories = detectCategories(message)

          foundQuestions = findRelevantQuestions(
            message,
            requestedCount,
            categories
          )
        }

        // Geminiによる新規問題生成は、ユーザーが「生成して」と明示した場合だけ実行。
        // 科目は今回のメッセージから決定し、過去の会話に出た物理などを誤って引き継がない。
        if (
          foundQuestions.length === 0 &&
          !isWeaknessReview &&
          isGeminiQuestionGenerationRequest
        ) {
          const targetSubject = requestedSubjects[0] || ''
          const targetCategory = detectCategories(message)?.[0] || ''
          if (targetSubject) {
            await showThinking(
              `保存済み問題がないため、Geminiに${targetSubject}の問題を生成してもらっています…`,
              'ChatAI.jsx → Supabase Edge Function → Gemini'
            )

            try {
              const { data: generatedResult, error: generatedError } =
                await supabase.functions.invoke('studyai-gemini-assistant', {
                  body: {
                    mode: 'generate_questions',
                    message,
                    subject: targetSubject,
                    topic: targetCategory && targetCategory !== '__MATH_ALL__' ? targetCategory : '',
                    count: Math.min(requestedCount, 5),
                    studyContext: '',
                  },
                })

              if (generatedError) throw generatedError

              const generatedItems = Array.isArray(generatedResult?.questions)
                ? generatedResult.questions
                : []

              foundQuestions = generatedItems
                .filter((item) =>
                  typeof item?.question === 'string' &&
                  item.question.trim() &&
                  typeof item?.answer === 'string' &&
                  item.answer.trim()
                )
                .slice(0, requestedCount)
                .map((item, index) => ({
                  id: `gemini-${Date.now()}-${index}`,
                  category: targetSubject,
                  chapter: generatedResult.topic || targetCategory || 'AI生成',
                  unit: generatedResult.topic || targetCategory || 'AI生成',
                  type: item.type === 'multiple' && Array.isArray(item.options) && item.options.length
                    ? 'multiple'
                    : 'explain',
                  question: item.question.trim(),
                  options: Array.isArray(item.options) ? item.options : [],
                  answer: item.answer.trim(),
                  correctAnswers: Array.isArray(item.correctAnswers) ? item.correctAnswers : [],
                  explanation: typeof item.explanation === 'string' ? item.explanation.trim() : '',
                  requiredKeywords: Array.isArray(item.required_keywords) ? item.required_keywords : [],
                  keywordAliases: item.keyword_aliases && typeof item.keyword_aliases === 'object' ? item.keyword_aliases : {},
                  difficulty: ['basic', 'standard', 'advanced'].includes(item.difficulty) ? item.difficulty : 'standard',
                  generatedBy: 'gemini',
                }))

              if (foundQuestions.length > 0) {
                console.info('🌱 明示的な生成指示によりGeminiが問題を生成:', {
                  subject: targetSubject,
                  topic: generatedResult.topic || targetCategory || null,
                  count: foundQuestions.length,
                })
              }
            } catch (generationError) {
              console.error('Geminiの問題生成に失敗:', generationError)
            }
          }
        }

        if (foundQuestions.length > 0) {
          lastShownQuestionsRef.current =
            foundQuestions

          foundQuestions.forEach((question) => {
            shownQuestionIdsRef.current.add(
              getQuestionKey(question)
            )
          })

          let resultText

          if (isTextOnlyHeatRequest) {
            resultText =
              '数値計算なしの、物理「熱」の記述問題を選んだよ！🌡️\n' +
              '公式に数値を当てはめる問題ではなく、熱の仕組みや理由を文章で説明する問題だよ。\n\n' +
              '答えは自分の言葉で文章にして入力してね！'
          } else if (foundQuestions.some((question) => question.generatedBy === 'gemini')) {
            resultText =
              `保存済みの問題が見つからなかったので、Geminiが${foundQuestions[0]?.category || '指定教科'}「${foundQuestions[0]?.chapter || '学習中の単元'}」の問題を新しく作成したよ！🤖🌱\n` +
              `今回は${foundQuestions.length}問だよ。答えは文章で入力してね！`
          } else if (isWeaknessReview) {
            resultText =
              `🎯 苦手分野から復習問題を選んだよ！🌱\n\n` +
              `【今回の復習対象】\n` +
              weaknessReviewSubjects
                .map(
                  (item) =>
                    `・${item.subject}：正答率${item.accuracy}%`
                )
                .join('\n') +
              `\n\n` +
              `今回は${foundQuestions.length}問だよ！\n` +
              '一問ずつじっくり解いてみよう！'
          } else if (isPerSubjectRequest) {
            resultText = (
              `登録されている問題から${foundQuestions.length}問選んだよ！🌱\n` +
              requestedSubjects
                .map((subject) => {
                  const categories =
                    categoriesForSubject(
                      subject,
                      message
                    )

                  const count =
                    foundQuestions.filter((question) =>
                      matchesCategories(
                        question,
                        categories,
                        excludedCategories
                      )
                    ).length

                  return `・${subject}：${count}問`
                })
                .join('\n') +
              '\n\n答えを入力して回答してみてね！'
            )
          } else {
            resultText =
              `登録されている問題から${foundQuestions.length}問選んだよ！🌱\n` +
              '答えを入力して回答してみてね！'
          }

          responseMessage = {
            role: 'ai',
            type: 'questions',
            text: resultText,
            questions: foundQuestions,
          }

        } else if (!responseMessage) {
          responseMessage = {
            role: 'ai',
            text: isWeaknessReview
              ? (
                  '苦手な教科は見つかったけれど、その教科の登録問題がまだ見つからなかったよ。🌱\n\n' +
                  '問題を登録してから、もう一度復習問題を出してみてね！'
                )
              : (
                  'ごめんね！条件に合う問題が見つからなかったよ。\n\n' +
                  '次の点を確認してみてね！\n' +
                  '・指定した教科の問題が登録されているか\n' +
                  '・問題のカテゴリーが正しく設定されているか\n' +
                  '・除外条件によって候補がなくなっていないか'
                ),
          }
        }
      }

      // ===================================
      // 4. 苦手分野分析
      // ===================================

      else if (
        intent === 'weakness' ||
        lowerMessage.includes('苦手') ||
        lowerMessage.includes('弱点')
      ) {
        await showThinking(
          '学習記録から苦手分野を分析しています…',
          'ChatAI.jsx'
        )
        responseMessage = {
          role: 'ai',
          text: createWeaknessResponse(message),
        }
      }

      // ===================================
      // 5. 学習状況・登録問題分析
      // ===================================

      else if (
        intent === 'analysis' ||
        lowerMessage.includes('正答率') ||
        lowerMessage.includes('成績')
      ) {
        await showThinking(
          '学習データと登録問題を集計しています…',
          lowerMessage.includes('教科別') || lowerMessage.includes('学習結果')
            ? 'ChatAI.jsx → aiEngine.js'
            : 'ChatAI.jsx → studyIntelligence.js'
        )
        if (
          lowerMessage.includes('教科別') ||
          lowerMessage.includes('学習結果')
        ) {
          responseMessage = {
            role: 'ai',
            text: await createReasonedResponse(message),
          }

        } else {
          const knowledgeAnalysis =
            analyzeKnowledge(knowledgeBase)

          const subjectText = Object.entries(
            knowledgeAnalysis.subjects || {}
          )
            .map(
              ([subject, count]) =>
                `・${subject}：${count}問`
            )
            .join('\n')

          const intelligenceReport = createStudyIntelligenceReport({
            memory: longTermMemory,
            records: studyRecords.map((record) => {
              const linkedQuestion = getLinkedQuestion(record)
              return {
                ...record,
                question: linkedQuestion?.question || record.question || record.question_text || '',
                subject: linkedQuestion
                  ? getQuestionCategory(linkedQuestion)
                  : (record.subject || record.category || '未分類'),
                questionData: linkedQuestion || null,
                difficulty: linkedQuestion?.difficulty || record.difficulty || '未設定',
                type: linkedQuestion?.type || record.type || '未設定',
              }
            }),
            questions,
          })

          responseMessage = {
            role: 'ai',
            text:
              intelligenceReport.text +
              `\n\n【教科別の登録数】\n` +
              `${subjectText || 'まだ問題が登録されていないよ'}\n\n` +
              `━━━━━━━━━━━━━━\n\n` +
              createLearningResponse(message),
          }
        }
      }

      // ===================================
      // 6. 登録問題・一般的な説明リクエスト
      // ===================================

      else if (
        isExplanationRequest ||
        intent === 'explain'
      ) {
        const explanationFile = isRegisteredKnowledgeRequest(message)
          ? 'ChatAI.jsx → knowledgeBase.js / studyIntelligence.js'
          : isGenericExplanationRequest(message)
            ? 'ChatAI.jsx'
            : 'ChatAI.jsx → aiEngine.js'
        await showThinking(
          '質問に関連する知識を確認しています…',
          explanationFile
        )
        if (isRegisteredKnowledgeRequest(message)) {
          // 登録問題について明示的に聞かれた場合だけ検索する。
          responseMessage = {
            role: 'ai',
            text: createKnowledgeResponse(message),
          }

        } else if (
          isGenericExplanationRequest(message)
        ) {
          // 説明対象が指定されていない場合は確認する。
          responseMessage = {
            role: 'ai',
            text:
              'もちろん！🌱 わかりやすく説明するよ！\n\n' +
              '何について説明してほしい？\n' +
              '教科・単元・知りたい内容などを送ってね！\n\n' +
              '例えば、\n' +
              '・二次関数のグラフについて\n' +
              '・英語の現在完了形について\n' +
              '・細胞分裂の仕組みについて\n\n' +
              'という感じで送ってくれれば大丈夫だよ！',
          }

        } else {
          // 説明したい内容が指定されている場合は、
          // 登録問題を勝手に検索せず、通常の説明処理へ渡す。
          responseMessage = {
            role: 'ai',
            text: await createReasonedResponse(message),
          }
        }
      }

      // ===================================
      // 7. 通常の質問
      // ===================================

      else {
        await showThinking(
          '回答を組み立てています…',
          'ChatAI.jsx → aiEngine.js'
        )
        responseMessage = {
          role: 'ai',
          text: await createReasonedResponse(message),
        }
      }

      // ===================================
      // Gemini：未知フレーズの回答と知識化
      // ===================================

      const isGenericFallback =
        responseMessage?.role === 'ai' &&
        typeof responseMessage.text === 'string' &&
        (
          responseMessage.text.includes(
            '質問の内容に合わせて、できるだけわかりやすく答えるよ！'
          ) ||
          responseMessage.text.includes(
            '説明したい単元や用語をもう少し具体的に教えてね。'
          )
        )

      const isContextlessExplanation = isGenericExplanationRequest(message)

      if (isGenericFallback || isContextlessExplanation) {
        usedGeminiForUnknownPhrase = isGenericFallback

        await showThinking(
          '質問の意図と会話の流れを確認しています…',
          'ChatAI.jsx → Supabase Edge Function → Gemini'
        )

        try {
          // 必要最小限の直近会話だけを渡し、トークン消費を抑える。
          // 個人情報らしい行は送信前に除外する。
          const safeConversation = messages
            .slice(-4)
            .filter((item) =>
              item?.role === 'user' ||
              item?.role === 'ai' ||
              item?.role === 'assistant'
            )
            .map((item) => ({
              role: item.role,
              text: String(item.text || '').slice(0, 400),
            }))
            .filter((item) =>
              item.text &&
              !/\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b/.test(item.text) &&
              !/(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+/i.test(item.text) &&
              !/\b\d{10,}\b/.test(item.text)
            )

          const { data: geminiResult, error: geminiError } =
            await supabase.functions.invoke(
              'studyai-gemini-assistant',
              {
                body: {
                  message,
                  conversation: safeConversation,
                  allowLearning: !isContextlessExplanation,
                },
              }
            )

          if (geminiError) throw geminiError

          if (
            geminiResult?.success &&
            typeof geminiResult.answer === 'string' &&
            geminiResult.answer.trim()
          ) {
            responseMessage = {
              ...responseMessage,
              role: 'ai',
              text: geminiResult.answer.trim(),
            }

            console.info('🌱 Gemini回答を取得:', {
              cached: geminiResult.cached === true,
              learned: geminiResult.learned === true,
              confidence: geminiResult.confidence || null,
            })
          } else {
            throw new Error(
              geminiResult?.error || 'Geminiから回答を取得できませんでした。'
            )
          }
        } catch (geminiError) {
          console.warn('Gemini補助を利用できませんでした:', geminiError)

          responseMessage = {
            ...responseMessage,
            role: 'ai',
            text: isContextlessExplanation
              ? 'どの内容を詳しく知りたい？直前の話の続きなら、そのまま説明するよ。'
              : 'ごめんね。今は回答を取得できなかったみたい。少し時間をおいて、もう一度試してみてね。',
          }
        }
      }

      // ===================================
      // 未対応フレーズをログイン中のアカウントへ報告
      // ===================================

      // AIが一般的な確認文しか返せなかった場合を、
      // 現時点での「未対応フレーズ」として扱う。
      const isUnknownPhrase =
        usedGeminiForUnknownPhrase ||
        (
          responseMessage?.role === 'ai' &&
          typeof responseMessage.text === 'string' &&
          (
          responseMessage.text.includes(
            '質問の内容に合わせて、できるだけわかりやすく答えるよ！'
          ) ||
          responseMessage.text.includes(
            '説明したい単元や用語をもう少し具体的に教えてね。'
          )
          )
        )

      const improvementCandidates = detectImprovementOpportunities({
        query: message,
        answer: responseMessage?.text,
        verification: latestReasoningDiagnostics?.verification,
        keyTerms: latestReasoningDiagnostics?.keyTerms,
        isExplanationRequest,
        isUnknownPhrase,
      })

      if (improvementCandidates.length > 0) {
        try {
          const observations = improvementCandidates.map((candidate) => ({
            user_id: userId,
            signal_type: candidate.signalType,
            priority: candidate.priority,
            title: candidate.title,
            summary: candidate.summary,
            metrics: candidate.metrics,
          }))

          const { error: observationError } = await supabase
            .from('ai_improvement_observations')
            .insert(observations)

          if (observationError) throw observationError

          console.info('🌱 Step 4：改善候補を検出・保存したよ！', {
            count: observations.length,
            signals: improvementCandidates.map((item) => item.signalType),
          })
        } catch (observationError) {
          // 診断保存の失敗で、通常の回答や会話保存を止めない。
          console.warn('改善候補の保存をスキップ:', observationError)
        }
      }

      if (isUnknownPhrase) {
        try {
          const {
            data: { user: authenticatedUser },
            error: authError,
          } = await supabase.auth.getUser()

          // ログイン中の本人のセッションを確認してから報告する。
          if (
            !authError &&
            authenticatedUser?.id &&
            authenticatedUser.id === userId
          ) {
            const { data: reportResult, error: reportError } =
              await supabase.functions.invoke(
                'report-unknown-phrase',
                {
                  body: {
                    phrase: message,
                  },
                }
              )

            if (reportError) throw reportError
            if (!reportResult?.success) {
              throw new Error(
                reportResult?.error ||
                  'AI報告の保存に失敗しました。'
              )
            }

            console.info('✅ 未対応フレーズをAI報告に保存したよ。', {
              reportId: reportResult.reportId,
            })
          } else {
            console.warn(
              '未対応フレーズは、ログイン状態を確認できなかったため報告しなかったよ。'
            )
          }
        } catch (reportError) {
          // 報告処理に失敗しても、通常のチャットは続行する。
          console.error(
            'AI報告の保存に失敗:',
            reportError
          )
        }
      }

      // ===================================
      // 自律知能：会話から個人用知識を自動整理
      // ===================================
      // 生の会話履歴を他ユーザーへ共有せず、本人の個人知識だけを更新する。
      void runAutonomousIntelligenceCycle({
        userMessage: message,
        assistantMessage: responseMessage?.text || '',
      }).then((learningResult) => {
        if (learningResult?.savedKnowledge || learningResult?.explicitLearning?.savedCount > 0) {
          console.info('🌱 自律知能：会話から学習メモを更新しました。', {
            savedKnowledge: learningResult.savedKnowledge,
            explicitSavedCount: learningResult.explicitLearning?.savedCount || 0,
          })
        }
        if (learningResult?.errors?.length) {
          console.warn('自律学習の一部をスキップしました。', learningResult.errors)
        }
      }).catch((learningError) => {
        console.warn('自律学習をスキップしました。チャット回答は維持します。', learningError)
      })

      // すぐに回答できた場合だけ、思考表示を最低700ms保つ。
      const minimumThinkingMs = 700
      const remainingThinkingMs = minimumThinkingMs - (Date.now() - thinkingStartedAt)
      if (remainingThinkingMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, remainingThinkingMs))
      }
      await showThinking('回答を仕上げています…', 'ChatAI.jsx')

      // ===================================
      // 31. Supabaseに会話を保存
      // ===================================

      const assistantMetadata = {
        session_id: currentSessionId,
        ...(responseMessage.type === 'questions'
          ? {
              type: 'questions',
              questions: responseMessage.questions,
            }
          : {}),
      }

      const {
        data: savedMessages,
        error: saveError,
      } = await supabase
        .from('chat_messages')
        .insert([
          {
            user_id: userId,
            role: 'user',
            content: userMessage.text,
            metadata: { session_id: currentSessionId },
          },
          {
            user_id: userId,
            role: 'assistant',
            content: responseMessage.text,
            metadata: assistantMetadata,
          },
        ])
        .select('id, role, metadata')

      if (saveError) throw saveError

      setMessages((prev) => [
        ...prev,
        userMessage,
        responseMessage,
      ])

      setInput('')

    } catch (error) {
      console.error(
        'メッセージ送信に失敗:',
        error
      )

      alert(
        'メッセージを送信できませんでした。\n' +
        error.message
      )
    } finally {
      setIsSending(false)
      setThinkingStatus('')
      setThinkingFile('')
    }
  }

  // ===================================
  // 32. 自動スクロール
  // ===================================

  useEffect(() => {
    // 外側のページまで scrollIntoView で動かさず、
    // チャット履歴コンテナの中だけを最下部へ移動する。
    const container = chatMessagesRef.current
    if (!container) return
    container.scrollTo({
      top: container.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages, isSending, thinkingStatus, thinkingFile])

  // iOSホーム画面アプリと通常Webを分離して、キーボード時の画面領域を管理する。
  useEffect(() => {
    const chatPage = chatPageRef.current
    const portal = chatPage?.parentElement

    if (!portal?.classList.contains('chat-ai-portal')) return

    const visualViewport = window.visualViewport
    const isIOS =
      /iPhone|iPad|iPod/.test(window.navigator.userAgent) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)
    const isStandalone =
      window.navigator.standalone === true ||
      window.matchMedia?.('(display-mode: standalone)').matches === true

    let animationFrame = 0

    // iPhoneのホーム画面アプリだけは、固定入力欄を使わずチャットのFlex末尾へ戻す。
    if (isIOS && isStandalone) {
      portal.classList.add('studyai-ios-standalone')

      const updateStandaloneViewport = (pinMessagesToBottom = false) => {
        if (animationFrame) window.cancelAnimationFrame(animationFrame)

        animationFrame = window.requestAnimationFrame(() => {
          animationFrame = 0

          const activeElement = document.activeElement
          const isChatTextInputFocused = Boolean(
            activeElement?.matches?.('.chat-input-area input:not([type="file"])')
          )

          // iOSではキーボードを閉じてもVisualViewportの値が残る場合がある。
          // 入力フォーカス中だけVisualViewportを使い、フォーカス解除後は
          // レイアウトビューポートへ明示的に戻す。
          const top = isChatTextInputFocused
            ? Math.max(0, visualViewport?.offsetTop || 0)
            : 0
          const height = isChatTextInputFocused
            ? (visualViewport?.height || window.innerHeight)
            : (window.innerHeight || document.documentElement.clientHeight)

          if (!Number.isFinite(height) || height <= 0) return

          portal.style.setProperty('--studyai-chat-viewport-top', `${top}px`)
          portal.style.setProperty('--studyai-chat-viewport-height', `${height}px`)
          portal.style.setProperty(
            '--studyai-chat-bottom-reserve',
            isChatTextInputFocused ? '0px' : 'calc(76px + env(safe-area-inset-bottom, 0px))'
          )

          if (pinMessagesToBottom) {
            const messages = chatMessagesRef.current
            if (messages) messages.scrollTop = messages.scrollHeight
          }
        })
      }

      const handleFocusIn = (event) => {
        if (event.target?.matches?.('.chat-input-area input:not([type="file"])')) {
          updateStandaloneViewport(true)
        }
      }
      const handleFocusOut = (event) => {
        if (event.target?.matches?.('.chat-input-area input:not([type="file"])')) {
          updateStandaloneViewport(true)
        }
      }
      const handleViewportResize = () => updateStandaloneViewport(true)
      const handleViewportScroll = () => updateStandaloneViewport(false)

      chatPage.addEventListener('focusin', handleFocusIn)
      chatPage.addEventListener('focusout', handleFocusOut)
      visualViewport?.addEventListener('resize', handleViewportResize)
      visualViewport?.addEventListener('scroll', handleViewportScroll)
      window.addEventListener('resize', handleViewportResize)
      window.addEventListener('orientationchange', handleViewportResize)

      updateStandaloneViewport(true)

      return () => {
        if (animationFrame) window.cancelAnimationFrame(animationFrame)

        chatPage.removeEventListener('focusin', handleFocusIn)
        chatPage.removeEventListener('focusout', handleFocusOut)
        visualViewport?.removeEventListener('resize', handleViewportResize)
        visualViewport?.removeEventListener('scroll', handleViewportScroll)
        window.removeEventListener('resize', handleViewportResize)
        window.removeEventListener('orientationchange', handleViewportResize)

        portal.classList.remove('studyai-ios-standalone')
        portal.style.removeProperty('--studyai-chat-viewport-top')
        portal.style.removeProperty('--studyai-chat-viewport-height')
        portal.style.removeProperty('--studyai-chat-bottom-reserve')
      }
    }

    // Safariなど通常Web版は従来の挙動を維持する。
    const updateWebViewport = (pinMessagesToBottom = false) => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame)

      animationFrame = window.requestAnimationFrame(() => {
        animationFrame = 0

        const viewport = window.visualViewport
        const top = viewport ? Math.max(0, viewport.offsetTop || 0) : 0
        const height = viewport?.height || window.innerHeight
        if (!Number.isFinite(height) || height <= 0) return

        const layoutHeight = window.innerHeight || document.documentElement.clientHeight
        const bottomGap = Math.max(0, layoutHeight - (top + height))

        portal.style.setProperty('--studyai-chat-viewport-top', `${top}px`)
        portal.style.setProperty('--studyai-chat-viewport-height', `${height}px`)
        portal.style.setProperty('--studyai-chat-viewport-bottom-gap', `${bottomGap}px`)

        if (pinMessagesToBottom) {
          const messages = chatMessagesRef.current
          if (messages) messages.scrollTop = messages.scrollHeight
        }
      })
    }

    const handleWebResize = () => updateWebViewport(true)
    const handleWebScroll = () => updateWebViewport(false)

    updateWebViewport(true)
    visualViewport?.addEventListener('resize', handleWebResize)
    visualViewport?.addEventListener('scroll', handleWebScroll)
    window.addEventListener('resize', handleWebResize)
    window.addEventListener('orientationchange', handleWebResize)

    return () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame)

      visualViewport?.removeEventListener('resize', handleWebResize)
      visualViewport?.removeEventListener('scroll', handleWebScroll)
      window.removeEventListener('resize', handleWebResize)
      window.removeEventListener('orientationchange', handleWebResize)

      portal.style.removeProperty('--studyai-chat-viewport-top')
      portal.style.removeProperty('--studyai-chat-viewport-height')
      portal.style.removeProperty('--studyai-chat-viewport-bottom-gap')
    }
  }, [])

  // ===================================
  // 33. 画面表示
  // ===================================

  return (
    <main ref={chatPageRef} className={`chat-page${isSending ? " chat-page-ai-responding" : ""}`}>

      <header className="chat-header">
        <button
          onClick={onBack}
          className="chat-back"
          type="button"
        >
          ‹
        </button>

        <div className="chat-avatar">
          <ChatRobotIcon />
        </div>

        <div className="chat-header-info">
          <strong>StudyAI</strong>
          <span>
            あなた専用の学習アシスタント
          </span>
        </div>

        <button
          type="button"
          className={`chat-history-toggle${isHistoryOpen ? ' is-open' : ''}`}
          onClick={() => setIsHistoryOpen((open) => !open)}
          aria-label="チャット履歴を開く"
          aria-expanded={isHistoryOpen}
          aria-controls="studyai-chat-history-panel"
          title="チャット履歴"
        >
          <span className="chat-history-toggle-icon" aria-hidden="true">☷</span>
          <span>履歴</span>
        </button>
      </header>

      <button
        type="button"
        className={`chat-history-backdrop${isHistoryOpen ? ' is-visible' : ''}`}
        onClick={() => setIsHistoryOpen(false)}
        aria-label="チャット履歴を閉じる"
        tabIndex={isHistoryOpen ? 0 : -1}
      />

      <aside
        id="studyai-chat-history-panel"
        className={`chat-history-panel${isHistoryOpen ? ' is-open' : ''}`}
        aria-hidden={!isHistoryOpen}
      >
        <div className="chat-history-panel-header">
          <div>
            <strong>チャット履歴</strong>
            <span>過去の会話に戻れます</span>
          </div>
          <button type="button" onClick={() => setIsHistoryOpen(false)} aria-label="閉じる">×</button>
        </div>

        <button
          type="button"
          className="chat-history-new-button"
          onClick={startNewChat}
        >
          <span aria-hidden="true">＋</span>
          新しいチャット
        </button>

        <div className="chat-history-list">
          {chatSessions.length === 0 ? (
            <div className="chat-history-empty">
              <span aria-hidden="true">💬</span>
              <strong>まだ履歴はありません</strong>
              <p>会話を始めると、ここに保存されます。</p>
            </div>
          ) : (
            chatSessions.map((session) => (
              <button
                type="button"
                key={session.id}
                className={`chat-history-item${session.id === currentSessionId ? ' is-current' : ''}`}
                onClick={() => openChatSession(session)}
              >
                <span className="chat-history-item-icon" aria-hidden="true">◌</span>
                <span className="chat-history-item-copy">
                  <strong>{session.title || '新しいチャット'}</strong>
                  <small>{session.messages?.filter((item) => item.role === 'user').length || 0}件のメッセージ</small>
                </span>
                <time>{formatChatSessionDate(session.updatedAt)}</time>
              </button>
            ))
          )}
        </div>
      </aside>

      <section ref={chatMessagesRef} className="chat-messages">
        {isLoadingMessages && (
          <p className="chat-loading">
            過去の会話を読み込んでいるよ... 🌱
          </p>
        )}

        {isLoadingMemory && (
          <p className="chat-loading">
            長期記憶を読み込んでいるよ... 🌱
          </p>
        )}

        {messages.map((message, index) => (
          <div
            key={message.id || `message-${index}`}
            className={`chat-message ${message.role}`}
          >
            {message.role === 'ai' && (
              <div className="chat-small-avatar"><ChatRobotIcon /></div>
            )}

            <div className="chat-bubble">
              {message.imageDataUrl && <img className="chat-attached-image" src={message.imageDataUrl} alt="添付された写真" loading="lazy" />}
              <MathText text={message.text} />

              {message.type === 'questions' && (
                <div className="ai-question-list">
                  {message.questions.map(
                    (question, questionIndex) => (
                      <QuestionCard
                        key={`${message.id || index}-${getQuestionKey(question, questionIndex)}-${questionIndex}`}
                        question={question}
                        index={questionIndex}
                        userId={userId}
                        onStudyRecordSaved={
                          onStudyRecordSaved
                        }
                        onLearningResultSaved={
                          saveLearningMemory
                        }
                        onQuestionAnswered={
                          setLatestAnsweredQuestion
                        }
                        onEnsureQuestionSaved={onEnsureQuestionSaved}
                        onAnswerSaved={onAnswerSaved}
                      />
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {isSending && (
          <div className="chat-message ai chat-thinking-message">
            <div className="chat-small-avatar"><ChatRobotIcon /></div>
            <div className="chat-bubble chat-thinking-bubble" aria-live="polite">
              <div className="chat-thinking-title">
                {thinkingStatus || '考えています…'}
                <span className="chat-thinking-dots" aria-hidden="true">
                  <i /> <i /> <i />
                </span>
              </div>
              <div className="chat-thinking-file">
                使用中の処理：{thinkingFile || 'ChatAI.jsx'}
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />

      </section>

      <div id="studyai-chat-shortcuts" className="chat-quick-section">

        <div className="chat-quick-heading">
          <span>✨ StudyAIでできること</span>
          <button
            type="button"
            className="chat-quick-collapse-button"
            onClick={() => setIsShortcutsVisible((visible) => !visible)}
            aria-label={isShortcutsVisible ? 'ショートカットを閉じる' : 'ショートカットを開く'}
            aria-expanded={isShortcutsVisible}
            aria-controls="studyai-chat-shortcut-actions"
          >
            {isShortcutsVisible ? '⌄' : '⌃'}
          </button>
        </div>

        <div id="studyai-chat-shortcut-actions" className={`chat-quick-actions${isShortcutsVisible ? '' : ' is-hidden'}`} aria-hidden={!isShortcutsVisible}>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                'このアプリの使い方を、StudyAIの操作ガイドに沿って説明して'
              )
            }
            title="StudyAIの画面・操作方法をAIに聞く"
          >
            📘 このアプリの使い方
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '学習状況を分析して'
              )
            }
          >
            📊 学習状況
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '自分の苦手分野を教えて'
              )
            }
          >
            🎯 苦手分野
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '苦手分野の復習問題を出して'
              )
            }
          >
            🎯 苦手分野を復習
          </button>

          <button
            type="button"
            disabled={isSending || isLoadingMessages || isLoadingMemory}
            onClick={() => sendQuickMessage('AIに自分専用の確認テストを作って')}
            title="保存済み問題と学習統計から、あなた専用の確認テストを作成"
          >
            🤖 AI確認テスト
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '問題を出して'
              )
            }
          >
            📝 問題を解く
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '教科別の成績を教えて'
              )
            }
          >
            📚 教科別成績
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '数学の問題を出して'
              )
            }
          >
            🔢 数学の問題
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '勉強方法を提案して'
              )
            }
          >
            💡 勉強方法
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory ||
              !latestAnsweredQuestion
            }
            onClick={() =>
              sendQuickMessage(
                '今解いた問題の解説をして'
              )
            }
            title={
              !latestAnsweredQuestion
                ? '問題に回答すると使えるようになるよ'
                : '直近で解いた問題の解説'
            }
          >
            📖 今解いた問題の解説
          </button>

        </div>
      </div>

      {selectedImage && (
        <div className="chat-image-preview">
          {selectedImage.kind === 'image'
            ? <img src={selectedImage.dataUrl} alt="送信する写真のプレビュー" />
            : <span className="chat-file-preview-icon">{selectedImage.kind === 'pdf' ? '📄 PDF' : '📝 TXT'}</span>}
          <span>{selectedImage.name}</span>
          <button type="button" aria-label="添付ファイルを削除" onClick={() => {
            setSelectedImage(null)
            if (imageInputRef.current) imageInputRef.current.value = ''
          }}>×</button>
        </div>
      )}
      <form
        className="chat-input-area"
        onSubmit={handleSend}
      >
        <input ref={imageInputRef} className="chat-image-file-input" type="file" accept="image/*,.pdf,.txt,.md,.csv,application/pdf,text/plain,text/markdown,text/csv"
          onChange={async (event) => {
            const file = event.target.files?.[0]
            if (!file) return
            try { setSelectedImage(await prepareChatAttachment(file)) }
            catch (error) { alert(error.message || 'ファイルを読み込めませんでした。'); event.target.value = '' }
          }}
          disabled={isSending || isLoadingMessages || isLoadingMemory}
        />
        <button type="button" className="chat-attach-button" aria-label="写真・ファイルを添付" title="写真・ファイルを添付"
          onClick={() => imageInputRef.current?.click()}
          disabled={isSending || isLoadingMessages || isLoadingMemory}
        >＋</button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            isLoadingMemory
              ? '長期記憶を読み込んでいるよ...'
              : 'メッセージを入力...'
          }
          disabled={
            isSending ||
            isLoadingMessages ||
            isLoadingMemory
          }
        />

        <button
          type="submit"
          disabled={
            (!input.trim() && !selectedImage) ||
            isSending ||
            isLoadingMessages ||
            isLoadingMemory
          }
        >
          {isSending ? '…' : '➤'}
        </button>
      </form>

    </main>
  )
}

export default ChatAI