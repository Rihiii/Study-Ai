export function buildStudyResultSummary({
  studyQuestions = [],
  answersByQuestion = {},
  questionProgress = {},
  emptyAnswer,
  getQuestionKey,
  getAnswerCorrectness,
  getProgress,
}) {
  const total = studyQuestions.length
  const resultItems = studyQuestions.map((question, index) => {
    const answer = answersByQuestion[index] || emptyAnswer
    const progress = getProgress(question, questionProgress)
    return {
      key: getQuestionKey(question) || `question-${index}`,
      index,
      question,
      checked: Boolean(answer.checked),
      isCorrect: answer.checked
        ? getAnswerCorrectness(question, answer)
        : false,
      progress,
    }
  })

  const answeredItems = resultItems.filter((item) => item.checked)
  const correctItems = answeredItems.filter((item) => item.isCorrect)
  const incorrectItems = answeredItems.filter((item) => !item.isCorrect)
  const unansweredItems = resultItems.filter((item) => !item.checked)
  const percentage = answeredItems.length > 0
    ? Math.round((correctItems.length / answeredItems.length) * 100)
    : 0

  const correctStreakKeys = new Set()
  const incorrectStreakKeys = new Set()
  let streakIndex = 0

  while (streakIndex < resultItems.length) {
    const current = resultItems[streakIndex]
    if (!current.checked) {
      streakIndex += 1
      continue
    }

    const outcome = current.isCorrect
    let streakEnd = streakIndex + 1
    while (
      streakEnd < resultItems.length &&
      resultItems[streakEnd].checked &&
      resultItems[streakEnd].isCorrect === outcome
    ) {
      streakEnd += 1
    }

    if (streakEnd - streakIndex >= 2) {
      for (let index = streakIndex; index < streakEnd; index += 1) {
        if (outcome) correctStreakKeys.add(resultItems[index].key)
        else incorrectStreakKeys.add(resultItems[index].key)
      }
    }

    streakIndex = streakEnd
  }

  const correctStreakItems = resultItems.filter((item) => correctStreakKeys.has(item.key))
  const incorrectStreakItems = resultItems.filter((item) => incorrectStreakKeys.has(item.key))
  const streakOtherCount = Math.max(
    0,
    answeredItems.length - correctStreakItems.length - incorrectStreakItems.length,
  )

  const focusWeaknessItems = resultItems.filter((item) =>
    item.progress.manual_review || Number(item.progress.weakness_score || 0) >= 3
  )
  const reviewWeaknessItems = resultItems.filter((item) =>
    !item.progress.manual_review &&
    Number(item.progress.weakness_score || 0) > 0 &&
    Number(item.progress.weakness_score || 0) < 3
  )
  const noWeaknessItems = resultItems.filter((item) =>
    !item.progress.manual_review && Number(item.progress.weakness_score || 0) === 0
  )

  const overallSegments = [
    { label: '正解', value: correctItems.length, color: '#32a96b' },
    { label: '不正解', value: incorrectItems.length, color: '#ed7777' },
    { label: '未回答', value: unansweredItems.length, color: '#cbd5d0' },
  ]
  const streakSegments = [
    { label: '連続正解', value: correctStreakItems.length, color: '#32a96b' },
    { label: '2問以上連続不正解', value: incorrectStreakItems.length, color: '#ed7777' },
    { label: 'その他', value: streakOtherCount, color: '#a7b5ac' },
  ]
  const weaknessSegments = [
    { label: '重点復習', value: focusWeaknessItems.length, color: '#e69a48' },
    { label: '復習中', value: reviewWeaknessItems.length, color: '#e8c85a' },
    { label: '苦手なし', value: noWeaknessItems.length, color: '#32a96b' },
  ]

  return {
    total,
    resultItems,
    answeredItems,
    correctItems,
    incorrectItems,
    unansweredItems,
    percentage,
    correctStreakItems,
    incorrectStreakItems,
    streakOtherCount,
    focusWeaknessItems,
    reviewWeaknessItems,
    noWeaknessItems,
    overallSegments,
    streakSegments,
    weaknessSegments,
  }
}
