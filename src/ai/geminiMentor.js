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
  if (!data?.success || !data.lesson) throw new Error(data?.error || 'Geminiから有効な教えを受け取れませんでした。')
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
      evidence: { evidenceLevel: data.lesson.evidence_level || 'weak', model: data.model || 'Gemini' },
    })
    .select('*')
    .single()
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
