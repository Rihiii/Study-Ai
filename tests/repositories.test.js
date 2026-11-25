import test from 'node:test'
import assert from 'node:assert/strict'
import { createStudyRepository, createAdminRepository } from '../src/v2/data/repositories.js'
import { createChatRepository } from '../src/v2/data/chatRepository.js'
import { createKnowledgeRepository, createMentorRepository, createUsageRepository } from '../src/v2/data/domainRepositories.js'

function createFakeClient() {
  const calls = []
  const builders = new Map()

  const makeBuilder = (table) => {
    if (builders.has(table)) return builders.get(table)
    const builder = new Proxy({}, {
      get(_target, method) {
        if (method === 'then') {
          return (resolve, reject) => Promise.resolve({ data: [], error: null }).then(resolve, reject)
        }
        return (...args) => {
          calls.push({ kind: 'query', table, method: String(method), args })
          return builder
        }
      },
    })
    builders.set(table, builder)
    return builder
  }

  return {
    calls,
    from(table) {
      calls.push({ kind: 'from', table })
      return makeBuilder(table)
    },
    rpc(name, args) {
      calls.push({ kind: 'rpc', name, args })
      return Promise.resolve({ data: [], error: null })
    },
  }
}

test('study repository keeps question ownership filters', () => {
  const client = createFakeClient()
  const repository = createStudyRepository(client)

  repository.updateQuestion('question-1', 'user-1', { question: 'updated' })

  assert.deepEqual(
    client.calls.filter((call) => call.method === 'eq'),
    [
      { kind: 'query', table: 'questions', method: 'eq', args: ['id', 'question-1'] },
      { kind: 'query', table: 'questions', method: 'eq', args: ['user_id', 'user-1'] },
    ],
  )
})

test('study repository preserves progress upsert conflict key', () => {
  const client = createFakeClient()
  const repository = createStudyRepository(client)

  repository.saveProgressRows([{ user_id: 'user-1', question_id: 'q-1', mastered: true }])

  assert.ok(client.calls.some((call) =>
    call.table === 'question_progress' &&
    call.method === 'upsert' &&
    call.args[1]?.onConflict === 'user_id,question_id'
  ))
})

test('chat repository keeps session metadata on both messages', () => {
  const client = createFakeClient()
  const repository = createChatRepository(client)

  repository.insertMessagePair('user-1', [
    { role: 'user', content: 'question', metadata: { session_id: 'session-1' } },
    { role: 'assistant', content: 'answer', metadata: { session_id: 'session-1' } },
  ])

  const insert = client.calls.find((call) => call.method === 'insert')
  assert.deepEqual(insert.args[0].map((row) => row.metadata.session_id), ['session-1', 'session-1'])
  assert.deepEqual(insert.args[0].map((row) => row.user_id), ['user-1', 'user-1'])
})

test('admin repository uses the existing proposal and draft tables', () => {
  const client = createFakeClient()
  const repository = createAdminRepository(client)

  repository.insertProposal('user-1', { title: 'proposal', signal_type: 'empty_answer' })
  repository.insertCodeDraft('user-1', { proposal_id: 'p-1', file_path: 'src/App.jsx', proposed_code: 'x' })

  assert.deepEqual(
    client.calls.filter((call) => call.kind === 'from').map((call) => call.table),
    ['ai_improvement_proposals', 'ai_improvement_code_drafts'],
  )
})

test('knowledge repository scopes personal knowledge to the current user', () => {
  const client = createFakeClient()
  const repository = createKnowledgeRepository(client)

  repository.findPersonalKnowledge('user-1', 'subject_knowledge', 'photosynthesis')

  assert.ok(client.calls.some((call) =>
    call.table === 'personal_knowledge' &&
    call.method === 'eq' &&
    call.args[0] === 'user_id' &&
    call.args[1] === 'user-1'
  ))
})

test('mentor and usage repositories preserve live RPC names', async () => {
  const client = createFakeClient()
  const mentor = createMentorRepository(client)
  const usage = createUsageRepository(client)

  await mentor.createSkillProposal({ p_skill_key: 'skill-a' })
  await mentor.testSkillProposal('proposal-1')
  await mentor.adoptSkillProposal('proposal-1')
  await usage.getGeminiUsageSummary()
  await usage.getGeminiUsageHistory()
  await usage.getNeuronUsageSummary()
  await usage.listActiveSkills()

  assert.deepEqual(
    client.calls.filter((call) => call.kind === 'rpc').map((call) => call.name),
    [
      'create_studyai_skill_proposal',
      'test_studyai_skill_proposal',
      'adopt_studyai_skill_proposal',
      'get_gemini_usage_summary',
      'get_gemini_usage_history',
      'get_cloudflare_neuron_usage_summary',
      'list_active_studyai_skills',
    ],
  )
})


test('chat history reads remain user-scoped, newest-first, and bounded', () => {
  const client = createFakeClient()
  const repository = createChatRepository(client)

  repository.listMessages('user-1')

  assert.ok(client.calls.some((call) =>
    call.table === 'chat_messages' &&
    call.method === 'select' &&
    call.args[0] === 'id, role, content, metadata, created_at'
  ))
  assert.ok(client.calls.some((call) =>
    call.table === 'chat_messages' &&
    call.method === 'eq' &&
    call.args[0] === 'user_id' &&
    call.args[1] === 'user-1'
  ))
  assert.ok(client.calls.some((call) =>
    call.table === 'chat_messages' &&
    call.method === 'order' &&
    call.args[0] === 'created_at' &&
    call.args[1]?.ascending === false
  ))
  assert.ok(client.calls.some((call) =>
    call.table === 'chat_messages' &&
    call.method === 'limit' &&
    call.args[0] === 1000
  ))
})

test('chat memory reads and writes remain keyed to the authenticated user', () => {
  const client = createFakeClient()
  const repository = createChatRepository(client)

  repository.getMemory('user-1')
  repository.updateMemory('user-1', { learning_style: 'examples-first' }, '2026-11-25T00:00:00Z')
  repository.insertMemory('user-1', { learning_style: 'examples-first' }, '2026-11-25T00:00:00Z')

  assert.ok(client.calls.some((call) =>
    call.table === 'chat_memories' &&
    call.method === 'select' &&
    call.args[0] === 'memory, updated_at'
  ))
  assert.ok(client.calls.some((call) =>
    call.table === 'chat_memories' &&
    call.method === 'update' &&
    call.args[0]?.memory?.learning_style === 'examples-first'
  ))
  assert.ok(client.calls.some((call) =>
    call.table === 'chat_memories' &&
    call.method === 'insert' &&
    call.args[0]?.user_id === 'user-1'
  ))
  assert.equal(
    client.calls.filter((call) => call.table === 'chat_memories' && call.method === 'eq')
      .every((call) => call.args[0] === 'user_id' && call.args[1] === 'user-1'),
    true,
  )
})
