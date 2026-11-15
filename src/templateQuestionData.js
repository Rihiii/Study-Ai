
const templateQuestions = [
  {
    id: 'template-001',
    question: '二次方程式 x² - 5x + 6 = 0 の解を求めなさい。',
    category: '数1',
    type: 'written',
    answer: 'x = 2, 3',
    options: [],
    correctAnswers: [],
    explanation: '左辺を因数分解すると (x - 2)(x - 3) = 0 となります。したがって、x = 2 または x = 3 です。',
  },
  {
    id: 'template-002',
    question: '血糖値を下げる働きを持つホルモンはどれ？',
    category: '生物',
    type: 'single',
    answer: 'インスリン',
    options: [
      'アドレナリン',
      'インスリン',
      'グルカゴン',
      'チロキシン',
    ],
    correctAnswers: [1],
    explanation: 'インスリンはすい臓のランゲルハンス島B細胞から分泌され、血糖値を下げる働きをします。',
  },
  {
    id: 'template-003',
    question: '江戸幕府を開いた人物は誰？',
    category: '歴史',
    type: 'single',
    answer: '徳川家康',
    options: [
      '織田信長',
      '豊臣秀吉',
      '徳川家康',
      '徳川吉宗',
    ],
    correctAnswers: [2],
    explanation: '徳川家康は1603年に征夷大将軍に任命され、江戸幕府を開きました。',
  },
]

export default templateQuestions
