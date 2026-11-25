import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeViewportMetrics } from './viewportMetrics.js'

test('uses VisualViewport dimensions when available', () => {
  assert.deepEqual(
    normalizeViewportMetrics({ height: 640.4, offsetTop: 18.2 }, 800),
    { height: 640, offsetTop: 18 },
  )
})

test('falls back to the layout viewport when VisualViewport is unavailable', () => {
  assert.deepEqual(normalizeViewportMetrics(undefined, 812), {
    height: 812,
    offsetTop: 0,
  })
})

test('falls back when the measured height is invalid', () => {
  assert.deepEqual(
    normalizeViewportMetrics({ height: Number.NaN, offsetTop: Number.NaN }, 740),
    { height: 740, offsetTop: 0 },
  )
})

test('does not invent a correction when both viewport heights are invalid', () => {
  assert.deepEqual(
    normalizeViewportMetrics({ height: -1, offsetTop: Infinity }, 0),
    { height: 0, offsetTop: 0 },
  )
})
