import fs from 'node:fs'
import { performance } from 'node:perf_hooks'
import { analyzeIntent } from '../../src/ai/aiEngine.js'

const datasetPath = new URL('./dataset.jsonl', import.meta.url)
const rows = fs.readFileSync(datasetPath, 'utf8')
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => JSON.parse(line))

const results = rows.map((row) => {
  const start = performance.now()
  const prediction = analyzeIntent(row.text)
  const latencyMs = performance.now() - start
  return { ...row, prediction, latencyMs }
})

process.stdout.write(JSON.stringify(results))
