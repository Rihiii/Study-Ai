
import { useState, useRef, useEffect, useMemo } from 'react'
import { supabase } from './supabase'
import {
  generateResponse,
  analyzeIntent,
  parseJapaneseRequest,
} from './ai/aiEngine'
import {
  createKnowledgeBase,
  searchKnowledgeDetailed,
  analyzeKnowledge,
} from './ai/knowledgeBase'
import './ChatAI.css'

// ===================================
// 共通ユーティリティ
// ===================================

const normalizeText = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ 　\t\n\r]/g, '')

const normalizeAnswer = (value) =>
  normalizeText(value).trim()

const normalizeCategory = (value) => {
  const text = normalizeText(value)

  const aliases = {
    '数学': '数1',
    '数一': '数1',
    '数学1': '数1',
    '数i': '数1',
    '数学i': '数1',

    '数学a': '数a',
    '数a': '数a',

    '数ii': '数2',
    '数学ii': '数2',
    '数学2': '数2',
    '数二': '数2',

    '数iii': '数3',
    '数学iii': '数3',
    '数学3': '数3',
    '数三': '数3',

    '数学b': '数b',
    '数学c': '数c',

    '現代文': '現代の国語',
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
// 出題リクエスト判定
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
    'お願い',
    'おねがい',
    '欲しい',
    'ほしい',
  ]

  return (
    questionWords.some((word) =>
      text.includes(normalizeText(word))
    ) &&
    actionWords.some((word) =>
      text.includes(normalizeText(word))
    )
  )
}

// ===================================
// 出題数取得
// 数字・漢数字に対応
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
    '一': 1,
    '二': 2,
    '三': 3,
    '四': 4,
    '五': 5,
    '六': 6,
    '七': 7,
    '八': 8,
    '九': 9,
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

  return Math.min(50, Math.max(1, count))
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
  onQuestionAnswered,
}) {
  const [selected, setSelected] = useState([])
  const [writtenAnswer, setWrittenAnswer] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)

  const options = Array.isArray(question.options)
    ? question.options
    : []

  const correctAnswers = Array.isArray(
    question.correctAnswers
  )
    ? question.correctAnswers
    : []

  const isWritten =
    question.type === 'written' ||
    options.length === 0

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

  // ===================================
  // 正誤判定
  // ===================================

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

    const selectedAnswer = selected.length > 0
      ? options[selected[0]]
      : ''

    return (
      normalizeAnswer(selectedAnswer) ===
      normalizeAnswer(question.answer)
    )
  })()

  // ===================================
  // 正解表示
  // ===================================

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

  // ===================================
  // 回答・学習記録保存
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

      const submittedAnswer = isWritten
        ? writtenAnswer.trim()
        : selected
            .map((optionIndex) => options[optionIndex])
            .filter(Boolean)
            .join('、')

      onQuestionAnswered?.({
        question,
        userAnswer: submittedAnswer,
        isCorrect,
        answeredAt: new Date().toISOString(),
      })

      onLearningResultSaved?.(question, isCorrect)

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
        第{index + 1}問
      </div>

      <div className="ai-question-category">
        {question.category ||
          question.subject ||
          '未分類'}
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
            <p>
              正解：{correctAnswerText}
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
              ※記述式の判定は、登録された答えとの完全一致で行っているよ。
            </p>
          )}
        </div>
      )}
    </div>
  )
}

