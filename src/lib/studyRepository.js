import { supabase } from "./supabase.js";

function requireClient() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

export async function loadQuestionPage({ userId, limit = 50, offset = 0 }) {
  const client = requireClient();
  const { data, error } = await client
    .from("questions")
    .select("id, question_data, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return data ?? [];
}

export async function saveQuestion({ userId, questionData }) {
  const client = requireClient();
  const { data, error } = await client
    .from("questions")
    .insert({ user_id: userId, question_data: questionData })
    .select("id, question_data, created_at")
    .single();
  if (error) throw error;
  return data;
}

export async function removeQuestion({ userId, questionId }) {
  const client = requireClient();
  const { error } = await client
    .from("questions")
    .delete()
    .eq("id", questionId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function loadDailySummary(userId, now = new Date()) {
  const client = requireClient();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const since = startOfDay.toISOString();

  const [questionCount, answeredCount, correctCount, settings] = await Promise.all([
    client.from("questions").select("id", { count: "exact", head: true }).eq("user_id", userId),
    client.from("study_records").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since),
    client.from("study_records").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("is_correct", true).gte("created_at", since),
    client.from("study_settings").select("daily_goal").eq("user_id", userId).maybeSingle()
  ]);

  for (const result of [questionCount, answeredCount, correctCount, settings]) {
    if (result.error) throw result.error;
  }

  return {
    totalQuestions: questionCount.count ?? 0,
    todayAnswered: answeredCount.count ?? 0,
    todayCorrect: correctCount.count ?? 0,
    dailyGoal: settings.data?.daily_goal ?? 20
  };
}
