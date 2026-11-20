import { supabase } from '../supabase'

const CACHE_TTL_MS = 30_000
let cachedUserId = null
let cachedAt = 0
let cachedSkills = []

function normalizeSkillText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\\s　\\p{P}\\p{S}]+/gu, '')
    .trim()
}

function isValidPhraseSkill(skill) {
  const definition = skill?.definition
  return Boolean(
    definition &&
    typeof definition === 'object' &&
    !Array.isArray(definition) &&
    definition.kind === 'phrase_response' &&
    Array.isArray(definition.triggerPhrases) &&
    definition.triggerPhrases.length > 0 &&
    definition.triggerPhrases.length <= 30 &&
    definition.triggerPhrases.every((item) =>
      typeof item === 'string' && item.trim().length > 0 && item.length <= 80
    ) &&
    typeof definition.response === 'string' &&
    definition.response.trim().length > 0 &&
    definition.response.length <= 1200
  )
}

export function matchStudyAISkill(message, skills = []) {
  const normalizedMessage = normalizeSkillText(message)
  if (!normalizedMessage) return null

  const candidates = []
  for (const skill of Array.isArray(skills) ? skills : []) {
    if (skill?.is_active === false || !isValidPhraseSkill(skill)) continue
    for (const phrase of skill.definition.triggerPhrases) {
      const trigger = normalizeSkillText(phrase)
      if (trigger && normalizedMessage.includes(trigger)) {
        candidates.push({ skill, phrase, length: trigger.length })
      }
    }
  }

  candidates.sort((a, b) => b.length - a.length)
  const selected = candidates[0]
  if (!selected) return null

  return {
    matched: true,
    skillKey: String(selected.skill.skill_key || ''),
    skillId: selected.skill.id || null,
    skillVersion: Number(selected.skill.version) || 1,
    triggerPhrase: selected.phrase,
    response: selected.skill.definition.response.trim(),
  }
}

export async function loadActiveStudyAISkills({ forceRefresh = false } = {}) {
  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError) throw authError
  const userId = authData?.user?.id
  if (!userId) return []

  const cacheIsFresh =
    !forceRefresh &&
    cachedUserId === userId &&
    Date.now() - cachedAt < CACHE_TTL_MS

  if (cacheIsFresh) return cachedSkills

  const { data, error } = await supabase.rpc('list_active_studyai_skills')
  if (error) throw error

  cachedUserId = userId
  cachedAt = Date.now()
  cachedSkills = Array.isArray(data)
    ? data.filter(isValidPhraseSkill)
    : []

  return cachedSkills
}

export async function resolveStudyAISkill(message) {
  const skills = await loadActiveStudyAISkills()
  return matchStudyAISkill(message, skills)
}

export function runStudyAISkillSelfTests() {
  const skill = {
    id: 'self-test',
    skill_key: 'study_test_skill',
    version: 1,
    is_active: true,
    definition: {
      kind: 'phrase_response',
      triggerPhrases: ['勉強の計画を立てて', '学習計画'],
      response: 'まず今日の目標を一つ決めよう。',
    },
  }

  const cases = [
    { name: '日本語の完全なトリガー', input: '今日の勉強の計画を立てて', expected: true },
    { name: '別トリガー', input: '学習計画を作りたい', expected: true },
    { name: '空入力', input: '', expected: false },
    { name: '無関係な文章', input: 'こんにちは', expected: false },
    { name: '全角半角と空白の正規化', input: '学 習　計画！', expected: true },
  ]

  const results = cases.map((test) => {
    const actual = Boolean(matchStudyAISkill(test.input, [skill]))
    return { name: test.name, passed: actual === test.expected, expected: test.expected, actual }
  })

  const rejectsMalformedDefinition = !matchStudyAISkill('学習計画', [{
    ...skill,
    definition: { kind: 'javascript', code: 'alert(1)' },
  }])

  results.push({
    name: '未対応の実行コード形式を拒否',
    passed: rejectsMalformedDefinition,
    expected: true,
    actual: rejectsMalformedDefinition,
  })

  return {
    passed: results.filter((item) => item.passed).length,
    total: results.length,
    success: results.every((item) => item.passed),
    results,
  }
}

export function clearStudyAISkillCache() {
  cachedUserId = null
  cachedAt = 0
  cachedSkills = []
}

export async function adoptStudyAISkillProposal(proposalId) {
  if (!proposalId) throw new Error('採用するスキル案が指定されていません。')
  const { data, error } = await supabase.rpc('adopt_studyai_skill_proposal', {
    p_proposal_id: proposalId,
  })
  if (error) throw error
  clearStudyAISkillCache()
  return data
}
