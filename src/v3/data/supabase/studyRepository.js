import { supabase as defaultSupabase } from "../../../lib/supabase.js";

function ensure(client, userId) {
  if (!client) throw new Error("Supabaseが設定されていません。");
  if (!userId) throw new Error("ログイン状態を確認できませんでした。");
}

export function createStudyRepository(client = defaultSupabase) {
  return {
    async loadProgress(userId) {
      ensure(client, userId);
      const [progressResult, recordsResult] = await Promise.all([
        client.from("question_progress").select("*").eq("user_id", userId),
        client.from("study_records")
          .select("question_id, is_correct, created_at, question_snapshot")
          .eq("user_id", userId).not("question_id", "is", null)
          .order("created_at", { ascending: true })
      ]);
      if (progressResult.error) throw progressResult.error;
      if (recordsResult.error) throw recordsResult.error;
      return { progressRows: progressResult.data ?? [], records: recordsResult.data ?? [] };
    },

    async saveProgress(userId, progress) {
      ensure(client, userId);
      const rows = (Array.isArray(progress) ? progress : [progress]).map((item) => ({ user_id: userId, ...item }));
      if (!rows.length) return [];
      const { data, error } = await client.from("question_progress")
        .upsert(rows, { onConflict: "user_id,question_id" }).select("*");
      if (error) throw error;
      return data ?? [];
    },

    async recordAnswer(userId, { questionId, isCorrect, questionSnapshot }) {
      ensure(client, userId);
      const { data, error } = await client.from("study_records").insert({
        user_id: userId,
        question_id: questionId ?? null,
        is_correct: Boolean(isCorrect),
        question_snapshot: questionSnapshot ?? null
      }).select("*").single();
      if (error) throw error;
      return data;
    },

    async loadSettings(userId) {
      ensure(client, userId);
      const { data, error } = await client.from("study_settings").select("daily_goal").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data ?? { daily_goal: 20 };
    },

    async saveDailyGoal(userId, dailyGoal) {
      ensure(client, userId);
      const value = Math.max(1, Math.min(300, Math.trunc(Number(dailyGoal) || 20)));
      const { data, error } = await client.from("study_settings")
        .upsert({ user_id: userId, daily_goal: value }, { onConflict: "user_id" })
        .select("daily_goal").single();
      if (error) throw error;
      return data.daily_goal;
    },

    async loadTodayStats(userId, now = new Date()) {
      ensure(client, userId);
      const start = new Date(now); start.setHours(0, 0, 0, 0);
      const end = new Date(start); end.setDate(end.getDate() + 1);
      const { data, error } = await client.from("study_records")
        .select("is_correct, created_at").eq("user_id", userId)
        .gte("created_at", start.toISOString()).lt("created_at", end.toISOString());
      if (error) throw error;
      const records = data ?? [];
      return { total: records.length, correct: records.filter((item) => item.is_correct).length };
    }
  };
}
