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
