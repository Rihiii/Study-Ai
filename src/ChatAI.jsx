import { useState, useRef, useEffect } from 'react'
import { generateResponse, analyzeIntent } from './ai/aiEngine'
import {
  createKnowledgeBase,
  searchKnowledge,
  analyzeKnowledge,
} from './ai/knowledgeBase'
import './ChatAI.css'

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
      return writtenAnswer.trim() === String(question.answer || '').trim()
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
        {question.category}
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
              const isCorrectOption = correctAnswers.includes(optionIndex)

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
        <div className={`ai-answer-result ${isCorrect ? 'correct' : 'incorrect'}`}>
          <strong>
            {isCorrect ? '🎉 正解！' : '🌱 不正解'}
          </strong>

          {!isCorrect && (
  <p>
    正解：
    {isWritten
      ? String(question.answer || '登録された正解がありません')
      : correctAnswers.length > 0
        ? correctAnswers
            .map((answerIndex) => question.options[answerIndex])
            .join('、')
        : String(question.answer || '登録された正解がありません')
    }
  </p>
)}

          {isCorrect && (
            <p>よくできたね！この調子で頑張ろう！</p>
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
function ChatAI({ onBack, questions = [] }) {
  const [messages, setMessages] = useState([
    {
      role: 'ai',
      text: 'こんにちは！StudyAIだよ！🌱\n勉強の質問や学習相談を気軽にしてね！',
    },
  ])

  const [input, setInput] = useState('')
  const bottomRef = useRef(null)
  // StudyAIの知識データベースを作成
const knowledgeBase = createKnowledgeBase(questions)

// 知識データの分析
const knowledgeAnalysis = {
  total: knowledgeBase.length,
}

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth',
    })
  }, [messages])

  // 教科を判定する
  const detectCategories = (message) => {
    const text = message.toLowerCase()

    const categoryMap = [
      {
        words: ['数学', '数1', '数Ⅰ', '数一', '数a', '数A'],
        categories: ['数1', '数A'],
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
        words: ['生物', '生物基礎'],
        categories: ['生物'],
      },
      {
        words: ['物理', '物理基礎'],
        categories: ['物理'],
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
        words: ['情報', '情報1', '情報Ⅰ'],
        categories: ['情報'],
      },
    ]

    const matched = categoryMap.find((item) =>
      item.words.some((word) => text.includes(word.toLowerCase()))
    )

    return matched ? matched.categories : null
  }

  // 問題を検索する
  const findQuestions = (message) => {
    const categories = detectCategories(message)
    // 知識データベースから関連する情報を検索
const knowledgeResults = searchKnowledge(
  knowledgeBase,
  message
)

    let results = questions.filter((question) => {
      if (!categories) return true

      return categories.includes(
        String(question.category || '').trim()
      )
    })

    // 関連する問題を優先する
    const keywords = message
      .replace(/問題|出して|出題|練習|したい|の|を|お願い|ください|数学|数1|数Ⅰ|数A/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length >= 2)

    if (keywords.length > 0) {
      results = results
        .map((question) => {
          const content = [
            question.question,
            question.answer,
            question.category,
            ...(Array.isArray(question.options) ? question.options : []),
          ]
            .join(' ')
            .toLowerCase()

          const score = keywords.reduce(
            (total, word) =>
              total + (content.includes(word.toLowerCase()) ? 1 : 0),
            0
          )

          return { question, score }
        })
        .sort((a, b) => b.score - a.score)
        .map((item) => item.question)
    }

    // 知識データベースで見つかった問題を優先する
const knowledgeIds = new Set(
  knowledgeResults.map((item) => String(item.id))
)

results.sort((a, b) => {
  const aFound = knowledgeIds.has(
    String(a.cloudId || a.id)
  )

  const bFound = knowledgeIds.has(
    String(b.cloudId || b.id)
  )

  return Number(bFound) - Number(aFound)
})

return results.slice(0, 3)
  }

  // メッセージ送信
  const handleSend = () => {
    const message = input.trim()

    if (!message) return

    const userMessage = {
      role: 'user',
      text: message,
    }

    const lowerMessage = message.toLowerCase()

// 登録問題の分析を要求された場合
if (
  lowerMessage.includes('分析') ||
  lowerMessage.includes('登録状況') ||
  lowerMessage.includes('問題数')
) {
  const analysis = analyzeKnowledge(knowledgeBase)

  const subjectText = Object.entries(analysis.subjects)
    .map(([subject, count]) => `・${subject}：${count}問`)
    .join('\n')

  const response = `
📊 StudyAIの学習データ分析だよ！

📚 総問題数：${analysis.totalQuestions}問

📖 教科別の登録数
${subjectText || 'まだ問題が登録されていないよ'}

✏️ 記述式：${analysis.writtenQuestions}問
🔘 選択式：${analysis.choiceQuestions}問

💡 解説の登録率：${analysis.explanationCoverage}%
⚠️ 解説がない問題：${analysis.missingExplanations}問
⚠️ 正解が未登録の問題：${analysis.missingAnswers}問
  `.trim()

  setMessages((prev) => [
    ...prev,
    userMessage,
    {
      role: 'ai',
      text: response,
    },
  ])
}

// 通常の問題検索
else if (analyzeIntent(message) === 'question') {
      const foundQuestions = findQuestions(message)

      if (foundQuestions.length > 0) {
        setMessages((prev) => [
          ...prev,
          userMessage,
          {
            role: 'ai',
            type: 'questions',
            text: '登録されている問題から探してきたよ！🌱\n答えを入力して回答してみてね！',
            questions: foundQuestions,
          },
        ])
      } else {
        setMessages((prev) => [
          ...prev,
          userMessage,
          {
            role: 'ai',
            text: 'ごめんね！条件に合う問題が見つからなかったよ。\n問題一覧に登録されている教科や問題を確認してみてね！',
          },
        ])
      }
    } else {
      setMessages((prev) => [
        ...prev,
        userMessage,
        {
          role: 'ai',
          text: generateResponse(message),
        },
      ])
    }

    setInput('')
  }

  return (
    <main className="chat-page">
      <header className="chat-header">
        <button onClick={onBack} className="chat-back">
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
              <div className="chat-small-avatar">✨</div>
            )}

            <div className="chat-bubble">
              {message.text}

              {message.type === 'questions' && (
                <div className="ai-question-list">
                  {message.questions.map((question, questionIndex) => (
                    <QuestionCard
                      key={question.cloudId || question.id || questionIndex}
                      question={question}
                      index={questionIndex}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        <div ref={bottomRef} />
      </section>

      <form
        className="chat-input-area"
        onSubmit={(e) => {
          e.preventDefault()
          handleSend()
        }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="メッセージを入力..."
        />

        <button type="submit" disabled={!input.trim()}>
          ➤
        </button>
      </form>
    </main>
  )
}

export default ChatAI
