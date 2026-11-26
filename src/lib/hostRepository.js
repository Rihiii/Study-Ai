import { supabase } from "./supabase.js";

export async function loadHostDashboard() {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke("studyai-host-dashboard", { body: {} });
  if (error) throw error;
  if (!data?.success) throw new Error(data?.error || "ホスト管理データを読み込めませんでした。");

  const usage = data.usage || {};
  const cloudflare = usage.cloudflare || [];
  const providerEvents = usage.providerEvents || [];
  return {
    generatedAt: data.generatedAt || new Date().toISOString(),
    usage: cloudflare,
    providerUsage: providerEvents,
    limits: usage.limits || null,
    reports: data.reports || [],
    observations: data.observations || [],
    proposals: data.proposals || [],
    totalNeurons: Number(usage.cloudflareNeurons) || 0,
    providerPromptTokens: Number(usage.providerPromptTokens) || 0,
    providerOutputTokens: Number(usage.providerOutputTokens) || 0,
    successfulRequests: providerEvents.filter(row => row.status === "success" || row.status === "completed").length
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

export async function saveImprovementProposals(proposals) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke("studyai-host-dashboard", {
    body: { action: "save_improvement_proposals", proposals }
  });
  if (error) throw error;
  if (!data?.success) throw new Error(data?.error || "改善案を保存できませんでした。");
  return data.proposals || [];
}

export async function updateImprovementProposalStatus({ proposalId, status }) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke("studyai-host-dashboard", {
    body: { action: "update_improvement_proposal_status", proposalId, status }
  });
  if (error) throw error;
  if (!data?.success || !data.proposal) {
    throw new Error(data?.error || "改善案の状態を更新できませんでした。");
  }
  return data.proposal;
}

export async function updateImprovementObservationStatus({ observationId, status }) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke("studyai-host-dashboard", {
    body: { action: "update_improvement_observation_status", observationId, status }
  });
  if (error) throw error;
  if (!data?.success || !data.observation) {
    throw new Error(data?.error || "改善観測の状態を更新できませんでした。");
  }
  return data.observation;
}
