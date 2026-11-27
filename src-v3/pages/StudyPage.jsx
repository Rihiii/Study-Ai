import { useEffect, useMemo, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { questionRepository } from '../data/questionRepository.js'
import { progressRepository } from '../data/progressRepository.js'
import { studyRecordRepository } from '../data/studyRecordRepository.js'
import { applyAnswerToProgress } from '../domain/progress.js'
import { filterQuestions, isChoiceAnswerCorrect, isOrderingAnswerCorrect, selectStudyQuestions, shuffleQuestionOptions, QUESTION_COUNTS } from '../domain/studySession.js'
import { getQuestionId } from '../domain/question.js'
import { loadStudySession, saveStudySession, updateIncompleteReminder } from '../platform/studySessionStorage.js'

const TYPE_NAMES = { written: '記述', explain: '説明せよ', single: '単一選択', multiple: '複数選択', ordering: '並べ替え' }
const DIFFICULTIES = [{ value: 'easy', label: '易しい' }, { value: 'normal', label: '標準' }, { value: 'hard', label: '難しい' }]

function normalizeAnswer(value) {
  return String(value || '').normalize('NFKC').toLocaleLowerCase().replace(/[\s　。、，．,.!?！？]/g, '').trim()
}

export default function StudyPage({ userId, weakOnly = false, onBack, onIncompleteChange }) {
  const [questions, setQuestions] = useState([])
  const [progressById, setProgressById] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [count, setCount] = useState(20)
  const [category, setCategory] = useState('すべて')
  const [chapter, setChapter] = useState('すべて')
  const [difficulty, setDifficulty] = useState('all')
  const [format, setFormat] = useState('all')
  const [session, setSession] = useState(null)
  const [answerText, setAnswerText] = useState('')
  const [selectedOptions, setSelectedOptions] = useState([])
  const [ordering, setOrdering] = useState([])
  const [checkedResult, setCheckedResult] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([questionRepository.listForUser(userId), progressRepository.listForUser(userId)])
      .then(([items, rows]) => {
        if (!active) return
        setQuestions(items)
        setProgressById(Object.fromEntries(rows.map(row => [String(row.question_id), row])))
        const restored = loadStudySession(window.localStorage, userId, items, { weakOnly })
        if (restored && !restored.finished) setSession(restored)
      })
      .catch(err => { if (active) setError(err?.message || '学習データを読み込めませんでした。') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [userId, weakOnly])

  const categories = useMemo(() => ['すべて', ...new Set(questions.map(item => item.category).filter(Boolean))], [questions])
  const chapters = useMemo(() => ['すべて', ...new Set(questions.filter(item => category === 'すべて' || item.category === category).map(item => item.chapter).filter(Boolean))], [questions, category])
  const filteredBySettings = useMemo(() => filterQuestions(questions, {
    category, chapter, difficulty,
    type: format === 'all' ? 'all' : format,
  }), [questions, category, chapter, difficulty, format])
  const eligible = useMemo(() => weakOnly
    ? filteredBySettings.filter(item => {
        const progress = progressById[getQuestionId(item)] || {}
        return Number(progress.weakness_score || 0) > 0 || Boolean(progress.manual_review)
      })
    : filteredBySettings, [filteredBySettings, progressById, weakOnly])
  const current = session?.studyQuestions?.[session.currentIndex] || null
  const currentAnswer = session?.answersByQuestion?.[session.currentIndex] || {}

  useEffect(() => {
    if (!session) return
    saveStudySession(window.localStorage, userId, session, { weakOnly })
    updateIncompleteReminder(window.localStorage, userId, !session.finished)
    onIncompleteChange?.(!session.finished)
  }, [session, userId, weakOnly, onIncompleteChange])

  useEffect(() => {
    setAnswerText(currentAnswer.userAnswer || '')
    setSelectedOptions(currentAnswer.selectedOptions || [])
    setOrdering(currentAnswer.orderedItems || current?.options || [])
    setCheckedResult(currentAnswer.checked ? { isCorrect: Boolean(currentAnswer.isCorrect), answer: currentAnswer.userAnswer || '' } : null)
  }, [session?.currentIndex, session?.studyQuestions])

  const startSession = () => {
    const chosen = selectStudyQuestions(eligible, progressById, count, { weakOnly: false })
      .map(item => shuffleQuestionOptions(item))
    if (!chosen.length) {
      setError(weakOnly ? '苦手問題がありません。' : '条件に合う問題がありません。')
      return
    }
    setError('')
    setSession({
      questionCount: count, category, chapter, format, difficulty,
      studyQuestions: chosen, currentIndex: 0, answersByQuestion: {},
      finished: false, correctCount: 0,
    })
  }

  const updateCurrentAnswer = patch => {
    setSession(current => {
      if (!current) return current
      const answers = { ...(current.answersByQuestion || {}) }
      answers[current.currentIndex] = { ...(answers[current.currentIndex] || {}), ...patch }
      return { ...current, answersByQuestion: answers }
    })
  }

  const checkAnswer = async (unknown = false) => {
    if (!current || checkedResult || saving) return
    setSaving(true); setError('')
    let isCorrect = false
    let userAnswer = unknown ? '' : answerText
    if (!unknown) {
      if (current.type === 'single' || current.type === 'multiple') {
        isCorrect = isChoiceAnswerCorrect(current, selectedOptions)
        userAnswer = selectedOptions.map(index => current.options[index]).join('、')
      } else if (current.type === 'ordering') {
        isCorrect = isOrderingAnswerCorrect(current, ordering.map(value => current.options.indexOf(value)))
        userAnswer = ordering.join(' → ')
      } else {
        isCorrect = normalizeAnswer(userAnswer) !== '' && normalizeAnswer(userAnswer) === normalizeAnswer(current.answer)
      }
    }
    const id = getQuestionId(current)
    const nextProgress = applyAnswerToProgress(progressById[id], id, isCorrect)
    try {
      if (!currentAnswer.recordSaved) {
        await studyRecordRepository.createForUser(userId, {
          questionId: id,
          isCorrect,
          questionSnapshot: { ...current, userAnswer, isCorrect },
        })
        updateCurrentAnswer({ userAnswer, selectedOptions, orderedItems: ordering, recordSaved: true })
      }
      await progressRepository.saveManyForUser(userId, [nextProgress])
      setProgressById(existing => ({ ...existing, [id]: nextProgress }))
      updateCurrentAnswer({ userAnswer, selectedOptions, orderedItems: ordering, checked: true, isCorrect, recordSaved: true })
      setCheckedResult({ isCorrect, answer: userAnswer })
      setSession(existing => existing ? { ...existing, correctCount: existing.correctCount + (isCorrect ? 1 : 0) } : existing)
    } catch (err) {
      setError(err?.message || '学習記録を保存できませんでした。もう一度お試しください。')
    } finally { setSaving(false) }
  }

  const nextQuestion = () => {
    if (!session) return
    if (session.currentIndex + 1 >= session.studyQuestions.length) {
      setSession(current => ({ ...current, finished: true }))
    } else {
      setSession(current => ({ ...current, currentIndex: current.currentIndex + 1 }))
    }
  }

  const leaveSession = () => {
    if (session && !session.finished) updateIncompleteReminder(window.localStorage, userId, true)
    onIncompleteChange?.(Boolean(session && !session.finished))
    setSession(null)
    onBack?.()
  }

  const finishAndClose = () => {
    saveStudySession(window.localStorage, userId, { ...session, finished: true }, { weakOnly })
    updateIncompleteReminder(window.localStorage, userId, false)
    onIncompleteChange?.(false)
    setSession(null)
    onBack?.()
  }

  if (loading) return <section className="v3-study-page"><p className="v3-study-state">学習データを読み込んでいます…</p></section>

  if (session?.finished) {
    const total = session.studyQuestions.length
    const percent = total ? Math.round(session.correctCount / total * 100) : 0
    return <section className="v3-study-page">
      <header className="v3-subpage-header"><button className="v3-back-button" onClick={finishAndClose} aria-label="ホームへ戻る"><Icon name="arrow" size={19} /></button><div><span className="v3-section-kicker">SESSION COMPLETE</span><h1>学習結果</h1></div></header>
      <div className="v3-study-result v3-surface-card"><div className="v3-study-result-ring" style={{ '--v3-result': percent + '%' }}><strong>{percent}%</strong></div><h2>{total}問中 {session.correctCount}問正解</h2><p>今回の学習結果を保存しました。</p><button className="v3-primary-button" onClick={finishAndClose}>ホームへ戻る</button></div>
    </section>
  }

  if (!session) return <section className="v3-study-page">
    <header className="v3-subpage-header"><button className="v3-back-button" onClick={onBack} aria-label="ホームへ戻る"><Icon name="arrow" size={19} /></button><div><span className="v3-section-kicker">STUDY SESSION</span><h1>{weakOnly ? '苦手問題を復習' : '暗記モード'}</h1></div></header>
    <div className="v3-study-setup v3-surface-card">
      <label>出題数<select value={count} onChange={e => setCount(Number(e.target.value))}>{QUESTION_COUNTS.map(value => <option key={value} value={value}>{value}問</option>)}</select></label>
      <div className="v3-form-grid"><label>教科<select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(value => <option key={value}>{value}</option>)}</select></label><label>章・単元<select value={chapter} onChange={e => setChapter(e.target.value)}>{chapters.map(value => <option key={value}>{value}</option>)}</select></label></div>
      <div className="v3-form-grid"><label>難易度<select value={difficulty} onChange={e => setDifficulty(e.target.value)}><option value="all">すべて</option>{DIFFICULTIES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><label>形式<select value={format} onChange={e => setFormat(e.target.value)}><option value="all">すべて</option>{Object.entries(TYPE_NAMES).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
      <div className="v3-study-available"><span>条件に合う問題</span><strong>{eligible.length}問</strong></div>
      <button className="v3-primary-button" onClick={startSession} disabled={!eligible.length}>{weakOnly ? '復習を開始' : '学習を開始'} <Icon name="arrow" size={17}/></button>
    </div>
    {error && <p className="v3-library-message is-error" role="alert">{error}</p>}
  </section>

  return <section className="v3-study-page">
    <header className="v3-subpage-header"><button className="v3-back-button" onClick={leaveSession} aria-label="学習を中断"><Icon name="arrow" size={19} /></button><div><span className="v3-section-kicker">{weakOnly ? 'WEAK REVIEW' : 'STUDY SESSION'}</span><h1>{current?.category || '学習中'}</h1></div><span className="v3-library-count">{session.currentIndex + 1}/{session.studyQuestions.length}</span></header>
    <div className="v3-study-progress"><span style={{ width: ((session.currentIndex + 1) / session.studyQuestions.length * 100) + '%' }} /></div>
    {current && <article className="v3-study-question v3-surface-card">
      <div className="v3-question-meta"><span>{current.chapter || '単元未設定'}</span><span>{TYPE_NAMES[current.type] || current.type}</span><span>{current.difficulty}</span></div>
      {current.imageUrl && <img className="v3-study-image" src={current.imageUrl} alt="問題の参考画像" />}
      <h2>{current.question}</h2>
      {(current.type === 'single' || current.type === 'multiple') && <div className="v3-study-options">{current.options.map((option,index) => <button key={index} type="button" disabled={Boolean(checkedResult)} className={selectedOptions.includes(index) ? 'is-selected' : ''} onClick={() => setSelectedOptions(values => current.type === 'single' ? [index] : values.includes(index) ? values.filter(value => value !== index) : [...values,index])}><span>{String.fromCharCode(65+index)}</span>{option}</button>)}</div>}
      {current.type === 'ordering' && <div className="v3-study-options">{ordering.map((option,index) => <div className="v3-order-row" key={option}><span>{index+1}. {option}</span><button type="button" disabled={Boolean(checkedResult) || index===0} onClick={() => setOrdering(values => { const next=[...values]; [next[index-1],next[index]]=[next[index],next[index-1]]; return next })}>↑</button><button type="button" disabled={Boolean(checkedResult) || index===ordering.length-1} onClick={() => setOrdering(values => { const next=[...values]; [next[index+1],next[index]]=[next[index],next[index+1]]; return next })}>↓</button></div>)}</div>}
      {(current.type === 'written' || current.type === 'explain') && <label className="v3-study-answer">あなたの解答<textarea rows={3} value={answerText} disabled={Boolean(checkedResult)} onChange={e => setAnswerText(e.target.value)} placeholder="答えを入力してください" /></label>}
      {checkedResult ? <div className={'v3-study-feedback ' + (checkedResult.isCorrect ? 'is-correct' : 'is-wrong')}><strong>{checkedResult.isCorrect ? '正解！' : '不正解'}</strong><p>模範解答：{current.answer}</p>{current.explanation && <p>{current.explanation}</p>}</div> : <div className="v3-study-actions"><button type="button" className="v3-secondary-button" onClick={() => checkAnswer(true)} disabled={saving}>わからない</button><button type="button" className="v3-primary-button" onClick={() => checkAnswer(false)} disabled={saving}>{saving ? '記録中…' : '答え合わせ'}</button></div>}
      {checkedResult && <button type="button" className="v3-primary-button v3-study-next" onClick={nextQuestion}>次の問題へ <Icon name="arrow" size={17}/></button>}
    </article>}
    {error && <p className="v3-library-message is-error" role="alert">{error}</p>}
  </section>
}
