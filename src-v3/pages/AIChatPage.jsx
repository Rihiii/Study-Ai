import { useEffect, useRef, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { loadChatSessions, requestStudyAIChat, saveChatMessage } from '../data/chatRepository.js'

function makeSessionId() {
  return globalThis.crypto?.randomUUID?.() || `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function formatTime(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('ja-JP', { hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

export default function AIChatPage({ userId, onBack }) {
  const [sessions, setSessions] = useState([])
  const [activeId, setActiveId] = useState(() => makeSessionId())
  const activeIdRef = useRef(activeId)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [error, setError] = useState('')
  const [provider, setProvider] = useState('')
  const scrollRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    let alive = true
    loadChatSessions(userId).then((items) => {
      if (!alive) return
      setSessions(items)
    }).catch((reason) => {
      if (alive) setError(reason?.message || 'チャット履歴を読み込めませんでした。')
    })
    return () => { alive = false }
  }, [userId])

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages, loading])

  const startNewChat = () => {
    const nextId = makeSessionId()
    activeIdRef.current = nextId
    setActiveId(nextId)
    setMessages([])
    setDraft('')
    setProvider('')
    setError('')
    setHistoryOpen(false)
    inputRef.current?.focus()
  }

  const openSession = (session) => {
    activeIdRef.current = session.id
    setActiveId(session.id)
    setMessages(session.messages || [])
    setProvider('')
    setError('')
    setHistoryOpen(false)
  }

  const sendMessage = async (event) => {
    event?.preventDefault?.()
    const text = draft.trim()
    if (!text || loading) return
    const sessionId = activeId
    const userMessage = { id: `local-${Date.now()}`, role: 'user', text, createdAt: new Date().toISOString() }
    const previous = messages.map(({ role, text: content }) => ({ role, text: content }))
    setMessages((current) => [...current, userMessage])
    setDraft('')
    setError('')
    setLoading(true)
    try {
      const result = await requestStudyAIChat({ message: text, conversation: previous })
      const assistantMessage = {
        id: `answer-${Date.now()}`,
        role: 'assistant',
        text: result.answer,
        createdAt: new Date().toISOString(),
      }
      if (activeIdRef.current === sessionId) {
        setMessages((current) => [...current, assistantMessage])
        setProvider(result.provider)
      }
      try {
        await saveChatMessage({ userId, role: 'user', content: text, sessionId })
        await saveChatMessage({ userId, role: 'assistant', content: result.answer, sessionId })
        setSessions(await loadChatSessions(userId))
      } catch (saveError) {
        setError('回答は届きましたが、履歴の保存に失敗しました。次回はこの会話が表示されない場合があります。')
      }
    } catch (reason) {
      if (activeIdRef.current === sessionId) {
        setError(reason?.message || 'AIに接続できませんでした。時間をおいて再度お試しください。')
        setMessages((current) => current.filter((item) => item.id !== userMessage.id))
        setDraft(text)
      }
    } finally {
      setLoading(false)
    }
  }

  const hasMessages = messages.length > 0

  return (
    <section className="v3-chat-page" aria-label="AIチャット">
      <header className="v3-chat-header">
        <button type="button" className="v3-chat-back" onClick={onBack} aria-label="ホームへ戻る"><Icon name="arrow" size={19} /></button>
        <div className="v3-chat-heading">
          <span className="v3-chat-orb" aria-hidden="true"><Icon name="sparkles" size={17} /></span>
          <div><h1>StudyAI</h1><p><span className="v3-chat-online-dot" /> 学習アシスタント</p></div>
        </div>
        <div className="v3-chat-actions">
          <button type="button" onClick={() => setHistoryOpen((value) => !value)} aria-label="チャット履歴"><Icon name="clock" size={19} /></button>
          <button type="button" onClick={startNewChat} aria-label="新しいチャット"><Icon name="plus" size={20} /></button>
        </div>
      </header>

      {historyOpen && <aside className="v3-chat-history" aria-label="チャット履歴">
        <div className="v3-chat-history-title"><strong>チャット履歴</strong><button type="button" onClick={() => setHistoryOpen(false)} aria-label="閉じる"><Icon name="close" size={18} /></button></div>
        {sessions.length === 0 ? <p className="v3-chat-history-empty">保存された履歴はありません。</p> : sessions.map((session) => (
          <button type="button" className={'v3-chat-history-item' + (activeId === session.id ? ' is-active' : '')} key={session.id} onClick={() => openSession(session)}>
            <span>{session.title}</span><small>{formatTime(session.updatedAt)}</small>
          </button>
        ))}
      </aside>}

      <div className="v3-chat-content" ref={scrollRef}>
        {!hasMessages ? <div className="v3-chat-welcome">
          <span className="v3-chat-welcome-mark"><Icon name="sparkles" size={27} /></span>
          <h2>何を一緒に学習しますか？</h2>
          <p>わからないところを、基礎から順番に解説します。</p>
          <div className="v3-chat-suggestions">
            {['二次関数を基礎から教えて', '免疫の仕組みを整理して', '英語の現在完了を例文で説明して'].map((item) => <button type="button" key={item} onClick={() => setDraft(item)}>{item}<Icon name="arrow-up-right" size={15} /></button>)}
          </div>
        </div> : messages.map((message) => (
          <article className={'v3-chat-message is-' + message.role} key={message.id}>
            {message.role === 'assistant' && <span className="v3-chat-message-avatar"><Icon name="sparkles" size={14} /></span>}
            <div className="v3-chat-bubble"><p>{message.text}</p><time>{formatTime(message.createdAt)}</time></div>
          </article>
        ))}
        {loading && <div className="v3-chat-thinking"><span /><span /><span /> <small>考えています</small></div>}
      </div>

      {error && <p className="v3-chat-error" role="status">{error}</p>}
      <form className="v3-chat-composer" onSubmit={sendMessage}>
        <textarea ref={inputRef} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="StudyAIに質問する…" rows={1} maxLength={5000} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(event) } }} />
        <button type="submit" disabled={!draft.trim() || loading} aria-label="送信"><Icon name="arrow-up" size={19} /></button>
      </form>
      <p className="v3-chat-footnote">{provider ? `回答：${provider} · ` : ''}AIの回答は必ず教科書などでも確認してください。</p>
    </section>
  )
}
