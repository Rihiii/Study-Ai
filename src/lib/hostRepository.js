import { supabase } from "./supabase.js";

export async function loadHostDashboard() {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke("studyai-host-dashboard", { body: {} });
  if (error) throw error;
  if (!data?.success) throw new Error(data?.error || "ホスト管理データを読み込めませんでした。");

  const usage = data.usage || {};
  const cloudflare = usage.cloudflare || [];
  const gemini = usage.gemini || [];
  return {
    usage: cloudflare,
    geminiUsage: gemini,
    limits: usage.limits || null,
    reports: data.reports || [],
    observations: data.observations || [],
    proposals: data.proposals || [],
    totalNeurons: Number(usage.cloudflareNeurons) || 0,
    geminiPromptTokens: Number(usage.geminiPromptTokens) || 0,
    geminiOutputTokens: Number(usage.geminiOutputTokens) || 0,
    successfulRequests: cloudflare.filter(row => row.status === "success" || row.status === "completed").length +
      gemini.filter(row => row.status === "success" || row.status === "completed").length
  };
}
