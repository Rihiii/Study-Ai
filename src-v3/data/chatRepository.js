import { supabase } from './supabaseClient.js'

function requireClient() {
  if (!supabase) throw new Error('Supabaseの接続設定がありません。')
  return supabase
}

export async function requestStudyAIChat({ message, conversation = [], studyContext = null }) {
  const safeMessage = String(message || '').trim().slice(0, 5000)
  if (!safeMessage) throw new Error('メッセージを入力してください。')
  const history = Array.isArray(conversation) ? conversation.slice(-9).map((item) => ({
    role: item.role === 'assistant' ? 'assistant' : 'user',
    text: String(item.text || '').slice(0, 5000),
  })) : []
  const { data, error } = await requireClient().functions.invoke('studyai-chat', {
    body: { message: safeMessage, conversation: history, studyContext },
  })
  if (error) throw new Error(data?.error || error.message || 'AIに接続できませんでした。')
  if (!data?.success || typeof data.answer !== 'string' || !data.answer.trim()) {
    throw new Error(data?.error || 'AIから回答を受け取れませんでした。')
  }
  return { answer: data.answer.trim(), provider: data.generatedBy || 'studyai' }
}

export async function loadChatSessions(userId, limit = 250) {
  if (!userId) throw new Error('ログインが必要です。')
  const { data, error } = await requireClient()
    .from('chat_messages')
    .select('id, role, content, created_at, metadata')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error

  const groups = new Map()
  for (const row of [...(data || [])].reverse()) {
    const sessionId = row.metadata?.session_id
      ? String(row.metadata.session_id)
      : `legacy-${String(row.created_at || '').slice(0, 10)}`
    if (!groups.has(sessionId)) groups.set(sessionId, [])
    groups.get(sessionId).push({
      id: row.id,
      role: row.role === 'assistant' ? 'assistant' : 'user',
      text: String(row.content || ''),
      createdAt: row.created_at,
    })
  }
  return [...groups.entries()].map(([id, messages]) => ({
    id,
    messages,
    updatedAt: messages[messages.length - 1]?.createdAt || '',
    title: messages.find((item) => item.role === 'user')?.text?.slice(0, 36) || '新しいチャット',
  })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function saveChatMessage({ userId, role, content, sessionId }) {
  if (!userId || !sessionId) throw new Error('チャットの保存情報が不足しています。')
  const { data, error } = await requireClient()
    .from('chat_messages')
    .insert({
      user_id: userId,
      role: role === 'assistant' ? 'assistant' : 'user',
      content: String(content || '').slice(0, 12000),
      metadata: { session_id: String(sessionId) },
    })
    .select('id, role, content, created_at, metadata')
    .single()
  if (error) throw error
  return data
}