// ===================================
// StudyAI チャット本体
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
      '勉強の質問や学習相談を気軽にしてね！\n\n' +
      '登録されている問題を使った出題や、学習状況の分析もできるよ！',
  }

  const [messages, setMessages] = useState([
    initialMessage,
  ])

  const [isLoadingMessages, setIsLoadingMessages] =
    useState(true)

  const [isSending, setIsSending] = useState(false)

  const [longTermMemory, setLongTermMemory] =
    useState(null)

  const [isLoadingMemory, setIsLoadingMemory] =
    useState(true)

  const [input, setInput] = useState('')

  const [latestAnsweredQuestion, setLatestAnsweredQuestion] =
    useState(null)

  const bottomRef = useRef(null)

  const lastShownQuestionsRef = useRef([])

  const shownQuestionIdsRef = useRef(new Set())

  // ===================================
  // 過去の会話を読み込む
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
          .limit(100)

        if (error) throw error

        if (!isMounted) return

        if (data?.length > 0) {
          const loadedMessages = data
            .reverse()
            .map((item) => {
              const message = {
                id: item.id,
                role:
                  item.role === 'assistant'
                    ? 'ai'
                    : 'user',
                text: item.content,
              }

              if (
                item.metadata?.type === 'questions' &&
                Array.isArray(item.metadata.questions)
              ) {
                message.type = 'questions'
                message.questions =
                  item.metadata.questions
              }

              return message
            })

          const lastQuestionMessage = [
            ...loadedMessages,
          ]
            .reverse()
            .find(
              (message) =>
                message.role === 'ai' &&
                message.type === 'questions'
            )

          lastShownQuestionsRef.current =
            lastQuestionMessage?.questions || []

          setMessages(loadedMessages)
        } else {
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

  // ===================================
  // 長期記憶を読み込む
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
            setLongTermMemory(
              JSON.parse(data.memory)
            )
          } catch {
            setLongTermMemory(data.memory)
          }
        } else {
          setLongTermMemory(null)
        }

        console.log(
          '長期記憶を読み込んだよ！',
          data
        )

      } catch (error) {
        console.error(
          '長期記憶の読み込みに失敗:',
          error
        )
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

  const saveLearningMemory = async (
    question,
    isCorrect
  ) => {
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
        question.category ||
        question.subject ||
        '未分類'
      )

      const subjectStats = {
        ...(previousMemory.subjectStats || {}),
      }

      const currentStats =
        subjectStats[subject] || {
          total: 0,
          correct: 0,
        }

      subjectStats[subject] = {
        total: currentStats.total + 1,
        correct:
          currentStats.correct +
          (isCorrect ? 1 : 0),
      }

      const recentResults = [
        ...(Array.isArray(
          previousMemory.recentResults
        )
          ? previousMemory.recentResults
          : []),
        {
          question: String(
            question.question || ''
          ).slice(0, 200),
          subject,
          isCorrect,
          answeredAt: new Date().toISOString(),
        },
      ].slice(-50)

      const newMemory = {
        totalAnswered:
          (previousMemory.totalAnswered || 0) + 1,

        totalCorrect:
          (previousMemory.totalCorrect || 0) +
          (isCorrect ? 1 : 0),

        subjectStats,
        recentResults,
        updatedAt: new Date().toISOString(),
      }

      const memoryText = JSON.stringify(newMemory)

      if (data) {
        const { error: updateError } =
          await supabase
            .from('chat_memories')
            .update({
              memory: memoryText,
              updated_at: new Date().toISOString(),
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
              updated_at: new Date().toISOString(),
            })

        if (insertError) throw insertError
      }

      setLongTermMemory(newMemory)

      console.log(
        '🌱 学習記憶を保存したよ！',
        newMemory
      )

    } catch (error) {
      console.error(
        '長期記憶の保存に失敗:',
        error
      )
    }
  }

  // ===================================
  // 知識データベース
  // ===================================

  const knowledgeBase = useMemo(
    () => createKnowledgeBase(questions),
    [questions]
  )

  const questionMap = useMemo(
    () =>
      new Map(
        questions.map((question, index) => [
          String(
            question.cloudId ??
            question.id ??
            index
          ),
          question,
        ])
      ),
    [questions]
  )

  // ===================================
  // 教科名からカテゴリーを取得
  // ===================================

  const categoriesForSubject = (
    subject,
    message = ''
  ) => {
    const name = normalizeText(subject)
    const text = normalizeText(message)

    // 数学の分類
    if (
      name.includes('数学') ||
      name.includes('数')
    ) {
      const mathCategories = [
        {
          words: ['数学a', '数a'],
          category: '数a',
        },
        {
          words: [
            '数学1',
            '数1',
            '数一',
            '数i',
          ],
          category: '数1',
        },
        {
          words: [
            '数学2',
            '数2',
            '数二',
            '数ii',
          ],
          category: '数2',
        },
        {
          words: [
            '数学3',
            '数3',
            '数三',
            '数iii',
          ],
          category: '数3',
        },
        {
          words: ['数学b', '数b'],
          category: '数b',
        },
        {
          words: ['数学c', '数c'],
          category: '数c',
        },
      ]

      // まず科目名自体から判定
      const matchedBySubject =
        mathCategories.find((item) =>
          item.words.some((word) =>
            name.includes(normalizeText(word))
          )
        )

      if (matchedBySubject) {
        return [matchedBySubject.category]
      }

      // 科目名が「数学」の場合のみ、
      // メッセージ内の具体的な数学分類を確認
      const matchedByMessage =
        mathCategories.find((item) =>
          item.words.some((word) =>
            text.includes(normalizeText(word))
          )
        )

      return matchedByMessage
        ? [matchedByMessage.category]
        : ['__MATH_ALL__']
    }

    if (
      name.includes('漢文') ||
      name.includes('古文')
    ) {
      return ['言語文化']
    }

    if (name.includes('国語')) {
      return [
        '現代の国語',
        '言語文化',
      ]
    }

    if (name.includes('現代文')) {
      return ['現代の国語']
    }

    if (name.includes('英語')) return ['英語']
    if (name.includes('生物')) return ['生物']
    if (name.includes('物理')) return ['物理']
    if (name.includes('化学')) return ['化学']
    if (name.includes('地理')) return ['地理']
    if (name.includes('歴史')) return ['歴史']
    if (name.includes('情報')) return ['情報']

    return [normalizeCategory(subject)]
  }

  // ===================================
  // メッセージから教科を補助検出
  // ===================================

  const detectSubjectsFromMessage = (message) => {
    const text = normalizeText(message)

    const subjectPatterns = [
      {
        words: ['数学a', '数a'],
        subject: '数a',
        group: 'math',
        specific: true,
      },
      {
        words: ['数学1', '数1', '数一', '数i'],
        subject: '数1',
        group: 'math',
        specific: true,
      },
      {
        words: ['数学2', '数2', '数二', '数ii'],
        subject: '数2',
        group: 'math',
        specific: true,
      },
      {
        words: ['数学3', '数3', '数三', '数iii'],
        subject: '数3',
        group: 'math',
        specific: true,
      },
      {
        words: ['数学b', '数b'],
        subject: '数b',
        group: 'math',
        specific: true,
      },
      {
        words: ['数学c', '数c'],
        subject: '数c',
        group: 'math',
        specific: true,
      },
      {
        words: ['生物基礎', '生物'],
        subject: '生物',
      },
      {
        words: ['物理基礎', '物理'],
        subject: '物理',
      },
      {
        words: ['化学基礎', '化学'],
        subject: '化学',
      },
      {
        words: ['英文法', '英語'],
        subject: '英語',
      },
      {
        words: ['現代文', '現代の国語'],
        subject: '現代文',
      },
      {
        words: ['漢文'],
        subject: '漢文',
      },
      {
        words: ['古文'],
        subject: '古文',
      },
      {
        words: ['国語'],
        subject: '国語',
      },
      {
        words: ['日本史', '世界史', '歴史'],
        subject: '歴史',
      },
      {
        words: ['地理'],
        subject: '地理',
      },
      {
        words: ['情報1', '情報'],
        subject: '情報',
      },
    ]

    const detected = []
    const foundMathSpecific = subjectPatterns.some(
      (item) =>
        item.group === 'math' &&
        item.specific &&
        item.words.some((word) =>
          text.includes(normalizeText(word))
        )
    )

    subjectPatterns.forEach((item) => {
      if (
        item.group === 'math' &&
        !item.specific &&
        foundMathSpecific
      ) {
        return
      }

      const matched = item.words.some((word) =>
        text.includes(normalizeText(word))
      )

      if (matched && !detected.includes(item.subject)) {
        detected.push(item.subject)
      }
    })

    return detected
  }

  // ===================================
  // 出題対象教科を判定
  // ===================================

  const getRequestedSubjects = (
    message,
    parsedSubjects = []
  ) => {
    const detectedSubjects =
      detectSubjectsFromMessage(message)

    // メッセージに明示された科目を優先
    if (detectedSubjects.length > 0) {
      return detectedSubjects
    }

    return Array.isArray(parsedSubjects)
      ? [...new Set(parsedSubjects)]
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
          categoriesForSubject(
            subject,
            message
          )
        )
      ),
    ]
  }

  // ===================================
  // 除外教科を判定
  // ===================================

  const detectExcludedCategories = (message) => {
    const parsed = parseJapaneseRequest(message) || {}

    if (!parsed.excludedSubjects?.length) {
      return []
    }

    return [
      ...new Set(
        parsed.excludedSubjects.flatMap(
          (subject) =>
            categoriesForSubject(
              subject,
              message
            )
        )
      ),
    ]
  }

  // ===================================
  // カテゴリー一致判定
  // ===================================

  const matchesCategories = (
    question,
    categories,
    excludedCategories = []
  ) => {
    const actualCategories = [
      question.category,
      question.subject,
    ]
      .filter(Boolean)
      .map(normalizeCategory)

    const matchesOne = (actual, target) => {
      if (target === '__MATH_ALL__') {
        return (
          /^数(?:[1-3]|[abc]|学)/i.test(actual) ||
          actual === '数学'
        )
      }

      if (
        target === '現代の国語' ||
        target === '言語文化'
      ) {
        return [
          '国語',
          '現代の国語',
          '言語文化',
        ].includes(actual)
      }

      return (
        actual === normalizeCategory(target)
      )
    }

    const isExcluded = actualCategories.some(
      (actual) =>
        excludedCategories.some((target) =>
          matchesOne(actual, target)
        )
    )

    if (isExcluded) return false

    if (!categories || categories.length === 0) {
      return true
    }

    return actualCategories.some(
      (actual) =>
        categories.some((target) =>
          matchesOne(actual, target)
        )
    )
  }

  // ===================================
  // 検索キーワードを作成
  // ===================================

  const createSearchQuery = (message) => {
    let text = normalizeText(message)

    // 出題数を削除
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

    // 長い科目名から先に削除する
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

    // 科目名を取り除いた後に残る助詞などを除去
    const fillerWords = [
      'と',
      'の',
      'を',
      'に',
      'は',
      'が',
      'で',
      'や',
      'から',
      'まで',
      'および',
      '及び',
    ]

    fillerWords.forEach((word) => {
      text = text.replaceAll(
        normalizeText(word),
        ' '
      )
    })

    text = text.replace(/\s+/g, ' ').trim()

    // 意味のある検索語が残っていない場合は空文字にする
    if (
      !text ||
      /^[と の を に は が で や から まで および 及び]+$/.test(text)
    ) {
      return ''
    }

    return text
  }

  // ===================================
  // 関連問題を検索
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

    // まずカテゴリーで絞り込む
    const candidates = questions.filter(
      (question) =>
        matchesCategories(
          question,
          categories,
          excludedCategories
        )
    )

    console.log(
      'カテゴリー一致問題:',
      candidates.length
    )

    if (candidates.length === 0) {
      return []
    }

    let pool = [...candidates]

    // キーワードが残っている場合だけ検索する
    if (query) {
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
        (question) => {
          const key = String(
            question.cloudId ??
            question.id ??
            questions.indexOf(question)
          )

          return relevantIds.has(key)
        }
      )

      // キーワード一致があれば絞り込む
      // なければカテゴリー一致問題を残す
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
    }

    // 未出題問題を優先
    const unseen = pool.filter(
      (question) =>
        !shownQuestionIdsRef.current.has(
          getQuestionKey(question)
        )
    )

    if (unseen.length > 0) {
      pool = unseen
    } else {
      // 一巡したら再出題可能にする
      pool = [...pool]

      pool.forEach((question) => {
        shownQuestionIdsRef.current.delete(
          getQuestionKey(question)
        )
      })
    }

    return shuffleQuestions(pool).slice(
      0,
      limit
    )
  }

  // ===================================
  // 学習データ分析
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
        question.category ||
        question.subject ||
        '未分類'
      ).trim()

      const questionId = String(
        record.question_id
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

    const subjects = Object.entries(
      subjectStats
    )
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

    const weakQuestions = Object.values(
      questionStats
    )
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
  // 苦手分野分析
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
        matchesCategories(
          { category: item.subject },
          categories
        )
      )
    }

    if (subjects.length === 0) {
      return 'その教科の学習記録がまだないみたい。'
    }

    const weakQuestionDetails =
      analysis.weakQuestions
        .filter((item) =>
          matchesCategories(
            item.question,
            categories
          )
        )
        .slice(0, 3)
        .map(
          (item) =>
            `・${item.question.question}\n` +
            `  正答率：${item.accuracy}%（${item.correct}/${item.total}問）`
        )
        .join('\n\n')

    return (
      `🔎 苦手分野を分析したよ！\n\n` +
      `【復習をおすすめする教科】\n` +
      subjects
        .slice(0, 3)
        .map(
          (item) =>
            `・${item.subject}：正答率${item.accuracy}%`
        )
        .join('\n') +
      `\n\n【特に復習したい問題】\n` +
      `${weakQuestionDetails || '同じ問題を複数回解いた記録はまだ少ないよ。'}`
    )
  }

  // ===================================
  // 正解を文字列にする
  // ===================================

  const getCorrectAnswerText = (question) => {
    if (
      Array.isArray(question.correctAnswers) &&
      question.correctAnswers.length > 0 &&
      Array.isArray(question.options)
    ) {
      return question.correctAnswers
        .map(
          (index) => question.options[index]
        )
        .filter(Boolean)
        .join('、')
    }

    return String(
      question.answer ||
      '正解が登録されていません'
    )
  }

  // ===================================
  // 問題の解説
  // ===================================

  const createQuestionExplanation = (
    questionRecord
  ) => {
    if (!questionRecord?.question) {
      return (
        'まだ解いた問題が見つからなかったよ。\n' +
        'まず問題を解いてから、もう一度このショートカットを押してね！'
      )
    }

    const question = questionRecord.question

    const explanation = String(
      question.explanation || ''
    ).trim()

    const answer =
      getCorrectAnswerText(question)

    return (
      `📘 今解いた問題を解説するね！\n\n` +
      `【問題】\n${question.question}\n\n` +
      `【あなたの回答】\n${questionRecord.userAnswer || '記録なし'}\n` +
      `【判定】\n${questionRecord.isCorrect ? '正解！' : '不正解'}\n\n` +
      `【正解】\n${answer}\n\n` +
      `【解説】\n` +
      `${explanation || 'この問題には登録された解説がまだないよ。問題の内容について、続けて質問してね！'}`
    )
  }

  // ===================================
  // 登録問題を使った説明
  // ===================================

  const createKnowledgeResponse = (message) => {
    const results = findRelevantQuestions(
      message,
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

        const answer =
          getCorrectAnswerText(question)

        return (
          `【関連する問題 ${index + 1}】\n` +
          `${question.question}\n\n` +
          `正解：${answer}\n` +
          `解説：${explanation || '解説はまだ登録されていないよ。'}`
        )
      })
      .join('\n\n━━━━━━━━━━━━━━\n\n')

    return (
      `🔎 登録されている知識から関連する内容を見つけたよ！\n\n` +
      details
    )
  }

  // ===================================
  // クイックメニュー送信
  // ===================================

  const sendQuickMessage = (message) => {
    if (
      isSending ||
      isLoadingMessages ||
      !userId
    ) {
      return
    }

    setInput(message)
    handleSend(null, message)
  }

  // ===================================
  // メッセージ送信
  // ===================================

  const handleSend = async (
    event,
    presetMessage = null
  ) => {
    event?.preventDefault()

    const message = String(
      presetMessage ?? input
    ).trim()

    if (
      !message ||
      isSending ||
      isLoadingMessages
    ) {
      return
    }

    if (!userId) {
      alert('ログイン情報を確認できませんでした。')
      return
    }

    setIsSending(true)

    const userMessage = {
      role: 'user',
      text: message,
    }

    try {
      const parsedRequest =
        parseJapaneseRequest(message, messages) || {}

      const lowerMessage = normalizeText(message)

      // ===================================
      // 前回の出題に対する追加指示
      // ===================================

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

      const questionCommand =
        parsedRequest.intent === 'question' ||
        isQuestionFollowUp ||
        isQuestionCommand(message)

      const isExplanationRequest =
        lowerMessage.includes('解説') ||
        lowerMessage.includes('説明') ||
        lowerMessage.includes('教えて')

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

      let responseMessage

      // ===================================
      // 1. 問題の解説
      // ===================================

      if (
        isLatestAnsweredRequest ||
        (
          isExplanationRequest &&
          isCurrentQuestionRequest
        )
      ) {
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
      // 2. 問題を出題
      // ===================================

      else if (
        intent === 'question' ||
        questionCommand
      ) {
        const parsedSubjects =
          Array.isArray(parsedRequest.subjects)
            ? parsedRequest.subjects
            : []

        const requestedSubjects =
          getRequestedSubjects(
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

        // 「1問ずつ」「2問ずつ」などを判定
        const isPerSubjectRequest =
          requestedSubjects.length > 1 &&
          (
            Boolean(parsedRequest.countPerSubject) ||
            lowerMessage.includes('ずつ')
          )

        let foundQuestions = []

        if (isPerSubjectRequest) {
          console.log(
            '📚 教科別出題モード:',
            requestedSubjects,
            '各教科の出題数:',
            requestedCount
          )

          const questionsBySubject = []
          const usedQuestionKeys = new Set()

          // 科目ごとに独立して検索する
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

            // 他の科目で選ばれた問題との重複を防ぐ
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
          // 通常の複数科目・単一科目の出題
          foundQuestions = findRelevantQuestions(
            message,
            requestedCount
          )
        }

        if (foundQuestions.length > 0) {
          lastShownQuestionsRef.current =
            foundQuestions

          foundQuestions.forEach((question) => {
            shownQuestionIdsRef.current.add(
              getQuestionKey(question)
            )
          })

          const resultText = isPerSubjectRequest
            ? (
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
                          categories
                        )
                      ).length

                    return `・${subject}：${count}問`
                  })
                  .join('\n') +
                '\n\n答えを入力して回答してみてね！'
              )
            : (
                `登録されている問題から${foundQuestions.length}問選んだよ！🌱\n` +
                '答えを入力して回答してみてね！'
              )

          responseMessage = {
            role: 'ai',
            type: 'questions',
            text: resultText,
            questions: foundQuestions,
          }

        } else {
          responseMessage = {
            role: 'ai',
            text:
              'ごめんね！条件に合う問題が見つからなかったよ。\n\n' +
              '次の点を確認してみてね！\n' +
              '・指定した教科の問題が登録されているか\n' +
              '・問題のカテゴリーが正しく設定されているか\n' +
              '・除外条件によって候補がなくなっていないか',
          }
        }
      }

      // ===================================
      // 3. 苦手分野分析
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
      // 4. 学習状況・登録問題分析
      // ===================================

      else if (
        intent === 'analysis' ||
        lowerMessage.includes('正答率') ||
        lowerMessage.includes('成績')
      ) {
        if (
          lowerMessage.includes('教科別') ||
          lowerMessage.includes('学習結果')
        ) {
          responseMessage = {
            role: 'ai',
            text: generateResponse(message, {
              longTermMemory,
            }),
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

      // ===================================
      // 5. 登録問題について質問
      // ===================================

      else if (
        isExplanationRequest ||
        intent === 'explain'
      ) {
        responseMessage = {
          role: 'ai',
          text: createKnowledgeResponse(message),
        }
      }

      // ===================================
      // 6. 通常の質問
      // ===================================

      else {
        responseMessage = {
          role: 'ai',
          text: generateResponse(message, {
            longTermMemory,
          }),
        }
      }

      // ===================================
      // Supabaseに会話を保存
      // ===================================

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
                    questions:
                      responseMessage.questions,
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

      {/* ヘッダー */}

      <header className="chat-header">
        <button
          onClick={onBack}
          className="chat-back"
          type="button"
        >
          ‹
        </button>

        <div className="chat-avatar">
          ✨
        </div>

        <div className="chat-header-info">
          <strong>StudyAI</strong>
          <span>
            あなた専用の学習アシスタント
          </span>
        </div>
      </header>

      {/* チャット履歴 */}

      <section className="chat-messages">

        {isLoadingMessages && (
          <p className="chat-loading">
            過去の会話を読み込んでいるよ... 🌱
          </p>
        )}

        {messages.map((message, index) => (
          <div
            key={message.id || index}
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
                        key={getQuestionKey(
                          question,
                          questionIndex
                        )}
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

      {/* クイックメニュー */}

      <div className="chat-quick-section">

        <div className="chat-quick-heading">
          <span>
            ✨ StudyAIでできること
          </span>
        </div>

        <div className="chat-quick-actions">

          <button
            type="button"
            disabled={
              isSending || isLoadingMessages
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
              isSending || isLoadingMessages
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
              isSending || isLoadingMessages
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
              isSending || isLoadingMessages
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
              isSending || isLoadingMessages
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
              isSending || isLoadingMessages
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

      {/* 入力欄 */}

      <form
        className="chat-input-area"
        onSubmit={handleSend}
      >
        <input
          type="text"
          value={input}
          onChange={(e) =>
            setInput(e.target.value)
          }
          placeholder="メッセージを入力..."
          disabled={
            isSending || isLoadingMessages
          }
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
