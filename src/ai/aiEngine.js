
// ===================================
// StudyAI 独自AIエンジン
// STEP 1：文章の意図を読み取る
// ===================================

export function analyzeIntent(message) {
  const text = message.toLowerCase()

  // 解説を求めている
  if (
    text.includes('説明') ||
    text.includes('解説') ||
    text.includes('教えて') ||
    text.includes('わからない')
  ) {
    return 'explain'
  }

  // 問題を求めている
  if (
    text.includes('問題') ||
    text.includes('出題') ||
    text.includes('練習')
  ) {
    return 'question'
  }

  // 苦手分野を知りたい
  if (
    text.includes('苦手') ||
    text.includes('弱点')
  ) {
    return 'weakness'
  }

  // 勉強方法を知りたい
  if (
    text.includes('勉強方法') ||
    text.includes('勉強法') ||
    text.includes('学習方法')
  ) {
    return 'study_advice'
  }

  // どれにも当てはまらない
  return 'general'
}

export function generateResponse(message) {
  const intent = analyzeIntent(message)

  switch (intent) {
    case 'explain':
      return 'もちろん！どの部分がわからないのか教えてね。順番にわかりやすく説明するよ！'

    case 'question':
      return '問題を出すね！勉強したい教科や単元を教えてね！'

    case 'weakness':
      return '苦手分野を分析するよ！StudyAIでの学習記録を確認してみよう！'

    case 'study_advice':
      return '勉強方法を一緒に考えよう！今勉強している教科を教えてね！'

    default:
      return 'なるほど！もう少し詳しく教えてくれると、より適切な返答ができるよ！'
  }
}
