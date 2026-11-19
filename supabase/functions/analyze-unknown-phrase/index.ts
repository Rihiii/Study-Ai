
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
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
;

// ==========================================
// StudyAI - Gemini 未知フレーズ分析
// ==========================================

const MODEL = "gemini-3.8-flash";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(
  data: Record<string, unknown>,
  status = 200,
) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

serve(async (req: Request) => {
  // CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      { success: false, error: "POST only" },
      405,
    );
  }

  try {
    // ==========================================
    // 1. 認証確認
    // ==========================================

    const authorization = req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return jsonResponse(
        { success: false, error: "Authentication required" },
        401,
      );
    }

    const token = authorization.substring(7).trim();

    if (!token) {
      return jsonResponse(
        { success: false, error: "Invalid authorization token" },
        401,
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      console.error("Supabase environment variables are missing");

      return jsonResponse(
        { success: false, error: "Server configuration error" },
        500,
      );
    }

    if (!geminiApiKey) {
      console.error("GEMINI_API_KEY is missing");

      return jsonResponse(
        { success: false, error: "Gemini API is not configured" },
        500,
      );
    }

    const supabase = createClient(
      supabaseUrl,
      supabaseAnonKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    );

    const { data: userData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !userData.user) {
      return jsonResponse(
        { success: false, error: "Invalid or expired session" },
        401,
      );
    }
    
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });


    // ==========================================
    // 2. 入力確認
    // ==========================================

    let body: Record<string, unknown>;

    try {
      body = await req.json();
    } catch {
      return jsonResponse(
        { success: false, error: "Invalid JSON body" },
        400,
      );
    }

    if (
      typeof body.phrase !== "string" ||
      typeof (body.context ?? "") !== "string"
    ) {
      return jsonResponse(
        { success: false, error: "Invalid input format" },
        400,
      );
    }

    const phrase = body.phrase.trim();
    const context = String(body.context ?? "").trim();

    if (!phrase) {
      return jsonResponse(
        { success: false, error: "phrase is required" },
        400,
      );
    }

    if (phrase.length > 500 || context.length > 3000) {
      return jsonResponse(
        { success: false, error: "Input is too long" },
        400,
      );
    }

    // ==========================================
    // 3. Geminiへの分析リクエスト
    // ==========================================

    const prompt = `
あなたはStudyAIの日本語学習支援AIです。

次の未知のフレーズを分析してください。

【分析対象】
${JSON.stringify(phrase)}

【使用された文脈】
${JSON.stringify(context || "文脈なし")}

次の項目を日本語で説明してください。

1. meaning:
   フレーズの意味を、初心者にも分かるように説明する。

2. nuance:
   使われる状況、ニュアンス、注意点を説明する。
   文脈が不足している場合は断定しない。

3. tags:
   関連する学習タグを3個以内で提示する。

不明な情報を事実のように作らないでください。
意味が複数ある場合は、その可能性を説明してください。
必ず指定されたJSON形式で回答してください。
`;

    const trackedCall = await trackedGeminiRequest({
      adminClient,
      userId: userData.user.id,
      feature: "unknown_phrase_analysis",
      model: MODEL,
      prompt,
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 1024,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            meaning: { type: "STRING" },
            nuance: { type: "STRING" },
            tags: { type: "ARRAY", items: { type: "STRING" } },
          },
          required: ["meaning", "nuance", "tags"],
        },
      },
      timeoutMs: 30000,
    });
    if (trackedCall.blocked) {
      const managerUnavailable = trackedCall.quota?.reason === "usage_manager_unavailable";
      return jsonResponse({
        success: false,
        error: managerUnavailable ? "Gemini usage manager unavailable" : "StudyAI Gemini quota limit reached",
        code: managerUnavailable ? "STUDYAI_USAGE_MANAGER_UNAVAILABLE" : "STUDYAI_QUOTA_LIMIT",
        quota: trackedCall.quota,
      }, managerUnavailable ? 503 : 429);
    }
    const geminiResponse = trackedCall.response;

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text();

      console.error(
        "Gemini API error:",
        geminiResponse.status,
        errorText.slice(0, 1000),
      );

      if (geminiResponse.status === 429) {
        return jsonResponse(
          {
            success: false,
            error: "Gemini API rate limit reached",
          },
          429,
        );
      }

      return jsonResponse(
        {
          success: false,
          error: "Gemini analysis failed",
        },
        502,
      );
    }

    // ==========================================
    // 4. Geminiの回答を取得・検証
    // ==========================================

    const result = await geminiResponse.json();

    const analysisText =
      result?.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part.text ?? "")
        .join("")
        .trim();

    if (!analysisText) {
      return jsonResponse(
        {
          success: false,
          error: "Gemini returned an empty response",
        },
        502,
      );
    }

    let analysis: {
      meaning: string;
      nuance: string;
      tags: string[];
    };

    try {
      analysis = JSON.parse(analysisText);
    } catch {
      console.error("Gemini returned invalid JSON");

      return jsonResponse(
        {
          success: false,
          error: "Failed to parse Gemini response",
        },
        502,
      );
    }

    if (
      typeof analysis.meaning !== "string" ||
      typeof analysis.nuance !== "string" ||
      !Array.isArray(analysis.tags) ||
      !analysis.tags.every((tag) => typeof tag === "string")
    ) {
      return jsonResponse(
        {
          success: false,
          error: "Gemini response format is invalid",
        },
        502,
      );
    }

    // ==========================================
    // 5. 成功レスポンス
    // ==========================================

    return jsonResponse({
      success: true,
      received: true,
      phrase,
      context,
      analysis: {
        meaning: analysis.meaning,
        nuance: analysis.nuance,
        tags: analysis.tags.slice(0, 3),
      },
    });

  } catch (error) {
    console.error(
      "analyze-unknown-phrase error:",
      error instanceof Error ? error.message : "Unknown error",
    );

    return jsonResponse(
      {
        success: false,
        error: "Internal server error",
      },
      500,
    );
  }
});
