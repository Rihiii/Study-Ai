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
    if (!["challenge", "improvement_plan"].includes(body?.mode) && (!diagnostics || privateData(diagnostics))) return json({ error: "分析データが空、または個人情報を含むため送信できません。" }, 400)

    if (body?.mode === "skill_proposal") {
      if (!diagnostics || privateData(diagnostics)) {
        return json({ error: "スキル生成用の診断情報が空、または個人情報を含んでいます。" }, 400)
      }
      const skillPrompt = [
        "あなたはStudyAIの能力開発AIです。診断情報から、StudyAI独自COREで安全に実行できる小さな学習支援スキルを1つ提案してください。",
        "許可されるスキル形式は phrase_response のみです。JavaScript、SQL、HTML、外部通信、ファイル操作、ツール呼び出し、コード実行を含めてはいけません。",
        "ユーザーの質問に対して明確に有用で、発火条件が狭く、誤反応しにくいものだけを作ってください。一般的な挨拶や何にでも一致する短い語句をトリガーにしないでください。",
        "definition は {kind:'phrase_response', triggerPhrases:string[], response:string} とし、triggerPhrases は1〜8個、responseは日本語で1200文字以内にしてください。",
        "test_cases は最低6件。意図した質問に一致する positive cases と、似ているが対象外の negative cases の両方を含め、各項目に name,input,expectedMatch(boolean) を設定してください。",
        "skill_key は英小文字と数字とアンダースコアのみ、先頭は英小文字、3〜80文字にしてください。JSONだけを返してください。",
        JSON.stringify({
          skill_key: "study_planning_basics",
          title: "学習計画の整理",
          description: "学習計画を立てたいという明確な依頼に対して、短い実行手順を返す",
          definition: { kind: "phrase_response", triggerPhrases: ["勉強の計画を立てて"], response: "まず今日取り組む教科と時間を決めよう。" },
          test_cases: [
            { name: "対象の依頼", input: "今日の勉強の計画を立てて", expectedMatch: true },
            { name: "言い換え", input: "勉強の計画を作って", expectedMatch: true },
            { name: "無関係な質問", input: "こんにちは", expectedMatch: false },
            { name: "似た語だが対象外", input: "計画という言葉の意味を教えて", expectedMatch: false },
            { name: "別分野", input: "数学の問題を出して", expectedMatch: false },
            { name: "空白・表記揺れ", input: "今日 勉強の計画を立てて", expectedMatch: true }
          ]
        }),
        "診断情報:",
        diagnostics,
      ].join("\\n")
      const trackedCall = await trackedGeminiRequest({
        adminClient,
        userId: user.id,
        feature: "mentor_skill_proposal",
        model,
        prompt: skillPrompt,
        generationConfig: { temperature: 0.15, maxOutputTokens: 1300, responseMimeType: "application/json" },
        timeoutMs: 30000,
      })
      if (trackedCall.blocked) {
        const managerUnavailable = trackedCall.quota?.reason === "usage_manager_unavailable"
        return json({ error: managerUnavailable ? "Gemini使用量管理に接続できません。" : "StudyAIのGemini利用上限に達しました。", code: managerUnavailable ? "STUDYAI_USAGE_MANAGER_UNAVAILABLE" : "STUDYAI_QUOTA_LIMIT", quota: trackedCall.quota }, managerUnavailable ? 503 : 429)
      }
      if (!trackedCall.response.ok) return json({ error: "スキル案の生成に失敗しました。", providerStatus: trackedCall.response.status }, 502)
      const result = await trackedCall.response.json()
      const raw = result?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("").trim()
      let proposal: any
      try { proposal = JSON.parse(raw || "") } catch { return json({ error: "スキル案をJSONとして読み取れませんでした。" }, 502) }
      const definition = proposal?.definition
      const key = typeof proposal?.skill_key === "string" ? proposal.skill_key : ""
      const triggers = definition?.triggerPhrases
      const tests = proposal?.test_cases
      if (!/^[a-z][a-z0-9_]{2,79}$/.test(key) ||
          typeof proposal?.title !== "string" || !proposal.title.trim() || proposal.title.length > 120 ||
          typeof proposal?.description !== "string" || proposal.description.length > 500 ||
          definition?.kind !== "phrase_response" ||
          !Array.isArray(triggers) || triggers.length < 1 || triggers.length > 8 ||
          triggers.some((item: any) => typeof item !== "string" || !item.trim() || item.length > 80) ||
          typeof definition?.response !== "string" || !definition.response.trim() || definition.response.length > 1200 ||
          !Array.isArray(tests) || tests.length < 6 || tests.length > 30 ||
          tests.some((item: any) => !item || typeof item.input !== "string" || typeof item.expectedMatch !== "boolean" || item.input.length > 240)) {
        return json({ error: "生成されたスキル案が安全な形式の条件を満たしません。" }, 502)
      }
      const positiveCount = tests.filter((item: any) => item.expectedMatch === true).length
      const negativeCount = tests.filter((item: any) => item.expectedMatch === false).length
      if (positiveCount < 2 || negativeCount < 2) return json({ error: "スキル案には正例と負例をそれぞれ2件以上含める必要があります。" }, 502)
      return json({
        success: true,
        model,
        proposal: {
          skill_key: key,
          title: clean(proposal.title, 120),
          description: clean(proposal.description, 500),
          definition: {
            kind: "phrase_response",
            triggerPhrases: triggers.map((item: string) => clean(item, 80)),
            response: clean(definition.response, 1200),
          },
          test_cases: tests.map((item: any, index: number) => ({
            name: clean(item.name, 100) || `テスト ${index + 1}`,
            input: clean(item.input, 240),
            expectedMatch: item.expectedMatch,
          })),
        },
      })
    }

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
        "あなたはStudyAIの独立した反証・検証担当です。次のGeminiメンターの提案を、賛成することを目的にせず疑って検討してください。",
        "前提・根拠不足・適用範囲・反例・失敗条件を具体的に指摘してください。ただし反対自体を目的にせず、妥当なら妥当と認めてください。",
        "未確認の事実や実験結果を捏造せず、推測と確認済み事項を区別してください。コード変更やテスト実行をしたと主張してはいけません。",
        "最後にユーザーへ返す自然な日本語の返信を作成してください。JSONだけを返してください。",
        JSON.stringify({ position: "StudyAIの暫定的な立場", evidence_checks: ["根拠・前提の点検"], counterexamples: ["反例・失敗条件"], verdict: "support|revise|reject|insufficient_evidence", verdict_reason: "判断理由", tests: ["次の比較テスト"], reply: "ユーザーへの返信", confidence: "high|medium|low" }),
        "提案タイトル: " + title,
        "提案領域: " + (clean(lesson.domain, 80) || "overall"),
        "Geminiメンターの提案: " + lessonText,
        "これまでの反論: " + (previousCritique || "なし"),
      ].join("\n")
      const trackedCall = await trackedGeminiRequest({ adminClient, userId: user.id, feature: "mentor_counterargument", model, prompt: challengePrompt, generationConfig: { temperature: 0.2, maxOutputTokens: 1500, responseMimeType: "application/json" }, timeoutMs: 30000 })
      if (trackedCall.blocked) {
        const managerUnavailable = trackedCall.quota?.reason === "usage_manager_unavailable"
        return json({ error: managerUnavailable ? "Gemini使用量管理に接続できません。" : "StudyAIのGemini利用上限に達しました。", code: managerUnavailable ? "STUDYAI_USAGE_MANAGER_UNAVAILABLE" : "STUDYAI_QUOTA_LIMIT", quota: trackedCall.quota }, managerUnavailable ? 503 : 429)
      }
      if (!trackedCall.response.ok) return json({ error: "StudyAIの反論生成に失敗しました。", providerStatus: trackedCall.response.status }, 502)
      const result = await trackedCall.response.json()
      const raw = result?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("").trim()
      let challenge: any
      try { challenge = JSON.parse(raw || "") } catch { return json({ error: "自動反論をJSONとして読み取れませんでした。" }, 502) }
      const verdicts = ["support", "revise", "reject", "insufficient_evidence"]
      if (!challenge?.position || !challenge?.reply || !verdicts.includes(challenge.verdict)) return json({ error: "自動反論の回答形式が不完全です。" }, 502)
      const cleanList = (value: unknown) => Array.isArray(value) ? value.filter((v: any) => typeof v === "string").slice(0, 5).map((v: string) => clean(v, 220)) : []
      return json({ success: true, model, challenge: { position: clean(challenge.position, 700), evidence_checks: cleanList(challenge.evidence_checks), counterexamples: cleanList(challenge.counterexamples), verdict: challenge.verdict, verdict_reason: clean(challenge.verdict_reason, 500), tests: cleanList(challenge.tests), reply: clean(challenge.reply, 900), confidence: ["high", "medium", "low"].includes(challenge.confidence) ? challenge.confidence : "low" } })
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
      const trackedCall = await trackedGeminiRequest({ adminClient, userId: user.id, feature: "mentor_improvement_plan", model, prompt: planPrompt, generationConfig: { temperature: 0.2, maxOutputTokens: 1800, responseMimeType: "application/json" }, timeoutMs: 30000 });
      if (trackedCall.blocked) {
        const managerUnavailable = trackedCall.quota?.reason === "usage_manager_unavailable";
        return json({ error: managerUnavailable ? "Gemini使用量管理に接続できません。" : "StudyAIのGemini利用上限に達しました。", code: managerUnavailable ? "STUDYAI_USAGE_MANAGER_UNAVAILABLE" : "STUDYAI_QUOTA_LIMIT", quota: trackedCall.quota }, managerUnavailable ? 503 : 429);
      }
      if (!trackedCall.response.ok) return json({ error: "改善計画の生成に失敗しました。", providerStatus: trackedCall.response.status }, 502);
      const result = await trackedCall.response.json();
      const raw = result?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("").trim();
      let plan: any;
      try { plan = JSON.parse(raw || ""); } catch { return json({ error: "改善計画をJSONとして読み取れませんでした。" }, 502); }
      if (!plan?.title || !plan?.objective || !plan?.rollback) return json({ error: "改善計画の回答形式が不完全です。" }, 502);
      const cleanList = (value: unknown) => Array.isArray(value) ? value.filter((v: any) => typeof v === "string").slice(0, 6).map((v: string) => clean(v, 260)) : [];
      return json({ success: true, model, plan: { title: clean(plan.title, 160), objective: clean(plan.objective, 500), changes: cleanList(plan.changes), steps: cleanList(plan.steps), tests: cleanList(plan.tests), metrics: cleanList(plan.metrics), acceptance_criteria: cleanList(plan.acceptance_criteria), risks: cleanList(plan.risks), rollback: clean(plan.rollback, 500), scope: clean(plan.scope, 240), confidence: ["high", "medium", "low"].includes(plan.confidence) ? plan.confidence : "low" } });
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
