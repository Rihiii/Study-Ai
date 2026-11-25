import test from 'node:test'
import assert from 'node:assert/strict'
import { applyViewportMetrics, normalizeViewportMetrics } from './viewportMetrics.js'

test('uses VisualViewport dimensions when available', () => {
  assert.deepEqual(
    normalizeViewportMetrics({ height: 640.5, offsetTop: 18 }, 800),
    { height: 640.5, offsetTop: 18 },
  )
})

test('falls back to the layout viewport when VisualViewport is unavailable', () => {
  assert.deepEqual(normalizeViewportMetrics(undefined, 812), {
    height: 812,
    offsetTop: 0,
  })
})

test('rejects invalid dimensions without inventing a correction value', () => {
  assert.deepEqual(
    normalizeViewportMetrics({ height: Number.NaN, offsetTop: Number.NaN }, 0),
    { height: 0, offsetTop: 0 },
  )
})

test('writes metrics only to the supplied shell element', () => {
  const values = new Map()
  const element = {
    style: {
      setProperty(name, value) {
        values.set(name, value)
      },
    },
  }

  applyViewportMetrics(element, { height: 640, offsetTop: 12 })

  assert.equal(values.get('--studyai-v2-visual-viewport-height'), '640px')
  assert.equal(values.get('--studyai-v2-visual-viewport-offset-top'), '12px')
  assert.equal(values.size, 2)
})

test('does not throw when no element is mounted', () => {
  assert.doesNotThrow(() => applyViewportMetrics(null, { height: 640, offsetTop: 0 }))
})
