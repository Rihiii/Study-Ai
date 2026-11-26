import { createClient } from "npm:@supabase/supabase-js@2";

export async function getAuthenticatedUserId(authorization: string) {
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anonKey) throw new Error("Supabase Auth environment is not configured.");
  const token = authorization.replace(/^Bearer\s+/i, "");
  const client = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } }
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new Error("Authenticated user could not be resolved.");
  return data.user.id;
}



export function estimateTokens(value: string) {
  const text = String(value || "");
  const unicodeCharacters = (text.match(/[^\x00-\x7F]/g) || []).length;
  const asciiCharacters = (text.match(/[\x00-\x7F]/g) || []).length;
  return unicodeCharacters + Math.ceil(asciiCharacters / 4);
}

type UsageLimits = {
  provider_rpm_limit: number | null;
  provider_tpm_limit: number | null;
  provider_rpd_limit: number | null;
  app_rpm_limit: number | null;
  app_tpm_limit: number | null;
  app_rpd_limit: number | null;
};

function japanDayStart(now = Date.now()) {
  const japanTime = new Date(now + 9 * 60 * 60 * 1000);
  japanTime.setUTCHours(0, 0, 0, 0);
  return new Date(japanTime.getTime() - 9 * 60 * 60 * 1000).toISOString();
}

async function loadLimits(admin: ReturnType<typeof createClient>) {
  const { data, error } = await admin.from("gemini_api_usage_limits")
    .select("provider_rpm_limit, provider_tpm_limit, provider_rpd_limit, app_rpm_limit, app_tpm_limit, app_rpd_limit")
    .eq("singleton", true)
    .maybeSingle();
  if (error) throw error;
  return data as UsageLimits | null;
}

async function readUsage(admin: ReturnType<typeof createClient>, since: string, provider?: string) {
  let baseQuery = admin.from("gemini_api_usage_events")
    .select("model, prompt_tokens, output_tokens, created_at")
    .gte("created_at", since);
  if (provider === "gemini") baseQuery = baseQuery.or("model.like.gemini:%,model.ilike.gemini-%");
  else if (provider) baseQuery = baseQuery.like("model", provider + ":%");

  // PostgREST may cap a response at 1,000 rows. Read every page so limits
  // cannot silently stop counting once the event table grows.
  const pageSize = 1000;
  let offset = 0;
  let requests = 0;
  let tokens = 0;
  while (true) {
    const { data, error } = await baseQuery.range(offset, offset + pageSize - 1);
    if (error) throw error;
    const rows = data || [];
    requests += rows.length;
    tokens += rows.reduce((sum, row) => sum + (Number(row.prompt_tokens) || 0) + (Number(row.output_tokens) || 0), 0);
    if (rows.length < pageSize) break;
    offset += pageSize;
  }
  return { requests, tokens };
}

export async function checkAppUsageLimit() {
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return { allowed: false, error: "利用上限を確認できないため、安全のためAIを一時停止しています。" };
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const limits = await loadLimits(admin);
    if (!limits) return { allowed: false, error: "AI利用上限の設定が見つからないため、安全のためAIを一時停止しています。" };
    const now = Date.now();
    const minute = new Date(now - 60_000).toISOString();
    const dayStart = japanDayStart(now);
    const [minuteUsage, dayUsage] = await Promise.all([
      readUsage(admin, minute),
      readUsage(admin, dayStart)
    ]);
    if (limits.app_rpm_limit && minuteUsage.requests >= limits.app_rpm_limit) return { allowed: false, error: "StudyAI全体の1分あたりのAI利用上限に達しました。少し待ってから再試行してください。" };
    if (limits.app_tpm_limit && minuteUsage.tokens >= limits.app_tpm_limit) return { allowed: false, error: "StudyAI全体の1分あたりのトークン上限に達しました。少し待ってから再試行してください。" };
    if (limits.app_rpd_limit && dayUsage.requests >= limits.app_rpd_limit) return { allowed: false, error: "StudyAIの本日のAI利用上限に達しました。日本時間の0時の更新後に再試行してください。" };
    return { allowed: true };
  } catch {
    return { allowed: false, error: "AI利用上限を確認できませんでした。安全のため少し時間をおいて再試行してください。" };
  }
}

export async function checkProviderUsageLimit(provider: "gemini" | "groq" | "cloudflare") {
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return { allowed: false, error: "プロバイダー利用上限を確認できません。" };
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const limits = await loadLimits(admin);
    if (!limits) return { allowed: false, error: provider + "の利用上限設定が見つかりません。" };
    const now = Date.now();
    const minute = new Date(now - 60_000).toISOString();
    const dayStart = japanDayStart(now);
    const [minuteUsage, dayUsage] = await Promise.all([
      readUsage(admin, minute, provider),
      readUsage(admin, dayStart, provider)
    ]);
    if (limits.provider_rpm_limit && minuteUsage.requests >= limits.provider_rpm_limit) return { allowed: false, error: provider + "の1分あたりの利用上限に達しました。" };
    if (limits.provider_tpm_limit && minuteUsage.tokens >= limits.provider_tpm_limit) return { allowed: false, error: provider + "の1分あたりのトークン上限に達しました。" };
    if (limits.provider_rpd_limit && dayUsage.requests >= limits.provider_rpd_limit) return { allowed: false, error: provider + "の本日の利用上限に達しました。" };
    return { allowed: true };
  } catch {
    return { allowed: false, error: provider + "の利用上限を確認できませんでした。" };
  }
}


