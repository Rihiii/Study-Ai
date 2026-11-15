
import { useState, useRef, useEffect, useMemo } from 'react'
import { supabase } from './supabase'
import { generateResponse, analyzeIntent } from './ai/aiEngine'
import {
  createKnowledgeBase,
  searchKnowledgeDetailed,
  analyzeKnowledge,
} from './ai/knowledgeBase'
import './ChatAI.css'

// ===================================
// 文字列を統一
// ===================================
const normalizeText = (value) => {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ 　\t\n\r]/g, '')
}

// ===================================
// カテゴリー名を統一
// ===================================
const normalizeCategory = (value) => {
  const text = normalizeText(value)

  const aliases = {
    '数学': '数1',
    '数一': '数1',
    '数学1': '数1',
    '数Ⅰ': '数1',
    '数学Ⅰ': '数1',
    '数学a': '数a',
    '現代文': '現代の国語',
    '日本史': '歴史',
    '世界史': '歴史',
    '英文法': '英語',
    '生物基礎': '生物',
    '物理基礎': '物理',
    '化学基礎': '化学',
    '情報1': '情報',
    '情報Ⅰ': '情報',
  }

  return aliases[text] || text
}

// ===================================
// 問題カード
// ===================================
function QuestionCard({
  question,
  index,
  userId,
  onStudyRecordSaved,
  onLearningResultSaved,
}) {
  const [selected, setSelected] = useState([])
  const [writtenAnswer, setWrittenAnswer] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)

  const isWritten =
    question.type === 'written' ||
    !Array.isArray(question.options) ||
    question.options.length === 0

  const isMultiple = question.type === 'multiple'

  const correctAnswers = Array.isArray(question.correctAnswers)
    ? question.correctAnswers
    : []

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

  // ===================================
  // 正誤判定
  // ===================================
  
  // ===================================
  // 正誤判定
  // ===================================
  const normalizeAnswer = (value) => {
    return String(value ?? '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[ 　\t\n\r]/g, '')
      .trim()
  }

  const isCorrect = (() => {
    if (isWritten) {
      return (
        normalizeAnswer(writtenAnswer) !== '' &&
        normalizeAnswer(writtenAnswer) ===
        normalizeAnswer(question.answer)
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

    return (
      question.options?.[selected[0]] === question.answer
    )
  })()

  // ===================================
  // 回答・Supabaseへの学習記録保存
  // ===================================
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
      const { error } = await supabase
        .from('study_records')
        .insert({
          user_id: userId,
          question_id: question.cloudId || null,
          is_correct: isCorrect,
        })

      if (error) throw error

      setSubmitted(true)

      // 長期記憶に学習結果を保存
      onLearningResultSaved?.(question, isCorrect)

      // App.jsxに学習履歴の更新を通知
      onStudyRecordSaved?.()

    } catch (error) {
      console.error('AI学習記録の保存に失敗:', error)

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
        第{index + 1}問
      </div>

      <div className="ai-question-category">
        {question.category || question.subject || '未分類'}
      </div>

      <p className="ai-question-text">
        {question.question}
      </p>

      {isWritten ? (
        <>
          <p className="ai-question-hint">
            答えを入力してみよう！
          </p>

          <textarea
            className="ai-written-input"
            value={writtenAnswer}
            onChange={(e) => setWrittenAnswer(e.target.value)}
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
            {question.options.map((option, optionIndex) => {
              const isSelected = selected.includes(optionIndex)
              const isCorrectOption =
                correctAnswers.includes(optionIndex)

              let className = 'ai-question-option'

              if (isSelected) className += ' selected'
              if (submitted && isCorrectOption) className += ' correct'

              if (submitted && isSelected && !isCorrectOption) {
                className += ' incorrect'
              }

              return (
                <button
                  key={optionIndex}
                  type="button"
                  className={className}
                  onClick={() => toggleOption(optionIndex)}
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
            <p>
              正解：
              {isWritten
                ? String(
                    question.answer ||
                    '登録された正解がありません'
                  )
                : correctAnswers.length > 0
                  ? correctAnswers
                      .map((answerIndex) =>
                        question.options[answerIndex]
                      )
                      .join('、')
                  : String(
                      question.answer ||
                      '登録された正解がありません'
                    )}
            </p>
          )}

          {isCorrect && (
            <p>
              よくできたね！この調子で頑張ろう！
            </p>
          )}

          {!isCorrect && question.explanation && (
            <div className="ai-explanation">
              <strong>💡 StudyAIの解説</strong>
              <p>{question.explanation}</p>
            </div>
          )}

          {isWritten && (
            <p>
              ※現在の記述式判定は、登録された答えとの完全一致で判定しているよ。
            </p>
          )}
        </div>
      )}
    </div>
  )
}

// ===================================
// StudyAI チャット
// ===================================
function ChatAI({
  onBack,
  questions = [],
  studyRecords = [],
  userId,
  onStudyRecordSaved,
}) {
  const initialMessage = {
    role: 'ai',
    text:
      'こんにちは！StudyAIだよ！🌱\n' +
      '勉強の質問や学習相談を気軽にしてね！' +
      '※私はまだデモ版です。知能機能はないので、一般的なチャットAIより不完全です。',
  }

  const [messages, setMessages] = useState([initialMessage])
  const [isLoadingMessages, setIsLoadingMessages] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [longTermMemory, setLongTermMemory] = useState(null)
  const [isLoadingMemory, setIsLoadingMemory] = useState(true)
  const [input, setInput] = useState('')

  const bottomRef = useRef(null)
  const lastShownQuestionsRef = useRef([])

  // ===================================
  // Supabaseから過去の会話を読み込む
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
          .select('id, role, content, metadata, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(100)

        if (error) throw error

        if (!isMounted) return

        if (data && data.length > 0) {
          const loadedMessages = data
            .reverse()
            .map((item) => {
              const message = {
                id: item.id,
                role: item.role === 'assistant' ? 'ai' : 'user',
                text: item.content,
              }

              if (
                item.metadata?.type === 'questions' &&
                Array.isArray(item.metadata.questions)
              ) {
                message.type = 'questions'
                message.questions = item.metadata.questions
              }

              return message
            })

          const lastQuestionMessage = [...loadedMessages]
            .reverse()
            .find(
              (message) =>
                message.role === 'ai' &&
                message.type === 'questions' &&
                Array.isArray(message.questions)
            )

          lastShownQuestionsRef.current =
            lastQuestionMessage?.questions || []

          setMessages(loadedMessages)
        } else {
          setMessages([initialMessage])
        }

      } catch (error) {
        console.error('会話履歴の読み込みに失敗:', error)
        alert('過去の会話を読み込めませんでした。\n' + error.message)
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

  // ===================================
  // Supabaseから長期記憶を読み込む
  // ===================================
  useEffect(() => {
    let isMounted = true

    const loadLongTermMemory = async () => {
      if (!userId) {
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

        if (data?.memory) {
          try {
            setLongTermMemory(JSON.parse(data.memory))
          } catch {
            setLongTermMemory(data.memory)
          }
        } else {
          setLongTermMemory(null)
        }

        console.log('長期記憶を読み込んだよ！', data)

      } catch (error) {
        console.error('長期記憶の読み込みに失敗:', error)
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
  // 学習結果を長期記憶に保存
  // ===================================
  const saveLearningMemory = async (question, isCorrect) => {
    if (!userId) return

    try {
      const { data, error } = await supabase
        .from('chat_memories')
        .select('memory')
        .eq('user_id', userId)
        .maybeSingle()

      if (error) throw error

      let previousMemory = {}

      if (data?.memory) {
        try {
          const parsed = JSON.parse(data.memory)

          if (
            parsed &&
            typeof parsed === 'object' &&
            !Array.isArray(parsed)
          ) {
            previousMemory = parsed
          }
        } catch {
          previousMemory = {}
        }
      }

      const subject = String(
        question.category || question.subject || '未分類'
      )

      const subjectStats = {
        ...(previousMemory.subjectStats || {}),
      }

      const currentStats = subjectStats[subject] || {
        total: 0,
        correct: 0,
      }

      subjectStats[subject] = {
        total: currentStats.total + 1,
        correct: currentStats.correct + (isCorrect ? 1 : 0),
      }

      const recentResults = [
        ...(Array.isArray(previousMemory.recentResults)
          ? previousMemory.recentResults
          : []),
        {
          question: String(question.question || '').slice(0, 200),
          subject,
          isCorrect,
          answeredAt: new Date().toISOString(),
        },
      ].slice(-50)

      const newMemory = {
        totalAnswered: (previousMemory.totalAnswered || 0) + 1,
        totalCorrect:
          (previousMemory.totalCorrect || 0) + (isCorrect ? 1 : 0),
        subjectStats,
        recentResults,
        updatedAt: new Date().toISOString(),
      }

      const memoryText = JSON.stringify(newMemory)

      if (data) {
        const { error: updateError } = await supabase
          .from('chat_memories')
          .update({
            memory: memoryText,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', userId)

        if (updateError) throw updateError
      } else {
        const { error: insertError } = await supabase
          .from('chat_memories')
          .insert({
            user_id: userId,
            memory: memoryText,
            updated_at: new Date().toISOString(),
          })

        if (insertError) throw insertError
      }

      setLongTermMemory(newMemory)

      console.log('🌱 学習記憶を保存したよ！', newMemory)

    } catch (error) {
      console.error('長期記憶の保存に失敗:', error)
    }
  }

  // ===================================
  // 知識データベース
  // ===================================
  const knowledgeBase = useMemo(
    () => createKnowledgeBase(questions),
    [questions]
  )

  const questionMap = useMemo(() => {
    return new Map(
      questions.map((question, index) => [
        String(question.cloudId || question.id || index),
        question,
      ])
    )
  }, [questions])

  // ===================================
  // 教科を判定
  // ===================================
  const detectCategories = (message) => {
    const text = normalizeText(message)

    const categoryMap = [
      { words: ['数学', '数1', '数一', '数学1', '数Ⅰ'], categories: ['数1'] },
      { words: ['数a', '数学a'], categories: ['数A'] },
      { words: ['国語'], categories: ['現代の国語', '言語文化'] },
      { words: ['現代文'], categories: ['現代の国語'] },
      { words: ['漢文', '古文'], categories: ['言語文化'] },
      { words: ['英語', '英文法'], categories: ['英語'] },
      { words: ['生物', '生物基礎'], categories: ['生物'] },
      { words: ['物理', '物理基礎'], categories: ['物理'] },
      { words: ['化学', '化学基礎'], categories: ['化学'] },
      { words: ['地理'], categories: ['地理'] },
      { words: ['歴史', '日本史', '世界史'], categories: ['歴史'] },
      { words: ['情報', '情報1'], categories: ['情報'] },
    ]

    const matched = categoryMap.find((item) =>
      item.words.some((word) =>
        text.includes(normalizeText(word))
      )
    )

    return matched ? matched.categories : null
  }

  // ===================================
  // 出題リクエストを判定
  // ===================================
  const isQuestionCommand = (message) => {
    const text = normalizeText(message)

    const questionWords = [
      '問題',
      'クイズ',
      '出題',
      '練習',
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
    ]

    const hasQuestionWord = questionWords.some((word) =>
      text.includes(normalizeText(word))
    )

    const hasActionWord = actionWords.some((word) =>
      text.includes(normalizeText(word))
    )

    return (
      (hasQuestionWord && hasActionWord) ||
      text.includes('問題出して') ||
      text.includes('問題だして') ||
      text.includes('クイズ出して')
    )
  }

  // ===================================
  // カテゴリー一致判定
  // ===================================
  const matchesCategories = (question, categories) => {
    if (!categories) return true

    const actualCategories = [
      question.category,
      question.subject,
    ]
      .filter(Boolean)
      .map(normalizeCategory)

    const targetCategories = categories.map(normalizeCategory)

    if (
      targetCategories.includes('現代の国語') ||
      targetCategories.includes('言語文化')
    ) {
      if (
        actualCategories.includes('国語') ||
        actualCategories.includes('現代の国語') ||
        actualCategories.includes('言語文化')
      ) {
        return true
      }
    }

    return actualCategories.some((actual) =>
      targetCategories.includes(actual)
    )
  }

  // ===================================
  // 検索用の文章を作る
  // ===================================
  const createSearchQuery = (message) => {
    let text = normalizeText(message)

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
      '出題',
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
      'の',
      'を',
      'が',
      'は',
      'に',
      'で',
      'と',
      'も',
    ]

    removePhrases.forEach((phrase) => {
      text = text.replaceAll(normalizeText(phrase), ' ')
    })

    const subjectWords = [
      '数学', '数学1', '数1', '数一', '数Ⅰ', '数学a', '数a',
      '国語', '現代文', '漢文', '古文',
      '英語', '英文法',
      '生物', '生物基礎',
      '物理', '物理基礎',
      '化学', '化学基礎',
      '地理', '歴史', '日本史', '世界史',
      '情報', '情報1',
    ]

    subjectWords.forEach((word) => {
      text = text.replaceAll(normalizeText(word), ' ')
    })

    return text.replace(/\s+/g, ' ').trim()
  }

  // ===================================
  // 問題検索
  // ===================================
  const findRelevantQuestions = (message, limit = 3) => {
    const categories = detectCategories(message)
    const query = createSearchQuery(message)

    console.log(
      '登録問題の詳細:',
      questions.map((q, index) => ({
        番号: index + 1,
        category: q.category,
        subject: q.subject,
        question: q.question,
      }))
    )

    const candidates = questions.filter((question) =>
      matchesCategories(question, categories)
    )

    if (candidates.length === 0) return []

    if (!query) {
      return candidates.slice(0, limit)
    }

    const searchResults = searchKnowledgeDetailed(
      knowledgeBase,
      query,
      Math.max(20, candidates.length)
    )

    const relevanceMap = new Map(
      searchResults.map((item) => [
        String(item.id),
        item,
      ])
    )

    const ranked = candidates.map((question, index) => {
      const id = String(
        question.cloudId || question.id || questions.indexOf(question)
      )

      const result = relevanceMap.get(id)

      return {
        question,
        originalIndex: index,
        score: result?.relevanceScore || 0,
        matchRate: result?.matchRate || 0,
        matchedCount: result?.matchedCount || 0,
      }
    })

    ranked.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      if (b.matchRate !== a.matchRate) return b.matchRate - a.matchRate
      if (b.matchedCount !== a.matchedCount) return b.matchedCount - a.matchedCount
      return a.originalIndex - b.originalIndex
    })

    return ranked
      .filter((item) => item.score > 0)
      .slice(0, limit)
      .map((item) => item.question)
  }

  // ===================================
  // 学習データを分析
  // ===================================
  const getLearningAnalysis = () => {
    const subjectStats = {}
    const questionStats = {}

    let total = 0
    let correct = 0

    studyRecords.forEach((record) => {
      const question = questionMap.get(
        String(record.question_id)
      )

      if (!question) return

      const subject = String(
        question.category || question.subject || '未分類'
      ).trim()

      if (!subjectStats[subject]) {
        subjectStats[subject] = {
          total: 0,
          correct: 0,
        }
      }

      const questionId = String(record.question_id)

      if (!questionStats[questionId]) {
        questionStats[questionId] = {
          question,
          total: 0,
          correct: 0,
        }
      }

      total += 1
      subjectStats[subject].total += 1
      questionStats[questionId].total += 1

      if (record.is_correct === true) {
        correct += 1
        subjectStats[subject].correct += 1
        questionStats[questionId].correct += 1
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
      .sort((a, b) => a.accuracy - b.accuracy)

    const weakQuestions = Object.values(questionStats)
      .map((stats) => ({
        ...stats,
        accuracy: Math.round(
          (stats.correct / stats.total) * 100
        ),
      }))
      .filter((item) => item.total >= 2)
      .sort((a, b) => a.accuracy - b.accuracy)

    return {
      total,
      correct,
      incorrect: total - correct,
      accuracy: total > 0
        ? Math.round((correct / total) * 100)
        : 0,
      subjects,
      weakQuestions,
    }
  }

  // ===================================
  // 学習状況への回答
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
      const matchedSubjects = analysis.subjects.filter((item) =>
        matchesCategories({ category: item.subject }, categories)
      )

      if (matchedSubjects.length === 0) {
        return (
          'その教科の学習記録はまだ見つからなかったよ。\n' +
          'まずはその教科の問題を解いてみよう！'
        )
      }

      return (
        `📊 ${matchedSubjects.map((item) => item.subject).join('・')}の分析だよ！\n\n` +
        matchedSubjects.map((item) =>
          `📘 ${item.subject}\n` +
          `・回答数：${item.total}問\n` +
          `・正解数：${item.correct}問\n` +
          `・正答率：${item.accuracy}%`
        ).join('\n\n')
      )
    }

    const subjectDetails = analysis.subjects
      .map((item) =>
        `・${item.subject}：${item.accuracy}%（${item.correct}/${item.total}問）`
      )
      .join('\n')

    const weakDetails = analysis.subjects
      .slice(0, 3)
      .map((item) =>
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
  // 苦手問題の分析
  // ===================================
  const createWeaknessResponse = (message) => {
    const analysis = getLearningAnalysis()
    const categories = detectCategories(message)

    if (analysis.total === 0) {
      return (
        '苦手分野を分析するには、まず学習記録が必要だよ！🌱\n' +
        '問題を解いていくと、苦手分野を見つけられるようになるよ！'
      )
    }

    let subjects = analysis.subjects

    if (categories) {
      subjects = subjects.filter((item) =>
        matchesCategories({ category: item.subject }, categories)
      )
    }

    if (subjects.length === 0) {
      return 'その教科の学習記録がまだないみたい。'
    }

    const weakQuestionDetails = analysis.weakQuestions
      .filter((item) =>
        matchesCategories(item.question, categories)
      )
      .slice(0, 3)
      .map((item) =>
        `・${item.question.question}\n` +
        `  正答率：${item.accuracy}%（${item.correct}/${item.total}問）`
      )
      .join('\n\n')

    return (
      `🔎 苦手分野を分析したよ！\n\n` +
      `【復習をおすすめする教科】\n` +
      subjects.slice(0, 3)
        .map((item) =>
          `・${item.subject}：正答率${item.accuracy}%`
        )
        .join('\n') +
      `\n\n【特に復習したい問題】\n` +
      `${weakQuestionDetails || '同じ問題を複数回解いた記録はまだ少ないよ。'}`
    )
  }

  // ===================================
  // 正解を表示用に整える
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

    return String(question.answer || '正解が登録されていません')
  }

  // ===================================
  // 問題の解説
  // ===================================
  const createQuestionExplanation = (question) => {
    if (!question) {
      return (
        '解説する問題を特定できなかったよ。\n' +
        'まず問題を出したあとに「この問題を解説して」と送ってね！'
      )
    }

    const explanation = String(
      question.explanation || ''
    ).trim()

    const answer = getCorrectAnswerText(question)

    return (
      `📘 この問題について解説するね！\n\n` +
      `【問題】\n${question.question}\n\n` +
      `【正解】\n${answer}\n\n` +
      `【登録されている解説】\n` +
      `${explanation || 'この問題には解説がまだ登録されていないよ。'}`
    )
  }

  // ===================================
  // 登録問題を使った説明
  // ===================================
  const createKnowledgeResponse = (message) => {
    const results = findRelevantQuestions(message, 3)

    if (results.length === 0) {
      return (
        '登録されている問題の中から、関連する内容を見つけられなかったよ。\n\n' +
        '別の言葉で質問してみてね！'
      )
    }

    const details = results.map((question, index) => {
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
    }).join('\n\n━━━━━━━━━━━━━━\n\n')

    return (
      `🔎 登録されている知識から関連する内容を見つけたよ！\n\n` +
      details
    )
  }

  // ===================================
  // クイックメニューから送信
  // ===================================
  const sendQuickMessage = (message) => {
    if (isSending || isLoadingMessages || !userId) return

    setInput(message)
    handleSend(null, message)
  }

  // ===================================
  // メッセージ送信
  // ===================================
  const handleSend = async (event, presetMessage = null) => {
    event?.preventDefault()

    const message = (presetMessage ?? input).trim()

    if (!message || isSending || isLoadingMessages) return

    if (!userId) {
      alert('ログイン情報を確認できませんでした。')
      return
    }

    setIsSending(true)

    const userMessage = {
      role: 'user',
      text: message,
    }

    const intent = analyzeIntent(message)
    const lowerMessage = normalizeText(message)
    const questionCommand = isQuestionCommand(message)

    let responseMessage

    const isExplanationRequest =
      lowerMessage.includes('解説') ||
      lowerMessage.includes('説明') ||
      lowerMessage.includes('教えて')

    const isCurrentQuestionRequest =
      lowerMessage.includes('この問題') ||
      lowerMessage.includes('その問題') ||
      lowerMessage.includes('さっきの問題') ||
      lowerMessage.includes('今の問題') ||
      lowerMessage.includes('これを解説') ||
      lowerMessage.includes('この問題の')

    // 1. 直前に出した問題の解説
    if (
      isExplanationRequest &&
      isCurrentQuestionRequest
    ) {
      responseMessage = {
        role: 'ai',
        text: createQuestionExplanation(
          lastShownQuestionsRef.current[0]
        ),
      }
    }

    // 2. 問題を出題
    else if (
      intent === 'question' ||
      questionCommand
    ) {
      const foundQuestions = findRelevantQuestions(message, 3)

      if (foundQuestions.length > 0) {
        lastShownQuestionsRef.current = foundQuestions

        responseMessage = {
          role: 'ai',
          type: 'questions',
          text:
            `登録されている問題から${foundQuestions.length}問選んだよ！🌱\n` +
            '答えを入力して回答してみてね！',
          questions: foundQuestions,
        }
      } else {
        responseMessage = {
          role: 'ai',
          text:
            'ごめんね！条件に合う問題が見つからなかったよ。\n\n' +
            '指定した教科の問題が登録されているか確認してみてね！',
        }
      }
    }

    // 3. 苦手分野の分析
    else if (
      intent === 'weakness' ||
      lowerMessage.includes('苦手') ||
      lowerMessage.includes('弱点')
    ) {
      responseMessage = {
        role: 'ai',
        text: createWeaknessResponse(message),
      }
    }

    // 4. 学習状況・登録問題の分析
    else if (
      intent === 'analysis' ||
      lowerMessage.includes('正答率') ||
      lowerMessage.includes('成績')
    ) {
      // 教科別の成績なら長期記憶を使う
      if (
        lowerMessage.includes('教科別') ||
        lowerMessage.includes('学習結果')
      ) {
        responseMessage = {
          role: 'ai',
          text: generateResponse(message, {
            longTermMemory: longTermMemory,
          }),
        }
      } else {
        const knowledgeAnalysis = analyzeKnowledge(knowledgeBase)

        const subjectText = Object.entries(
          knowledgeAnalysis.subjects || {}
        )
          .map(([subject, count]) =>
            `・${subject}：${count}問`
          )
          .join('\n')

        responseMessage = {
          role: 'ai',
          text:
            `📚 【登録問題の分析】\n\n` +
            `・総問題数：${knowledgeAnalysis.totalQuestions}問\n` +
            `・記述式：${knowledgeAnalysis.writtenQuestions}問\n` +
            `・選択式：${knowledgeAnalysis.choiceQuestions}問\n` +
            `・解説の登録率：${knowledgeAnalysis.explanationCoverage}%\n` +
            `・解説がない問題：${knowledgeAnalysis.missingExplanations}問\n` +
            `・正解が未登録の問題：${knowledgeAnalysis.missingAnswers}問\n\n` +
            `【教科別の登録数】\n` +
            `${subjectText || 'まだ問題が登録されていないよ'}\n\n` +
            `━━━━━━━━━━━━━━\n\n` +
            createLearningResponse(message),
        }
      }
    }

    // 5. 登録問題についての質問・説明
    else if (
      isExplanationRequest ||
      intent === 'explain'
    ) {
      responseMessage = {
        role: 'ai',
        text: createKnowledgeResponse(message),
      }
    }

    // 6. 通常の質問
    else {
      responseMessage = {
        role: 'ai',
        text: generateResponse(message, {
          longTermMemory: longTermMemory,
        }),
      }
    }

    // ===================================
    // Supabaseに会話を保存
    // ===================================
    try {
      const { error } = await supabase
        .from('chat_messages')
        .insert([
          {
            user_id: userId,
            role: 'user',
            content: userMessage.text,
            metadata: null,
          },
          {
            user_id: userId,
            role: 'assistant',
            content: responseMessage.text,
            metadata:
              responseMessage.type === 'questions'
                ? {
                    type: 'questions',
                    questions: responseMessage.questions,
                  }
                : null,
          },
        ])

      if (error) throw error

      setMessages((prev) => [
        ...prev,
        userMessage,
        responseMessage,
      ])

      setInput('')

    } catch (error) {
      console.error('会話の保存に失敗:', error)

      alert(
        '会話を保存できませんでした。\n' +
        error.message
      )

    } finally {
      setIsSending(false)
    }
  }

  // ===================================
  // 自動スクロール
  // ===================================
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth',
    })
  }, [messages])

  // ===================================
  // 画面表示
  // ===================================
  return (
    <main className="chat-page">
      <header className="chat-header">
        <button
          onClick={onBack}
          className="chat-back"
          type="button"
        >
          ‹
        </button>

        <div className="chat-avatar">✨</div>

        <div className="chat-header-info">
          <strong>StudyAI</strong>
          <span>あなた専用の学習アシスタント</span>
        </div>
      </header>

      <section className="chat-messages">
        {isLoadingMessages && (
          <p className="chat-loading">
            過去の会話を読み込んでいるよ... 🌱
          </p>
        )}

        {messages.map((message, index) => (
          <div
            key={index}
            className={`chat-message ${message.role}`}
          >
            {message.role === 'ai' && (
              <div className="chat-small-avatar">
                ✨
              </div>
            )}

            <div className="chat-bubble">
              {message.text}

              {message.type === 'questions' && (
                <div className="ai-question-list">
                  {message.questions.map(
                    (question, questionIndex) => (
                      <QuestionCard
                        key={
                          question.cloudId ||
                          question.id ||
                          questionIndex
                        }
                        question={question}
                        index={questionIndex}
                        userId={userId}
                        onStudyRecordSaved={onStudyRecordSaved}
                        onLearningResultSaved={saveLearningMemory}
                      />
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        <div ref={bottomRef} />
      </section>

      {/* ===================================
          AIクイックメニュー
      =================================== */}
      <div className="chat-quick-section">
        <div className="chat-quick-heading">
          <span>✨ StudyAIでできること</span>
        </div>

        <div className="chat-quick-actions">
          <button
            type="button"
            disabled={isSending || isLoadingMessages}
            onClick={() =>
              sendQuickMessage('学習状況を分析して')
            }
          >
            📊 学習状況
          </button>

          <button
            type="button"
            disabled={isSending || isLoadingMessages}
            onClick={() =>
              sendQuickMessage('自分の苦手分野を教えて')
            }
          >
            🎯 苦手分野
          </button>

          <button
            type="button"
            disabled={isSending || isLoadingMessages}
            onClick={() =>
              sendQuickMessage('問題を出して')
            }
          >
            📝 問題を解く
          </button>

          <button
            type="button"
            disabled={isSending || isLoadingMessages}
            onClick={() =>
              sendQuickMessage('教科別の成績を教えて')
            }
          >
            📚 教科別成績
          </button>

          <button
            type="button"
            disabled={isSending || isLoadingMessages}
            onClick={() =>
              sendQuickMessage('数学の問題を出して')
            }
          >
            🔢 数学の問題
          </button>

          <button
            type="button"
            disabled={isSending || isLoadingMessages}
            onClick={() =>
              sendQuickMessage('勉強方法を提案して')
            }
          >
            💡 勉強方法
          </button>
        </div>
      </div>

      {/* ===================================
          チャット入力欄
      =================================== */}
      <form
        className="chat-input-area"
        onSubmit={handleSend}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="メッセージを入力..."
          disabled={isSending || isLoadingMessages}
        />

        <button
          type="submit"
          disabled={
            !input.trim() ||
            isSending ||
            isLoadingMessages
          }
        >
          {isSending ? '…' : '➤'}
        </button>
      </form>
    </main>
  )
}

export default ChatAI
