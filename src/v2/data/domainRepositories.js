/**
 * Domain-specific Supabase boundaries used by AI learning and host tools.
 * RPC names and query shapes intentionally mirror the live database contract.
 */

/**
 * @param {import('@supabase/supabase-js').SupabaseClient<import('../../types/database.types').Database>} client
 */
export function createKnowledgeRepository(client) {
  if (!client) throw new Error('Supabase client is required.')

  return {
    findPersonalKnowledge(userId, knowledgeType, content) {
      return client
        .from('personal_knowledge')
        .select('id')
        .eq('user_id', userId)
        .eq('knowledge_type', knowledgeType)
        .eq('content', content)
        .maybeSingle()
    },

    updatePersonalKnowledge(id, fields) {
      return client
        .from('personal_knowledge')
        .update(fields)
        .eq('id', id)
        .select()
        .single()
    },

    insertPersonalKnowledge(record) {
      return client
        .from('personal_knowledge')
        .insert(record)
        .select()
        .single()
    },

    listPersonalKnowledge(limit, knowledgeType) {
      let request = client
        .from('personal_knowledge')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(limit)
      if (knowledgeType) request = request.eq('knowledge_type', knowledgeType)
      return request
    },

    listApprovedSharedKnowledge(limit, knowledgeType) {
      let request = client
        .from('shared_knowledge')
        .select('*')
        .eq('status', 'approved')
        .order('created_at', { ascending: false })
        .limit(limit)
      if (knowledgeType) request = request.eq('knowledge_type', knowledgeType)
      return request
    },

    insertSharedKnowledge(record) {
      return client
        .from('shared_knowledge')
        .insert(record)
        .select()
        .single()
    },
  }
}

/**
 * @param {import('@supabase/supabase-js').SupabaseClient<import('../../types/database.types').Database>} client
 */
export function createMentorRepository(client) {
  if (!client) throw new Error('Supabase client is required.')

  return {
    insertLesson(record) {
      return client
        .from('studyai_mentor_lessons')
        .insert(record)
        .select('*')
        .single()
    },

    updateLesson(id, userId, updates) {
      return client
        .from('studyai_mentor_lessons')
        .update(updates)
        .eq('id', id)
        .eq('user_id', userId)
        .select('*')
        .single()
    },

    listLessons(limit) {
      return client
        .from('studyai_mentor_lessons')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit)
    },

    createSkillProposal(payload) {
      return client.rpc('create_studyai_skill_proposal', payload)
    },

    testSkillProposal(proposalId) {
      return client.rpc('test_studyai_skill_proposal', {
        p_proposal_id: proposalId,
      })
    },

    listSkillProposals(limit) {
      return client
        .from('studyai_skill_proposals')
        .select('id,skill_key,title,description,status,validation_report,created_at,updated_at')
        .order('created_at', { ascending: false })
        .limit(limit)
    },

    adoptSkillProposal(proposalId) {
      return client.rpc('adopt_studyai_skill_proposal', {
        p_proposal_id: proposalId,
      })
    },
  }
}

/**
 * @param {import('@supabase/supabase-js').SupabaseClient<import('../../types/database.types').Database>} client
 */
export function createUsageRepository(client) {
  if (!client) throw new Error('Supabase client is required.')

  return {
    getNeuronUsageSummary() {
      return client.rpc('get_cloudflare_neuron_usage_summary')
    },

    getGeminiUsageSummary() {
      return client.rpc('get_gemini_usage_summary')
    },

    getGeminiUsageHistory() {
      return client.rpc('get_gemini_usage_history')
    },

    listActiveSkills() {
      return client.rpc('list_active_studyai_skills')
    },
  }
}
