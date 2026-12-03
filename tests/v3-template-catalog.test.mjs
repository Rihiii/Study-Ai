import test from 'node:test'
import assert from 'node:assert/strict'
import { TEMPLATE_QUESTIONS, validateTemplateCatalog } from '../src-v3/data/templateCatalog.js'

test('V3 template catalogue has 785 valid questions with unique IDs', () => {
  assert.equal(TEMPLATE_QUESTIONS.length, 785, `Expected 785 source questions; received ${TEMPLATE_QUESTIONS.length}`)
  assert.equal(new Set(TEMPLATE_QUESTIONS.map((item) => item.id)).size, TEMPLATE_QUESTIONS.length)
  assert.equal(validateTemplateCatalog(), true)
})

test('template question IDs are all unique and categories are present', () => {
  assert.ok(TEMPLATE_QUESTIONS.length >= 700)
  assert.ok(TEMPLATE_QUESTIONS.some((item) => item.category === '生物'))
  assert.ok(TEMPLATE_QUESTIONS.some((item) => item.category === '歴史'))
})
