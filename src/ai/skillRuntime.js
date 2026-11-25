import { supabase } from '../supabase'
import { createUsageRepository } from '../v2/data/domainRepositories'

const usageRepository = createUsageRepository(supabase)

let activeSkillsCache = []
let lastLoadedAt = 0
let activeSkillsRequest = null

const CACHE_TTL_MS = 60_000
const MAX_SKILLS = 100

function normalizeSkillText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase('ja-JP')
    .replace(/[\s\p{P}\p{S}]+/gu, '')
    .trim()
}

function validateRuntimeSkill(row) {
  const definition = row?.definition
  // list_active_studyai_skills は有効な行だけを返し、is_active列自体は返さない。
  if (row?.is_active === false || !definition || definition.kind !== 'phrase_response') return null
  if (!Array.isArray(definition.triggerPhrases) || typeof definition.response !== 'string') return null

  const triggerPhrases = definition.triggerPhrases
    .filter((value) => typeof value === 'string')
    .map((value) => value.normalize('NFKC').trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 30)
  const response = definition.response.normalize('NFKC').trim().slice(0, 1200)
  if (!triggerPhrases.length || !response) return null

  return {
    id: String(row.id),
    skillKey: String(row.skill_key || ''),
    version: Number(row.version) || 1,
    title: String(row.title || 'StudyAIスキル').slice(0, 120),
    triggerPhrases,
    normalizedTriggers: triggerPhrases.map(normalizeSkillText).filter(Boolean),
    response,
  }
}

/**
 * ホスト承認済みスキルのみを取得する。
 * Geminiの生成物や未検証提案を直接実行せず、DBの有効レジストリを唯一の参照元にする。
 */
export async function refreshActiveStudyAISkills({ force = false } = {}) {
  if (!force && Date.now() - lastLoadedAt < CACHE_TTL_MS) return activeSkillsCache
  if (activeSkillsRequest) return activeSkillsRequest

  activeSkillsRequest = (async () => {
    const { data, error } = await usageRepository.listActiveSkills()
    if (error) throw error
    activeSkillsCache = (Array.isArray(data) ? data : [])
      .map(validateRuntimeSkill)
      .filter(Boolean)
      .slice(0, MAX_SKILLS)
    lastLoadedAt = Date.now()
    return activeSkillsCache
  })()

  try {
    return await activeSkillsRequest
  } finally {
    activeSkillsRequest = null
  }
}

/**
 * 決定論的なフレーズスキルをローカルAIの一般応答に適用する。
 * 問題生成・採点・説明・学習分析などの既存コア意図は上書きしない。
 */
export function applyActiveStudyAISkill(message, fallbackResponse, { intent = 'general' } = {}) {
  if (intent !== 'general') return { applied: false, response: fallbackResponse, skill: null }

  const normalizedMessage = normalizeSkillText(message)
  if (!normalizedMessage) return { applied: false, response: fallbackResponse, skill: null }

  const matched = activeSkillsCache.find((skill) =>
    skill.normalizedTriggers.some((trigger) => trigger && normalizedMessage.includes(trigger))
  )

  if (!matched) return { applied: false, response: fallbackResponse, skill: null }

  return {
    applied: true,
    response: matched.response,
    skill: { id: matched.id, key: matched.skillKey, title: matched.title, version: matched.version },
  }
}

export function getActiveStudyAISkillCacheInfo() {
  return {
    count: activeSkillsCache.length,
    loadedAt: lastLoadedAt ? new Date(lastLoadedAt).toISOString() : null,
  }
}