export async function loadUserStudyMemory(userId: string) {
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return "";
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data, error } = await admin.from("chat_memories")
      .select("memory")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) return "";
    return String(data?.memory || "").slice(0, 3000);
  } catch {
    return "";
  }
}


export async function updateUserStudyMemory(userId: string, currentMemory: string, userMessage: string) {
  const studyContext = /(勉強|学習|数学|物理|生物|歴史|地理|暗記|復習|説明|解説|問題|例題|苦手|得意)/i.test(userMessage);
  if (!studyContext) return currentMemory;

  const wantsClear = /(忘れて|記憶を消して|メモを削除|覚えなくていい)/.test(userMessage);
  const wantsRemember = /(覚えて|記憶して|今後は|これからは|いつも|私の好み|説明は.{0,24}(?:がいい|にして)|.{0,24}してほしい|私は.{0,20}(?:苦手|得意)|.{0,20}が苦手です|.{0,20}が得意です)/.test(userMessage);
  if (!wantsClear && !wantsRemember) return currentMemory;

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return currentMemory;
    const nextMemory = wantsClear ? "" : [currentMemory.trim(), "・" + userMessage.trim()].filter(Boolean).join("\n").slice(-3000);
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error } = await admin.from("chat_memories").upsert({
      user_id: userId,
      memory: nextMemory,
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });
    return error ? currentMemory : nextMemory;
  } catch {
    return currentMemory;
  }
}


export async function recordUnknownPhrase(userId: string, phrase: string) {
  const cleanPhrase = phrase.trim().slice(0, 120);
  if (!cleanPhrase) return false;
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return false;
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error } = await admin.from("ai_reports").insert({
      phrase: cleanPhrase,
      sender_user_id: userId,
      source: "studyai-chat-report"
    });
    return !error;
  } catch {
    return false;
  }
}

type UsageEvent = {
  userId: string;
  provider: "gemini" | "groq" | "cloudflare";
  feature: string;
  model: string;
  status: "success" | "failed";
  promptTokens?: number;
  outputTokens?: number;
  providerStatus?: number | null;
  errorCode?: string | null;
  neurons?: number;
  outputCharacters?: number;
};

export async function recordProviderUsage(event: UsageEvent) {
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return;

    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    const now = new Date().toISOString();
    const modelLabel = event.provider + ":" + event.model;
    await admin.from("gemini_api_usage_events").insert({
      user_id: event.userId,
      feature: event.feature,
      model: modelLabel,
      status: event.status,
      prompt_tokens: Math.max(0, Math.round(event.promptTokens || 0)),
      output_tokens: Math.max(0, Math.round(event.outputTokens || 0)),
      provider_status: event.providerStatus ?? null,
      error_code: event.errorCode ? String(event.errorCode).slice(0, 180) : null,
      completed_at: now
    });

    if (event.provider === "cloudflare") {
      await admin.from("cloudflare_ai_neuron_usage").insert({
        user_id: event.userId,
        feature: event.feature,
        model: event.model,
        neurons: Math.max(0, Number(event.neurons) || 0),
        prompt_tokens: Math.max(0, Math.round(event.promptTokens || 0)),
        completion_tokens: Math.max(0, Math.round(event.outputTokens || 0)),
        output_characters: Math.max(0, Math.round(event.outputCharacters || 0)),
        source: "studyai-rebuild",
        status: event.status
      });
    }
  } catch {
    // Usage telemetry must never turn a successful AI response into a failed request.
  }
}


type ImprovementSignal = "unknown_request_fallback" | "low_topic_coverage" | "empty_answer" | "grading_quality_anomaly";

export async function recordImprovementObservation(input: {
  userId: string;
  signalType: ImprovementSignal;
  priority: "low" | "medium" | "high";
  title: string;
  summary: string;
  metrics?: Record<string, unknown>;
}) {
  const allowedSignals = new Set<ImprovementSignal>([
    "unknown_request_fallback", "low_topic_coverage", "empty_answer", "grading_quality_anomaly"
  ]);
  if (!input.userId || !allowedSignals.has(input.signalType)) return false;
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return false;
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const since = new Date(Date.now() - 15 * 60_000).toISOString();
    const { data: recent, error: recentError } = await admin.from("ai_improvement_observations")
      .select("id").eq("user_id", input.userId).eq("signal_type", input.signalType)
      .gte("created_at", since).limit(1);
    if (recentError || recent?.length) return false;
    const metrics = input.metrics && typeof input.metrics === "object" ? input.metrics : {};
    const { error } = await admin.from("ai_improvement_observations").insert({
      user_id: input.userId,
      signal_type: input.signalType,
      priority: input.priority,
      title: String(input.title || "").slice(0, 140),
      summary: String(input.summary || "").slice(0, 700),
      metrics,
      status: "detected"
    });
    return !error;
  } catch {
    return false;
  }
}
