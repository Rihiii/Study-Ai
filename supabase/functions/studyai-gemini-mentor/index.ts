import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

async function trackedGeminiRequest(args: {
  adminClient: any;
  userId: string;
  feature: string;
  model: string;
  prompt: string;
  generationConfig: Record<string, unknown>;
  timeoutMs?: number;
  forceCloudflare?: boolean;
}) {
  const estimatedInputTokens = Math.max(1, Math.ceil(args.prompt.length / 3.5));
  const providerOrder: Array<"gemini" | "groq" | "cloudflare"> = [];
  if (args.forceCloudflare) {
    // 自己開発メンターはCloudflare専用。未設定・失敗時にGemini/Groqへ切り替えない。
    if (Deno.env.get("CLOUDFLARE_API_TOKEN") && Deno.env.get("CLOUDFLARE_ACCOUNT_ID")) providerOrder.push("cloudflare");
  } else {
    if (Deno.env.get("GEMINI_API_KEY")) providerOrder.push("gemini");
    if (Deno.env.get("GROQ_API_KEY")) providerOrder.push("groq");
    if (Deno.env.get("CLOUDFLARE_API_TOKEN") && Deno.env.get("CLOUDFLARE_ACCOUNT_ID")) providerOrder.push("cloudflare");
  }

  let lastErrorCode = "NO_AI_PROVIDER_CONFIGURED";
  let lastProviderStatus: number | null = null;

  for (const provider of providerOrder) {
    const groqModel = Deno.env.get("GROQ_MODEL") || "openai/gpt-oss-20b";
    const cloudflareModel = Deno.env.get("CLOUDFLARE_MODEL") || "@cf/zai-org/glm-4.7-flash";
    const activeModel = provider === "gemini" ? args.model : provider === "groq" ? groqModel : cloudflareModel;
    const trackedModel = provider === "gemini" ? activeModel : `${provider}:${activeModel}`;
    const { data: reservation, error: reserveError } = await args.adminClient.rpc(
      "reserve_gemini_api_request",
      {
        p_user_id: args.userId,
        p_feature: args.feature,
        p_model: trackedModel,
        p_estimated_input_tokens: estimatedInputTokens,
      },
    );
    if (reserveError) {
      console.error(`${provider} usage reservation failed:`, reserveError.message);
      return { blocked: true, quota: { reason: "usage_manager_unavailable" } };
    }
    if (!reservation?.allowed) return { blocked: true, quota: reservation };

    let neuronReservationId: string | null = null;
    if (provider === "cloudflare") {
      const maxOutputTokens = Math.max(128, Math.min(Number(args.generationConfig.maxOutputTokens) || 1200, 2400));
      const { data: neuronReservation, error: neuronReserveError } = await args.adminClient.rpc(
        "reserve_studyai_evolution_neurons",
        {
          p_user_id: args.userId,
          p_feature: args.feature,
          p_estimated_tokens: estimatedInputTokens + maxOutputTokens,
        },
      );
      if (neuronReserveError || !neuronReservation?.allowed) {
        await args.adminClient.rpc("complete_gemini_api_request", {
          p_request_id: reservation.request_id,
          p_status: "error",
          p_prompt_tokens: estimatedInputTokens,
          p_output_tokens: 0,
          p_provider_status: null,
          p_error_code: neuronReserveError ? "NEURON_MANAGER_UNAVAILABLE" : "STUDYAI_NEURON_BUDGET_BLOCKED",
        });
        return {
          blocked: true,
          quota: neuronReserveError
            ? { reason: "neuron_manager_unavailable" }
            : neuronReservation,
        };
      }
      neuronReservationId = neuronReservation.reservation_id;
    }

    const requestId = reservation.request_id;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), Math.min(args.timeoutMs ?? 20000, 20000));
    try {
      let response: Response;
      let responseText = "";
      let usage: any = {};
      let cloudflareData: any = null;

      if (provider === "gemini") {
        response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent`,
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
        if (response.ok) {
          const data = await response.clone().json().catch(() => ({}));
          usage = data?.usageMetadata || {};
          responseText = data?.candidates?.[0]?.content?.parts
            ?.map((part: any) => typeof part?.text === "string" ? part.text : "")
            .join("").trim() || "";
        }
      } else if (provider === "groq") {
        const maxOutputTokens = Math.max(128, Math.min(Number(args.generationConfig.maxOutputTokens) || 1200, 2400));
        const requestBody: Record<string, unknown> = {
          model: activeModel,
          messages: [{ role: "user", content: args.prompt }],
          max_completion_tokens: maxOutputTokens,
          stream: false,
        };
        if (args.generationConfig.responseMimeType === "application/json") {
          requestBody.response_format = { type: "json_object" };
        }
        response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${Deno.env.get("GROQ_API_KEY") || ""}`,
          },
          body: JSON.stringify(requestBody),
          signal: controller.signal,
        });
        if (response.ok) {
          const data = await response.json();
          usage = data?.usage || {};
          responseText = typeof data?.choices?.[0]?.message?.content === "string"
            ? data.choices[0].message.content.trim()
            : "";
        }
      } else {
        const maxOutputTokens = Math.max(128, Math.min(Number(args.generationConfig.maxOutputTokens) || 1200, 2400));
        const requestBody: Record<string, unknown> = {
          messages: [{ role: "user", content: args.prompt }],
          max_tokens: maxOutputTokens,
          temperature: Number(args.generationConfig.temperature ?? 0.2),
          chat_template_kwargs: { enable_thinking: false },
        };
        if (args.generationConfig.responseMimeType === "application/json") {
          requestBody.response_format = { type: "json_object" };
        }
        response = await fetch(
          `https://api.cloudflare.com/client/v4/accounts/${Deno.env.get("CLOUDFLARE_ACCOUNT_ID")}/ai/run/${cloudflareModel}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${Deno.env.get("CLOUDFLARE_API_TOKEN") || ""}`,
            },
            body: JSON.stringify(requestBody),
            signal: controller.signal,
          },
        );
        if (response.ok) {
          cloudflareData = await response.json();
          usage = cloudflareData?.result?.usage || cloudflareData?.usage || {};
          responseText = typeof cloudflareData?.result?.response === "string"
            ? cloudflareData.result.response.trim()
            : typeof cloudflareData?.result?.choices?.[0]?.message?.content === "string"
            ? cloudflareData.result.choices[0].message.content.trim()
            : "";
        }
      }

      const success = response.ok && Boolean(responseText);
      const promptTokens = Number(
        provider === "gemini" ? usage.promptTokenCount : usage.prompt_tokens ?? usage.input_tokens,
      ) || estimatedInputTokens;
      const outputTokens = Number(
        provider === "gemini" ? usage.candidatesTokenCount : usage.completion_tokens ?? usage.output_tokens,
      ) || (responseText ? Math.max(1, Math.ceil(responseText.length / 3.5)) : 0);

      if (provider === "cloudflare" && neuronReservationId) {
        const reportedNeurons = Number(
          usage.neurons ??
          cloudflareData?.result?.neurons ??
          cloudflareData?.neurons ??
          response.headers.get("cf-ai-neurons"),
        );
        const hasMeasuredNeurons = Number.isFinite(reportedNeurons) && reportedNeurons > 0;
        const { error: neuronSettleError } = await args.adminClient.rpc(
          "settle_studyai_evolution_neurons",
          {
            p_reservation_id: neuronReservationId,
            p_user_id: args.userId,
            p_model: activeModel,
            p_actual_neurons: hasMeasuredNeurons ? reportedNeurons : null,
            p_prompt_tokens: promptTokens,
            p_completion_tokens: outputTokens,
            p_output_characters: responseText ? responseText.length : null,
            p_status: success ? "success" : "error",
            p_uncertain: !hasMeasuredNeurons,
          },
        );
        if (neuronSettleError) console.error("StudyAI Neurons settlement failed:", neuronSettleError.message);
      }

      const { error: completeError } = await args.adminClient.rpc(
        "complete_gemini_api_request",
        {
          p_request_id: requestId,
          p_status: success ? "success" : "error",
          p_prompt_tokens: promptTokens,
          p_output_tokens: outputTokens,
          p_provider_status: response.status,
          p_error_code: success ? null : `${provider.toUpperCase()}_HTTP_${response.status}`,
        },
      );
      if (completeError) console.error(`${provider} usage completion failed:`, completeError.message);

      if (success) {
        if (provider === "gemini") {
          return { blocked: false, response, quota: reservation, provider, model: activeModel };
        }
        const compatibleResponse = new Response(JSON.stringify({
          candidates: [{
            content: { parts: [{ text: responseText }] },
            finishReason: "STOP",
          }],
          usageMetadata: {
            promptTokenCount: promptTokens,
            candidatesTokenCount: outputTokens,
          },
        }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
        return { blocked: false, response: compatibleResponse, quota: reservation, provider, model: activeModel };
      }

      lastProviderStatus = response.status;
      lastErrorCode = response.status === 429
        ? `${provider.toUpperCase()}_RATE_LIMITED`
        : response.ok ? `${provider.toUpperCase()}_EMPTY_RESPONSE` : `${provider.toUpperCase()}_UPSTREAM_ERROR`;
      console.warn("StudyAI mentor provider unavailable:", JSON.stringify({ provider, model: activeModel, status: response.status, code: lastErrorCode }));
    } catch (error) {
      lastErrorCode = error instanceof Error && error.name === "AbortError"
        ? `${provider.toUpperCase()}_TIMEOUT`
        : `${provider.toUpperCase()}_NETWORK_ERROR`;
      if (provider === "cloudflare" && neuronReservationId) {
        const { error: neuronSettleError } = await args.adminClient.rpc(
          "settle_studyai_evolution_neurons",
          {
            p_reservation_id: neuronReservationId,
            p_user_id: args.userId,
            p_model: activeModel,
            p_actual_neurons: null,
            p_prompt_tokens: estimatedInputTokens,
            p_completion_tokens: 0,
            p_output_characters: null,
            p_status: "error",
            p_uncertain: true,
          },
        );
        if (neuronSettleError) console.error("StudyAI Neurons uncertainty recording failed:", neuronSettleError.message);
      }
      const { error: completeError } = await args.adminClient.rpc(
        "complete_gemini_api_request",
        {
          p_request_id: requestId,
          p_status: "error",
          p_prompt_tokens: estimatedInputTokens,
          p_output_tokens: 0,
          p_provider_status: null,
          p_error_code: lastErrorCode,
        },
      );
      if (completeError) console.error(`${provider} usage completion failed:`, completeError.message);
      console.warn("StudyAI mentor provider transport failure:", lastErrorCode);
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    blocked: false,
    response: new Response(JSON.stringify({
      error: "Gemini・Groq・Cloudflareのいずれからも回答を取得できませんでした。",
      code: "AI_PROVIDERS_UNAVAILABLE",
      failureCode: lastErrorCode,
      providerStatus: lastProviderStatus,
      retryable: true,
    }), {
      status: lastProviderStatus === 429 ? 429 : 503,
      headers: { "Content-Type": "application/json" },
    }),
    quota: null,
    provider: "none",
    model: "",
  };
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
    const model = Deno.env.get("CLOUDFLARE_MODEL") || "@cf/zai-org/glm-4.7-flash"
    if (!url || !anon || !serviceRoleKey) return json({ error: "Supabase configuration missing." }, 500)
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
    if (!["challenge", "improvement_plan"].includes(body?.mode) && (!diagnostics || privateData(diagnostics))) return json({ error: "分析データが空、または個人情報を含むため送信できません。" }, 400)

    if (body?.mode === "challenge") {
      const lesson = body?.lesson && typeof body.lesson === "object" ? body.lesson : {}
      const title = clean(lesson.title, 160)
      const lessonContent = typeof lesson.lesson === "string"
        ? lesson.lesson
        : lesson.lesson && typeof lesson.lesson === "object" && typeof lesson.lesson.lesson === "string"
        ? lesson.lesson.lesson
        : ""
      const lessonText = clean(lessonContent, 3500)
      const previousCritique = clean(lesson.critique, 1200)
      if (!title || !lessonText || privateData(lessonText) || privateData(previousCritique)) return json({ error: "反論対象が空、または個人情報を含むため処理できません。" }, 400)
      const challengePrompt = [
        "あなたはStudyAIの独立した反証・検証担当です。次のCloudflare AIメンターの提案を、賛成することを目的にせず疑って検討してください。",
        "前提・根拠不足・適用範囲・反例・失敗条件を具体的に指摘してください。ただし反対自体を目的にせず、妥当なら妥当と認めてください。",
        "未確認の事実や実験結果を捏造せず、推測と確認済み事項を区別してください。コード変更やテスト実行をしたと主張してはいけません。",
        "最後にユーザーへ返す自然な日本語の返信を作成してください。JSONだけを返してください。",
        JSON.stringify({ position: "StudyAIの暫定的な立場", evidence_checks: ["根拠・前提の点検"], counterexamples: ["反例・失敗条件"], verdict: "support|revise|reject|insufficient_evidence", verdict_reason: "判断理由", tests: ["次の比較テスト"], reply: "ユーザーへの返信", confidence: "high|medium|low" }),
        "提案タイトル: " + title,
        "提案領域: " + (clean(lesson.domain, 80) || "overall"),
        "Cloudflare AIメンターの提案: " + lessonText,
        "これまでの反論: " + (previousCritique || "なし"),
      ].join("\n")
      const trackedCall = await trackedGeminiRequest({ adminClient, userId: user.id, feature: "mentor_counterargument", model, prompt: challengePrompt, generationConfig: { temperature: 0.2, maxOutputTokens: 1500, responseMimeType: "application/json" }, timeoutMs: 30000, forceCloudflare: true })
      if (trackedCall.blocked) {
        const managerUnavailable = trackedCall.quota?.reason === "usage_manager_unavailable"
        return json({ error: managerUnavailable ? "AI使用量管理に接続できません。" : "StudyAIのAI利用上限に達しました。", code: managerUnavailable ? "STUDYAI_USAGE_MANAGER_UNAVAILABLE" : "STUDYAI_QUOTA_LIMIT", quota: trackedCall.quota }, managerUnavailable ? 503 : 429)
      }
      if (!trackedCall.response.ok) return json({ error: "StudyAIの反論生成に失敗しました。", providerStatus: trackedCall.response.status }, 502)
      const result = await trackedCall.response.json()
      const raw = result?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("").trim()
      let challenge: any
      try { challenge = JSON.parse(raw || "") } catch { return json({ error: "自動反論をJSONとして読み取れませんでした。" }, 502) }
      const verdicts = ["support", "revise", "reject", "insufficient_evidence"]
      if (!challenge?.position || !challenge?.reply || !verdicts.includes(challenge.verdict)) return json({ error: "自動反論の回答形式が不完全です。" }, 502)
      const cleanList = (value: unknown) => Array.isArray(value) ? value.filter((v: any) => typeof v === "string").slice(0, 5).map((v: string) => clean(v, 220)) : []
      return json({ success: true, provider: trackedCall.provider || "cloudflare", model: trackedCall.model || model, challenge: { position: clean(challenge.position, 700), evidence_checks: cleanList(challenge.evidence_checks), counterexamples: cleanList(challenge.counterexamples), verdict: challenge.verdict, verdict_reason: clean(challenge.verdict_reason, 500), tests: cleanList(challenge.tests), reply: clean(challenge.reply, 900), confidence: ["high", "medium", "low"].includes(challenge.confidence) ? challenge.confidence : "low" } })
    }

    if (body?.mode === "improvement_plan") {
      const lesson = body?.lesson && typeof body.lesson === "object" ? body.lesson : {};
      const challenge = body?.challenge && typeof body.challenge === "object" ? body.challenge : {};
      const lessonContent = typeof lesson.lesson === "string" ? lesson.lesson : lesson.lesson && typeof lesson.lesson === "object" && typeof lesson.lesson.lesson === "string" ? lesson.lesson.lesson : "";
      const lessonText = clean(lessonContent, 3500);
      const challengeText = JSON.stringify(challenge).slice(0, 5000);
      if (!clean(lesson.title, 160) || !lessonText || !challenge.verdict || privateData(lessonText) || privateData(challengeText)) return json({ error: "改善計画の材料が不足しているか、個人情報が含まれています。" }, 400);
      const planPrompt = [
        "あなたはStudyAIの改善計画設計担当です。メンター提案と独立反論の両方を読み、反論で指摘された弱点を解消する、実行可能で小さく検証可能な改善計画を作ってください。",
        "事実と仮説を区別し、未実施のテストを実施済みと表現しないでください。コードを書いたり変更したりせず、実装前の計画だけを作成してください。",
        "大規模変更を避け、現状維持との比較、測定指標、成功条件、失敗時のロールバック案を含めてください。JSONのみで回答してください。",
        JSON.stringify({ title:"改善計画の題名", objective:"解決する問題", changes:["変更候補"], steps:["実施手順"], tests:["比較テスト"], metrics:["測定指標"], acceptance_criteria:["採用条件"], risks:["残るリスク"], rollback:"失敗時の戻し方", scope:"小さく限定した対象", confidence:"high|medium|low" }),
        "元の提案: " + lesson.title + "\n" + lessonText,
        "独立反論: " + challengeText,
      ].join("\n");
      const trackedCall = await trackedGeminiRequest({ adminClient, userId: user.id, feature: "mentor_improvement_plan", model, prompt: planPrompt, generationConfig: { temperature: 0.2, maxOutputTokens: 1800, responseMimeType: "application/json" }, timeoutMs: 30000, forceCloudflare: true });
      if (trackedCall.blocked) {
        const managerUnavailable = trackedCall.quota?.reason === "usage_manager_unavailable";
        return json({ error: managerUnavailable ? "AI使用量管理に接続できません。" : "StudyAIのAI利用上限に達しました。", code: managerUnavailable ? "STUDYAI_USAGE_MANAGER_UNAVAILABLE" : "STUDYAI_QUOTA_LIMIT", quota: trackedCall.quota }, managerUnavailable ? 503 : 429);
      }
      if (!trackedCall.response.ok) return json({ error: "改善計画の生成に失敗しました。", providerStatus: trackedCall.response.status }, 502);
      const result = await trackedCall.response.json();
      const raw = result?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("").trim();
      let plan: any;
      try { plan = JSON.parse(raw || ""); } catch { return json({ error: "改善計画をJSONとして読み取れませんでした。" }, 502); }
      if (!plan?.title || !plan?.objective || !plan?.rollback) return json({ error: "改善計画の回答形式が不完全です。" }, 502);
      const cleanList = (value: unknown) => Array.isArray(value) ? value.filter((v: any) => typeof v === "string").slice(0, 6).map((v: string) => clean(v, 260)) : [];
      return json({ success: true, provider: trackedCall.provider || "cloudflare", model: trackedCall.model || model, plan: { title: clean(plan.title, 160), objective: clean(plan.objective, 500), changes: cleanList(plan.changes), steps: cleanList(plan.steps), tests: cleanList(plan.tests), metrics: cleanList(plan.metrics), acceptance_criteria: cleanList(plan.acceptance_criteria), risks: cleanList(plan.risks), rollback: clean(plan.rollback, 500), scope: clean(plan.scope, 240), confidence: ["high", "medium", "low"].includes(plan.confidence) ? plan.confidence : "low" } });
    }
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
      forceCloudflare: true,
    })
    if (trackedCall.blocked) {
      const managerUnavailable = trackedCall.quota?.reason === "usage_manager_unavailable"
      return json({
        error: managerUnavailable ? "AI使用量管理に接続できません。" : "StudyAIのAI利用上限に達しました。",
        code: managerUnavailable ? "STUDYAI_USAGE_MANAGER_UNAVAILABLE" : "STUDYAI_QUOTA_LIMIT",
        quota: trackedCall.quota,
      }, managerUnavailable ? 503 : 429)
    }
    const response = trackedCall.response
    if (!response.ok) return json({ error: "Cloudflare AI mentor request failed.", providerStatus: response.status }, 502)
    const result = await response.json()
    const raw = result?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("").trim()
    let lesson: any
    try { lesson = JSON.parse(raw || "") } catch { return json({ error: "Cloudflare AIの回答をJSONとして読み取れませんでした。" }, 502) }
    if (!lesson?.title || !lesson?.lesson || lesson.do_not_lock_in !== true) return json({ error: "Cloudflare AIの回答形式が不完全です。" }, 502)
    return json({ success: true, lesson, provider: trackedCall.provider || "cloudflare", model: trackedCall.model || model })
  } catch (error) {
    console.error("StudyAI mentor error:", error)
    return json({ error: error instanceof Error ? error.message : "Internal server error." }, 500)
  }
})
