import { fetchAllPages } from './pagination.js'
import { supabase as defaultClient } from './supabaseClient.js'

function requireClient(client) {
  if (!client) throw new Error('Supabaseの接続設定がありません。')
  return client
}

export function createProgressRepository(client = defaultClient) {
  return {
    async listForUser(userId) {
      if (!userId) throw new Error('ユーザーIDが必要です。')
      const db = requireClient(client)
      return fetchAllPages((from, to) => db
        .from('question_progress')
        .select('*')
        .eq('user_id', userId)
        .order('question_id', { ascending: true })
        .range(from, to))
    },

    async saveManyForUser(userId, progressRows) {
      if (!userId) throw new Error('ユーザーIDが必要です。')
      if (!Array.isArray(progressRows) || progressRows.length === 0) return []
      const rows = progressRows.map((row) => ({ ...row, user_id: userId }))
      const { data, error } = await requireClient(client)
        .from('question_progress')
        .upsert(rows, { onConflict: 'user_id,question_id' })
        .select('*')
      if (error) throw error
      return data || []
    },

    async deleteForQuestion(userId, questionId) {
      if (!userId || !questionId) throw new Error('ユーザーIDと問題IDが必要です。')
      const { error } = await requireClient(client)
        .from('question_progress')
        .delete()
        .eq('user_id', userId)
        .eq('question_id', String(questionId))
      if (error) throw error
      return true
    },
  }
}

export const progressRepository = createProgressRepository()
