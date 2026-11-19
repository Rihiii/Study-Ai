import test from 'node:test'
import assert from 'node:assert/strict'
import {
  evaluateStructuredSkill,
  runStructuredSkillTests,
  validateSkillDefinition,
} from '../src/ai/structuredSkillEngine.js'
import { buildSkillTestCases } from '../src/ai/skillManagement.js'

const greetingSkill = {
  kind: 'phrase_response',
  triggerPhrases: ['こんにちは', 'おはよう'],
  response: 'こんにちは！今日も一緒に勉強しよう。',
}

test('accepts a valid declarative phrase skill', () => {
  assert.equal(validateSkillDefinition(greetingSkill).valid, true)
})

test('matches normalized Japanese trigger phrases', () => {
  const result = evaluateStructuredSkill(greetingSkill, '　こんにちは！！ ')
  assert.equal(result.matched, true)
  assert.match(result.response, /一緒に勉強/)
})

test('does not match unrelated input', () => {
  assert.equal(evaluateStructuredSkill(greetingSkill, '微分を教えて').matched, false)
})

test('rejects executable or unknown definition fields', () => {
  const result = validateSkillDefinition({ ...greetingSkill, code: 'globalThis.pwned = true' })
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((item) => item.code === 'unsupported_key'))
})

test('runs positive and negative behavior cases', () => {
  const report = runStructuredSkillTests(greetingSkill, [
    { name: 'greeting', input: 'こんにちは', expectedMatch: true, expectedResponseContains: '勉強' },
    { name: 'unrelated', input: '積分を教えて', expectedMatch: false },
  ])
  assert.equal(report.passed, true)
  assert.equal(report.passedCount, 2)
  assert.equal(report.failedCount, 0)
})

test('fails a case whose expected behavior is wrong', () => {
  const report = runStructuredSkillTests(greetingSkill, [
    { input: 'こんにちは', expectedMatch: false },
  ])
  assert.equal(report.passed, false)
  assert.equal(report.failedCount, 1)
})

test('builds positive and negative test cases for the skill lab', () => {
  const cases = buildSkillTestCases(['こんにちは'], 'やあ！')
  assert.equal(cases.length, 2)
  assert.equal(cases[0].expectedMatch, true)
  assert.equal(cases[1].expectedMatch, false)
})
