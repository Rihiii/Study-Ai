
import { useState, useRef, useEffect, useMemo } from 'react'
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
        {question.category || '未分類'}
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

              if (submitted && isCorrectOption) {
                className += ' correct'
              }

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
        '勉強の質問や学習相談を気軽にしてね！',
    },
  ])

  const [input, setInput] = useState('')
  const bottomRef = useRef(null)

  // データベースを作成
  const knowledgeBase = useMemo(
    () => createKnowledgeBase(questions),
    [questions]
  )

  // ===================================
  // 教科を判定
  // ===================================
  const detectCategories = (message) => {
    const text = String(message ?? '')
      .normalize('NFKC')
      .toLowerCase()

    const categoryMap = [
      {
        words: ['数学', '数1', '数Ⅰ', '数一'],
        categories: ['数1'],
      },
      {
        words: ['数a', '数ａ'],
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
        words: ['情報', '情報1', '情報Ⅰ'],
        categories: ['情報'],
      },
    ]

    const matched = categoryMap.find((item) =>
      item.words.some((word) =>
        text.includes(word.normalize('NFKC').toLowerCase())
      )
    )

    return matched ? matched.categories : null
  }

  // ===================================
  // 難易度を判定
  // ===================================
  const detectDifficulty = (message) => {
    const text = String(message ?? '').normalize('NFKC')

    if (
      ['難しい', '難問', '高難易度', '応用問題', '上級']
        .some((word) => text.includes(word))
    ) {
      return 'hard'
    }

    if (
      ['簡単', '基礎', '初級', 'やさしい', '易しい']
        .some((word) => text.includes(word))
    ) {
      return 'easy'
    }

    return null
  }

  // ===================================
  // 難易度が合うか判定
  // ===================================
  const matchesDifficulty = (question, difficulty) => {
    if (!difficulty) return true

    const value = String(
      question.difficulty ||
      question.level ||
      ''
    ).normalize('NFKC').toLowerCase()

    if (!value) return true

    if (difficulty === 'hard') {
      return (
        value.includes('難') ||
        value.includes('応用') ||
        value.includes('上級') ||
        value.includes('hard')
      )
    }

    return (
      value.includes('易') ||
      value.includes('基礎') ||
      value.includes('初級') ||
      value.includes('easy')
    )
  }

  // ===================================
  // 学習データを分析
  // ===================================
  const getLearningAnalysis = () => {
    const questionMap = new Map(
      questions.map((question) => [
        String(question.cloudId || question.id),
        question,
      ])
    )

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
        question.category || '未分類'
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
        'まずは問題を解いてみよう！\n' +
        '学習記録が増えると、正答率や苦手分野を分析できるようになるよ！'
      )
    }

    if (categories) {
      const matchedSubjects = analysis.subjects.filter(
        (item) => categories.includes(item.subject)
      )

      if (matchedSubjects.length === 0) {
        return (
          'その教科の学習記録はまだ見つからなかったよ。\n' +
          'まずはその教科の問題を解いて、記録を増やしてみよう！'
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
      `${weakDetails || 'まだ分析できるデータがないよ'}\n\n` +
      `💡 正答率が低い教科から復習していこう！`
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
        '問題を解いていくと、StudyAIが苦手な分野を見つけられるようになるよ！'
      )
    }

    let subjects = analysis.subjects

    if (categories) {
      subjects = subjects.filter((item) =>
        categories.includes(item.subject)
      )
    }

    if (subjects.length === 0) {
      return 'その教科の学習記録がまだないみたい。問題を解いて記録を作ってみよう！'
    }

    const weakSubjects = subjects.slice(0, 3)

    const weakQuestionDetails = analysis.weakQuestions
      .filter((item) => {
        if (!categories) return true

        return categories.includes(
          String(item.question.category || '').trim()
        )
      })
      .slice(0, 3)
      .map((item) =>
        `・${item.question.question}\n` +
        `  正答率：${item.accuracy}%（${item.correct}/${item.total}問）`
      )
      .join('\n\n')

    return (
      `🔎 苦手分野を分析したよ！\n\n` +
      `【復習をおすすめする教科】\n` +
      weakSubjects
        .map((item) =>
          `・${item.subject}：正答率${item.accuracy}%`
        )
        .join('\n') +
      `\n\n【特に復習したい問題】\n` +
      `${weakQuestionDetails || '同じ問題を複数回解いた記録はまだ少ないよ。'}\n\n` +
      `💡 正答率が低いところから復習していこう！`
    )
  }

  // ===================================
  // 問題を検索する
  // ===================================
  const findQuestions = (message) => {
    const categories = detectCategories(message)
    const difficulty = detectDifficulty(message)

    // 教科で絞り込む
    let results = [...questions]

    if (categories) {
      results = results.filter((question) =>
        categories.includes(
          String(question.category || '').trim()
        )
      )
    }

    // 難易度で絞り込む
    if (difficulty) {
      const matchedDifficulty = results.filter((question) =>
        matchesDifficulty(question, difficulty)
      )

      // 難易度情報が登録されていない場合は全問から選ぶ
      if (matchedDifficulty.length > 0) {
        results = matchedDifficulty
      }
    }

    // 知識ベースの検索結果
    const knowledgeResults = searchKnowledge(
      knowledgeBase,
      message
    )

    const knowledgeIds = new Set(
      knowledgeResults.map((item) => String(item.id))
    )

    // 検索キーワード
    const normalizedMessage = message
      .normalize('NFKC')
      .toLowerCase()

    const ignoredWords = [
      '問題', '出して', 'だして', '出題',
      '練習', 'したい', 'ください',
      'ちょうだい', 'お願い', 'クイズ',
      'テスト', '数学', '数1', '数a',
      '難しい', '簡単', '基礎', '応用',
      'の', 'を', 'が', 'は',
    ]

    const searchText = ignoredWords.reduce(
      (text, word) => text.replaceAll(word, ' '),
      normalizedMessage
    )

    const keywords = searchText
      .split(/\s+/)
      .filter((word) => word.length >= 2)

    // 関連度を計算
    const scoredResults = results.map((question) => {
      const content = [
        question.question,
        question.answer,
        question.explanation,
        question.category,
        ...(Array.isArray(question.options)
          ? question.options
          : []),
      ]
        .join(' ')
        .normalize('NFKC')
        .toLowerCase()

      const keywordScore = keywords.reduce(
        (score, word) =>
          score + (content.includes(word) ? 1 : 0),
        0
      )

      const id = String(question.cloudId || question.id)

      const knowledgeScore = knowledgeIds.has(id) ? 5 : 0

      return {
        question,
        score: keywordScore + knowledgeScore,
      }
    })

    scoredResults.sort((a, b) => b.score - a.score)

    // 上位3問を返す
    return scoredResults
      .slice(0, 3)
      .map((item) => item.question)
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
    const lowerMessage = message.normalize('NFKC').toLowerCase()

    let responseMessage

    // ===================================
    // 1. 問題を出題
    // ===================================
    if (intent === 'question') {
      const foundQuestions = findQuestions(message)

      if (foundQuestions.length > 0) {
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
            '問題一覧に問題が登録されているか確認してみてね！',
        }
      }
    }

    // ===================================
    // 2. 苦手分野の分析
    // ===================================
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

    // ===================================
    // 3. 学習状況・登録問題の分析
    // ===================================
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

      const learningText = createLearningResponse(message)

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
          learningText,
      }
    }

    // ===================================
    // 4. 通常の質問
    // ===================================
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
  // チャットの自動スクロール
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
