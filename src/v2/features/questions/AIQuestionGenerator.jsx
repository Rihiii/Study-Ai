import { useMemo, useRef, useState } from 'react'
import { aiGateway } from '../../ai/aiGatewayClient.js'
import './AIQuestionGenerator.css'

const categories = ['現代の国語','言語文化','英コミュ','論評','数1','数A','生物','物理','地理','歴史','情報']
const MAX_FILES = 3
const MAX_PDF_BYTES = 5 * 1024 * 1024
const MAX_IMAGE_BYTES = 12 * 1024 * 1024
const MAX_TEXT_CHARS = 12000

function readFileAsBase64(file, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    let settled = false
    const finish = (callback, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      callback(value)
    }
    const timer = setTimeout(() => {
      try { reader.abort() } catch (abortError) { if (abortError?.name !== 'InvalidStateError') console.warn('FileReader abort failed:', abortError) }
      finish(reject, new Error('ファイルの読み込みに時間がかかりすぎています。iPhoneの「ファイル」アプリでPDFを端末内にダウンロードしてから、もう一度選択してください。'))
    }, timeoutMs)
    reader.onload = () => {
      const value = String(reader.result || '')
      const comma = value.indexOf(',')
      if (comma < 0) return finish(reject, new Error('ファイルを読み込めませんでした。'))
      finish(resolve, value.slice(comma + 1))
    }
    reader.onerror = () => finish(reject, new Error('ファイルの読み込み中にエラーが発生しました。もう一度選択してください。'))
    reader.onabort = () => finish(reject, new Error('ファイルの読み込みが中断されました。もう一度選択してください。'))
    try {
      reader.readAsDataURL(file)
    } catch {
      finish(reject, new Error('このファイルを読み込めませんでした。端末に保存してから、もう一度選択してください。'))
    }
  })
}

async function prepareImage(file) {
  if (file.size > MAX_IMAGE_BYTES) throw new Error('写真は12MB以下のものを選択してください。')
  if (typeof createImageBitmap !== 'function') throw new Error('この端末では画像を処理できません。')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) {
    bitmap.close?.()
    throw new Error('写真を圧縮できませんでした。')
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  const dataUrl = canvas.toDataURL('image/jpeg', 0.55)
  const data = dataUrl.slice(dataUrl.indexOf(',') + 1)
  if (!data || data.length > 850000) throw new Error('写真を十分に圧縮できませんでした。別の写真を選んでください。')
  return { name: file.name || 'photo.jpg', mimeType: 'image/jpeg', data, kind: 'image' }
}

function hasPdfSignatureFromBase64(data) {
  try {
    // PDFヘッダーは通常ファイル先頭にある。先頭約1KBだけをデコードして確認する。
    return atob(String(data || '').slice(0, 1400)).includes('%PDF-')
  } catch {
    return false
  }
}

function readPdfHeader(file, timeoutMs = 10000) {
  return new Promise((resolve) => {
    const reader = new FileReader()
    let settled = false
    const finish = (value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(value)
    }
    const timer = setTimeout(() => {
      try { reader.abort() } catch (abortError) { if (abortError?.name !== 'InvalidStateError') console.warn('FileReader abort failed:', abortError) }
      finish(false)
    }, timeoutMs)
    reader.onload = () => {
      try {
        const bytes = new Uint8Array(reader.result || new ArrayBuffer(0))
        const header = new TextDecoder().decode(bytes)
        finish(header.includes('%PDF-'))
      } catch {
        finish(false)
      }
    }
    reader.onerror = () => finish(false)
    reader.onabort = () => finish(false)
    try {
      reader.readAsArrayBuffer(file.slice(0, 1024))
    } catch {
      finish(false)
    }
  })
}

