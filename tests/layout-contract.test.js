import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const chatCss = readFileSync(new URL('../src/v2/features/chat/ChatAI.css', import.meta.url), 'utf8')
const shellCss = readFileSync(new URL('../src/v2/layout/app-shell.css', import.meta.url), 'utf8')
const shellJsx = readFileSync(new URL('../src/v2/layout/AppShell.jsx', import.meta.url), 'utf8')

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
