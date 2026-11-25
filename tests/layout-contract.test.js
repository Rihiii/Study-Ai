import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const chatCss = readFileSync(new URL('../src/v2/features/chat/ChatAI.css', import.meta.url), 'utf8')
const legacyAppCss = readFileSync(new URL('../src/App.css', import.meta.url), 'utf8')
const studyCss = readFileSync(new URL('../src/v2/features/study/StudyMode.css', import.meta.url), 'utf8')
const shellCss = readFileSync(new URL('../src/v2/layout/app-shell.css', import.meta.url), 'utf8')
const baseCss = readFileSync(new URL('../src/v2/styles/base.css', import.meta.url), 'utf8')
const authCss = readFileSync(new URL('../src/v2/features/auth/Auth.css', import.meta.url), 'utf8')
const shellJsx = readFileSync(new URL('../src/v2/layout/AppShell.jsx', import.meta.url), 'utf8')
const appJsx = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
const bottomNavigation = readFileSync(new URL('../src/v2/layout/BottomNavigation.jsx', import.meta.url), 'utf8')

test('ChatAI styles do not take ownership of html, body, or #root', () => {
  assert.doesNotMatch(chatCss, /html:has\(\.chat-page\)/)
  assert.doesNotMatch(chatCss, /body:has\(\.chat-page\)/)
  assert.doesNotMatch(chatCss, /#root:has\(\.chat-page\)/)
})

test('the V2 AppShell is the only AI viewport geometry owner', () => {
  assert.match(shellCss, /\.app\.v2-app-shell\.ai-page/)
  assert.match(shellCss, /--studyai-visual-viewport-height/)
  assert.doesNotMatch(shellCss, /:has\(\.chat-page\)/)
  assert.match(shellJsx, /window\.visualViewport/)
  assert.match(shellJsx, /orientationchange/)
})

test('AI system chrome is toggled by the AppShell rather than a CSS :has selector', () => {
  assert.match(shellJsx, /document\.documentElement\.classList\.toggle\('studyai-ai-screen'/)
  assert.match(shellJsx, /document\.body\.classList\.toggle\('studyai-ai-screen'/)
  assert.match(shellCss, /html\.studyai-ai-screen/)
  assert.match(shellCss, /body\.studyai-ai-screen/)
})

test('authentication and loading screens use the same viewport shell without bottom navigation', () => {
  assert.match(shellJsx, /showNavigation = true/)
  assert.match(shellJsx, /showNavigation \? createPortal/)
  assert.match(shellCss, /\.app\.v2-app-shell\.v2-no-navigation/)
  assert.match(shellCss, /v2-no-navigation \.auth-page/)
  assert.match(appJsx, /page="auth"[\s\S]*?showNavigation=\{false\}/)
  assert.match(appJsx, /page="loading"[\s\S]*?showNavigation=\{false\}/)
})


test('AI navigation resets on page entry without synchronous effect state updates', () => {
  // AppShell changes the component key on every page transition, so local nav state is reset by remount.
  assert.match(shellJsx, /<BottomNavigation[\s\S]*key=\{page\}/)
  // Non-AI pages exit the effect before installing AI-only listeners; do not set state in that branch.
  assert.match(bottomNavigation, /if \(page !== ['"]ai['"]\) \{\s*return undefined\s*\}/)
})

test('chat math typography stays scoped to the chat screen', () => {
  for (const selector of [
    '.chat-page .study-math-text',
    '.chat-page .study-math-expression',
    '.chat-page .study-math-variable',
  ]) {
    assert.ok(chatCss.includes(selector), `missing chat-scoped selector: ${selector}`)
  }
  assert.doesNotMatch(chatCss, /(^|\n)\s*\.study-math-(?:text|expression|variable)\s*[,:{]/)
})


test('study answer and difficulty styles stay scoped to the study screen', () => {
  for (const selector of [
    '.study-page .show-answer-button',
    '.study-page .difficulty-easy',
    '.study-page .difficulty-normal',
    '.study-page .difficulty-hard',
  ]) {
    assert.ok(studyCss.includes(selector), 'missing study-scoped selector: ' + selector)
  }
  assert.doesNotMatch(studyCss, /(^|\n)\s*\.(?:show-answer-button|difficulty-(?:easy|normal|hard))\s*[,:{]/)
})


test('AI safe-area background is controlled by AppShell classes, not :has selectors', () => {
  assert.doesNotMatch(legacyAppCss, /html:has\(body #root \.app\.ai-page\)/)
  assert.doesNotMatch(legacyAppCss, /body:has\(#root \.app\.ai-page\)/)
  assert.match(shellCss, /body\.studyai-ai-screen #root/)
})

test('legacy App.css no longer competes with AppShell for viewport height or bottom spacing', () => {
  assert.doesNotMatch(legacyAppCss, /body\s*\{[^}]*min-height:\s*100vh/s)
  assert.doesNotMatch(legacyAppCss, /#root\s*\{[^}]*min-height:\s*100vh/s)
  assert.doesNotMatch(legacyAppCss, /\.app\s*\{[^}]*min-height:\s*100vh/s)
  assert.doesNotMatch(legacyAppCss, /\.app\s*\{[^}]*padding-bottom:\s*88px/s)
  assert.match(shellCss, /\.app\.v2-app-shell\s*\{[^}]*min-height:\s*100dvh/s)
})

test('V2 shell explicitly wins over legacy app bottom-spacing rules', () => {
  assert.match(legacyAppCss, /\.app:not\(\.ai-page\)\s*\{[^}]*padding-bottom:\s*calc\(104px/s)
  assert.match(shellCss, /\.app\.v2-app-shell:not\(\.ai-page\)\s*\{[^}]*padding-bottom:\s*calc\(var\(--studyai-nav-height\)/s)
})

test('V2 AI shell explicitly overrides the legacy fixed-height chat layout', () => {
  assert.match(legacyAppCss, /\.app\.ai-page\s*\{[^}]*height:\s*calc\(100dvh\s*-\s*70px/s)
  assert.match(shellCss, /\.app\.v2-app-shell\.ai-page\s*\{[^}]*height:\s*var\(--studyai-visual-viewport-height/s)
})

test('base and authentication styles do not create competing viewport-height owners', () => {
  assert.doesNotMatch(baseCss, /(?:html|body|#root)\s*\{[^}]*min-height:\s*100dvh/s)
  assert.doesNotMatch(authCss, /\.auth-page\s*\{[^}]*min-height:\s*100vh/s)
  assert.match(shellCss, /#root\s*\{[^}]*min-height:\s*100dvh/s)
  assert.match(shellCss, /\.app\.v2-app-shell\.v2-no-navigation\s*\{[^}]*height:\s*var\(--studyai-visual-viewport-height/s)
})
