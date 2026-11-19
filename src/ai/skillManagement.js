import { supabase } from '../supabase'
import { validateSkillDefinition } from './structuredSkillEngine'

export async function listSkillProposals() {
  const { data, error } = await supabase
    .from('studyai_skill_proposals')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) throw error
  return data || []
}

export async function listSkillRegistryHistory() {
  const { data, error } = await supabase
    .from('studyai_skill_registry')
    .select('id, skill_key, version, title, description, definition, test_report, source_proposal_id, is_active, adopted_at')
    .order('adopted_at', { ascending: false })
    .limit(100)
  if (error) throw error
  return data || []
}

export function buildSkillTestCases(triggerPhrases, response) {
  const cases = triggerPhrases.map((phrase, index) => ({
    name: 'トリガー一致 ' + (index + 1),
    input: phrase,
    expectedMatch: true,
    expectedResponseContains: response.slice(0, Math.min(24, response.length)),
  }))
  cases.push({
    name: '無関係な文章では反応しない',
    input: 'StudyAI構造化スキル検証用の無関係な文章です。',
    expectedMatch: false,
  })
  return cases
}

export async function createSkillProposal({ skillKey, title, description, definition, testCases }) {
  const validation = validateSkillDefinition(definition)
  if (!validation.valid) {
    throw new Error(validation.errors.map((item) => item.message).join('\n'))
  }
  const { data, error } = await supabase.rpc('create_studyai_skill_proposal', {
    p_skill_key: skillKey,
    p_title: title,
    p_description: description,
    p_definition: definition,
    p_test_cases: testCases,
  })
  if (error) throw error
  return data
}

export async function testSkillProposal(proposalId) {
  const { data, error } = await supabase.rpc('test_studyai_skill_proposal', {
    p_proposal_id: proposalId,
  })
  if (error) throw error
  return data
}

export async function adoptSkillProposal(proposalId) {
  const { data, error } = await supabase.rpc('adopt_studyai_skill_proposal', {
    p_proposal_id: proposalId,
  })
  if (error) throw error
  return data
}

export async function setSkillVersionActive(registryId, active) {
  const { data, error } = await supabase.rpc('set_studyai_skill_version_active', {
    p_registry_id: registryId,
    p_active: active,
  })
  if (error) throw error
  return data
}
