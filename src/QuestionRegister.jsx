
import { useState } from 'react'
import './QuestionRegister.css'

function QuestionRegister({ onSave, onBack }) {
  const [question, setQuestion] = useState('')
  const [category, setCategory] = useState('')
  const [type, setType] = useState('written')
  const [answer, setAnswer] = useState('')
  const [explanation, setExplanation] = useState('')
  const [options, setOptions] = useState(['', '', '', ''])
  const [correctAnswers, setCorrectAnswers] = useState([])

  const categories = [
    '現代の国語',
    '言語文化',
    '数1',
    '数A',
    '生物',
    '物理',
    '地理',
    '歴史',
    '情報',
  ]

  const updateOption = (index, value) => {
    setOptions((prev) =>
      prev.map((option, i) =>
        i === index ? value : option
      )
    )
  }

  const toggleCorrectAnswer = (index) => {
    setCorrectAnswers((prev) =>
      prev.includes(index)
        ? prev.filter((item) => item !== index)
        : [...prev, index]
    )
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!question.trim()) {
      alert('問題文を入力してね！')
      return
    }

    if (!category) {
      alert('カテゴリーを選んでね！')
      return
    }

    if (type === 'written' && !answer.trim()) {
      alert('答えを入力してね！')
      return
    }

    if (type !== 'written') {
      if (options.some((option) => !option.trim())) {
        alert('4つの選択肢をすべて入力してね！')
        return
      }

      if (correctAnswers.length === 0) {
        alert('正解の選択肢を選んでね！')
        return
      }

      if (type === 'single' && correctAnswers.length !== 1) {
        alert('正解は1つだけ選んでね！')
        return
      }
    }

    const newQuestion = {
      id: Date.now(),
      question: question.trim(),
      category,
      type,
      answer:
        type === 'written'
          ? answer.trim()
          : options[correctAnswers[0]],
      options:
        type === 'written'
          ? []
          : options.map((option) => option.trim()),
      correctAnswers:
        type === 'written' ? [] : correctAnswers,
      explanation: explanation.trim(),
    }

    try {
      await onSave(newQuestion)
    } catch (error) {
      alert(
        'クラウドへの保存に失敗しました: ' +
        error.message
      )
      return
    }

    setQuestion('')
    setCategory('')
    setType('written')
    setAnswer('')
    setExplanation('')
    setOptions(['', '', '', ''])
    setCorrectAnswers([])

    alert('問題を登録したよ！🎉')
  }

  return (
    <main className="register-page">
      <header className="register-header">
        <button
          type="button"
          onClick={onBack}
          className="back-button"
        >
          ←
        </button>
        <h2>問題登録</h2>
      </header>

      <section className="register-intro">
        <div className="intro-icon">✏️</div>
        <div>
          <span>NEW QUESTION</span>
          <h2>問題を登録しよう！</h2>
          <p>自分だけの問題集を作ろう。</p>
        </div>
      </section>

      <form
        onSubmit={handleSubmit}
        className="register-form"
      >
        <div className="form-section">
          <label>問題の種類</label>

          <div className="question-type-buttons">
            <button
              type="button"
              className={type === 'written' ? 'selected' : ''}
              onClick={() => setType('written')}
            >
              ✏️ 記述
            </button>

            <button
              type="button"
              className={type === 'single' ? 'selected' : ''}
              onClick={() => setType('single')}
            >
              🔘 単一選択
            </button>

            <button
              type="button"
              className={type === 'multiple' ? 'selected' : ''}
              onClick={() => setType('multiple')}
            >
              ☑️ 複数選択
            </button>
          </div>
        </div>

        <div className="form-section">
          <label>カテゴリー</label>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            required
          >
            <option value="">カテゴリーを選択</option>

            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="form-section">
          <label>問題文</label>

          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="問題文を入力してね"
            required
          />
        </div>

        {type === 'written' ? (
          <div className="form-section">
            <label>答え</label>

            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="答えを入力してね"
              required
            />
          </div>
        ) : (
          <div className="form-section">
            <label>選択肢</label>

            <p className="register-help">
              {type === 'single'
                ? '正解を1つ選んでね'
                : '正解をすべて選んでね'}
            </p>

            {options.map((option, index) => (
              <div className="option-register" key={index}>
                <input
                  value={option}
                  onChange={(e) =>
                    updateOption(index, e.target.value)
                  }
                  placeholder={`選択肢 ${index + 1}`}
                />

                <label className="correct-option">
                  <input
                    type="checkbox"
                    checked={correctAnswers.includes(index)}
                    onChange={() => toggleCorrectAnswer(index)}
                  />
                  正解
                </label>
              </div>
            ))}
          </div>
        )}

        {/* 解説入力欄 */}
        <div className="form-section">
          <label>💡 解説（任意）</label>

          <p className="register-help">
            なぜその答えになるのか、解き方やポイントを書いてね。
          </p>

          <textarea
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="例：まず公式に数字を代入します。その後、順番に計算すると答えが求められます。"
          />
        </div>

        <button
          type="submit"
          className="register-submit"
        >
          ＋ この問題を登録
        </button>
      </form>
    </main>
  )
}

export default QuestionRegister
