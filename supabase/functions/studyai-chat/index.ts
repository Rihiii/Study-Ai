import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8"
};

type ChatMessage = { role: "user" | "assistant"; text: string };

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers });
}

function tutorPrompt(messages: ChatMessage[]) {
  const system = [
    "あなたはStudyAIの学習アシスタントです。日本語で、親しみやすく正確に回答します。",
    "高校生にも理解できるよう、難しい内容は基礎から段階的に説明してください。",
    "数学・物理では式の意味、途中計算、単位、有効数字を省略しないでください。",
    "学習問題の解説では、答えだけでなく考え方と間違えやすい点も説明してください。",
    "不明な情報を断定せず、必要なら確認してください。回答は読みやすく整理してください。"
  ].join("\n");
  return {
    system,
    conversation: messages.slice(-10).map(message => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.text.slice(0, 5000) }]
    }))
  };
}

async function geminiChat(messages: ChatMessage[], key: string) {
  const model = Deno.env.get("GEMINI_MODEL") || "gemini-3.1-flash-lite";
  const prompt = tutorPrompt(messages);
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: prompt.system }] },
      contents: prompt.conversation,
      generationConfig: { temperature: 0.55, maxOutputTokens: 2048 }
    })
  });
  if (!response.ok) throw new Error("Gemini HTTP " + response.status);
  const data = await response.json();
  const answer = data?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("").trim();
  if (!answer) throw new Error("Geminiから回答が返りませんでした。");
  return answer;
}

async function groqChat(messages: ChatMessage[], key: string) {
  const model = Deno.env.get("GROQ_MODEL") || "llama-3.3-70b-versatile";
  const prompt = tutorPrompt(messages);
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({
      model,
      temperature: 0.55,
      max_tokens: 2048,
      messages: [
        { role: "system", content: prompt.system },
        ...messages.slice(-10).map(message => ({ role: message.role, content: message.text.slice(0, 5000) }))
      ]
    })
  });
  if (!response.ok) throw new Error("Groq HTTP " + response.status);
  const data = await response.json();
  const answer = data?.choices?.[0]?.message?.content?.trim();
  if (!answer) throw new Error("Groqから回答が返りませんでした。");
  return answer;
}

async function cloudflareChat(messages: ChatMessage[], accountId: string, token: string) {
  const model = Deno.env.get("CLOUDFLARE_CHAT_MODEL") || "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  const prompt = tutorPrompt(messages);
  const response = await fetch("https://api.cloudflare.com/client/v4/accounts/" + accountId + "/ai/run/" + model, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({
      messages: [
        { role: "system", content: prompt.system },
        ...messages.slice(-10).map(message => ({ role: message.role, content: message.text.slice(0, 5000) }))
      ]
    })
  });
  if (!response.ok) throw new Error("Cloudflare AI HTTP " + response.status);
  const data = await response.json();
  const answer = (data?.result?.response || data?.result?.output || "").trim();
  if (!answer) throw new Error("Cloudflare AIから回答が返りませんでした。");
  return answer;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return respond({ success: false, error: "POST only" }, 405);
  if (!request.headers.get("Authorization")?.startsWith("Bearer ")) {
    return respond({ success: false, error: "ログインが必要です。" }, 401);
  }

  let body: { message?: unknown; conversation?: unknown };
  try { body = await request.json(); }
  catch { return respond({ success: false, error: "リクエストの形式が正しくありません。" }, 400); }

  const message = String(body.message || "").trim();
  if (!message) return respond({ success: false, error: "メッセージを入力してください。" }, 400);
  if (message.length > 5000) return respond({ success: false, error: "メッセージが長すぎます。" }, 413);

  const previous = Array.isArray(body.conversation) ? body.conversation : [];
  const conversation: ChatMessage[] = previous
    .filter((item): item is { role: string; text: string } => Boolean(item && typeof item === "object"))
    .filter(item => (item.role === "user" || item.role === "assistant") && typeof item.text === "string")
    .slice(-9)
    .map(item => ({ role: item.role as "user" | "assistant", text: item.text.slice(0, 5000) }));
  conversation.push({ role: "user", text: message });

  const failures: string[] = [];
  const geminiKey = Deno.env.get("GEMINI_API_KEY");
  const groqKey = Deno.env.get("GROQ_API_KEY");
  const cfAccount = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
  const cfToken = Deno.env.get("CLOUDFLARE_API_TOKEN");

  if (geminiKey) {
    try { return respond({ success: true, answer: await geminiChat(conversation, geminiKey), generatedBy: "gemini" }); }
    catch (error) { failures.push("Gemini: " + (error instanceof Error ? error.message : "failed")); }
  }
  if (groqKey) {
    try { return respond({ success: true, answer: await groqChat(conversation, groqKey), generatedBy: "groq" }); }
    catch (error) { failures.push("Groq: " + (error instanceof Error ? error.message : "failed")); }
  }
  if (cfAccount && cfToken) {
    try { return respond({ success: true, answer: await cloudflareChat(conversation, cfAccount, cfToken), generatedBy: "cloudflare" }); }
    catch (error) { failures.push("Cloudflare: " + (error instanceof Error ? error.message : "failed")); }
  }

  return respond({
    success: false,
    error: failures.length ? "すべてのAIサービスに接続できませんでした。" : "AIチャット用のAPIキーが設定されていません。",
    providersTried: failures
  }, 503);
});
