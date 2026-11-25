import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const routes = readFileSync(new URL('../src/v2/routing/AppRoutes.jsx', import.meta.url), 'utf8')
const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
const shellCss = readFileSync(new URL('../src/v2/layout/app-shell.css', import.meta.url), 'utf8')

const featureFiles = [
  '../src/v2/features/questions/QuestionRegister.jsx',
  '../src/v2/features/questions/QuestionList.jsx',
  '../src/v2/features/study/StudyMode.jsx',
  '../src/v2/features/questions/BulkQuestionRegister.jsx',
  '../src/v2/features/questions/AIQuestionGenerator.jsx',
  '../src/v2/features/questions/WeakQuestions.jsx',
  '../src/v2/features/chat/ChatAI.jsx',
  '../src/v2/features/questions/TemplateQuestions.jsx',
  '../src/v2/features/tools/PythonLab.jsx',
  '../src/v2/features/admin/GeminiUsagePage.jsx',
  '../src/v2/features/profile/MyPage.jsx',
  '../src/v2/features/admin/AiReportsPage.jsx',
  '../src/v2/features/admin/SelfImprovementPage.jsx',
  '../src/v2/features/home/HomePage.jsx',
  '../src/v2/features/auth/Auth.jsx',
]

test('all primary route screens exist under V2 feature directories', () => {
  for (const path of featureFiles) {
    assert.equal(existsSync(new URL(path, import.meta.url)), true, path)
  }
})

test('AppRoutes imports every primary screen from the V2 feature tree', () => {
  for (const path of [
    '../features/questions/QuestionRegister',
    '../features/questions/QuestionList',
    '../features/study/StudyMode',
    '../features/questions/BulkQuestionRegister',
    '../features/questions/AIQuestionGenerator',
    '../features/questions/WeakQuestions',
    '../features/chat/ChatAI',
    '../features/questions/TemplateQuestions',
    '../features/tools/PythonLab',
    '../features/admin/GeminiUsagePage',
    '../features/profile/MyPage',
    '../features/admin/AiReportsPage',
    '../features/admin/SelfImprovementPage',
    '../features/home/HomePage',
  ]) {
    assert.ok(routes.includes(path), path)
  }
})

test('the authentication screen also comes from the V2 feature tree', () => {
  assert.ok(app.includes("./v2/features/auth/Auth"))
})

test('feature screens are lazy-loaded behind a screen-sized accessible fallback', () => {
  assert.match(routes, /import \{ lazy, Suspense \} from 'react'/)
  assert.ok((routes.match(/= lazy\(\(\) => import\(/g) || []).length >= 14)
  assert.match(routes, /<Suspense fallback=\{<div className="v2-route-loading" role="status" aria-live="polite">/)
  assert.match(shellCss, /\.v2-route-loading\s*\{[^}]*min-height:\s*var\(--studyai-screen-min-height/s)
  assert.match(shellCss, /\.app\.v2-app-shell\.ai-page \.v2-route-loading\s*\{[^}]*min-height:\s*100%/s)
})

test('MyPage editor remounts when the server-owned daily goal changes', () => {
  assert.match(routes, /<MyPage\s+key=\{dailyGoal\}/)
})
