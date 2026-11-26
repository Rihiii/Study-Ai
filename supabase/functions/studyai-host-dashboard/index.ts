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

function parseLimit(value: unknown, maximum: number) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) return Number.NaN;
  return parsed;
}

async function attachUserEmails(admin: ReturnType<typeof createClient>, rows: Record<string, unknown>[]) {
  const userIds = [...new Set(rows.map(row => String(row.user_id || "")).filter(Boolean))];
  const emailById = new Map<string, string>();
  for (let offset = 0; offset < userIds.length; offset += 10) {
    const batch = userIds.slice(offset, offset + 10);
    await Promise.all(batch.map(async userId => {
      try {
        const { data, error } = await admin.auth.admin.getUserById(userId);
        if (!error && data.user?.email) emailById.set(userId, data.user.email);
      } catch {
        // Keep the user id visible if an email lookup is unavailable.
      }
    }));
  }
  return rows.map(row => ({ ...row, user_email: emailById.get(String(row.user_id || "")) || "" }));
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

  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed;
  } catch {
    return json({ success: false, error: "リクエストの形式が正しくありません。" }, 400);
  }

  if (body.action === "update_improvement_observation_status") {
    const observationId = typeof body.observationId === "string" ? body.observationId.trim() : "";
    const status = typeof body.status === "string" ? body.status.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(observationId)) {
      return json({ success: false, error: "観測IDが正しくありません。" }, 400);
    }
    if (!["detected", "reviewed", "resolved", "ignored"].includes(status)) {
      return json({ success: false, error: "指定された観測状態には変更できません。" }, 400);
    }
    const { data, error } = await admin.from("ai_improvement_observations")
      .update({
        status,
        reviewed_at: status === "detected" ? null : new Date().toISOString(),
        reviewed_by: status === "detected" ? null : user.id
      })
      .eq("id", observationId)
      .select("id, signal_type, priority, title, summary, metrics, status, reviewed_at, reviewed_by, created_at")
      .maybeSingle();
    if (error) return json({ success: false, error: "改善観測を更新できませんでした。" }, 500);
    if (!data) return json({ success: false, error: "対象の改善観測が見つかりません。" }, 404);
    return json({ success: true, observation: data });
  }

  if (body.action === "update_improvement_proposal_status") {
    const proposalId = typeof body.proposalId === "string" ? body.proposalId.trim() : "";
    const status = typeof body.status === "string" ? body.status.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(proposalId)) {
      return json({ success: false, error: "改善案のIDが正しくありません。" }, 400);
    }
    if (!["draft", "approved", "rejected"].includes(status)) {
      return json({ success: false, error: "指定された状態には変更できません。" }, 400);
    }
    const { data, error } = await admin.from("ai_improvement_proposals")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", proposalId)
      .select("id, signal_type, title, priority, impact_score, confidence, risk_level, risk_reason, target_files, summary, implementation_plan, test_plan, status, created_at, updated_at")
      .maybeSingle();
    if (error) return json({ success: false, error: "改善案を更新できませんでした。" }, 500);
    if (!data) return json({ success: false, error: "対象の改善案が見つかりません。" }, 404);
    return json({ success: true, proposal: data });
  }

  if (body.action === "save_improvement_proposals") {
    const input = Array.isArray(body.proposals) ? body.proposals.slice(0, 5) : [];
    if (!input.length) return json({ success: false, error: "保存する改善案がありません。" }, 400);
    const allowedSignals = new Set(["unknown_request_fallback", "low_topic_coverage", "empty_answer", "grading_quality_anomaly"]);
    const allowedLevels = new Set(["low", "medium", "high"]);
    const clean = (value: unknown, max: number) => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
    const rows = [];
    for (const item of input) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return json({ success: false, error: "改善案の形式が正しくありません。" }, 400);
      }
      const proposal = item as Record<string, unknown>;
      const signalType = clean(proposal.signalType, 80);
      const title = clean(proposal.title, 140);
      const summary = clean(proposal.summary, 700);
      const riskReason = clean(proposal.riskReason, 500);
      const priority = clean(proposal.priority, 10);
      const confidence = clean(proposal.confidence, 10);
      const riskLevel = clean(proposal.riskLevel, 10);
      const implementationPlan = Array.isArray(proposal.implementationPlan)
        ? proposal.implementationPlan.slice(0, 8).map(value => clean(value, 500)).filter(Boolean)
        : [];
      const testPlan = Array.isArray(proposal.testPlan)
        ? proposal.testPlan.slice(0, 8).map(value => clean(value, 500)).filter(Boolean)
        : [];
      const codeGenerationPrompt = clean(proposal.codeGenerationPrompt, 6000);
      if (!allowedSignals.has(signalType) || !title || !summary || !riskReason ||
          !allowedLevels.has(priority) || !allowedLevels.has(confidence) ||
          !allowedLevels.has(riskLevel) || !implementationPlan.length || !testPlan.length ||
          !codeGenerationPrompt) {
        return json({ success: false, error: "改善案に不足または不正な項目があります。" }, 400);
      }
      const targetFiles = signalType === "low_topic_coverage"
        ? ["src/lib/aiRepository.js", "supabase/functions/studyai-grade-answer/index.ts"]
        : ["src/lib/aiRepository.js", "supabase/functions/studyai-chat/index.ts"];
      rows.push({
        user_id: user.id,
        signal_type: signalType,
        title,
        priority,
        impact_score: Math.max(0, Math.min(100, Math.round(Number(proposal.impactScore) || 0))),
        confidence,
        risk_level: riskLevel,
        risk_reason: riskReason,
        target_files: targetFiles,
        summary,
        implementation_plan: implementationPlan,
        test_plan: testPlan,
        code_generation_prompt: codeGenerationPrompt,
        status: "draft"
      });
    }
    const { data, error } = await admin.from("ai_improvement_proposals")
      .insert(rows)
      .select("id, signal_type, title, priority, impact_score, confidence, risk_level, risk_reason, target_files, summary, implementation_plan, test_plan, status, created_at, updated_at");
    if (error) return json({ success: false, error: "改善案を保存できませんでした。" }, 500);
    return json({ success: true, proposals: data || [] });
  }

  if (body.action === "update_limits") {
    const input = body.limits && typeof body.limits === "object" ? body.limits as Record<string, unknown> : {};
    const nextLimits = {
      provider_rpm_limit: parseLimit(input.provider_rpm_limit, 10000),
      provider_tpm_limit: parseLimit(input.provider_tpm_limit, 10000000),
      provider_rpd_limit: parseLimit(input.provider_rpd_limit, 1000000),
      app_rpm_limit: parseLimit(input.app_rpm_limit, 100000),
      app_tpm_limit: parseLimit(input.app_tpm_limit, 50000000),
      app_rpd_limit: parseLimit(input.app_rpd_limit, 5000000),
      updated_at: new Date().toISOString()
    };
    if (Object.values(nextLimits).some(value => typeof value === "number" && Number.isNaN(value))) {
      return json({ success: false, error: "API上限は1以上の整数、または空欄にしてください。" }, 400);
    }
    const { data, error } = await admin.from("gemini_api_usage_limits")
      .update(nextLimits)
      .eq("singleton", true)
      .select("singleton, provider_rpm_limit, provider_tpm_limit, provider_rpd_limit, app_rpm_limit, app_tpm_limit, app_rpd_limit, updated_at")
      .maybeSingle();
    if (error || !data) return json({ success: false, error: "API利用上限を保存できませんでした。" }, 500);
    return json({ success: true, limits: data });
  }

  const [providerEvents, limits, cloudflare, reports, observations, proposals] = await Promise.all([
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
      .select("id, signal_type, title, priority, impact_score, confidence, risk_level, risk_reason, target_files, summary, implementation_plan, test_plan, status, created_at, updated_at")
      .order("created_at", { ascending: false }).limit(50)
  ]);

  const firstError = [providerEvents.error, limits.error, cloudflare.error, reports.error, observations.error, proposals.error].find(Boolean);
  if (firstError) return json({ success: false, error: "管理データの取得に失敗しました。" }, 500);

  const [providerRows, cloudflareRows] = await Promise.all([
    attachUserEmails(admin, providerEvents.data || []),
    attachUserEmails(admin, cloudflare.data || [])
  ]);
  return json({
    success: true,
    generatedAt: new Date().toISOString(),
    usage: {
      providerEvents: providerRows,
      cloudflare: cloudflareRows,
      limits: limits.data || null,
      providerPromptTokens: providerRows.reduce((sum, row) => sum + (Number(row.prompt_tokens) || 0), 0),
      providerOutputTokens: providerRows.reduce((sum, row) => sum + (Number(row.output_tokens) || 0), 0),
      cloudflareNeurons: cloudflareRows.reduce((sum, row) => sum + (Number(row.neurons) || 0), 0)
    },
    reports: reports.data || [],
    observations: observations.data || [],
    proposals: proposals.data || []
  });
});