async function prepareFile(file) {
  const name = String(file?.name || 'file').slice(0, 120)
  const lowerName = name.toLowerCase()
  const mimeType = String(file?.type || '').toLowerCase()
  if (!file || !Number.isFinite(file.size) || file.size <= 0) {
    throw new Error(name + ' は空のファイルか、読み取りできないファイルです。')
  }
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(lowerName)) return prepareImage(file)

  const looksLikePdf = mimeType === 'application/pdf' || lowerName.endsWith('.pdf')
  if (looksLikePdf) {
    if (file.size > MAX_PDF_BYTES) throw new Error('PDFは1ファイル5MB以下にしてください。')
    // PDF候補は一度だけ読み込み、そのデータからPDFヘッダーを検証する。
    const data = await readFileAsBase64(file)
    if (!hasPdfSignatureFromBase64(data)) {
      throw new Error('PDFとして選択されましたが、ファイルの内容をPDFとして確認できませんでした。ファイルが破損していないか確認してください。')
    }
    return { name, mimeType: 'application/pdf', data, kind: 'pdf' }
  }
  // iPhoneなどで拡張子・MIME情報が欠ける場合は、FileReaderで先頭部分を確認する。
  if (await readPdfHeader(file)) {
    if (file.size > MAX_PDF_BYTES) throw new Error('PDFは1ファイル5MB以下にしてください。')
    return { name, mimeType: 'application/pdf', data: await readFileAsBase64(file), kind: 'pdf' }
  }
  if (mimeType.startsWith('text/') || /\.(txt|md|csv)$/i.test(lowerName)) {
    const text = (await file.text()).slice(0, MAX_TEXT_CHARS)
    if (!text.trim()) throw new Error(name + ' から文字を読み取れませんでした。')
    return { name, text, kind: 'text' }
  }
  throw new Error('このファイル形式を判定できませんでした。PDFの場合は、ファイル名に.pdfがなくても内容から判定します。対応形式は写真、PDF、TXT、MD、CSVです。')
}

function mapDifficulty(value) {
  if (value === 'basic') return 'easy'
  if (value === 'advanced') return 'hard'
  return 'normal'
}

function normalizeGeneratedQuestion(item, category, chapter, index) {
  const requiredKeywords = Array.isArray(item.required_keywords)
    ? item.required_keywords.filter((value) => typeof value === 'string').map((value) => value.trim()).filter(Boolean).slice(0, 12)
    : []
  const keywordAliases = item.keyword_aliases && typeof item.keyword_aliases === 'object' && !Array.isArray(item.keyword_aliases)
    ? Object.fromEntries(Object.entries(item.keyword_aliases).slice(0, 12).map(([key, values]) => [
        String(key).slice(0, 60),
        Array.isArray(values) ? values.filter((value) => typeof value === 'string').map((value) => value.trim()).filter(Boolean).slice(0, 5) : [],
      ]))
    : {}
  return {
    id: Date.now() + index + Math.random(),
    question: String(item.question || '').trim(),
    category,
    chapter,
    type: 'explain',
    difficulty: mapDifficulty(item.difficulty),
    answer: String(item.answer || '').trim(),
    options: [],
    correctAnswers: [],
    requiredKeywords,
    keywordAliases,
    explanation: String(item.explanation || '').trim(),
    generatedBy: 'gemini',
  }
}

