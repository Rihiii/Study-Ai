import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('V3 uses an isolated HTML and React entrypoint', () => {
  const html = read('../v3.html')
  const entry = read('../src-v3/main.jsx')
  assert.match(html, /id="studyai-v3-root"/)
  assert.match(html, /src="\/src-v3\/main\.jsx"/)
  assert.match(entry, /\.\/styles\/shell\.css/)
  assert.doesNotMatch(entry, /src\/App\.css|src\/ChatAI\.css|src\/StudyMode\.css/)
})

test('safe-area insets have one owner per edge', () => {
  const shell = read('../src-v3/styles/shell.css')
  const nav = read('../src-v3/styles/navigation.css')
  const global = read('../src-v3/styles/global.css')
  assert.equal((shell.match(/safe-area-inset-top/g) || []).length, 1)
  assert.equal((shell.match(/safe-area-inset-bottom/g) || []).length, 1)
  assert.equal((nav.match(/safe-area-inset-(?:top|bottom)/g) || []).length, 0)
  assert.equal((global.match(/safe-area-inset-(?:top|bottom)/g) || []).length, 0)
})

test('the app shell owns viewport height and page scrolling', () => {
  const shell = read('../src-v3/styles/shell.css')
  assert.match(shell, /height:\s*100dvh/)
  assert.match(shell, /grid-template-rows:\s*minmax\(0,\s*1fr\)\s+auto/)
  assert.match(shell, /\.v3-page-viewport[\s\S]*?overflow-y:\s*auto/)
  assert.match(shell, /\.v3-navigation-safe-area[\s\S]*?padding:\s*8px 12px calc\(8px \+ env\(safe-area-inset-bottom/)
})

test('navigation contains the five V1 destinations and drag selection', () => {
  const navigation = read('../src-v3/app/BottomNavigation.jsx')
  for (const id of ['home', 'list', 'study', 'weak', 'ai']) {
    assert.match(navigation, new RegExp("id: '" + id + "'"))
  }
  assert.match(navigation, /Math\.abs\(deltaX\) >= 8/)
  assert.match(navigation, /onPointerUp={finishPointer}/)
})

test('the first route map includes required secondary features and excludes Python Lab', () => {
  const app = read('../src-v3/App.jsx')
  for (const route of ['templates', 'aiGenerate', 'mypage', 'register', 'bulk']) {
    assert.match(app, new RegExp(route + ':'))
  }
  assert.doesNotMatch(app, /pythonLab:/)
})

test('V3 styles are scoped and do not use important overrides or fixed-position patches', () => {
  const files = [
    '../src-v3/styles/tokens.css',
    '../src-v3/styles/global.css',
    '../src-v3/styles/shell.css',
    '../src-v3/styles/navigation.css',
    '../src-v3/styles/home.css',
    '../src-v3/styles/placeholder.css',
  ]
  for (const path of files) {
    const css = read(path)
    assert.doesNotMatch(css, /!important/)
    assert.doesNotMatch(css, /position:\s*fixed/)
  }
})
