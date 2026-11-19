import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

async function trackedGeminiRequest(args: {
  adminClient: any;
  userId: string;
  feature: string;
  model: string;
  prompt: string;
  generationConfig: Record<string, unknown>;
  timeoutMs?: number;
}) {
  const estimatedInputTokens = Math.max(1, Math.ceil(args.prompt.length / 3.5));
  const { data: reservation, error: reserveError } = await args.adminClient.rpc(
    "reserve_gemini_api_request",
    {
      p_user_id: args.userId,
      p_feature: args.feature,
      p_model: args.model,
      p_estimated_input_tokens: estimatedInputTokens,
    },
  );
  if (reserveError) {
    console.error("Gemini usage reservation failed:", reserveError.message);
    return { blocked: true, quota: { reason: "usage_manager_unavailable" } };
  }
  if (!reservation?.allowed) return { blocked: true, quota: reservation };

  const requestId = reservation.request_id;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), args.timeoutMs ?? 25000);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(args.model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": Deno.env.get("GEMINI_API_KEY") || "",
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: args.prompt }] }],
          generationConfig: args.generationConfig,
        }),
        signal: controller.signal,
      },
    );
    let usage: any = {};
    if (response.ok) {
      try {
        usage = (await response.clone().json())?.usageMetadata || {};
      } catch {
        usage = {};
      }
    }
    const { error: completeError } = await args.adminClient.rpc(
      "complete_gemini_api_request",
      {
        p_request_id: requestId,
        p_status: response.ok ? "success" : "error",
        p_prompt_tokens: Number(usage.promptTokenCount) || estimatedInputTokens,
        p_output_tokens: Number(usage.candidatesTokenCount) || 0,
        p_provider_status: response.status,
        p_error_code: response.ok ? null : `HTTP_${response.status}`,
      },
    );
    if (completeError) console.error("Gemini usage completion failed:", completeError.message);
    return { blocked: false, response, quota: reservation };
  } catch (error) {
    const { error: completeError } = await args.adminClient.rpc(
      "complete_gemini_api_request",
      {
        p_request_id: requestId,
        p_status: "error",
        p_prompt_tokens: estimatedInputTokens,
        p_output_tokens: 0,
        p_provider_status: null,
        p_error_code: error instanceof Error && error.name === "AbortError" ? "TIMEOUT" : "NETWORK_ERROR",
      },
    );
    if (completeError) console.error("Gemini usage completion failed:", completeError.message);
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}


const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } })

function clean(value: unknown, max = 1800) {
  return typeof value === "string" ? value.normalize("NFKC").trim().slice(0, max) : ""
}
function privateData(value: string) {
  return /\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b|(?:password|パスワード|暗証番号)\s*[:：=]?\s*\S+|\b\d{10,}\b/i.test(value)
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405)
  try {
    const url = Deno.env.get("SUPABASE_URL")
    const anon = Deno.env.get("SUPABASE_ANON_KEY")
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
    const key = Deno.env.get("GEMINI_API_KEY")
    const model = Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash-lite"
    if (!url || !anon || !serviceRoleKey) return json({ error: "Supabase configuration missing." }, 500)
    if (!key) return json({ error: "GEMINI_API_KEY が設定されていません。" }, 503)
    const authorization = req.headers.get("Authorization") || ""
    if (!authorization.startsWith("Bearer ")) return json({ error: "Authentication required." }, 401)
    const client = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } })
    const accessToken = authorization.slice("Bearer ".length)
    const { data: { user }, error: authError } = await client.auth.getUser(accessToken)
    if (authError || !user) return json({ error: "Invalid login session." }, 401)
    const adminClient = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })

    const body = await req.json().catch(() => ({}))
    const domain = clean(body.domain, 80) || "overall"
    const diagnostics = clean(body.diagnostics, 7000)
    const existingLessons = Array.isArray(body.existingLessons) ? body.existingLessons.slice(0, 12) : []
    if (!diagnostics || privateData(diagnostics)) return json({ error: "分析データが空、または個人情報を含むため送信できません。" }, 400)

    const prompt = `
あなたはStudyAIの技術・学習設計メンターです。StudyAIの独自JavaScriptエンジンを全面的に育てるため、分析・推論・記憶・学習者モデル・出題生成・弱点検出・自己評価・安全性・評価設計について具体的に教えてください。
ただし、あなたの提案は絶対的な正解ではありません。StudyAIはあなたの提案を疑い、反証し、実測して採否を決めます。
既存の教えに縛られない代替案、失敗する条件、反証方法、必要なデータ、測定指標を必ず提示してください。
コードを直接変更する指示や、自動適用を要求してはいけません。ユーザーデータや秘密情報を要求しないでください。
過剰な断定を避け、根拠が不十分なら不十分と明記してください。
次のJSONだけを返してください:
{
 "title":"今回の教えの短い題名",
 "domain":"analysis|reasoning|memory|learning|generation|evaluation|safety|architecture|overall のいずれか",
 "lesson":"StudyAIが学ぶべき具体的な説明",
 "principles":["実装可能な原則を最大5個"],
 "alternatives":["別の考え方・代替案を最大3個"],
 "counterarguments":["この提案が間違う可能性・弱点を最大4個"],
 "experiments":[{"hypothesis":"検証仮説","method":"比較実験方法","metric":"測定指標","success_criteria":"採用条件"}],
 "evidence_level":"strong|moderate|weak",
 "limitations":["適用限界を最大4個"],
 "do_not_lock_in":true
}
対象領域: ${domain}
StudyAIの現在の診断:
${diagnostics}
過去に保存された教え（必ず疑い、必要なら反論してください）:
${JSON.stringify(existingLessons).slice(0,5000)}
`
    const trackedCall = await trackedGeminiRequest({
      adminClient,
      userId: user.id,
      feature: "mentor_analysis",
      model,
      prompt,
      generationConfig: { temperature: 0.35, maxOutputTokens: 2200, responseMimeType: "application/json" },
      timeoutMs: 30000,
    })
    if (trackedCall.blocked) {
      const managerUnavailable = trackedCall.quota?.reason === "usage_manager_unavailable"
      return json({
        error: managerUnavailable ? "Gemini使用量管理に接続できません。" : "StudyAIのGemini利用上限に達しました。",
        code: managerUnavailable ? "STUDYAI_USAGE_MANAGER_UNAVAILABLE" : "STUDYAI_QUOTA_LIMIT",
        quota: trackedCall.quota,
      }, managerUnavailable ? 503 : 429)
    }
    const response = trackedCall.response
    if (!response.ok) return json({ error: "Gemini mentor request failed.", providerStatus: response.status }, 502)
    const result = await response.json()
    const raw = result?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("").trim()
    let lesson: any
    try { lesson = JSON.parse(raw || "") } catch { return json({ error: "Geminiの回答をJSONとして読み取れませんでした。" }, 502) }
    if (!lesson?.title || !lesson?.lesson || lesson.do_not_lock_in !== true) return json({ error: "Geminiの回答形式が不完全です。" }, 502)
    return json({ success: true, lesson, model })
  } catch (error) {
    console.error("StudyAI mentor error:", error)
    return json({ error: error instanceof Error ? error.message : "Internal server error." }, 500)
  }
})
