import { useState } from 'react'
import { supabase } from '../../../supabase'
import { aiGateway } from '../../ai/aiGatewayClient.js'
import { createStudyRepository } from '../../data/repositories'
import { normalizeAnswer } from './chatUtils'
import { isWrittenAnswerCorrect } from '../../../ai/aiEngine'
import { gradeExplanationAnswer } from '../../../ai/explanationGrader'
import { playSuccessSound } from '../../../ai/successSound'
import MathText from '../../../components/MathText'

const studyRepository = createStudyRepository(supabase)

export default function QuestionCard({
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
            await aiGateway.invoke(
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

      const { error } = await studyRepository.insertStudyRecord({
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
