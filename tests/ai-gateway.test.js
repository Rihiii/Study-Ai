import test from 'node:test'
import assert from 'node:assert/strict'
import { createAIGateway, SUPPORTED_STUDYAI_EDGE_FUNCTIONS } from '../src/v2/ai/aiGateway.js'

function createFakeClient() {
  const calls = []
  return {
    calls,
    functions: {
      invoke(name, options) {
        calls.push({ name, options })
        return Promise.resolve({ data: { success: true }, error: null })
      },
    },
  }
}

test('AI gateway preserves all deployed StudyAI Edge Function names', () => {
  assert.deepEqual(SUPPORTED_STUDYAI_EDGE_FUNCTIONS, [
    'studyai-gemini-assistant',
    'report-unknown-phrase',
    'analyze-unknown-phrase',
    'studyai-gemini-mentor',
    'studyai-skill-builder',
  ])
})

test('AI gateway forwards request options without changing payloads', async () => {
  const client = createFakeClient()
  const gateway = createAIGateway(client)
  const options = {
    body: {
      mode: 'explanation_grade',
      question: 'question',
      referenceAnswer: 'reference',
      userAnswer: 'answer',
    },
  }

  const result = await gateway.invoke('studyai-gemini-assistant', options)

  assert.deepEqual(client.calls, [
    { name: 'studyai-gemini-assistant', options },
  ])
  assert.deepEqual(result, { data: { success: true }, error: null })
})

test('AI gateway rejects unknown function names before making a request', () => {
  const client = createFakeClient()
  const gateway = createAIGateway(client)

  assert.throws(
    () => gateway.invoke('unknown-function', { body: {} }),
    /Unsupported StudyAI Edge Function/,
  )
  assert.equal(client.calls.length, 0)
})

test('AI gateway preserves options for every supported function', async () => {
  const client = createFakeClient()
  const gateway = createAIGateway(client)

  for (const name of SUPPORTED_STUDYAI_EDGE_FUNCTIONS) {
    const options = { body: { mode: name } }
    await gateway.invoke(name, options)
    assert.equal(client.calls.at(-1).name, name)
    assert.equal(client.calls.at(-1).options, options)
  }
})
