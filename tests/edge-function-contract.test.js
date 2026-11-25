import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const assistant = readFileSync(
  new URL('../supabase/functions/studyai-gemini-assistant/index.ts', import.meta.url),
  'utf8',
)

test('assistant retains the explicit Gemini, Cloudflare, and Groq provider controls', () => {
  assert.match(assistant, /forceGroq\?: boolean/)
  assert.match(assistant, /forceCloudflare\?: boolean/)
  assert.match(assistant, /forceGemini\?: boolean/)
  assert.match(assistant, /preferCloudflare\?: boolean/)
  assert.match(assistant, /args\.preferCloudflare/)
  assert.match(assistant, /groqApiKey/)
})

test('provider usage reservations and completions remain paired', () => {
  assert.match(assistant, /reserve_gemini_api_request/)
  assert.match(assistant, /complete_gemini_api_request/)
  assert.match(assistant, /cloudflare_ai_neuron_usage/)
  assert.match(assistant, /CLOUDFLARE_UNSUPPORTED_INPUT/)
})

test('study explanation routing distinguishes the active and last answered questions', () => {
  assert.match(assistant, /classify_study_explanation_route/)
  assert.match(assistant, /activeStudyQuestion/)
  assert.match(assistant, /lastAnsweredStudyQuestion/)
  assert.match(assistant, /last_answered/)
  assert.match(assistant, /targetQuestion/)
})

test('explanation grading keeps provider rotation and Cloudflare-to-Gemini fallback', () => {
  assert.match(assistant, /body\?\.mode === "explanation_grade"/)
  assert.match(assistant, /next_studyai_explanation_provider/)
  assert.match(assistant, /activeGradingProvider === "cloudflare"/)
  assert.match(assistant, /activeGradingProvider = "gemini"/)
  assert.match(assistant, /gradingFallbackUsed/)
  assert.match(assistant, /"feedback":/)
})

test('question generation and provider diagnostics remain available', () => {
  assert.match(assistant, /generate_questions/)
  assert.match(assistant, /groq_connection_test/)
  assert.match(assistant, /groq_fallback_test/)
  assert.match(assistant, /cloudflare_fallback_test/)
  assert.match(assistant, /generatedBy/)
})
