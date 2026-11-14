
import { useState } from 'react'
import './StudyMode.css'

function StudyMode({ questions, onBack }) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [userAnswer, setUserAnswer] = useState('')
  const [selectedOptions, setSelectedOptions] = useState([])
  const [checked, setChecked] = useState(false)

  if (questions.length === 0) {
    return (
      <main className="study-page">
        <button className="study-back" onClick={onBack}>
          ← 戻る
        </button>
        <div className="study-empty">
          <h2>まだ問題がないよ！📚</h2>
          <p>まずは問題を登録してみよう。</p>
        </div>
      </main>
    )
  }

  const currentQuestion = questions[currentIndex]
  const type = currentQuestion.type || 'written'

  const isCorrect = (() => {
    if (type === 'written') {
      return userAnswer.trim().replace(/\s/g, '') ===
        currentQuestion.answer.trim().replace(/\s/g, '')
    }

    const correct = [...(currentQuestion.correctAnswers || [])].sort()
    const selected = [...selectedOptions].sort()

    return correct.length === selected.length &&
      correct.every((value, index) => value === selected[index])
  })()

  const changeQuestion = (index) => {
    setCurrentIndex(index)
    setUserAnswer('')
    setSelectedOptions([])
    setChecked(false)
  }

  const nextQuestion = () => {
    changeQuestion((currentIndex + 1) % questions.length)
  }

  const previousQuestion = () => {
    changeQuestion((currentIndex - 1 + questions.length) % questions.length)
  }

  const toggleOption = (index) => {
    if (checked) return

    if (type === 'single') {
      setSelectedOptions([index])
    } else {
      setSelectedOptions((prev) =>
        prev.includes(index)
          ? prev.filter((item) => item !== index)
          : [...prev, index]
      )
    }
  }

  return (
    <main className="study-page">
      <header className="study-header">
        <button className="study-back" onClick={onBack}>
          ← 戻る
        </button>
        <span>🌱 Study Mode</span>
      </header>

      <section className="study-progress">
        <span>問題 {currentIndex + 1} / {questions.length}</span>
        <div className="study-progress-bar">
          <div
            className="study-progress-fill"
            style={{
              width: `${((currentIndex + 1) / questions.length) * 100}%`,
            }}
          />
        </div>
      </section>

      <section className="study-card">
        <span className="study-category">
          {currentQuestion.category}
        </span>

        <p className="study-label">QUESTION</p>
        <h2>{currentQuestion.question}</h2>

        {type === 'written' ? (
          <div className="study-input-area">
            <p>あなたの答え</p>
            <textarea
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              placeholder="ここに答えを入力しよう！"
              disabled={checked}
            />
          </div>
        ) : (
          <div className="study-input-area">
            <p>
              {type === 'single'
                ? '正しいものを1つ選んでね'
                : '正しいものをすべて選んでね'}
            </p>

            <div className="study-options">
              {currentQuestion.options.map((option, index) => {
                const selected = selectedOptions.includes(index)
                const correct = (currentQuestion.correctAnswers || []).includes(index)

                let className = 'study-option'
                if (selected) className += ' selected'
                if (checked && correct) className += ' correct-option-result'
                if (checked && selected && !correct) className += ' incorrect-option-result'

                return (
                  <button
                    type="button"
                    key={index}
                    className={className}
                    onClick={() => toggleOption(index)}
                    disabled={checked}
                  >
                    {type === 'single' ? '◯' : '□'} {option}
                    {checked && correct ? ' ✓' : ''}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {!checked ? (
          <button
            className="show-answer-button"
            onClick={() => setChecked(true)}
            disabled={
              type === 'written'
                ? !userAnswer.trim()
                : selectedOptions.length === 0
            }
          >
            答え合わせ
          </button>
        ) : (
          <div className={`study-result ${isCorrect ? 'correct' : 'incorrect'}`}>
            <h3>{isCorrect ? '🎉 正解！' : 'もう少し！'}</h3>
            <p>正しい答え</p>
            {type === 'written' ? (
              <strong>{currentQuestion.answer}</strong>
            ) : (
              <strong>
                {(currentQuestion.correctAnswers || [])
                  .map((index) => currentQuestion.options[index])
                  .join('、')}
              </strong>
            )}
          </div>
        )}
      </section>

      <div className="study-navigation">
        <button onClick={previousQuestion}>
          ← 前の問題
        </button>
        <button onClick={nextQuestion}>
          次の問題 →
        </button>
      </div>
    </main>
  )
}

export default StudyMode
