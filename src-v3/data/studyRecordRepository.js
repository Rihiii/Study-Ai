import { fetchAllPages } from './pagination.js'
import { supabase as defaultClient } from './supabaseClient.js'

function requireClient(client) {
  if (!client) throw new Error('Supabaseの接続設定がありません。')
  return client
}

export function createStudyRecordRepository(client = defaultClient) {
  return {
    async listForUser(userId) {
      if (!userId) throw new Error('ユーザーIDが必要です。')
      const db = requireClient(client)
      return fetchAllPages((from, to) => db
        .from('study_records')
        .select('id, question_id, is_correct, created_at, question_snapshot')
        .eq('user_id', userId)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to))
    },

    async listProgressHistory(userId) {
      if (!userId) throw new Error('ユーザーIDが必要です。')
      const db = requireClient(client)
      return fetchAllPages((from, to) => db
        .from('study_records')
        .select('question_id, is_correct, created_at, question_snapshot')
        .eq('user_id', userId)
        .not('question_id', 'is', null)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to))
    },

    async listForDate(userId, startIso, endIso) {
      if (!userId || !startIso || !endIso) throw new Error('ユーザーIDと日付範囲が必要です。')
      const db = requireClient(client)
      return fetchAllPages((from, to) => db
        .from('study_records')
        .select('id, question_id, is_correct, created_at')
        .eq('user_id', userId)
        .gte('created_at', startIso)
        .lt('created_at', endIso)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to))
    },

    async createForUser(userId, record) {
      if (!userId) throw new Error('ユーザーIDが必要です。')
      const { data, error } = await requireClient(client)
        .from('study_records')
        .insert({
          user_id: userId,
          question_id: record.questionId || null,
          is_correct: record.isCorrect === true,
          question_snapshot: record.questionSnapshot,
        })
        .select('id, question_id, is_correct, created_at, question_snapshot')
        .single()
      if (error) throw error
      return data
    },
  }
}

export const studyRecordRepository = createStudyRecordRepository()
