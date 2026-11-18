/**
 * StudyAI Code Understanding Engine
 *
 * Static source understanding for JavaScript / JSX projects.
 * It parses source and reports declarations, calls, React usage and module links.
 * It never executes user code and never changes source files.
 */
import { parseJavaScript } from './codeGeneration'

const MAX_FILES = 80
const MAX_TOTAL_SOURCE = 1200000
const MAX_FILE_SOURCE = 400000
const BUILTIN_GLOBALS = new Set([
  'Array','Object','String','Number','Boolean','BigInt','Symbol','Date','Math','JSON',
  'Map','Set','WeakMap','WeakSet','Promise','RegExp','Error','TypeError','Intl',
  'console','window','document','navigator','globalThis','process','import','require',
  'setTimeout','clearTimeout','setInterval','clearInterval','fetch','URL','URLSearchParams',
  'FormData','Blob','File','Response','Request','Headers','AbortController',
  'localStorage','sessionStorage','alert','confirm','parseInt','parseFloat','isNaN',
  'undefined','NaN','Infinity'
])

function isNode(value) {
  return Boolean(value && typeof value === 'object' && typeof value.type === 'string')
}

function walk(node, visitor, parent = null, parentKey = '') {
  if (!isNode(node)) return
  visitor(node, parent, parentKey)
  for (const [key, value] of Object.entries(node)) {
    if (['loc','start','end','extra','leadingComments','trailingComments','innerComments','tokens','comments'].includes(key)) continue
    if (Array.isArray(value)) value.forEach((item) => walk(item, visitor, node, key))
    else if (isNode(value)) walk(value, visitor, node, key)
  }
}

function getPatternNames(pattern, names = []) {
  if (!pattern) return names
  if (pattern.type === 'Identifier') names.push(pattern.name)
  else if (pattern.type === 'RestElement') getPatternNames(pattern.argument, names)
  else if (pattern.type === 'AssignmentPattern') getPatternNames(pattern.left, names)
  else if (pattern.type === 'ArrayPattern') pattern.elements.forEach((item) => getPatternNames(item, names))
  else if (pattern.type === 'ObjectPattern') pattern.properties.forEach((item) => getPatternNames(item.type === 'RestElement' ? item.argument : item.value, names))
  return names
}

function getMemberName(node) {
  if (!node) return ''
  if (node.type === 'Identifier') return node.name
  if (node.type === 'MemberExpression' || node.type === 'OptionalMemberExpression') {
    const left = getMemberName(node.object)
    const right = node.computed ? (node.property?.value ?? '') : (node.property?.name ?? '')
    return left && right !== '' ? left + '.' + right : left
  }
  return ''
}

function buildFunctionCallGraph(ast, knownFunctions) {
  const graph = new Map(knownFunctions.map((item) => [item.name, new Set()]))
  function visit(node, owner = '') {
    if (!isNode(node)) return
    let currentOwner = owner
    if (node.type === 'FunctionDeclaration' && node.id?.name) currentOwner = node.id.name
    if (node.type === 'VariableDeclarator' && node.init &&
      ['ArrowFunctionExpression', 'FunctionExpression'].includes(node.init.type)) {
      const localName = namesFromPattern(node.id)[0] || owner
      visit(node.init, localName)
      return
    }
    if (currentOwner && (node.type === 'CallExpression' || node.type === 'OptionalCallExpression')) {
      const target = memberName(node.callee).split('.').pop()
      if (target && graph.has(currentOwner) && graph.has(target)) graph.get(currentOwner).add(target)
    }
    for (const [key, value] of Object.entries(node)) {
      if (['loc','start','end','extra','leadingComments','trailingComments','innerComments','tokens','comments'].includes(key)) continue
      if (Array.isArray(value)) value.forEach((item) => visit(item, currentOwner))
      else if (isNode(value)) visit(value, currentOwner)
    }
  }
  visit(ast)
  return [...graph.entries()].map(([functionName, calls]) => ({ functionName, calls: [...calls] }))
}

function inferFileRole(path, summary) {
  const lower = String(path || '').toLowerCase()
  if (/\.css$/.test(lower)) return 'スタイルシート'
  if (/test|spec/.test(lower)) return 'テスト関連'
  if (/route|router|navigation/.test(lower)) return '画面遷移・ルーティング'
  if (/auth|login|session/.test(lower)) return '認証・セッション管理'
  if (/supabase|database|db|api/.test(lower)) return 'データ連携・API'
  if (/question|quiz|study|learning/.test(lower)) return '学習・問題処理'
  if (/chat|ai|reason|intelligence/.test(lower)) return 'AI・チャット・分析'
  if (/app\.(jsx?|tsx?)$/.test(lower)) return 'アプリの画面構成・ルートコンポーネント'
  if (summary.reactComponents.length || summary.hooks.length) return 'React UIコンポーネント'
  if (summary.classes.length) return 'クラス・データ処理'
  if (summary.functions.length) return 'JavaScriptロジック・ユーティリティ'
  return '汎用JavaScriptモジュール'
}

