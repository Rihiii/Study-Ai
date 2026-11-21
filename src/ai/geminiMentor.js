import { supabase } from '../supabase'

const STATUS = new Set(['needs_review', 'testing', 'provisionally_adopted', 'verified', 'rejected', 'retest'])

export async function askGeminiMentor({ domain = 'overall', diagnostics, existingLessons = [] } = {}) {
  const cleanDiagnostics = String(diagnostics || '').trim().slice(0, 7000)
  if (!cleanDiagnostics) throw new Error('StudyAIの診断情報がありません。')
  const { data, error } = await supabase.functions.invoke('studyai-gemini-mentor', {
    body: {
      domain,
      diagnostics: cleanDiagnostics,
      existingLessons: existingLessons.slice(0, 12).map((item) => ({
        title: item.title,
        lesson: item.lesson?.lesson || item.lesson,
        status: item.status,
        critique: item.critique,
      })),
    },
  })
  if (error) throw error
  if (!data?.success || !data.lesson) throw new Error(data?.error || 'Cloudflare AIから有効な教えを受け取れませんでした。')
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('ログインしてください。')
  const { data: saved, error: saveError } = await supabase
    .from('studyai_mentor_lessons')
    .insert({
      user_id: userData.user.id,
      domain: String(data.lesson.domain || domain).slice(0, 80),
      title: String(data.lesson.title).slice(0, 160),
      lesson: data.lesson,
      status: 'needs_review',
      evidence: { evidenceLevel: data.lesson.evidence_level || 'weak', provider: data.provider || 'cloudflare', model: data.model || 'Workers AI' },
    })
    .select('*')
    .single()
  if (saveError) throw saveError
  return saved
}

export async function challengeGeminiMentorLesson(lessonRow) {
  if (!lessonRow?.id || !lessonRow?.lesson) throw new Error('反論対象の教えがありません。')
  const { data, error } = await supabase.functions.invoke('studyai-gemini-mentor', {
    body: { mode: 'challenge', lesson: { title: lessonRow.title, domain: lessonRow.domain, lesson: lessonRow.lesson, critique: lessonRow.critique || '' } },
  })
  if (error) throw error
  if (!data?.success || !data?.challenge) throw new Error(data?.error || '自動反論を作成できませんでした。')
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('ログインしてください。')
  const challenge = data.challenge
  const nextCritique = ['【StudyAI自動反論】', challenge.position || '', '', '【根拠・前提の確認】', ...(challenge.evidence_checks || []), '', '【反例・失敗条件】', ...(challenge.counterexamples || []), '', '【暫定判断】', challenge.verdict + '：' + (challenge.verdict_reason || ''), '', '【次の検証】', ...(challenge.tests || []), '', '【自動返信】', challenge.reply || ''].join('\n').slice(0, 2500)
  const { data: saved, error: saveError } = await supabase.from('studyai_mentor_lessons').update({
    critique: nextCritique,
    outcome: { ...(lessonRow.outcome && typeof lessonRow.outcome === 'object' ? lessonRow.outcome : {}), automatedChallenge: challenge, challengeProvider: data.provider || 'cloudflare', challengeModel: data.model || 'Workers AI', challengedAt: new Date().toISOString() },
    updated_at: new Date().toISOString(),
  }).eq('id', lessonRow.id).eq('user_id', userData.user.id).select('*').single()
  if (saveError) throw saveError
  return saved
}


