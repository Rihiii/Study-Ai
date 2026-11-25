import { supabase } from "./supabase.js";

function requireClient() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

function getJapanDayStartIso(now = new Date()) {
  const japanOffsetMs = 9 * 60 * 60 * 1000;
  const japanNow = new Date(now.getTime() + japanOffsetMs);
  const japanMidnightUtc = Date.UTC(
    japanNow.getUTCFullYear(),
    japanNow.getUTCMonth(),
    japanNow.getUTCDate()
  );
  return new Date(japanMidnightUtc - japanOffsetMs).toISOString();
}

export async function loadQuestionPage({ userId, limit = 50, offset = 0 }) {
  const client = requireClient();
  const { data, error } = await client
    .from("questions")
    .select("id, question_data, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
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

export async function updateQuestion({ userId, questionId, questionData }) {
  const client = requireClient();
  const { data, error } = await client
    .from("questions")
    .update({ question_data: questionData })
    .eq("id", questionId)
    .eq("user_id", userId)
    .select("id, question_data, created_at")
    .single();
  if (error) throw error;
  return data;
}

export async function saveQuestions({ userId, questionDataList }) {
  const client = requireClient();
  if (!Array.isArray(questionDataList) || questionDataList.length === 0) return [];
  if (questionDataList.length > 300) throw new Error("一度に登録できる問題は300問までです。");
  const rows = questionDataList.map(question_data => ({ user_id: userId, question_data }));
  const { data, error } = await client
    .from("questions")
    .insert(rows)
    .select("id, question_data, created_at");
  if (error) throw error;
  return data ?? [];
}

export async function removeQuestion({ userId, questionId }) {
  const client = requireClient();
  const { error: progressError } = await client
    .from("question_progress")
    .delete()
    .eq("user_id", userId)
    .eq("question_id", String(questionId));
  if (progressError) throw progressError;

  const { error } = await client
    .from("questions")
    .delete()
    .eq("id", questionId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function loadDailySummary(userId, now = new Date()) {
  const client = requireClient();
  const since = getJapanDayStartIso(now);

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

export async function loadRecentStudyRecords(userId, limit = 8) {
  const client = requireClient();
  const { data, error } = await client
    .from("study_records")
    .select("id, is_correct, created_at, question_snapshot")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(Math.max(1, Math.min(30, limit)));
  if (error) throw error;
  return data ?? [];
}

export async function loadStudyPool(userId, { weakOnly = false } = {}) {
  const client = requireClient();
  const pageSize = 1000;
  const questions = [];
  const progressRows = [];

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client
      .from("questions")
      .select("id, question_data, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    questions.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client
      .from("question_progress")
      .select("question_id, wrong_count, weakness_score, consecutive_correct, mastered, manual_review, last_answered_at, last_asked_at")
      .eq("user_id", userId)
      .order("question_id", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    progressRows.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }

  const progressByQuestion = new Map(progressRows.map(row => [String(row.question_id), row]));
  let pool = questions.map(row => ({
    ...row,
    data: row.question_data || {},
    progress: progressByQuestion.get(String(row.id)) || null
  }));

  if (weakOnly) {
    pool = pool.filter(row => row.progress && !row.progress.mastered && (
      row.progress.manual_review ||
      Number(row.progress.weakness_score) > 0 ||
      Number(row.progress.wrong_count) > 0
    ));
  }

  // Weighted sampling keeps every question eligible while giving weak questions a higher chance.
  return pool
    .map(row => {
      const p = row.progress || {};
      const weight = p.mastered ? 0.5 : 1 + Math.max(0, Number(p.weakness_score) || 0) +
        2 * Math.max(0, Number(p.wrong_count) || 0) +
        (p.manual_review ? 6 : 0);
      return { row, key: Math.pow(Math.random(), 1 / Math.max(0.5, weight)) };
    })
    .sort((a, b) => b.key - a.key)
    .map(item => item.row);
}

export async function recordStudyAnswer({ userId, question, isCorrect, manualReview = false }) {
  const client = requireClient();
  const now = new Date().toISOString();
  const questionId = String(question.id);
  const { error: recordError } = await client
    .from("study_records")
    .insert({
      user_id: userId,
      question_id: question.id,
      is_correct: Boolean(isCorrect),
      question_snapshot: question.question_data || question.data || {}
    });
  if (recordError) throw recordError;

  const { data: existing, error: existingError } = await client
    .from("question_progress")
    .select("id, wrong_count, weakness_score, consecutive_correct, mastered, manual_review")
    .eq("user_id", userId)
    .eq("question_id", questionId)
    .maybeSingle();
  if (existingError) throw existingError;

  const wrongCount = (Number(existing?.wrong_count) || 0) + (isCorrect ? 0 : 1);
  const consecutiveCorrect = isCorrect ? (Number(existing?.consecutive_correct) || 0) + 1 : 0;
  const weaknessScore = Math.max(0, Math.min(100,
    (Number(existing?.weakness_score) || 0) + (manualReview ? 3 : isCorrect ? -1 : 2)
  ));
  const values = {
    user_id: userId,
    question_id: questionId,
    wrong_count: wrongCount,
    weakness_score: weaknessScore,
    consecutive_correct: consecutiveCorrect,
    mastered: consecutiveCorrect >= 3,
    manual_review: isCorrect ? false : Boolean(existing?.manual_review) || manualReview,
    last_answered_at: now,
    last_asked_at: now,
    updated_at: now
  };

  const write = existing
    ? await client.from("question_progress").update(values).eq("id", existing.id).eq("user_id", userId)
    : await client.from("question_progress").insert(values);
  if (write.error) throw write.error;
}

export async function loadDailyGoal(userId) {
  const client = requireClient();
  const { data, error } = await client
    .from("study_settings")
    .select("daily_goal")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return Number(data?.daily_goal) || 20;
}

export async function saveDailyGoal(userId, dailyGoal) {
  const client = requireClient();
  const safeGoal = Math.max(1, Math.min(300, Math.round(Number(dailyGoal) || 20)));
  const { error } = await client
    .from("study_settings")
    .upsert({ user_id: userId, daily_goal: safeGoal }, { onConflict: "user_id" });
  if (error) throw error;
  return safeGoal;
}
