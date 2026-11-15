
import { useState, useRef, useEffect, useMemo } from 'react'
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
function QuestionCard({ question, index }) {
  const [selected, setSelected] = useState([])
  const [writtenAnswer, setWrittenAnswer] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const isWritten =
    question.type === 'written' ||
    !Array.isArray(question.options) ||
    question.options.length === 0

  const isMultiple = question.type === 'multiple'

  const correctAnswers = Array.isArray(question.correctAnswers)
    ? question.correctAnswers
    : []

  const toggleOption = (optionIndex) => {
    if (submitted) return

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

  const checkAnswer = () => {
    if (isWritten && !writtenAnswer.trim()) return
    if (!isWritten && selected.length === 0) return

    setSubmitted(true)
  }

  const isCorrect = (() => {
    if (isWritten) {
      return (
        writtenAnswer.trim() ===
        String(question.answer || '').trim()
      )
    }

    if (correctAnswers.length > 0) {
      return (
        selected.length === correctAnswers.length &&
        selected.every((value) => correctAnswers.includes(value))
      )
    }

    return question.options?.[selected[0]] === question.answer
  })()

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
            disabled={submitted}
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
                  disabled={submitted}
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
            isWritten
              ? !writtenAnswer.trim()
              : selected.length === 0
          }
        >
          回答する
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
}) {
  const [messages, setMessages] = useState([
    {
      role: 'ai',
      text:
        'こんにちは！StudyAIだよ！🌱\n' +
        '勉強の質問や学習相談を気軽にしてね！' +
        '※私はまだデモ版です。知能機能はないので、一般的なチャットAIより不完全です。' 
      },
  ])

  const [input, setInput] = useState('')
  const bottomRef = useRef(null)
  const lastShownQuestionsRef = useRef([])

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
      {
        words: ['数学', '数1', '数一', '数学1', '数Ⅰ'],
        categories: ['数1'],
      },
      {
        words: ['数a', '数学a'],
        categories: ['数A'],
      },
      {
        words: ['国語'],
        categories: ['現代の国語', '言語文化'],
      },
      {
        words: ['現代文'],
        categories: ['現代の国語'],
      },
      {
        words: ['漢文', '古文'],
        categories: ['言語文化'],
      },
      {
        words: ['英語', '英文法'],
        categories: ['英語'],
      },
      {
        words: ['生物', '生物基礎'],
        categories: ['生物'],
      },
      {
        words: ['物理', '物理基礎'],
        categories: ['物理'],
      },
      {
        words: ['化学', '化学基礎'],
        categories: ['化学'],
      },
      {
        words: ['地理'],
        categories: ['地理'],
      },
      {
        words: ['歴史', '日本史', '世界史'],
        categories: ['歴史'],
      },
      {
        words: ['情報', '情報1'],
        categories: ['情報'],
      },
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

    let candidates = questions.filter((question) =>
      matchesCategories(question, categories)
    )

    if (candidates.length === 0) {
      return []
    }

    // 教科だけの指定なら、その教科から出題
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
  // メッセージ送信
  // ===================================
  const handleSend = (event) => {
    event?.preventDefault()

    const message = input.trim()
    if (!message) return

    const userMessage = {
      role: 'user',
      text: message,
    }

    const intent = analyzeIntent(message)
    const lowerMessage = normalizeText(message)

    // aiEngine の判定に加えて、ここでも出題を判定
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
        text: generateResponse(message),
      }
    }

    setMessages((prev) => [
      ...prev,
      userMessage,
      responseMessage,
    ])

    setInput('')
  }

  // ===================================
  // 自動スクロール
  // ===================================
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth',
    })
  }, [messages])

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

      <form
        className="chat-input-area"
        onSubmit={handleSend}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="メッセージを入力..."
        />

        <button
          type="submit"
          disabled={!input.trim()}
        >
          ➤
        </button>
      </form>
    </main>
  )
}

export default ChatAI
