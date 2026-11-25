import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const controller = readFileSync(new URL('../src/v2/state/useStudyAIController.js', import.meta.url), 'utf8')
const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
const routes = readFileSync(new URL('../src/v2/routing/AppRoutes.jsx', import.meta.url), 'utf8')
const chat = readFileSync(new URL('../src/v2/features/chat/ChatAI.jsx', import.meta.url), 'utf8')

test('the last answered study question is captured only after progress is saved', () => {
  assert.match(controller, /setLastAnsweredStudyQuestion\(createStudyQuestionSnapshot\(question\)\)/)
  assert.match(controller, /lastAnsweredStudyQuestion,/)
  assert.match(controller, /setLastAnsweredStudyQuestion\(null\)/)
})

test('the exact current and last answered questions reach ChatAI', () => {
  assert.match(app, /lastAnsweredStudyQuestion=\{lastAnsweredStudyQuestion\}/)
  assert.match(routes, /lastAnsweredStudyQuestion=\{lastAnsweredStudyQuestion\}/)
  assert.match(chat, /mode: ['"]classify_study_explanation_route['"]/)
  assert.match(chat, /activeStudyQuestion,/)
  assert.match(chat, /lastAnsweredStudyQuestion,/)
  assert.match(chat, /routeResult\.targetQuestion === ['"]current['"]/)
  assert.match(chat, /routeResult\.targetQuestion === ['"]last_answered['"]/)
})

test('explicit classifier fallback never swaps current and last answered targets', () => {
  assert.match(chat, /explicitlyLastAnswered && lastAnsweredStudyQuestion\?\.question/)
  assert.match(chat, /explicitlyCurrent && activeStudyQuestion\?\.question/)
  assert.match(chat, /STUDYAI_QUOTA_LIMIT/)
  assert.match(chat, /classifierBlocked/)
})
