import { supabase as defaultClient } from './supabaseClient.js'

function requireClient(client) {
  if (!client) throw new Error('Supabaseの接続設定がありません。')
  return client
}

export function createStudySettingsRepository(client = defaultClient) {
  return {
    async getDailyGoal(userId) {
      if (!userId) throw new Error('ユーザーIDが必要です。')
      const db = requireClient(client)
      const { data, error } = await db
        .from('study_settings')
        .select('daily_goal')
        .eq('user_id', userId)
        .maybeSingle()
      if (error) throw error
      if (data) return Number(data.daily_goal || 20)

      const { data: created, error: insertError } = await db
        .upsert({ user_id: userId, daily_goal: 20 }, { onConflict: 'user_id' })
        .select('user_id, daily_goal')
        .single()
      if (insertError) throw insertError
      return Number(created?.daily_goal || 20)
    },

    async saveDailyGoal(userId, dailyGoal) {
      if (!userId) throw new Error('ユーザーIDが必要です。')
      const goal = Math.max(1, Math.min(10000, Math.floor(Number(dailyGoal) || 20)))
      const { data, error } = await requireClient(client)
        .from('study_settings')
        .upsert({ user_id: userId, daily_goal: goal }, { onConflict: 'user_id' })
        .select('user_id, daily_goal')
        .single()
      if (error) throw error
      return data
    },
  }
}

export const studySettingsRepository = createStudySettingsRepository()
