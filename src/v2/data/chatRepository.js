/**
 * Chat persistence boundary for StudyAI V2.
 * Chat sessions remain represented by metadata.session_id in chat_messages;
 * this intentionally preserves the existing database contract.
 */

/**
 * @param {import('@supabase/supabase-js').SupabaseClient<import('../../types/database.types').Database>} client
 */
export function createChatRepository(client) {
  if (!client) throw new Error('Supabase client is required.')

  return {
    listMessages(userId) {
      return client
        .from('chat_messages')
        .select('id, role, content, metadata, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(1000)
    },

    listAnswerRecords(userId) {
      return client
        .from('study_records')
        .select('question_id, is_correct, created_at, question_snapshot')
        .eq('user_id', userId)
        .not('question_id', 'is', null)
        .order('created_at', { ascending: false })
        .limit(1000)
    },

    getMemory(userId, includeUpdatedAt = true) {
      return client
        .from('chat_memories')
        .select(includeUpdatedAt ? 'memory, updated_at' : 'memory')
        .eq('user_id', userId)
        .maybeSingle()
    },

    updateMemory(userId, memory, updatedAt) {
      return client
        .from('chat_memories')
        .update({ memory, updated_at: updatedAt })
        .eq('user_id', userId)
    },

    insertMemory(userId, memory, updatedAt) {
      return client
        .from('chat_memories')
        .insert({ user_id: userId, memory, updated_at: updatedAt })
    },

    insertMessagePair(userId, messages, returnSavedRows = false) {
      const request = client.from('chat_messages').insert(
        messages.map((message) => ({
          user_id: userId,
          role: message.role,
          content: message.content,
          metadata: message.metadata,
        }))
      )
      return returnSavedRows ? request.select('id, role, metadata') : request
    },
  }
}
