import { normalizeQuestionRow, serializeQuestion } from '../domain/question.js'
import { fetchAllPages } from './pagination.js'
import { supabase as defaultClient } from './supabaseClient.js'

function requireClient(client) {
  if (!client) throw new Error('Supabaseの接続設定がありません。')
  return client
}

export function createQuestionRepository(client = defaultClient) {
  return {
    async listForUser(userId) {
      if (!userId) throw new Error('ユーザーIDが必要です。')
      const db = requireClient(client)
      const rows = await fetchAllPages((from, to) => db
        .from('questions')
        .select('id, question_data, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to))
      return rows.map(normalizeQuestionRow)
    },

    async createForUser(userId, question) {
      if (!userId) throw new Error('ユーザーIDが必要です。')
      const db = requireClient(client)
      const { data, error } = await db
        .from('questions')
        .insert({
          user_id: userId,
          question_data: serializeQuestion(question),
        })
        .select('id, question_data')
        .single()

      if (error) throw error
      return normalizeQuestionRow(data)
    },

    async updateForUser(userId, cloudId, question) {
      if (!userId || !cloudId) throw new Error('ユーザーIDと問題IDが必要です。')
      const db = requireClient(client)
      const { data, error } = await db
        .from('questions')
        .update({ question_data: serializeQuestion(question) })
        .eq('id', cloudId)
        .eq('user_id', userId)
        .select('id, question_data')
        .single()

      if (error) throw error
      return normalizeQuestionRow(data)
    },

    async deleteForUser(userId, cloudId) {
      if (!userId || !cloudId) throw new Error('ユーザーIDと問題IDが必要です。')
      const db = requireClient(client)
      const { error } = await db
        .from('questions')
        .delete()
        .eq('id', cloudId)
        .eq('user_id', userId)

      if (error) throw error
      return true
    },
  }
}

export const questionRepository = createQuestionRepository()
