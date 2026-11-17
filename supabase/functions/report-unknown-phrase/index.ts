import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  })

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405)
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
    const targetEmail = Deno.env.get("UNKNOWN_PHRASE_REPORT_EMAIL")?.trim().toLowerCase()

    if (!supabaseUrl || !anonKey || !serviceRoleKey || !targetEmail) {
      console.error("Required Edge Function secrets are missing.")
      return jsonResponse({ error: "Server configuration is incomplete." }, 500)
    }

    const authorization = req.headers.get("Authorization")
    if (!authorization?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Authentication required." }, 401)
    }

    const accessToken = authorization.slice("Bearer ".length)
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const {
      data: { user: sender },
      error: authError,
    } = await authClient.auth.getUser(accessToken)

    if (authError || !sender) {
      return jsonResponse({ error: "Invalid login session." }, 401)
    }

    const body = await req.json().catch(() => null)
    const phrase = typeof body?.phrase === "string" ? body.phrase.trim() : ""

    if (!phrase || phrase.length > 2000) {
      return jsonResponse({ error: "Phrase must be between 1 and 2000 characters." }, 400)
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    let targetUser = null
    for (let page = 1; page <= 20; page += 1) {
      const { data, error } = await adminClient.auth.admin.listUsers({
        page,
        perPage: 1000,
      })

      if (error) throw error

      targetUser = data.users.find(
        (candidate) => candidate.email?.trim().toLowerCase() === targetEmail,
      )

      if (targetUser || data.users.length < 1000) break
    }

    if (!targetUser) {
      console.error("Configured report recipient was not found.")
      return jsonResponse({ error: "Report recipient account was not found." }, 404)
    }

    const reportMetadata = {
      type: "unknown_phrase_report",
      report: {
        phrase,
        senderUserId: sender.id,
        senderEmail: sender.email ?? null,
        recipientEmail: targetEmail,
        status: "reported",
        createdAt: new Date().toISOString(),
        source: "chat_fallback_detection",
      },
    }

    const { data: savedMessage, error: insertError } = await adminClient
      .from("chat_messages")
      .insert({
        user_id: targetUser.id,
        role: "assistant",
        content: `📨 未対応フレーズの報告\n\n「${phrase}」\n\n送信元: ${sender.email ?? "メールアドレス非公開"}`,
        metadata: reportMetadata,
      })
      .select("id, user_id, role, metadata, created_at")
      .single()

    if (insertError) throw insertError

    return jsonResponse({
      success: true,
      reportId: savedMessage.id,
      recipientEmail: targetEmail,
    })
  } catch (error) {
    console.error("Unknown phrase report failed:", error)
    return jsonResponse({ error: "Could not save the unknown phrase report." }, 500)
  }
})