export function analyzeSourceFile({ path, source } = {}) {
  const filePath = String(path || 'unknown.js')
  const code = String(source ?? '')
  if (!code.trim()) throw new Error(filePath + '：ソースコードが空です。')
  if (code.length > MAX_FILE_SOURCE) throw new Error(filePath + '：1ファイルが400,000文字を超えています。')

  const ast = parseJavaScript(code, { filePath })
  const declarations = []
  const functions = []
  const classes = []
  const imports = []
  const exports = []
  const calls = []
  const jsxElements = new Set()
  const hooks = new Set()
  const identifiers = new Set()
  const localBindings = new Set()
  const usedIdentifiers = new Set()
  const functionNames = new Set()
  let jsxCount = 0

  walk(ast, (node, parent, parentKey) => {
    if (node.type === 'VariableDeclarator') {
      const names = getPatternNames(node.id)
      names.forEach((name) => localBindings.add(name))
      declarations.push({ kind: 'variable', names, line: node.loc?.start.line ?? null })
      if (node.init && ['ArrowFunctionExpression','FunctionExpression'].includes(node.init.type)) {
        const name = names[0] || '(anonymous)'
        functions.push({
          name, kind: node.init.type, async: Boolean(node.init.async),
          params: (node.init.params || []).flatMap((item) => getPatternNames(item)),
          line: node.loc?.start.line ?? null,
        })
        functionNames.add(name)
      }
    } else if (node.type === 'FunctionDeclaration') {
      const name = node.id?.name || '(anonymous)'
      if (node.id?.name) localBindings.add(node.id.name)
      functions.push({
        name, kind: node.type, async: Boolean(node.async), generator: Boolean(node.generator),
        params: (node.params || []).flatMap((item) => getPatternNames(item)),
        line: node.loc?.start.line ?? null,
      })
      functionNames.add(name)
    } else if (node.type === 'ClassDeclaration' || node.type === 'ClassExpression') {
      const name = node.id?.name || '(anonymous)'
      if (node.id?.name) localBindings.add(node.id.name)
      classes.push({ name, superClass: getMemberName(node.superClass), line: node.loc?.start.line ?? null })
    } else if (node.type === 'ImportDeclaration') {
      const specifiers = (node.specifiers || []).map((item) => ({
        imported: item.type === 'ImportDefaultSpecifier' ? 'default' : item.type === 'ImportNamespaceSpecifier' ? '*' : (item.imported?.name || item.imported?.value || ''),
        local: item.local?.name || '',
      }))
      specifiers.forEach((item) => { if (item.local) localBindings.add(item.local) })
      imports.push({ source: node.source?.value || '', specifiers, line: node.loc?.start.line ?? null })
    } else if (node.type === 'ExportNamedDeclaration') {
      const names = (node.specifiers || []).map((item) => ({
        exported: item.exported?.name || item.exported?.value || '',
        local: item.local?.name || '',
      }))
      if (node.declaration) {
        const declaration = node.declaration
        const exportedNames = declaration.type === 'VariableDeclaration'
          ? declaration.declarations.flatMap((item) => getPatternNames(item.id))
          : declaration.id?.name ? [declaration.id.name] : []
        exports.push({ kind: 'named', names: exportedNames, source: node.source?.value || '' })
      } else {
        exports.push({ kind: 'named', names: names.map((item) => item.exported), source: node.source?.value || '' })
      }
    } else if (node.type === 'ExportDefaultDeclaration') {
      exports.push({ kind: 'default', names: ['default'] })
    } else if (node.type === 'ExportAllDeclaration') {
      exports.push({ kind: 'all', names: ['*'], source: node.source?.value || '' })
    } else if (node.type === 'CallExpression' || node.type === 'OptionalCallExpression' || node.type === 'NewExpression') {
      const callee = getMemberName(node.callee) || (node.callee?.type === 'Identifier' ? node.callee.name : '')
      if (callee) {
        calls.push({ callee, kind: node.type, line: node.loc?.start.line ?? null })
        if (/^use[A-Z0-9]/.test(callee)) hooks.add(callee)
      }
    } else if (node.type === 'JSXElement') {
      jsxCount += 1
      const name = node.openingElement?.name
      if (name?.type === 'JSXIdentifier' && /^[A-Z]/.test(name.name)) jsxElements.add(name.name)
      else if (name?.type === 'JSXMemberExpression') jsxElements.add(getMemberName(name))
    } else if (node.type === 'Identifier') {
      identifiers.add(node.name)
      if (parent?.type === 'CallExpression' && parent.callee === node) return
      if (parent?.type === 'OptionalCallExpression' && parent.callee === node) return
      if (parent?.type === 'MemberExpression' && parent.property === node && !parent.computed) return
      if (parent?.type === 'ObjectProperty' && parent.key === node && !parent.computed && !parent.shorthand) return
      if (parent?.type === 'VariableDeclarator' && parent.id === node) return
      if (parent?.type === 'FunctionDeclaration' && parent.id === node) return
      if (parent?.type === 'ClassDeclaration' && parent.id === node) return
      if (parent?.type === 'ImportSpecifier' || parent?.type === 'ImportDefaultSpecifier' || parent?.type === 'ImportNamespaceSpecifier') return
      usedIdentifiers.add(node.name)
    }
  })

  const reactComponents = functions
    .filter((item) => /^[A-Z]/.test(item.name) && (jsxCount > 0 || [...jsxElements].length > 0))
    .map((item) => item.name)
  const functionCallGraph = buildFunctionCallGraph(ast, functions)
  const externalReferences = [...usedIdentifiers]
    .filter((name) => !localBindings.has(name) && !BUILTIN_GLOBALS.has(name))
    .sort()

  const result = {
    path: filePath,
    validSyntax: true,
    lineCount: code.split(/\r?\n/).length,
    characterCount: code.length,
    imports,
    exports,
    declarations,
    functions,
    classes,
    calls,
    functionCallGraph,
    reactComponents: [...new Set(reactComponents)],
    jsxElements: [...jsxElements].sort(),
    jsxCount,
    hooks: [...hooks].sort(),
    externalReferences,
    role: '',
    summary: '',
  }
  result.role = inferFileRole(filePath, result)
  result.summary = filePath + ' は「' + result.role + '」として使われている可能性があります。' +
    ' 関数' + functions.length + '件、クラス' + classes.length + '件、import' + imports.length +
    '件、export' + exports.length + '件、JSX要素' + jsxCount + '件を検出しました。'
  return result
}

