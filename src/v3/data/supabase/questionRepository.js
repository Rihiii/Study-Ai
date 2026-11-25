import { supabase as defaultSupabase } from "../../../lib/supabase.js";
import { normalizeQuestion, toQuestionRecord } from "../../domain/questions/questionModel.js";

function requireClient(client) {
  if (!client) throw new Error("Supabaseが設定されていません。");
}

function requireUser(userId) {
  if (!userId) throw new Error("ログイン状態を確認できませんでした。");
}

export function createQuestionRepository(client = defaultSupabase) {
  return {
    async list(userId) {
      requireClient(client); requireUser(userId);
      const { data, error } = await client.from("questions")
        .select("id, question_data, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((row) => ({ ...normalizeQuestion(row.question_data), cloudId: row.id }));
    },

    async createMany(userId, questions) {
      requireClient(client); requireUser(userId);
      const list = (Array.isArray(questions) ? questions : [questions]).filter(Boolean);
      if (list.length === 0) return [];
      const rows = list.map((question) => ({ user_id: userId, question_data: toQuestionRecord(question) }));
      const { data, error } = await client.from("questions").insert(rows).select("id, question_data");
      if (error) throw error;
      return (data ?? []).map((row) => ({ ...normalizeQuestion(row.question_data), cloudId: row.id }));
    },

    async update(userId, cloudId, changes) {
      requireClient(client); requireUser(userId);
      if (!cloudId) throw new Error("更新する問題IDがありません。");
      const questionData = toQuestionRecord(changes);
      const { data, error } = await client.from("questions")
        .update({ question_data: questionData })
        .eq("id", cloudId).eq("user_id", userId)
        .select("id, question_data").single();
      if (error) throw error;
      return { ...normalizeQuestion(data.question_data), cloudId: data.id };
    },

    async remove(userId, cloudId) {
      requireClient(client); requireUser(userId);
      if (!cloudId) throw new Error("削除する問題IDがありません。");
      const { error } = await client.from("questions").delete().eq("id", cloudId).eq("user_id", userId);
      if (error) throw error;
      return true;
    }
  };
}
