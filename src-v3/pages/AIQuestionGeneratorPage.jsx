import { useRef, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { questionRepository } from '../data/questionRepository.js'
import { generateQuestionDrafts } from '../data/aiRepository.js'

const SUBJECTS = ['現代の国語', '言語文化', '英コミュ', '論評', '数1', '数A', '生物', '物理', '地理', '歴史', '情報']
const TEXT_EXTENSIONS = new Set(['txt', 'md', 'csv'])
const BINARY_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])

function extensionOf(name) {
  return String(name || '').split('.').pop()?.toLowerCase() || ''
}

function readAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error(file.name + ' を読み込めませんでした。'))
    reader.onload = () => {
      const value = String(reader.result || '')
      const comma = value.indexOf(',')
      if (comma < 0) reject(new Error(file.name + ' のデータ形式を確認できません。'))
      else resolve(value.slice(comma + 1))
    }
    reader.readAsDataURL(file)
  })
}

export default function AIQuestionGeneratorPage({ userId, onBack }) {
  const fileInputRef = useRef(null)
  const [subject, setSubject] = useState('生物')
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState('3')
  const [sourceText, setSourceText] = useState('')
  const [files, setFiles] = useState([])
  const [drafts, setDrafts] = useState([])
  const [selected, setSelected] = useState([])
  const [provider, setProvider] = useState('')
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function handleFiles(event) {
    const next = Array.from(event.target.files || [])
    event.target.value = ''
    if (next.length > 3) {
      setError('添付できるファイルは最大3つです。')
      return
    }
    const invalid = next.find((file) => !TEXT_EXTENSIONS.has(extensionOf(file.name)) && !BINARY_TYPES.has(file.type))
    if (invalid) {
      setError(invalid.name + ' は対応していない形式です。画像・PDF・TXT・MD・CSVを選択してください。')
      return
    }
    setFiles(next)
    setError('')
    setNotice('')
  }

  async function prepareSources() {
    const textParts = sourceText.trim() ? [sourceText.trim()] : []
    const binaryFiles = []
    for (const file of files) {
      if (TEXT_EXTENSIONS.has(extensionOf(file.name))) {
        if (file.size > 100 * 1024) throw new Error(file.name + ' は100KB以下にしてください。')
        textParts.push('\n【' + file.name + '】\n' + await file.text())
      } else {
        if (!BINARY_TYPES.has(file.type)) throw new Error(file.name + ' の形式を確認してください。')
        if (file.size > (file.type === 'application/pdf' ? 5 * 1024 * 1024 : 600 * 1024)) {
          throw new Error(file.type === 'application/pdf' ? file.name + ' は5MB以下にしてください。' : file.name + ' は600KB以下にしてください。')
        }
        binaryFiles.push({ name: file.name, mimeType: file.type, data: await readAsBase64(file) })
      }
    }
    const combinedText = textParts.join('\n')
    if (combinedText.length > 12000) throw new Error('資料テキストは合計12,000文字以内にしてください。')
    if (binaryFiles.reduce((sum, file) => sum + file.data.length, 0) > 7500000) {
      throw new Error('画像・PDFの合計サイズが大きすぎます。ファイルを減らしてください。')
    }
    return { sourceText: combinedText, files: binaryFiles }
  }

  async function handleGenerate(event) {
    event.preventDefault()
    if (generating || saving) return
    setGenerating(true)
    setError('')
    setNotice('')
    setDrafts([])
    setSelected([])
    try {
      const sources = await prepareSources()
      const result = await generateQuestionDrafts({
        subject,
        topic: topic.trim(),
        count: Number(count),
        sourceText: sources.sourceText,
        files: sources.files,
      })
      setDrafts(result.questions)
      setSelected(result.questions.map((_, index) => index))
      setProvider(result.generatedBy)
      if (result.topic && !topic.trim()) setTopic(result.topic)
      if (result.questions.length < Number(count)) {
        setNotice('資料から確実に作成できた ' + result.questions.length + ' 問を表示しています。')
      }
    } catch (err) {
      setError(err?.message || 'AI問題を生成できませんでした。')
    } finally {
      setGenerating(false)
    }
  }

  async function handleSave() {
    if (!selected.length || saving) return
    setSaving(true)
    setError('')
    setNotice('')
    const selectedDrafts = selected.map((index) => drafts[index]).filter(Boolean)
    const questions = selectedDrafts.map((item) => ({
      id: crypto.randomUUID(),
      category: subject,
      chapter: topic.trim() || '',
      type: 'written',
      difficulty: item.difficulty,
      question: item.question,
      answer: item.answer,
      correctAnswer: item.answer,
      explanation: item.explanation,
      requiredKeywords: item.requiredKeywords,
      keywordAliases: item.keywordAliases,
      source: 'StudyAI AI question generation',
    }))
    try {
      await questionRepository.createManyForUser(userId, questions)
      setNotice(selectedDrafts.length + '問を問題集に保存しました。')
      setDrafts([])
      setSelected([])
    } catch (err) {
      setError(err?.message || '生成した問題を保存できませんでした。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="v3-ai-generator-page">
      <header className="v3-subpage-header">
        <button type="button" className="v3-back-button" onClick={onBack} aria-label="ホームへ戻る"><Icon name="arrow" size={19} /></button>
        <div><span className="v3-section-kicker">AI QUESTION STUDIO</span><h1>AI問題生成</h1></div>
      </header>

      <div className="v3-ai-generator-intro">
        <span className="v3-ai-generator-mark"><Icon name="sparkles" size={22} /></span>
        <div><h2>資料から復習問題を作成</h2><p>教科・単元やノート、写真、PDFをもとに問題を生成します。生成結果を確認してから保存できます。</p></div>
      </div>

      <form className="v3-ai-generator-form" onSubmit={handleGenerate}>
        <label>教科
          <select value={subject} onChange={(event) => setSubject(event.target.value)}>
            {SUBJECTS.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>単元・テーマ（任意）
          <input value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={80} placeholder="例：免疫、二次関数、明治維新" />
        </label>
        <label>生成する問題数
          <select value={count} onChange={(event) => setCount(event.target.value)}>
            <option value="3">3問</option><option value="4">4問</option><option value="5">5問</option>
          </select>
        </label>
        <label>資料のテキスト（任意）
          <textarea value={sourceText} onChange={(event) => setSourceText(event.target.value)} rows={5} maxLength={12000} placeholder="教科書・ノートの要点を貼り付けてください。資料がなくても教科と単元から生成できます。" />
          <small>{sourceText.length.toLocaleString()} / 12,000文字</small>
        </label>
        <div className="v3-ai-file-field">
          <span>写真・PDF・テキストファイル（最大3つ）</span>
          <button type="button" className="v3-ai-file-button" onClick={() => fileInputRef.current?.click()}><Icon name="plus" size={16} /> ファイルを選択</button>
          <input ref={fileInputRef} type="file" multiple hidden accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.md,.csv,image/jpeg,image/png,image/webp,application/pdf,text/plain,text/csv" onChange={handleFiles} />
          {files.length > 0 && <ul>{files.map((file) => <li key={file.name}>{file.name}<small>{Math.round(file.size / 1024)} KB</small></li>)}</ul>}
          <small>画像は600KB以下、PDFは5MB以下。TXT・MD・CSVも読み込めます。</small>
        </div>
        <button className="v3-ai-generate-button" disabled={generating || saving}>
          {generating ? <><span className="v3-ai-spinner" /> 資料を読み取り、問題を作成中…</> : <><Icon name="sparkles" size={17} /> AIで問題を生成する</>}
        </button>
      </form>

      {error && <p className="v3-ai-message is-error" role="alert">{error}</p>}
      {notice && <p className="v3-ai-message" role="status">{notice}</p>}

      {drafts.length > 0 && <section className="v3-ai-results">
        <div className="v3-ai-results-heading">
          <div><span className="v3-section-kicker">GENERATED QUESTIONS</span><h2>生成結果：{drafts.length}問</h2><small>生成AI：{provider || 'AI'}</small></div>
          <button type="button" onClick={() => setSelected(selected.length === drafts.length ? [] : drafts.map((_, index) => index))}>{selected.length === drafts.length ? '選択解除' : 'すべて選択'}</button>
        </div>
        {drafts.map((item, index) => <article className="v3-ai-question-card" key={index}>
          <label className="v3-ai-question-select"><input type="checkbox" checked={selected.includes(index)} onChange={() => setSelected((current) => current.includes(index) ? current.filter((value) => value !== index) : [...current, index])} /> 問題 {index + 1}</label>
          <h3>{item.question}</h3>
          <div><strong>模範解答</strong><p>{item.answer}</p></div>
          {item.explanation && <div><strong>解説</strong><p>{item.explanation}</p></div>}
          {item.requiredKeywords.length > 0 && <small>採点キーワード：{item.requiredKeywords.join('・')}</small>}
        </article>)}
        <div className="v3-ai-save-bar"><span>{selected.length}問を選択中</span><button type="button" disabled={!selected.length || saving} onClick={handleSave}>{saving ? '保存中…' : '選択した問題を保存'}</button></div>
      </section>}
    </section>
  )
}