function normalizeModulePath(fromPath, importPath) {
  if (!importPath.startsWith('.')) return null
  const base = fromPath.split('/').slice(0, -1)
  for (const part of importPath.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') base.pop()
    else base.push(part)
  }
  const joined = base.join('/')
  return /\.(js|jsx|ts|tsx|mjs|cjs)$/.test(joined) ? joined : joined + '.js'
}

export function analyzeProjectSources(files = []) {
  if (!Array.isArray(files) || files.length === 0) throw new Error('解析するファイル一覧を指定してください。')
  if (files.length > MAX_FILES) throw new Error('一度に解析できるのは最大80ファイルです。')
  const total = files.reduce((sum, item) => sum + String(item?.source ?? '').length, 0)
  if (total > MAX_TOTAL_SOURCE) throw new Error('合計ソースコードが1,200,000文字を超えています。')

  const fileReports = files.map((item) => analyzeSourceFile(item))
  const byPath = new Map(fileReports.map((item) => [item.path, item]))
  const dependencyEdges = []
  const unresolvedLocalImports = []

  fileReports.forEach((report) => {
    report.imports.forEach((item) => {
      const target = normalizeModulePath(report.path, item.source)
      if (!target) return
      const possible = [target, target.replace(/\.(js|jsx|ts|tsx|mjs|cjs)$/, '.jsx'),
        target.replace(/\.js$/, '/index.js'), target.replace(/\.js$/, '/index.jsx')]
      const matched = possible.find((candidate) => byPath.has(candidate))
      if (matched) {
        dependencyEdges.push({ from: report.path, to: matched, imported: item.specifiers })
      } else {
        unresolvedLocalImports.push({ from: report.path, source: item.source, expectedPath: target })
      }
    })
  })

  const incoming = new Map(fileReports.map((item) => [item.path, 0]))
  const outgoing = new Map(fileReports.map((item) => [item.path, 0]))
  dependencyEdges.forEach((edge) => {
    outgoing.set(edge.from, (outgoing.get(edge.from) || 0) + 1)
    incoming.set(edge.to, (incoming.get(edge.to) || 0) + 1)
  })

  const rankedFiles = fileReports.map((item) => ({
    path: item.path,
    role: item.role,
    imports: item.imports.length,
    importedBy: incoming.get(item.path) || 0,
    dependencies: outgoing.get(item.path) || 0,
    functions: item.functions.length,
    exports: item.exports.length,
  })).sort((a, b) => (b.importedBy + b.dependencies) - (a.importedBy + a.dependencies))

  return {
    valid: true,
    fileCount: fileReports.length,
    totalLines: fileReports.reduce((sum, item) => sum + item.lineCount, 0),
    totalFunctions: fileReports.reduce((sum, item) => sum + item.functions.length, 0),
    totalImports: fileReports.reduce((sum, item) => sum + item.imports.length, 0),
    totalExports: fileReports.reduce((sum, item) => sum + item.exports.length, 0),
    dependencyEdges,
    unresolvedLocalImports,
    centralFiles: rankedFiles.slice(0, 10),
    files: fileReports,
    limitations: [
      'これはASTに基づく静的解析であり、コードを実行していません。',
      'ファイルを渡していない依存先の内容や、実行時に動的生成される関係は分かりません。',
      'ファイルの役割はパス名と構文特徴からの推定です。業務上の意味を完全に理解したことを保証しません。',
    ],
  }
}

export function buildCodeUnderstandingReport(files = []) {
  const project = analyzeProjectSources(files)
  return {
    ...project,
    overview: '解析したソースの構造、宣言、呼び出し、React要素、モジュール依存関係を整理した静的レポートです。',
  }
}

export const codeUnderstandingEngine = {
  analyzeSourceFile,
  analyzeProjectSources,
  buildCodeUnderstandingReport,
}
