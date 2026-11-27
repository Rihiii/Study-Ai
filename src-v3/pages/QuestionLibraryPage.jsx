import { useEffect, useMemo, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { questionRepository } from '../data/questionRepository.js'
import { QUESTION_TYPES } from '../domain/question.js'

const SUBJECTS = ['現代の国語', '言語文化', '英コミュ', '論評', '数1', '数A', '生物', '物理', '地理', '歴史', '情報']
const TYPE_LABELS = { written: '記述', explain: '説明せよ', single: '単一選択', multiple: '複数選択', ordering: '並べ替え' }
const DIFFICULTIES = [{ value: 'easy', label: '易しい' }, { value: 'normal', label: '標準' }, { value: 'hard', label: '難しい' }]
const EMPTY_FORM = {
  category: '生物', chapter: '', difficulty: 'normal', type: 'written',
  question: '', answer: '', explanation: '', optionsText: '', correctText: '',
  requiredKeywordsText: '', keywordAliasesText: '', imageUrl: '',
}

function splitLines(value) {
  return String(value || '').split('\n').map(item => item.trim()).filter(Boolean)
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || 'q-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9)
}

function questionToForm(question) {
  return {
    category: question.category || '生物',
    chapter: question.chapter || question.unit || '',
    difficulty: question.difficulty || 'normal',
    type: question.type || 'written',
    question: question.question || '',
    answer: question.answer || '',
    explanation: question.explanation || '',
    optionsText: (question.options || []).join('\n'),
    correctText: question.type === 'ordering'
      ? (question.correctOrder || []).map(index => question.options?.[index] ?? '').join('\n')
      : (question.correctAnswers || []).map(index => String(index + 1)).join(', '),
    requiredKeywordsText: (question.requiredKeywords || []).join('\n'),
    keywordAliasesText: Array.isArray(question.keywordAliases)
      ? question.keywordAliases.map(item => Array.isArray(item) ? item.join(' | ') : String(item)).join('\n')
      : '',
    imageUrl: question.imageUrl || '',
  }
}

function buildQuestion(form, existing) {
  const question = {
    ...(existing || {}),
    id: existing?.id || makeId(),
    category: form.category,
    chapter: form.chapter.trim(),
    difficulty: form.difficulty,
    type: form.type,
    question: form.question.trim(),
    answer: form.answer.trim(),
    explanation: form.explanation.trim(),
    imageUrl: form.imageUrl.trim(),
    requiredKeywords: splitLines(form.requiredKeywordsText),
  }
  delete question.options
  delete question.correctAnswers
  delete question.correctOrder

  if (form.type === 'single' || form.type === 'multiple' || form.type === 'ordering') {
    const options = splitLines(form.optionsText)
    if (options.length < 2) throw new Error('選択肢・並べ替え項目を2つ以上入力してください。')
    question.options = options
    if (form.type === 'ordering') {
      const ordered = splitLines(form.correctText)
      if (ordered.length !== options.length || new Set(ordered).size !== options.length || ordered.some(item => !options.includes(item))) {
        throw new Error('正しい順序には、すべての項目を重複なく入力してください。')
      }
      question.correctOrder = ordered.map(item => options.indexOf(item))
      if (!question.answer) question.answer = ordered.join(' → ')
    } else {
      const indexes = String(form.correctText).split(/[,、\s]+/).filter(Boolean).map(value => Number(value) - 1)
      if (!indexes.length || indexes.some(index => !Number.isInteger(index) || index < 0 || index >= options.length)) {
        throw new Error('正解の選択肢番号を正しく入力してください。')
      }
      if (form.type === 'single' && indexes.length !== 1) throw new Error('単一選択の正解は1つだけです。')
      question.correctAnswers = [...new Set(indexes)]
      if (!question.answer) question.answer = question.correctAnswers.map(index => options[index]).join('、')
    }
  }
  return question
}

function validateBulkItem(item, index) {
  const label = (index + 1) + '件目'
  if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(label + 'が問題オブジェクトではありません。')
  const rawType = item.type === 'explanation' ? 'explain' : item.type
  const type = QUESTION_TYPES.includes(rawType) ? rawType : 'written'
  const question = String(item.question ?? item.prompt ?? '').trim()
  const options = Array.isArray(item.options) ? item.options.map(String) : []
  const rawAnswer = item.answer ?? item.correctAnswer ?? ''
  const answer = String(rawAnswer || '').trim()
  const rawCorrect = item.correctAnswers
  let correctAnswers = Array.isArray(rawCorrect) ? rawCorrect : rawCorrect == null ? [] : [rawCorrect]
  correctAnswers = correctAnswers.map(value => {
    if (typeof value === 'number') return value
    const optionIndex = options.indexOf(String(value))
    return optionIndex >= 0 ? optionIndex : Number(value) - 1
  })
  let correctOrder = Array.isArray(item.correctOrder) ? [...item.correctOrder] : []
  if (type === 'ordering') {
    correctOrder = correctOrder.map(value => {
      if (typeof value === 'number') return value
      return options.indexOf(String(value))
    })
  }
  const requiredKeywords = Array.isArray(item.requiredKeywords)
    ? item.requiredKeywords.map(String)
    : Array.isArray(item.required_keywords) ? item.required_keywords.map(String) : []
  const explanation = String(item.explanation || '').trim()
  if (!question) throw new Error(label + 'の問題文がありません。')
  if (!answer && type !== 'explain' && !['single', 'multiple', 'ordering'].includes(type)) {
    throw new Error(label + 'の模範解答がありません。')
  }
  if (type === 'explain' && !answer && requiredKeywords.length === 0 && !explanation) {
    throw new Error(label + 'の模範解答・採点キーワード・解説のいずれかが必要です。')
  }
  if (['single', 'multiple', 'ordering'].includes(type) && options.length < 2) {
    throw new Error(label + 'の選択肢が2つ未満です。')
  }
  if ((type === 'single' || type === 'multiple') && !correctAnswers.length && answer) {
    const answerIndex = options.indexOf(answer)
    if (answerIndex >= 0) correctAnswers = [answerIndex]
  }
  if ((type === 'single' || type === 'multiple') && (
    !correctAnswers.length || correctAnswers.some(value => !Number.isInteger(value) || value < 0 || value >= options.length)
  )) throw new Error(label + 'の正解選択肢が正しくありません。')
  if (type === 'single' && correctAnswers.length !== 1) throw new Error(label + 'の単一選択の正解は1つ必要です。')
  if (type === 'ordering' && (
    correctOrder.length !== options.length ||
    new Set(correctOrder).size !== options.length ||
    correctOrder.some(value => !Number.isInteger(value) || value < 0 || value >= options.length)
  )) throw new Error(label + 'の正しい並べ替え順が不正です。')

  const normalized = {
    ...item,
    id: String(item.id || makeId()),
    category: String(item.category ?? item.subject ?? '未分類'),
    chapter: String(item.chapter ?? item.unit ?? ''),
    type,
    difficulty: ['easy', 'normal', 'hard'].includes(item.difficulty) ? item.difficulty : 'normal',
    question,
    answer: answer || (type === 'ordering'
      ? correctOrder.map(optionIndex => options[optionIndex]).join(' → ')
      : correctAnswers.map(optionIndex => options[optionIndex]).join('、')),
    explanation,
    requiredKeywords,
    options,
  }
  if (type === 'ordering') normalized.correctOrder = correctOrder
  if (type === 'single' || type === 'multiple') normalized.correctAnswers = [...new Set(correctAnswers)]
  if (typeof item.imageUrl === 'string' || typeof item.image === 'string') normalized.imageUrl = item.imageUrl || item.image
  return normalized
}

export default function QuestionLibraryPage({ userId, mode = 'list', onBack, onNavigate }) {
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('すべて')
  const [difficulty, setDifficulty] = useState('all')
  const [type, setType] = useState('all')
  const [form, setForm] = useState(EMPTY_FORM)
  const [editing, setEditing] = useState(null)
  const [bulkText, setBulkText] = useState('[\n  {\n    "category": "生物",\n    "chapter": "免疫",\n    "type": "written",\n    "difficulty": "normal",\n    "question": "抗体を作る細胞は何ですか？",\n    "answer": "形質細胞",\n    "explanation": "B細胞が分化して形質細胞になります。"\n  }\n]')

  const load = async () => {
    setLoading(true)
    setError('')
    try { setQuestions(await questionRepository.listForUser(userId)) }
    catch (err) { setError(err?.message || '問題を読み込めませんでした。') }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [userId])

  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase()
    return questions.filter(item => {
      if (category !== 'すべて' && item.category !== category) return false
      if (difficulty !== 'all' && item.difficulty !== difficulty) return false
      if (type !== 'all' && item.type !== type) return false
      if (needle && ![item.question, item.answer, item.chapter, item.category].some(value => String(value || '').toLocaleLowerCase().includes(needle))) return false
      return true
    })
  }, [questions, search, category, difficulty, type])

  const updateForm = (key, value) => setForm(current => ({ ...current, [key]: value }))

  const beginEdit = question => {
    setEditing(question)
    setForm(questionToForm(question))
    setError('')
    setNotice('')
  }

  const resetForm = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
  }

  const saveOne = async event => {
    event.preventDefault()
    if (saving) return
    setSaving(true); setError(''); setNotice('')
    try {
      const next = buildQuestion(form, editing)
      if (!next.question || !next.answer) throw new Error('問題文と模範解答を入力してください。')
      if (editing?.cloudId) await questionRepository.updateForUser(userId, editing.cloudId, next)
      else await questionRepository.createForUser(userId, next)
      await load()
      resetForm()
      setNotice(editing ? '問題を更新しました。' : '問題を登録しました。')
    } catch (err) { setError(err?.message || '保存できませんでした。') }
    finally { setSaving(false) }
  }

  const importBulk = async event => {
    event.preventDefault()
    if (saving) return
    setSaving(true); setError(''); setNotice('')
    try {
      const parsed = JSON.parse(bulkText)
      if (!Array.isArray(parsed) || !parsed.length) throw new Error('JSONは1件以上の問題を含む配列にしてください。')
      if (parsed.length > 300) throw new Error('一度に登録できるのは300問までです。')
      const normalized = parsed.map(validateBulkItem)
      await questionRepository.createManyForUser(userId, normalized)
      await load()
      setNotice(normalized.length + '問を登録しました。')
    } catch (err) { setError(err instanceof SyntaxError ? 'JSONの形式が正しくありません。' : (err?.message || '一括登録に失敗しました。')) }
    finally { setSaving(false) }
  }

  const deleteOne = async question => {
    if (!question.cloudId || !window.confirm('この問題を削除しますか？学習履歴は残ります。')) return
    setSaving(true); setError(''); setNotice('')
    try {
      await questionRepository.deleteForUser(userId, question.cloudId)
      await load()
      setNotice('問題を削除しました。')
    } catch (err) { setError(err?.message || '削除できませんでした。') }
    finally { setSaving(false) }
  }

  const pageTitle = mode === 'register' ? (editing ? '問題を編集' : '問題を登録') : mode === 'bulk' ? '一括登録' : '問題一覧'

  return (
    <section className="v3-library-page">
      <header className="v3-subpage-header">
        <button type="button" className="v3-back-button" onClick={onBack} aria-label="ホームへ戻る"><Icon name="arrow" size={19} /></button>
        <div><span className="v3-section-kicker">QUESTION LIBRARY</span><h1>{pageTitle}</h1></div>
        <span className="v3-library-count">{questions.length}問</span>
      </header>

      {mode === 'register' && (
        <form className="v3-question-form v3-surface-card" onSubmit={saveOne}>
          <div className="v3-form-grid">
            <label>教科<select value={form.category} onChange={e => updateForm('category', e.target.value)}>{SUBJECTS.map(item => <option key={item}>{item}</option>)}<option>その他</option></select></label>
            <label>難易度<select value={form.difficulty} onChange={e => updateForm('difficulty', e.target.value)}>{DIFFICULTIES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          </div>
          <label>章・単元<input value={form.chapter} onChange={e => updateForm('chapter', e.target.value)} placeholder="例：免疫、二次関数" maxLength={100} /></label>
          <label>問題形式<select value={form.type} onChange={e => updateForm('type', e.target.value)}>{QUESTION_TYPES.map(item => <option key={item} value={item}>{TYPE_LABELS[item]}</option>)}</select></label>
          <label>問題文<textarea required rows={3} value={form.question} onChange={e => updateForm('question', e.target.value)} /></label>
          {(form.type === 'single' || form.type === 'multiple' || form.type === 'ordering') && <>
            <label>選択肢・並べ替え項目（1行に1つ）<textarea rows={4} value={form.optionsText} onChange={e => updateForm('optionsText', e.target.value)} placeholder={'選択肢A\n選択肢B\n選択肢C'} /></label>
            <label>{form.type === 'ordering' ? '正しい順序（項目名を1行ずつ）' : '正解の番号（例：1 または 1,3）'}<input value={form.correctText} onChange={e => updateForm('correctText', e.target.value)} /></label>
          </>}
          <label>模範解答<textarea required={form.type === 'written' || form.type === 'explain'} rows={2} value={form.answer} onChange={e => updateForm('answer', e.target.value)} /></label>
          <label>解説<textarea rows={3} value={form.explanation} onChange={e => updateForm('explanation', e.target.value)} /></label>
          <label>採点キーワード（1行に1つ）<textarea rows={2} value={form.requiredKeywordsText} onChange={e => updateForm('requiredKeywordsText', e.target.value)} /></label>
          <label>画像URL（任意）<input type="url" value={form.imageUrl} onChange={e => updateForm('imageUrl', e.target.value)} placeholder="https://" /></label>
          <div className="v3-form-actions">
            {editing && <button type="button" className="v3-secondary-button" onClick={resetForm}>編集をキャンセル</button>}
            <button type="submit" className="v3-primary-button" disabled={saving}>{saving ? '保存中…' : editing ? '変更を保存' : '問題を登録'}</button>
          </div>
        </form>
      )}

      {mode === 'bulk' && (
        <form className="v3-question-form v3-surface-card" onSubmit={importBulk}>
          <p className="v3-library-help">JSON配列で最大300問を一括登録できます。問題データは既存のV3形式に合わせて検証します。</p>
          <label>問題データ（JSON）<textarea className="v3-json-editor" rows={16} spellCheck="false" value={bulkText} onChange={e => setBulkText(e.target.value)} /></label>
          <button type="submit" className="v3-primary-button" disabled={saving}>{saving ? '登録中…' : 'JSONを検証して登録'}</button>
        </form>
      )}

      {mode === 'list' && <>
        <div className="v3-library-toolbar v3-surface-card">
          <input aria-label="問題を検索" value={search} onChange={e => setSearch(e.target.value)} placeholder="問題文・解答・単元を検索" />
          <div className="v3-form-grid">
            <label>教科<select value={category} onChange={e => setCategory(e.target.value)}><option>すべて</option>{SUBJECTS.map(item => <option key={item}>{item}</option>)}</select></label>
            <label>難易度<select value={difficulty} onChange={e => setDifficulty(e.target.value)}><option value="all">すべて</option>{DIFFICULTIES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          </div>
          <label>形式<select value={type} onChange={e => setType(e.target.value)}><option value="all">すべて</option>{QUESTION_TYPES.map(item => <option key={item} value={item}>{TYPE_LABELS[item]}</option>)}</select></label>
          <div className="v3-library-toolbar-footer"><span>{filtered.length} / {questions.length}問</span><button type="button" className="v3-secondary-button" onClick={() => onBack?.()}>ホームへ</button></div>
        </div>
        {loading ? <p className="v3-library-state">問題を読み込んでいます…</p> : filtered.length === 0 ? <div className="v3-library-empty"><h2>問題がありません</h2><p>検索条件を変更するか、問題を登録してください。</p><button className="v3-primary-button" onClick={() => onNavigate?.('register')}>ホームから問題を登録</button></div> : (
          <div className="v3-question-list">{filtered.map(item => (
            <article className="v3-question-card v3-surface-card" key={item.cloudId || item.id}>
              <div className="v3-question-meta"><span>{item.category}</span>{item.chapter && <span>{item.chapter}</span>}<span>{TYPE_LABELS[item.type] || item.type}</span><span>{DIFFICULTIES.find(d => d.value === item.difficulty)?.label || '標準'}</span></div>
              <h2>{item.question}</h2>
              <details><summary>解答・解説を見る</summary><p><strong>解答：</strong>{item.answer}</p>{item.explanation && <p>{item.explanation}</p>}</details>
              <div className="v3-question-actions"><button type="button" onClick={() => { setEditing(item); setForm(questionToForm(item)); onNavigate?.('register') }}>編集</button><button type="button" className="is-danger" onClick={() => deleteOne(item)} disabled={saving}>削除</button></div>
            </article>
          ))}</div>
        )}
      </>}

      {error && <p className="v3-library-message is-error" role="alert">{error}</p>}
      {notice && <p className="v3-library-message" role="status">{notice}</p>}
    </section>
  )
}