function AIQuestionGenerator({ onBack, onSave, onAdded }) {
  const [category, setCategory] = useState('')
  const [chapter, setChapter] = useState('')
  const [count, setCount] = useState(3)
  const [files, setFiles] = useState([])
  const [generatedQuestions, setGeneratedQuestions] = useState([])
  const [selectedIndexes, setSelectedIndexes] = useState([])
  const [isReadingFiles, setIsReadingFiles] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const fileInputRef = useRef(null)

  const sourceText = useMemo(() => files
    .filter((file) => file.kind === 'text')
    .map((file) => '【' + file.name + '】\n' + file.text)
    .join('\n\n')
    .slice(0, MAX_TEXT_CHARS), [files])
  const binaryFiles = useMemo(() => files.filter((file) => file.data), [files])
  const selectedCount = selectedIndexes.length

  const handleFiles = async (event) => {
    const selected = Array.from(event.target.files || [])
    event.target.value = ''
    if (!selected.length) return
    setError('')
    setNotice('')
    if (files.length + selected.length > MAX_FILES) {
      setError('一度に添付できるファイルは合計3個までです。')
      return
    }
    setIsReadingFiles(true)
    try {
      const prepared = []
      for (const file of selected) prepared.push(await prepareFile(file))
      setFiles((current) => [...current, ...prepared].slice(0, MAX_FILES))
    } catch (fileError) {
      setError(fileError?.message || 'ファイルを読み込めませんでした。')
    } finally {
      setIsReadingFiles(false)
    }
  }

  const removeFile = (index) => setFiles((current) => current.filter((_, currentIndex) => currentIndex !== index))

  const generateQuestions = async () => {
    if (!category) return setError('教科を選択してください。')
    if (!chapter.trim() && files.length === 0) return setError('単元名を入力するか、写真・ファイルを添付してください。')
    const totalEncodedSize = binaryFiles.reduce((total, file) => total + String(file.data || '').length, 0)
    if (totalEncodedSize > 7500000) return setError('添付ファイルの合計サイズが大きすぎます。PDFの数やサイズを減らしてください。')
    if (sourceText.length > 0 && /[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/.test(sourceText)) {
      return setError('資料にメールアドレスが含まれているようです。個人情報を除いてから添付してください。')
    }
    setIsGenerating(true)
    setError('')
    setNotice('')
    setGeneratedQuestions([])
    setSelectedIndexes([])
    try {
      const requestFiles = binaryFiles.map(({ name, mimeType, data }) => ({ name, mimeType, data }))
      const { data, error: invokeError } = await aiGateway.invoke('studyai-gemini-assistant', {
        body: {
          mode: 'generate_questions',
          subject: category,
          topic: chapter.trim(),
          count,
          sourceText,
          files: requestFiles,
        },
      })
      if (invokeError) throw invokeError
      if (!data?.success || !Array.isArray(data.questions)) throw new Error(data?.error || '問題を生成できませんでした。')
      const normalized = data.questions
        .map((item, index) => normalizeGeneratedQuestion(item, category, data.topic || chapter.trim(), index))
        .filter((item) => item.question && item.answer && item.requiredKeywords.length > 0)
      if (!normalized.length) throw new Error('有効な問題が生成されませんでした。資料や単元を変えてもう一度お試しください。')
      setGeneratedQuestions(normalized)
      setSelectedIndexes(normalized.map((_, index) => index))
      setNotice(normalized.length + '問を作成しました。追加したい問題を選んでください。')
    } catch (generationError) {
      console.error('Gemini問題生成エラー:', generationError)
      setError(generationError?.message || '問題の生成に失敗しました。')
    } finally {
      setIsGenerating(false)
    }
  }

  const toggleQuestion = (index) => setSelectedIndexes((current) =>
    current.includes(index) ? current.filter((value) => value !== index) : [...current, index]
  )

  const addSelectedQuestions = async () => {
    const selected = generatedQuestions.filter((_, index) => selectedIndexes.includes(index))
    if (!selected.length || isSaving) return
    setIsSaving(true)
    setError('')
    try {
      const saved = await onSave(selected)
      if (!Array.isArray(saved) || saved.length !== selected.length) {
        throw new Error('保存された問題数を確認できませんでした。問題一覧を再読み込みしてください。')
      }
      setNotice(saved.length + '問を問題一覧に追加しました！')
      onAdded?.()
    } catch (saveError) {
      console.error('AI生成問題の保存エラー:', saveError)
      setError('問題を追加できませんでした: ' + (saveError?.message || '原因不明のエラー'))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <main className="ai-question-page">
      <header className="ai-question-header">
        <button type="button" onClick={onBack} aria-label="戻る">←</button>
        <div><span className="ai-question-eyebrow">STUDYAI QUESTION BUILDER</span><h2>StudyAIで問題を作成</h2></div>
      </header>

      <section className="ai-question-intro">
        <div className="ai-question-intro-icon">✦</div>
        <div><h3>資料から、自分専用の問題集を作ろう</h3><p>写真やPDF、テキスト資料を読み取って、暗記・記述で解ける問題をStudyAIが作成します。</p></div>
      </section>

      <section className="ai-question-panel">
        <div className="ai-question-field">
          <label htmlFor="ai-question-category">教科</label>
          <select id="ai-question-category" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">教科を選択</option>
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        <div className="ai-question-field">
          <label htmlFor="ai-question-chapter">章・単元</label>
          <input id="ai-question-chapter" value={chapter} onChange={(event) => setChapter(event.target.value)} placeholder="例：免疫、腎臓のろ過、情報のデジタル化" maxLength={80} />
        </div>
        <div className="ai-question-field">
          <label htmlFor="ai-question-count">作成する問題数</label>
          <select id="ai-question-count" value={count} onChange={(event) => setCount(Number(event.target.value))}>
            <option value={3}>3問（おすすめ）</option><option value={4}>4問</option><option value={5}>5問</option>
          </select>
        </div>

        <div className="ai-question-upload">
          <div className="ai-question-upload-heading"><div><strong>写真・ファイルを添付</strong><p>写真 / PDF / TXT / MD / CSV に対応</p></div><span>{files.length}/{MAX_FILES}</span></div>
          <input ref={fileInputRef} className="ai-question-hidden-input" type="file" multiple accept="image/*,.pdf,.txt,.md,.csv,text/plain,text/markdown,text/csv,application/pdf" onChange={handleFiles} disabled={isReadingFiles || isGenerating || files.length >= MAX_FILES} />
          <button type="button" className="ai-question-file-button" onClick={() => fileInputRef.current?.click()} disabled={isReadingFiles || isGenerating || files.length >= MAX_FILES}>
            {isReadingFiles ? '読み込み中…' : '＋ 写真・ファイルを選択'}
          </button>
          {files.length > 0 && <div className="ai-question-file-list">
            {files.map((file, index) => <div className="ai-question-file" key={file.name + index}>
              <span>{file.kind === 'image' ? '🖼️' : file.kind === 'pdf' ? '📄' : '📝'}</span>
              <div><strong>{file.name}</strong><small>{file.kind === 'text' ? 'テキスト資料' : file.kind === 'pdf' ? 'PDF資料' : '画像資料'}</small></div>
              <button type="button" onClick={() => removeFile(index)} aria-label={file.name + 'を削除'}>×</button>
            </div>)}
          </div>}
          <p className="ai-question-help">最大3ファイル。写真は自動圧縮、PDFは1ファイル5MBまで。個人情報が含まれる資料は添付しないでください。</p>
        </div>

        <button type="button" className="ai-question-generate-button" onClick={generateQuestions} disabled={isGenerating || isReadingFiles || !category}>
          {isGenerating ? '✦ StudyAIが資料を分析・問題を作成中…' : '✦ StudyAIに問題を作ってもらう'}
        </button>
      </section>

      {error && <div className="ai-question-error" role="alert">{error}</div>}
      {notice && <div className="ai-question-notice" role="status">{notice}</div>}

      {generatedQuestions.length > 0 && <section className="ai-question-results">
        <div className="ai-question-results-heading"><div><span>GENERATED QUESTIONS</span><h3>生成された問題</h3></div><strong>{selectedCount}/{generatedQuestions.length}問を選択中</strong></div>
        {generatedQuestions.map((item, index) => <article className={'ai-question-card ' + (selectedIndexes.includes(index) ? 'is-selected' : '')} key={item.id}>
          <label className="ai-question-select"><input type="checkbox" checked={selectedIndexes.includes(index)} onChange={() => toggleQuestion(index)} /><span>この問題を追加する</span></label>
          <div className="ai-question-card-meta"><span>問題 {index + 1}</span><span>{item.difficulty === 'easy' ? '簡単' : item.difficulty === 'hard' ? '難しい' : '標準'}</span><span>説明せよ</span></div>
          <h4>{item.question}</h4>
          <div className="ai-question-answer"><strong>模範解答</strong><p>{item.answer}</p></div>
          <div className="ai-question-explanation"><strong>解説</strong><p>{item.explanation || '解説はありません。'}</p></div>
          <div className="ai-question-keywords">必須キーワード：{item.requiredKeywords.join(' / ')}</div>
        </article>)}
        <button type="button" className="ai-question-add-button" onClick={addSelectedQuestions} disabled={selectedCount === 0 || isSaving}>
          {isSaving ? '☁️ 問題一覧に保存中…' : '✓ 選択した' + selectedCount + '問を問題一覧に追加'}
        </button>
        <p className="ai-question-help ai-question-bottom-note">追加するとSupabaseに保存され、問題一覧と暗記モードの両方に反映されます。</p>
      </section>}
    </main>
  )
}

export default AIQuestionGenerator
