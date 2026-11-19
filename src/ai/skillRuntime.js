import { supabase } from '../supabase'
import { evaluateStructuredSkill } from './structuredSkillEngine'

let activeSkillCache = null
let activeSkillCacheAt = 0
let activeSkillRequest = null
const CACHE_TTL_MS = 30000

export async function loadActiveStructuredSkills({ force = false } = {}) {
  if (!force && activeSkillCache && Date.now() - activeSkillCacheAt < CACHE_TTL_MS) {
    return activeSkillCache
  }
  if (!force && activeSkillRequest) return activeSkillRequest

  activeSkillRequest = (async () => {
    const { data, error } = await supabase
      .from('studyai_skill_registry')
      .select('skill_key, version, title, description, definition')
      .eq('is_active', true)
      .order('version', { ascending: false })
      .limit(100)
    if (error) throw error

    const newestByKey = new Map()
    for (const row of data || []) {
      if (!row?.skill_key || !row?.definition || newestByKey.has(row.skill_key)) continue
      newestByKey.set(row.skill_key, row)
    }
    activeSkillCache = [...newestByKey.values()]
    activeSkillCacheAt = Date.now()
    return activeSkillCache
  })()

  try {
    return await activeSkillRequest
  } finally {
    activeSkillRequest = null
  }
}

export async function resolveActiveStructuredSkill(message) {
  const skills = await loadActiveStructuredSkills()
  for (const skill of skills) {
    const result = evaluateStructuredSkill(skill.definition, message)
    if (result.matched && result.response) {
      return {
        skillKey: skill.skill_key,
        version: skill.version,
        title: skill.title,
        response: result.response,
        matchedTrigger: result.matchedTrigger,
      }
    }
  }
  return null
}

export function clearStructuredSkillCache() {
  activeSkillCache = null
  activeSkillCacheAt = 0
}
