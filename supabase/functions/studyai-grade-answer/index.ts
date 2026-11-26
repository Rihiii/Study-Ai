import { checkAppUsageLimit, checkProviderUsageLimit, estimateTokens, getAuthenticatedUserId, recordImprovementObservation, recordProviderUsage } from "../_shared/usageLogger.ts";
import { inspectGradeQuality } from "../_shared/gradingQuality.js";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8"
};

type GradeInput = {
  question: string;
  studentAnswer: string;
  referenceAnswer?: string;
  explanation?: string;
  requiredKeywords?: string[];
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function parseGrade(text: string) {
  const cleaned = text.trim().replace(/^\`\`\`(?:json)?/i, "").replace(/\`\`\`$/, "").trim();
  const value = JSON.parse(cleaned);
  if (typeof value.correct !== "boolean") throw new Error("採点結果の形式が正しくありません。");
  return {
    correct: value.correct,
    score: Math.max(0, Math.min(100, Number.isFinite(Number(value.score)) ? Number(value.score) : (value.correct ? 100 : 0))),
    feedback: String(value.feedback || ""),
    missingPoints: Array.isArray(value.missingPoints) ? value.missingPoints.map(String).slice(0, 8) : []
  };
}

async function recordGradeQualityIfNeeded(userId: string, provider: string, grade: ReturnType<typeof parseGrade>, input: GradeInput) {
  const quality = inspectGradeQuality(grade, input);
  if (!quality.suspicious) return;
  await recordImprovementObservation({
    userId,
    signalType: "grading_quality_anomaly",
    priority: "high",
    title: "AI採点結果に整合性の疑い",
    summary: "採点スコア・正誤判定・模範解答との一致などに確認が必要な兆候を検出しました。",
    metrics: { provider, score: grade.score, correct: grade.correct, reasons: quality.reasons,
      missingPointCount: grade.missingPoints.length, requiredKeywordCount: input.requiredKeywords?.length || 0 }
  });
}

function buildPrompt(input: GradeInput) {
  return [
    "あなたは日本の高校学習に詳しい公平な採点者です。",
    "生徒の回答を、問題文・模範解答・解説・必須キーワードと照らして採点してください。",
    "表現の違い、同義語、正しい言い換え、単位や有効数字、数式の等価性を考慮してください。",
    "模範解答と一字一句同じでなくても、必要な意味が正しければ正解にしてください。",
    "重要な概念の欠落、明確な誤り、問いに答えていない場合は不正解または部分点にしてください。",
    "空欄は必ず不正解です。推測で正解にしないでください。",
    "JSONのみで返してください。形式: {\"correct\":boolean,\"score\":number,\"feedback\":string,\"missingPoints\":string[]}",
    "",
    "問題: " + input.question,
    "生徒の回答: " + input.studentAnswer,
    "模範解答: " + (input.referenceAnswer || "未登録"),
    "解説: " + (input.explanation || "なし"),
    "必須キーワード: " + ((input.requiredKeywords || []).join("、") || "指定なし"),
    "",
    "正解判定は score 80 以上を目安にし、correct と整合させてください。"
  ].join("\n");
}

async function requestGemini(prompt: string, apiKey: string) {
  const model = Deno.env.get("GEMINI_MODEL") || "gemini-3.1-flash-lite";
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: 512, responseMimeType: "application/json" }
    })
  });
  if (!response.ok) throw new Error("Gemini HTTP " + response.status);
  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("");
  if (!text) throw new Error("Geminiから採点結果が返りませんでした。");
  return { grade: parseGrade(text), model, promptTokens: Number(data?.usageMetadata?.promptTokenCount) > 0 ? Number(data.usageMetadata.promptTokenCount) : estimateTokens(prompt), outputTokens: Number(data?.usageMetadata?.candidatesTokenCount) > 0 ? Number(data.usageMetadata.candidatesTokenCount) : estimateTokens(text), providerStatus: response.status };
}

async function requestGroq(prompt: string, apiKey: string) {
  const model = Deno.env.get("GROQ_MODEL") || "openai/gpt-oss-20b";
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      max_tokens: 512,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }]
    })
  });
  if (!response.ok) throw new Error("Groq HTTP " + response.status);
  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("Groqから採点結果が返りませんでした。");
  return { grade: parseGrade(text), model, promptTokens: Number(data?.usage?.prompt_tokens) > 0 ? Number(data.usage.prompt_tokens) : estimateTokens(prompt), outputTokens: Number(data?.usage?.completion_tokens) > 0 ? Number(data.usage.completion_tokens) : estimateTokens(text), providerStatus: response.status };
}

async function requestCloudflare(prompt: string, accountId: string, apiToken: string) {
  const model = Deno.env.get("CLOUDFLARE_AI_MODEL") || "@cf/google/gemma-4-26b-a4b-it";
  const response = await fetch("https://api.cloudflare.com/client/v4/accounts/" + accountId + "/ai/run/" + model, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiToken },
    body: JSON.stringify({ messages: [
      { role: "system", content: "Return only valid JSON with correct, score, feedback, and missingPoints." },
      { role: "user", content: prompt }
    ] })
  });
  if (!response.ok) throw new Error("Cloudflare AI HTTP " + response.status);
  const data = await response.json();
  const text = data?.result?.response || data?.result?.output || "";
  if (!text) throw new Error("Cloudflare AIから採点結果が返りませんでした。");
  return { grade: parseGrade(text), model, promptTokens: Number(data?.result?.usage?.prompt_tokens) > 0 ? Number(data.result.usage.prompt_tokens) : estimateTokens(prompt), outputTokens: Number(data?.result?.usage?.completion_tokens) > 0 ? Number(data.result.usage.completion_tokens) : estimateTokens(text), neurons: data?.result?.usage?.neurons ?? (model === "@cf/google/gemma-4-26b-a4b-it" ? Math.ceil(((Number(data?.result?.usage?.prompt_tokens) || 0) * 9091 + (Number(data?.result?.usage?.completion_tokens) || 0) * 27273) / 1000000) : 0), providerStatus: response.status };
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ success: false, error: "POST only" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ success: false, error: "ログインが必要です。" }, 401);
  let userId: string;
  try { userId = await getAuthenticatedUserId(authorization); }
  catch { return json({ success: false, error: "ログイン状態を確認できませんでした。" }, 401); }

  let input: GradeInput;
  try {
    const body = await request.json();
    input = {
      question: String(body.question || "").trim(),
      studentAnswer: String(body.studentAnswer || "").trim(),
      referenceAnswer: String(body.referenceAnswer || "").trim(),
      explanation: String(body.explanation || "").trim(),
      requiredKeywords: Array.isArray(body.requiredKeywords) ? body.requiredKeywords.map(String).slice(0, 30) : []
    };
  } catch {
    return json({ success: false, error: "リクエストの形式が正しくありません。" }, 400);
  }

  if (!input.question || !input.studentAnswer) return json({ success: false, error: "問題文と回答を入力してください。" }, 400);
  if (input.question.length > 5000 || input.studentAnswer.length > 5000 || (input.referenceAnswer || "").length > 5000) {
    return json({ success: false, error: "入力が長すぎます。" }, 413);
  }

  const appLimit = await checkAppUsageLimit();
  if (!appLimit.allowed) return json({ success: false, error: appLimit.error }, 429);

  const prompt = buildPrompt(input);
  const attempts: string[] = [];
  const geminiKey = Deno.env.get("GEMINI_API_KEY");
  const groqKey = Deno.env.get("GROQ_API_KEY");
  const cfAccount = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
  const cfToken = Deno.env.get("CLOUDFLARE_API_TOKEN");

  if (geminiKey) {
    const model = Deno.env.get("GEMINI_MODEL") || "gemini-3.1-flash-lite";
    const limit = await checkProviderUsageLimit("gemini");
    if (!limit.allowed) attempts.push("Gemini: " + limit.error);
    else {
    try {
      const result = await requestGemini(prompt, geminiKey);
      await recordGradeQualityIfNeeded(userId, "gemini", result.grade, input);
      await recordProviderUsage({ userId, provider: "gemini", feature: "explanation_grading", model: result.model, status: "success", promptTokens: result.promptTokens, outputTokens: result.outputTokens, providerStatus: result.providerStatus });
      return json({ success: true, provider: "gemini", ...result.grade });
    } catch (error) {
      const message = error instanceof Error ? error.message : "failed";
      await recordProviderUsage({ userId, provider: "gemini", feature: "explanation_grading", model, status: "failed", errorCode: message });
      attempts.push("Gemini: " + message);
    }
    }
  }
  if (groqKey) {
    const fallbackAppLimit = await checkAppUsageLimit();
    if (!fallbackAppLimit.allowed) return json({ success: false, error: fallbackAppLimit.error }, 429);
    const model = Deno.env.get("GROQ_MODEL") || "openai/gpt-oss-20b";
    const limit = await checkProviderUsageLimit("groq");
    if (!limit.allowed) attempts.push("Groq: " + limit.error);
    else {
    try {
      const result = await requestGroq(prompt, groqKey);
      await recordGradeQualityIfNeeded(userId, "groq", result.grade, input);
      await recordProviderUsage({ userId, provider: "groq", feature: "explanation_grading", model: result.model, status: "success", promptTokens: result.promptTokens, outputTokens: result.outputTokens, providerStatus: result.providerStatus });
      return json({ success: true, provider: "groq", ...result.grade });
    } catch (error) {
      const message = error instanceof Error ? error.message : "failed";
      await recordProviderUsage({ userId, provider: "groq", feature: "explanation_grading", model, status: "failed", errorCode: message });
      attempts.push("Groq: " + message);
    }
    }
  }
  if (cfAccount && cfToken) {
    const fallbackAppLimit = await checkAppUsageLimit();
    if (!fallbackAppLimit.allowed) return json({ success: false, error: fallbackAppLimit.error }, 429);
    const model = Deno.env.get("CLOUDFLARE_AI_MODEL") || "@cf/google/gemma-4-26b-a4b-it";
    const limit = await checkProviderUsageLimit("cloudflare");
    if (!limit.allowed) attempts.push("Cloudflare: " + limit.error);
    else {
    try {
      const result = await requestCloudflare(prompt, cfAccount, cfToken);
      await recordGradeQualityIfNeeded(userId, "cloudflare", result.grade, input);
      await recordProviderUsage({ userId, provider: "cloudflare", feature: "explanation_grading", model: result.model, status: "success", promptTokens: result.promptTokens, outputTokens: result.outputTokens, neurons: result.neurons, outputCharacters: result.grade.feedback.length, providerStatus: result.providerStatus });
      return json({ success: true, provider: "cloudflare", ...result.grade });
    } catch (error) {
      const message = error instanceof Error ? error.message : "failed";
      await recordProviderUsage({ userId, provider: "cloudflare", feature: "explanation_grading", model, status: "failed", errorCode: message });
      attempts.push("Cloudflare: " + message);
    }
    }
  }

  return json({
    success: false,
    error: attempts.length ? "すべてのAI採点サービスに接続できませんでした。" : "AI採点用のAPIキーが設定されていません。",
    providersTried: attempts
  }, 503);
});