export async function generateGeminiMentorImprovementPlan(lessonRow) {
  if (!lessonRow?.id || !lessonRow?.lesson) throw new Error('改善計画の対象がありません。')
  const challenge = lessonRow.outcome?.automatedChallenge
  if (!challenge) throw new Error('先に自動反論を実行してください。')
  const { data, error } = await supabase.functions.invoke('studyai-gemini-mentor', {
    body: { mode: 'improvement_plan', lesson: { title: lessonRow.title, domain: lessonRow.domain, lesson: lessonRow.lesson }, challenge },
  })
  if (error) throw error
  if (!data?.success || !data?.plan) throw new Error(data?.error || '改善計画を作成できませんでした。')
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('ログインしてください。')
  const { data: saved, error: saveError } = await supabase.from('studyai_mentor_lessons').update({
    outcome: { ...(lessonRow.outcome && typeof lessonRow.outcome === 'object' ? lessonRow.outcome : {}), improvementPlan: data.plan, improvementPlanProvider: data.provider || 'cloudflare', improvementPlanModel: data.model || 'Workers AI', improvementPlanCreatedAt: new Date().toISOString(), improvementPlanApproval: 'pending' },
    updated_at: new Date().toISOString(),
  }).eq('id', lessonRow.id).eq('user_id', userData.user.id).select('*').single()
  if (saveError) throw saveError
  return saved
}

export async function listGeminiMentorLessons(limit = 20) {
  const { data, error } = await supabase.from('studyai_mentor_lessons')
    .select('*').order('created_at', { ascending: false }).limit(Math.min(50, Math.max(1, limit)))
  if (error) throw error
  return data || []
}

export async function reviewGeminiMentorLesson(id, { status, critique = '', outcome = {} } = {}) {
  if (!STATUS.has(status)) throw new Error('無効な評価状態です。')
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('ログインしてください。')
  const { data, error } = await supabase.from('studyai_mentor_lessons')
    .update({ status, critique: String(critique).slice(0, 2500), outcome, updated_at: new Date().toISOString() })
    .eq('id', id).eq('user_id', userData.user.id).select('*').single()
  if (error) throw error
  return data
}


/**
 * Geminiに安全な構造化スキル案を作らせ、DB側の独立テストまで実行する。
 * テスト合格後も自動採用はせず、ホストによる明示的な採用操作を必要とする。
 */
export async function generateAndTestStudyAISkill({ domain = 'overall', diagnostics = '' } = {}) {
  const cleanDiagnostics = String(diagnostics || '').trim().slice(0, 6000)
  if (!cleanDiagnostics) throw new Error('スキル生成に必要な診断情報がありません。')

  const { data, error } = await supabase.functions.invoke('studyai-skill-builder', {
    body: { domain, diagnostics: cleanDiagnostics },
  })
  if (error) throw error
  if (!data?.success || !data?.proposal) throw new Error(data?.error || 'スキル案を生成できませんでした。')

  const proposal = data.proposal
  const { data: created, error: createError } = await supabase.rpc('create_studyai_skill_proposal', {
    p_skill_key: proposal.skill_key,
    p_title: proposal.title,
    p_description: proposal.description,
    p_definition: proposal.definition,
    p_test_cases: proposal.test_cases,
  })
  if (createError) throw createError

  const proposalId = created?.id
  if (!proposalId) throw new Error('スキル案を保存できませんでした。')

  const { data: validationReport, error: testError } = await supabase.rpc('test_studyai_skill_proposal', {
    p_proposal_id: proposalId,
  })
  if (testError) throw testError

  return { proposal: { ...created, validation_report: validationReport, status: validationReport?.passed ? 'passed' : 'failed' }, validationReport, model: data.model || 'Cloudflare Workers AI' }
}

export async function listStudyAISkillProposals(limit = 20) {
  const { data, error } = await supabase.from('studyai_skill_proposals')
    .select('id,skill_key,title,description,status,validation_report,created_at,updated_at')
    .order('created_at', { ascending: false })
    .limit(Math.min(50, Math.max(1, limit)))
  if (error) throw error
  return data || []
}

export async function adoptStudyAISkillProposal(proposalId) {
  if (!proposalId) throw new Error('採用するスキル案が指定されていません。')
  const { data, error } = await supabase.rpc('adopt_studyai_skill_proposal', {
    p_proposal_id: proposalId,
  })
  if (error) throw error
  return data
}
