import { supabase } from '../../supabase.js'

export const SUPPORTED_STUDYAI_EDGE_FUNCTIONS = Object.freeze([
  'studyai-gemini-assistant',
  'report-unknown-phrase',
  'analyze-unknown-phrase',
  'studyai-gemini-mentor',
  'studyai-skill-builder',
])

const supportedFunctions = new Set(SUPPORTED_STUDYAI_EDGE_FUNCTIONS)

/**
 * Thin client-side boundary for StudyAI Edge Functions.
 *
 * Provider fallback, quota reservation, and token/neuron accounting remain
 * server-owned. The options object is passed through unchanged so existing
 * request payloads and response contracts are preserved during migration.
 */
export function createAIGateway(client) {
  if (typeof client?.functions?.invoke !== 'function') {
    throw new Error('Supabase Functions client is required.')
  }

  return {
    invoke(functionName, options) {
      if (!supportedFunctions.has(functionName)) {
        throw new Error(`Unsupported StudyAI Edge Function: ${String(functionName)}`)
      }
      return client.functions.invoke(functionName, options)
    },
  }
}

export const aiGateway = createAIGateway(supabase)
