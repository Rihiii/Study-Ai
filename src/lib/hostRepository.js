import { supabase } from "./supabase.js";

function clientOrThrow() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

export async function loadHostDashboard() {
  const client = clientOrThrow();
  const [usageResult, reportsResult, observationsResult] = await Promise.all([
    client.from("cloudflare_ai_neuron_usage")
      .select("event_id, feature, model, neurons, status, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    client.from("ai_reports")
      .select("id, phrase, sender_email, source, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    client.from("ai_improvement_observations")
      .select("id, signal_type, priority, title, summary, status, created_at")
      .order("created_at", { ascending: false })
      .limit(50)
  ]);

  const errors = [usageResult.error, reportsResult.error, observationsResult.error].filter(Boolean);
  if (errors.length === 3) throw errors[0];

  const usage = usageResult.data ?? [];
  return {
    usage,
    reports: reportsResult.data ?? [],
    observations: observationsResult.data ?? [],
    usageError: usageResult.error?.message ?? "",
    reportsError: reportsResult.error?.message ?? "",
    observationsError: observationsResult.error?.message ?? "",
    totalNeurons: usage.reduce((sum, row) => sum + (Number(row.neurons) || 0), 0),
    successfulRequests: usage.filter(row => row.status === "success" || row.status === "completed").length
  };
}
