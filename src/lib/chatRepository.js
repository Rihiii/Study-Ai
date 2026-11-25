import { supabase } from "./supabase.js";

function clientOrThrow() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

export async function saveChatMessage({ userId, role, content, sessionId }) {
  const client = clientOrThrow();
  const { data, error } = await client
    .from("chat_messages")
    .insert({
      user_id: userId,
      role,
      content,
      metadata: { session_id: sessionId }
    })
    .select("id, role, content, created_at, metadata")
    .single();
  if (error) throw error;
  return data;
}

export async function loadChatSessions(userId, limit = 250) {
  const client = clientOrThrow();
  const { data, error } = await client
    .from("chat_messages")
    .select("id, role, content, created_at, metadata")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;

  const groups = new Map();
  for (const row of [...(data ?? [])].reverse()) {
    const storedId = row.metadata?.session_id;
    const sessionId = storedId ? String(storedId) : `legacy-${String(row.created_at).slice(0, 10)}`;
    if (!groups.has(sessionId)) groups.set(sessionId, []);
    groups.get(sessionId).push({
      id: row.id,
      role: row.role,
      text: row.content,
      createdAt: row.created_at
    });
  }

  return [...groups.entries()]
    .map(([id, messages]) => ({
      id,
      messages,
      updatedAt: messages[messages.length - 1]?.createdAt ?? ""
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function loadStudyMemory(userId) {
  const client = clientOrThrow();
  const { data, error } = await client.from("chat_memories")
    .select("memory")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data?.memory || "";
}

export async function saveStudyMemory(userId, memory) {
  const client = clientOrThrow();
  const { error } = await client.from("chat_memories").upsert({
    user_id: userId,
    memory: String(memory || "").slice(0, 3000),
    updated_at: new Date().toISOString()
  }, { onConflict: "user_id" });
  if (error) throw error;
}

