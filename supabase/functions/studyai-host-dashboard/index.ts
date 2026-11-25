import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8"
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json({ success: false, error: "POST only" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ success: false, error: "ログインが必要です。" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) {
    return json({ success: false, error: "ホスト管理用のサーバー設定が不足しています。" }, 503);
  }

  const token = authorization.slice("Bearer ".length);
  const userClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } }
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(token);
  const user = authData?.user;
  if (authError || !user) return json({ success: false, error: "認証を確認できませんでした。" }, 401);

  const appMetadata = user.app_metadata || {};
  const isHost = appMetadata.role === "host" || appMetadata.is_host === true;
  if (!isHost) return json({ success: false, error: "この機能を利用する権限がありません。" }, 403);

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const [gemini, limits, cloudflare, reports, observations, proposals] = await Promise.all([
    admin.from("gemini_api_usage_events")
      .select("request_id, user_id, feature, model, status, prompt_tokens, output_tokens, provider_status, error_code, created_at, completed_at")
      .order("created_at", { ascending: false }).limit(100),
    admin.from("gemini_api_usage_limits")
      .select("singleton, provider_rpm_limit, provider_tpm_limit, provider_rpd_limit, app_rpm_limit, app_tpm_limit, app_rpd_limit, updated_at")
      .eq("singleton", true).maybeSingle(),
    admin.from("cloudflare_ai_neuron_usage")
      .select("event_id, user_id, feature, model, neurons, prompt_tokens, completion_tokens, output_characters, source, status, created_at")
      .order("created_at", { ascending: false }).limit(100),
    admin.from("ai_reports")
      .select("id, phrase, sender_user_id, sender_email, source, created_at")
      .order("created_at", { ascending: false }).limit(50),
    admin.from("ai_improvement_observations")
      .select("id, signal_type, priority, title, summary, metrics, status, created_at")
      .order("created_at", { ascending: false }).limit(50),
    admin.from("ai_improvement_proposals")
      .select("id, signal_type, title, priority, impact_score, confidence, risk_level, risk_reason, target_files, summary, status, created_at, updated_at")
      .order("created_at", { ascending: false }).limit(50)
  ]);

  const firstError = [gemini.error, limits.error, cloudflare.error, reports.error, observations.error, proposals.error].find(Boolean);
  if (firstError) return json({ success: false, error: "管理データの取得に失敗しました。" }, 500);

  const geminiRows = gemini.data || [];
  const cloudflareRows = cloudflare.data || [];
  return json({
    success: true,
    generatedAt: new Date().toISOString(),
    usage: {
      gemini: geminiRows,
      cloudflare: cloudflareRows,
      limits: limits.data || null,
      geminiPromptTokens: geminiRows.reduce((sum, row) => sum + (Number(row.prompt_tokens) || 0), 0),
      geminiOutputTokens: geminiRows.reduce((sum, row) => sum + (Number(row.output_tokens) || 0), 0),
      cloudflareNeurons: cloudflareRows.reduce((sum, row) => sum + (Number(row.neurons) || 0), 0)
    },
    reports: reports.data || [],
    observations: observations.data || [],
    proposals: proposals.data || []
  });
});
