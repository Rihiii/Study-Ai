import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const routes = readFileSync(new URL('../src/v2/routing/AppRoutes.jsx', import.meta.url), 'utf8')
const controller = readFileSync(new URL('../src/v2/state/useStudyAIController.js', import.meta.url), 'utf8')
const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
const selfImprovement = readFileSync(new URL('../src/v2/features/admin/SelfImprovementPage.jsx', import.meta.url), 'utf8')

test('all established StudyAI page IDs remain routed', () => {
  for (const page of [
    'aiReports',
    'selfImprovement',
    'geminiUsage',
    'templates',
    'pythonLab',
    'aiGenerate',
    'ai',
    'register',
    'bulk',
    'list',
    'study',
    'weak',
    'weakStudy',
    'mypage',
  ]) {
    assert.match(routes, new RegExp(`page === ['"]${page}['"]`), `missing route: ${page}`)
  }
})

test('the app shell remains the only top-level route renderer', () => {
  assert.match(app, /import AppShell from ['"]\.\/v2\/layout\/AppShell['"]/)
  assert.match(app, /import AppRoutes from ['"]\.\/v2\/routing\/AppRoutes['"]/)
  assert.match(app, /<AppShell[\s\S]*pageContent[\s\S]*<\/AppShell>/)
})

test('host-only routes and Python Lab navigation remain protected', () => {
  assert.match(routes, /page === ['"]aiReports['"] && isHostAccount/)
  assert.match(routes, /page === ['"]selfImprovement['"] && isHostAccount/)
  assert.match(routes, /page === ['"]pythonLab['"] && isHostAccount/)
  assert.match(routes, /page === ['"]geminiUsage['"][\s\S]*isHostAccount/)
  assert.match(controller, /nextPage === ['"]pythonLab['"][\s\S]*HOST_ACCOUNT_EMAIL/)
})

test('the capability development center remains part of self-improvement', () => {
  assert.match(selfImprovement, /CapabilityDevelopmentCenter/)
})

test('route screens are lazy-loaded behind an in-shell loading fallback', () => {
  assert.match(routes, /import \{ lazy, Suspense \} from ['"]react['"]/)
  assert.match(routes, /lazy\(\(\) => import\(['"]\.\.\/features\/chat\/ChatAI['"]\)\)/)
  assert.match(routes, /<Suspense fallback=\{<div className="v2-route-loading"/)
  assert.match(readFileSync(new URL('../src/v2/layout/app-shell.css', import.meta.url), 'utf8'), /\.v2-route-loading/)
})

test('weak-only study sessions also report incomplete-session state to navigation', () => {
  const weakStudyRoute = routes.match(/else if \(page === ['"]weakStudy['"]\) \{([\s\S]*?)\n  \}/)
  assert.ok(weakStudyRoute, 'missing weak-study route')
  assert.match(weakStudyRoute[1], /onIncompleteChange=\{setHasIncompleteStudy\}/)
})
