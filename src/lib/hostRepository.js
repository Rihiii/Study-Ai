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
    providerUsage: gemini,
    limits: usage.limits || null,
    reports: data.reports || [],
    observations: data.observations || [],
    proposals: data.proposals || [],
    totalNeurons: Number(usage.cloudflareNeurons) || 0,
    providerPromptTokens: Number(usage.geminiPromptTokens) || 0,
    providerOutputTokens: Number(usage.geminiOutputTokens) || 0,
    successfulRequests: gemini.filter(row => row.status === "success" || row.status === "completed").length
  };
}

export async function saveHostLimits(limits) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke("studyai-host-dashboard", {
    body: { action: "update_limits", limits }
  });
  if (error) throw error;
  if (!data?.success || !data.limits) {
    throw new Error(data?.error || "API利用上限を保存できませんでした。");
  }
  return data.limits;
}
