
import { useState } from 'react'
import './QuestionRegister.css'

function QuestionRegister({ onSave, onBack }) {
  const [question, setQuestion] = useState('')
  const [category, setCategory] = useState('')
  const [chapter, setChapter] = useState('')
  const [type, setType] = useState('written')
  const [difficulty, setDifficulty] = useState('normal')
  const [answer, setAnswer] = useState('')
  const [requiredKeywordsText, setRequiredKeywordsText] = useState('')
  const [explanation, setExplanation] = useState('')
  const [options, setOptions] = useState(['', '', '', ''])
  const [correctAnswers, setCorrectAnswers] = useState([])

  const categories = [
    '現代の国語',
    '言語文化',
    '英コミュ',
    '論評',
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

    if ((type === 'written' || type === 'explain') && !answer.trim()) {
      alert(type === 'explain' ? '模範解答を入力してね！' : '答えを入力してね！')
      return
    }

    const requiredKeywords = requiredKeywordsText.split(/[\\n,、]/).map((item) => item.trim()).filter(Boolean)
    if (type === 'explain' && requiredKeywords.length === 0) {
      alert('必須キーワードを1つ以上入力してね！')
      return
    }

    if (type !== 'written' && type !== 'explain') {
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
      chapter: chapter.trim(),
      type,
      difficulty,
      answer:
        type === 'written' || type === 'explain'
          ? answer.trim()
          : options[correctAnswers[0]],
      options:
        type === 'written' || type === 'explain'
          ? []
          : options.map((option) => option.trim()),
      correctAnswers:
        type === 'written' || type === 'explain' ? [] : correctAnswers,
      requiredKeywords: type === 'explain' ? requiredKeywords : [],
      keywordAliases: {},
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
    setChapter('')
    setType('written')
    setDifficulty('normal')
    setAnswer('')
    setRequiredKeywordsText('')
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
              className={type === 'explain' ? 'selected' : ''}
              onClick={() => setType('explain')}
            >
              🧠 説明せよ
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

        {/* 章・単元設定 */}
        <div className="form-section">
          <label>📚 章・単元（任意）</label>

          <input
            type="text"
            value={chapter}
            onChange={(e) => setChapter(e.target.value)}
            placeholder="例：ホルモン、免疫、二次関数"
          />

          <p className="register-help">
            同じカテゴリーの中で、章や単元ごとに問題を整理できるよ。
            未入力でも問題なく登録できるよ！
          </p>
        </div>

        {/* 難易度設定 */}
        <div className="form-section">
          <label>⭐ 問題の難易度</label>

          <p className="register-help">
            この問題の難しさを選択してね。
          </p>

          <div className="question-type-buttons difficulty-buttons">
            <button
              type="button"
              className={
                difficulty === 'easy' ? 'selected' : ''
              }
              onClick={() => setDifficulty('easy')}
            >
              🟢 簡単
            </button>

            <button
              type="button"
              className={
                difficulty === 'normal' ? 'selected' : ''
              }
              onClick={() => setDifficulty('normal')}
            >
              🟡 普通
            </button>

            <button
              type="button"
              className={
                difficulty === 'hard' ? 'selected' : ''
              }
              onClick={() => setDifficulty('hard')}
            >
              🔴 難しい
            </button>
          </div>
        </div>

        <div className="form-section">
          <label>問題文</label>

          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="問題文を入力してね。専門用語には補足説明を加えると、よりわかりやすくなるよ！"
            required
          />

          <p className="register-help">
            💡 例：「分泌する（体内で作られた物質を外へ放出する）」のように、専門用語に説明を加えるのがおすすめ！
          </p>
        </div>

        {type === 'written' || type === 'explain' ? (
          <>
          <div className="form-section">
            <label>{type === 'explain' ? '模範解答' : '答え'}</label>

            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder={type === 'explain' ? '説明の模範解答を入力してね' : '答えを入力してね'}
              required
            />
          </div>
          {type === 'explain' && (
            <div className="form-section">
              <label>必須キーワード（1行に1つ）</label>
              <textarea
                value={requiredKeywordsText}
                onChange={(e) => setRequiredKeywordsText(e.target.value)}
                placeholder={'例：\\n光エネルギー\\n二酸化炭素\\n水\\n養分'}
                required
              />
              <p className="register-help">回答にすべてのキーワードが含まれていれば正解。1つでも不足すると不正解になり、不足したキーワードごとに理由を表示するよ。</p>
            </div>
          )}
          </>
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

        <div className="form-section">
          <label>💡 解説（任意）</label>

          <p className="register-help">
            なぜその答えになるのか、解き方やポイントを書いてね。
            専門用語の意味や具体例も書くと、復習しやすくなるよ！
          </p>

          <textarea
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="例：合成とは物質を作ること。分泌とは作られた物質を細胞外へ放出すること。"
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
