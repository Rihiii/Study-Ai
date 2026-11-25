/**
 * Supabase persistence boundary for StudyAI V2.
 *
 * Keep query shapes and table contracts here. UI components should consume
 * repository methods rather than constructing PostgREST queries themselves.
 * The client is injected so this boundary can be tested with a fake client.
 */

/**
 * @param {import('@supabase/supabase-js').SupabaseClient<import('../../types/database.types').Database>} client
 */
export function createStudyRepository(client) {
  if (!client) throw new Error('Supabase client is required.')

  return {
    listQuestions() {
      return client
        .from('questions')
        .select('id, question_data')
        .order('created_at', { ascending: true })
    },

    listProgress(userId) {
      return client
        .from('question_progress')
        .select('*')
        .eq('user_id', userId)
    },

    listStudyRecords(userId) {
      return client
        .from('study_records')
        .select('question_id, is_correct, created_at, question_snapshot')
        .eq('user_id', userId)
        .not('question_id', 'is', null)
        .order('created_at', { ascending: true })
    },

    seedProgress(rows) {
      return client
        .from('question_progress')
        .upsert(rows, {
          onConflict: 'user_id,question_id',
          ignoreDuplicates: true,
        })
    },

    listTodayRecords(userId, startIso, endIso) {
      return client
        .from('study_records')
        .select('is_correct, created_at')
        .eq('user_id', userId)
        .gte('created_at', startIso)
        .lt('created_at', endIso)
    },

    getStudySettings(userId) {
      return client
        .from('study_settings')
        .select('daily_goal')
        .eq('user_id', userId)
        .maybeSingle()
    },

    saveStudySettings(userId, dailyGoal) {
      return client
        .from('study_settings')
        .upsert(
          { user_id: userId, daily_goal: dailyGoal },
          { onConflict: 'user_id' }
        )
    },

    insertQuestions(rows) {
      return client
        .from('questions')
        .insert(rows)
        .select('id, question_data')
    },

    updateQuestion(questionId, userId, questionData) {
      return client
        .from('questions')
        .update({ question_data: questionData })
        .eq('id', questionId)
        .eq('user_id', userId)
    },

    deleteQuestion(questionId, userId) {
      return client
        .from('questions')
        .delete()
        .eq('id', questionId)
        .eq('user_id', userId)
    },

    deleteQuestionProgress(userId, questionId) {
      return client
        .from('question_progress')
        .delete()
        .eq('user_id', userId)
        .eq('question_id', questionId)
    },

    updateManualReview(userId, questionId, manualReview, updatedAt) {
      return client
        .from('question_progress')
        .update({ manual_review: manualReview, updated_at: updatedAt })
        .eq('user_id', userId)
        .eq('question_id', questionId)
        .select('question_id')
        .maybeSingle()
    },

    updateLastAsked(userId, questionId, askedAt) {
      return client
        .from('question_progress')
        .update({ last_asked_at: askedAt, updated_at: askedAt })
        .eq('user_id', userId)
        .eq('question_id', questionId)
        .select('question_id')
        .maybeSingle()
    },

    upsertProgress(userId, progress) {
      return client
        .from('question_progress')
        .upsert(
          { user_id: userId, ...progress },
          { onConflict: 'user_id,question_id' }
        )
    },

    getProgress(userId, questionId) {
      return client
        .from('question_progress')
        .select('*')
        .eq('user_id', userId)
        .eq('question_id', questionId)
        .maybeSingle()
    },

    findMasteredReplacement(userId, excludeQuestionId) {
      return client
        .from('question_progress')
        .select('*')
        .eq('user_id', userId)
        .eq('mastered', true)
        .eq('manual_review', false)
        .neq('question_id', excludeQuestionId)
        .order('last_asked_at', {
          ascending: true,
          nullsFirst: true,
        })
        .limit(1)
    },

    saveProgressRows(rows) {
      return client
        .from('question_progress')
        .upsert(rows, { onConflict: 'user_id,question_id' })
    },

    insertStudyRecord(record) {
      return client.from('study_records').insert(record)
    },
  }
}

/**
 * @param {import('@supabase/supabase-js').SupabaseClient<import('../../types/database.types').Database>} client
 */
export function createAdminRepository(client) {
  if (!client) throw new Error('Supabase client is required.')

  const proposalSelection = 'id, signal_type, title, priority, impact_score, confidence, risk_level, risk_reason, target_files, summary, implementation_plan, test_plan, code_generation_prompt, status, created_at'
  const codeDraftSelection = 'id, proposal_id, file_path, proposed_code, validation_status, validation_report, status, created_at'

  return {
    listSelfImprovementData(userId) {
      return Promise.all([
        client
          .from('ai_improvement_observations')
          .select('id, signal_type, priority, title, summary, metrics, status, created_at')
          .order('created_at', { ascending: false })
          .limit(2000),
        client
          .from('ai_improvement_proposals')
          .select(proposalSelection)
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(100),
        client
          .from('ai_improvement_code_drafts')
          .select(codeDraftSelection)
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(100),
      ])
    },

    listAiReports() {
      return client
        .from('ai_reports')
        .select('id, phrase, sender_email, created_at')
        .order('created_at', { ascending: false })
    },

    insertProposal(userId, proposal) {
      return client
        .from('ai_improvement_proposals')
        .insert({ user_id: userId, ...proposal })
        .select(proposalSelection)
        .single()
    },

    insertCodeDraft(userId, draft) {
      return client
        .from('ai_improvement_code_drafts')
        .insert({ user_id: userId, ...draft })
        .select(codeDraftSelection)
        .single()
    },

    updateCodeDraftStatus(draftId, userId, status) {
      return client
        .from('ai_improvement_code_drafts')
        .update({ status })
        .eq('id', draftId)
        .eq('user_id', userId)
    },

    updateProposalStatus(proposalId, userId, status) {
      return client
        .from('ai_improvement_proposals')
        .update({ status })
        .eq('id', proposalId)
        .eq('user_id', userId)
    },

    insertObservations(observations) {
      return client.from('ai_improvement_observations').insert(observations)
    },
  }
}
