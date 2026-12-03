import { useEffect, useMemo, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { questionRepository } from '../data/questionRepository.js'
import { TEMPLATE_QUESTIONS, TEMPLATE_CATEGORIES } from '../data/templateCatalog.js'

const PAGE_SIZE = 40
const makeId = () => globalThis.crypto?.randomUUID?.() || `template-${Date.now()}-${Math.random().toString(36).slice(2)}`

export default function TemplateLibraryPage({ userId, onBack }) {
  const [category, setCategory] = useState('すべて')
  const [chapter, setChapter] = useState('すべて')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState([])
  const [addedIds, setAddedIds] = useState(() => new Set())
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    questionRepository.listForUser(userId)
      .then((questions) => {
        if (active) setAddedIds(new Set(questions.map((item) => item.templateId).filter(Boolean).map(String)))
      })
      .catch((reason) => {
        if (active) setError(reason?.message || '追加済みの問題を確認できませんでした。')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [userId])

  const chapters = useMemo(() => [...new Set(TEMPLATE_QUESTIONS
    .filter((item) => category === 'すべて' || item.category === category)
    .map((item) => item.chapter))].sort(), [category])

  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('ja-JP')
    return TEMPLATE_QUESTIONS.filter((item) => {
      if (category !== 'すべて' && item.category !== category) return false
      if (chapter !== 'すべて' && item.chapter !== chapter) return false
      if (!needle) return true
      return [item.question, item.answer, item.explanation, item.chapter, item.category]
        .join(' ').toLocaleLowerCase('ja-JP').includes(needle)
    })
  }, [category, chapter, query])

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const pageItems = visible.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const selectedCount = selected.length

  useEffect(() => { setPage(0) }, [category, chapter, query])

  const toggleSelected = (id) => {
    if (addedIds.has(id)) return
    setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id])
  }

  const selectVisible = () => {
    const ids = pageItems.filter((item) => !addedIds.has(item.id)).map((item) => item.id)
    setSelected((current) => [...new Set([...current, ...ids])])
  }

  const addSelected = async () => {
    if (!selected.length || saving) return
    setSaving(true)
    setError('')
    setNotice('')
    const selectedSet = new Set(selected)
    const targets = TEMPLATE_QUESTIONS.filter((item) => selectedSet.has(item.id) && !addedIds.has(item.id))
    try {
      for (let offset = 0; offset < targets.length; offset += 300) {
        const batch = targets.slice(offset, offset + 300)
        const payload = batch.map((item) => ({
          ...item,
          id: makeId(),
          templateId: item.id,
          sourceTemplateId: item.sourceId,
        }))
        await questionRepository.createManyForUser(userId, payload)
        setAddedIds((current) => new Set([...current, ...batch.map((item) => item.id)]))
      }
      setSelected([])
      setNotice(`${targets.length}問を問題集に追加しました。`)
    } catch (reason) {
      setError(reason?.message || 'テンプレ問題を追加できませんでした。保存済みの分は追加済みとして表示しています。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="v3-template-page">
      <header className="v3-subpage-header">
        <button type="button" className="v3-back-button" onClick={onBack} aria-label="ホームへ戻る"><Icon name="arrow" size={19} /></button>
        <div><span className="v3-section-kicker">CURATED QUESTION LIBRARY</span><h1>テンプレ問題</h1></div>
      </header>

      <div className="v3-template-summary">
        <div><strong>{TEMPLATE_QUESTIONS.length.toLocaleString('ja-JP')}問</strong><span>収録問題</span></div>
        <div><strong>{addedIds.size.toLocaleString('ja-JP')}問</strong><span>追加済み</span></div>
        <div><strong>{selectedCount.toLocaleString('ja-JP')}問</strong><span>選択中</span></div>
      </div>

      <label className="v3-template-search">問題を検索
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="問題文・答え・単元で検索" />
      </label>
      <div className="v3-template-filters">
        <label>教科
          <select value={category} onChange={(event) => { setCategory(event.target.value); setChapter('すべて') }}>
            <option value="すべて">すべて</option>
            {TEMPLATE_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>単元
          <select value={chapter} onChange={(event) => setChapter(event.target.value)}>
            <option value="すべて">すべて</option>
            {chapters.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
      </div>

      <div className="v3-template-toolbar">
        <span>{visible.length.toLocaleString('ja-JP')}問を表示</span>
        <button type="button" onClick={selectVisible}>このページを選択</button>
      </div>

      {loading ? <p className="v3-template-state">追加済みの問題を確認しています…</p> : pageItems.length ? (
        <div className="v3-template-list">
          {pageItems.map((item) => {
            const added = addedIds.has(item.id)
            return (
              <article className="v3-template-card" key={item.id}>
                <label className="v3-template-check">
                  <input type="checkbox" checked={added || selected.includes(item.id)} disabled={added} onChange={() => toggleSelected(item.id)} />
                  <span>{added ? '追加済み' : '選択'}</span>
                </label>
                <div className="v3-template-meta"><span>{item.category}</span><span>{item.chapter}</span><span>{item.difficulty === 'easy' ? '基礎' : item.difficulty === 'hard' ? '発展' : '標準'}</span></div>
                <h2>{item.question}</h2>
                {item.options.length > 0 && <ul className="v3-template-options">{item.options.map((option, index) => <li key={index}>{option}</li>)}</ul>}
                <details><summary>答えと解説を見る</summary><strong>{item.answer}</strong><p>{item.explanation}</p></details>
              </article>
            )
          })}
        </div>
      ) : <p className="v3-template-state">条件に合う問題がありません。</p>}

      <div className="v3-template-pagination">
        <button type="button" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={page === 0}>前へ</button>
        <span>{page + 1} / {pageCount}</span>
        <button type="button" onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))} disabled={page + 1 >= pageCount}>次へ</button>
      </div>

      {error && <p className="v3-template-error" role="alert">{error}</p>}
      {notice && <p className="v3-template-notice" role="status">{notice}</p>}
      <div className="v3-template-addbar">
        <span>{selectedCount}問を選択中</span>
        <button type="button" onClick={addSelected} disabled={!selectedCount || saving || loading}>{saving ? '追加しています…' : '選択した問題を追加'}</button>
      </div>
    </section>
  )
}
