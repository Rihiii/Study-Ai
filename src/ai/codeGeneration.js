/**
 * StudyAI Code Generation Engine
 *
 * JavaScript / JSX source analysis, AST construction, safe source edits,
 * code generation and structural validation.
 *
 * Important:
 * - No eval(), Function(), dynamic execution or automatic source deployment.
 * - Parsing/generation is syntax-aware; it does not invent correct business logic.
 * - Source edits must be explicit, range-checked and validated before saving.
 */

import { parse, parseExpression } from '@babel/parser'
import generate from '@babel/generator'
import * as t from '@babel/types'

const PARSER_PLUGINS = [
  'jsx',
  'importAttributes',
  'decorators-legacy',
  'explicitResourceManagement',
  'topLevelAwait',
]

const MAX_SOURCE_LENGTH = 400000
const IGNORED_AST_KEYS = new Set([
  'loc', 'start', 'end', 'extra', 'leadingComments',
  'trailingComments', 'innerComments', 'tokens', 'comments',
])

const SYNTAX_CATALOG = [
  { category: '基本構文', items: ['変数宣言 var / let / const', 'プリミティブ値・null・undefined', '配列・オブジェクト', '分割代入', 'スプレッド構文・Rest構文', 'テンプレートリテラル', '正規表現', 'BigInt'] },
  { category: '演算子', items: ['算術・比較・等価演算子', '論理演算子 && / || / !', 'Null合体 ??', 'オプショナルチェーン ?.', '三項演算子', 'typeof / instanceof / in', 'ビット演算子', '代入・複合代入', 'delete / void / new'] },
  { category: '制御構文', items: ['if / else', 'switch / case', 'for', 'for...in', 'for...of', 'while / do...while', 'break / continue', 'try / catch / finally', 'throw', 'return'] },
  { category: '関数', items: ['function宣言・式', 'アロー関数', 'コールバック', '高階関数', 'デフォルト引数', 'Rest引数', 'async / await', 'ジェネレーター function* / yield', '再帰'] },
  { category: 'オブジェクト指向', items: ['class', 'constructor', 'extends / super', 'static', 'getter / setter', 'private field #', 'public class field', 'instanceof'] },
  { category: 'モジュール', items: ['import', 'export', 'default export', 'named export', 're-export', 'dynamic import()'] },
  { category: '非同期・高度な機能', items: ['Promise', 'async iterator', 'for await...of', 'yield*', 'Symbol', 'Map / Set', 'WeakMap / WeakSet', 'Proxy / Reflect'] },
  { category: 'ブラウザー・UI', items: ['JSX要素', 'JSX Fragment', 'イベントハンドラー', 'DOM API呼び出し', 'fetch呼び出し', 'Web API呼び出し'] },
  { category: 'モダン構文', items: ['クラス静的ブロック', 'オブジェクトメソッド短縮記法', 'computed property', 'optional catch binding', 'import attributes', 'decorators', '明示的リソース管理構文'] },
]

const FEATURE_NODE_TYPES = {
  functions: new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ObjectMethod', 'ClassMethod', 'ClassPrivateMethod']),
  classes: new Set(['ClassDeclaration', 'ClassExpression']),
  loops: new Set(['ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement']),
  conditions: new Set(['IfStatement', 'SwitchStatement', 'ConditionalExpression']),
  async: new Set(['AwaitExpression', 'YieldExpression']),
  modules: new Set(['ImportDeclaration', 'ExportNamedDeclaration', 'ExportDefaultDeclaration', 'ExportAllDeclaration', 'ImportExpression']),
  jsx: new Set(['JSXElement', 'JSXFragment']),
  errorHandling: new Set(['TryStatement', 'ThrowStatement', 'CatchClause']),
}

function asText(value) {
  return String(value ?? '')
}

function parserOptions(options = {}) {
  return {
    sourceType: options.sourceType || 'unambiguous',
    sourceFilename: options.filePath || 'studyai-generated.js',
    allowAwaitOutsideFunction: true,
    allowReturnOutsideFunction: Boolean(options.allowReturnOutsideFunction),
    errorRecovery: false,
    plugins: PARSER_PLUGINS,
  }
}

export function parseJavaScript(source, options = {}) {
  const text = asText(source)
  if (!text.trim()) {
    throw new Error('解析するJavaScriptコードが空です。')
  }
  if (text.length > MAX_SOURCE_LENGTH) {
    throw new Error('コードが上限の400,000文字を超えています。')
  }
  return parse(text, parserOptions(options))
}

function isAstNode(value) {
  return Boolean(value && typeof value === 'object' && typeof value.type === 'string')
}

function visitAst(node, visitor, parent = null, key = null) {
  if (!isAstNode(node)) return
  visitor(node, parent, key)
  for (const childKey of Object.keys(node)) {
    if (IGNORED_AST_KEYS.has(childKey)) continue
    const value = node[childKey]
    if (Array.isArray(value)) {
      for (const item of value) visitAst(item, visitor, node, childKey)
    } else if (isAstNode(value)) {
      visitAst(value, visitor, node, childKey)
    }
  }
}

function patternNames(pattern, result = []) {
  if (!pattern) return result
  if (pattern.type === 'Identifier') result.push(pattern.name)
  else if (pattern.type === 'RestElement') patternNames(pattern.argument, result)
  else if (pattern.type === 'AssignmentPattern') patternNames(pattern.left, result)
  else if (pattern.type === 'ArrayPattern') pattern.elements.forEach((item) => patternNames(item, result))
  else if (pattern.type === 'ObjectPattern') {
    pattern.properties.forEach((property) => {
      if (property.type === 'RestElement') patternNames(property.argument, result)
      else patternNames(property.value, result)
    })
  }
  return result
}

function declarationNames(node) {
  if (node.type === 'VariableDeclarator') return patternNames(node.id)
  if (node.id && node.id.type === 'Identifier') return [node.id.name]
  return []
}

export function analyzeJavaScript(source, options = {}) {
  const ast = parseJavaScript(source, options)
  const syntaxCounts = {}
  const declarations = []
  const functions = []
  const imports = []
  const exports = []
  const featureFlags = {}
  let maxDepth = 0
  let complexity = 1

  function walk(node, depth = 0) {
    if (!isAstNode(node)) return
    maxDepth = Math.max(maxDepth, depth)
    syntaxCounts[node.type] = (syntaxCounts[node.type] || 0) + 1

    if (node.type === 'VariableDeclarator') {
      declarations.push({ kind: 'variable', names: declarationNames(node), line: node.loc?.start.line ?? null })
    } else if (['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ObjectMethod', 'ClassMethod', 'ClassPrivateMethod'].includes(node.type)) {
      const name = node.id?.name || node.key?.name || node.key?.value || '(anonymous)'
      functions.push({
        name: String(name),
        kind: node.type,
        async: Boolean(node.async),
        generator: Boolean(node.generator),
        params: (node.params || []).flatMap((param) => patternNames(param)),
        line: node.loc?.start.line ?? null,
      })
    } else if (['ClassDeclaration', 'ClassExpression'].includes(node.type)) {
      declarations.push({ kind: 'class', names: node.id?.name ? [node.id.name] : ['(anonymous)'], line: node.loc?.start.line ?? null })
    } else if (node.type === 'ImportDeclaration') {
      imports.push({
        source: node.source?.value ?? '',
        names: (node.specifiers || []).map((specifier) => specifier.local?.name).filter(Boolean),
        kind: node.importKind || 'value',
      })
    } else if (node.type === 'ExportNamedDeclaration') {
      if (node.declaration) declarations.push({ kind: 'export', names: declarationNames(node.declaration), line: node.loc?.start.line ?? null })
      exports.push({ kind: 'named', names: (node.specifiers || []).map((item) => item.exported?.name || item.exported?.value).filter(Boolean) })
    } else if (node.type === 'ExportDefaultDeclaration') {
      exports.push({ kind: 'default', names: ['default'] })
    } else if (node.type === 'ExportAllDeclaration') {
      exports.push({ kind: 'all', names: ['*'], source: node.source?.value ?? '' })
    }

    if (['IfStatement', 'ConditionalExpression', 'LogicalExpression', 'SwitchCase', 'CatchClause'].includes(node.type)) complexity += 1
    if (['ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement'].includes(node.type)) complexity += 1

    for (const [key, value] of Object.entries(node)) {
      if (IGNORED_AST_KEYS.has(key)) continue
      if (Array.isArray(value)) value.forEach((item) => walk(item, depth + 1))
      else if (isAstNode(value)) walk(value, depth + 1)
    }
  }

  walk(ast)
  for (const [feature, types] of Object.entries(FEATURE_NODE_TYPES)) {
    featureFlags[feature] = Object.keys(syntaxCounts).some((type) => types.has(type))
  }

  return {
    validSyntax: true,
    sourceType: ast.program.sourceType,
    lineCount: asText(source).split(/\r?\n/).length,
    characterCount: asText(source).length,
    nodeCount: Object.values(syntaxCounts).reduce((sum, count) => sum + count, 0),
    maxAstDepth: maxDepth,
    estimatedComplexity: complexity,
    syntaxCounts,
    declarations,
    functions,
    imports,
    exports,
    featureFlags,
  }
}

export function getJavaScriptSyntaxCatalog() {
  return SYNTAX_CATALOG.map((group) => ({ category: group.category, items: [...group.items] }))
}

export function generateJavaScript(ast, options = {}) {
  if (!isAstNode(ast)) throw new Error('有効なASTノードが必要です。')
  const result = generate(ast, {
    comments: options.comments !== false,
    compact: Boolean(options.compact),
    concise: Boolean(options.concise),
    retainLines: Boolean(options.retainLines),
    jsescOption: { minimal: true },
  }, options.originalSource || undefined)
  return result.code
}

export function generateFromSource(source, options = {}) {
  const ast = parseJavaScript(source, options)
  return {
    code: generateJavaScript(ast, options),
    analysis: analyzeJavaScript(source, options),
    ast,
  }
}

export function parseExpressionNode(expression) {
  return parseExpression(asText(expression), parserOptions())
}

/**
 * Create common AST nodes without evaluating any source.
 * For syntax not listed here, parseExpressionNode() or parseJavaScript()
 * can parse the full ECMAScript syntax supported by the installed parser.
 */
export function createJavaScriptNode(kind, config = {}) {
  const name = asText(kind)
  const value = config.value
  const id = (input) => t.identifier(asText(input))
  const expression = (input) => typeof input === 'string' ? parseExpressionNode(input) : input

  switch (name) {
    case 'identifier': return id(config.name)
    case 'string': return t.stringLiteral(asText(value))
    case 'number': return t.numericLiteral(Number(value))
    case 'boolean': return t.booleanLiteral(Boolean(value))
    case 'null': return t.nullLiteral()
    case 'array': return t.arrayExpression((config.elements || []).map(expression))
    case 'object': return t.objectExpression((config.properties || []).map((item) => {
      if (item && item.type) return item
      return t.objectProperty(id(item.key), expression(item.value))
    }))
    case 'variable': {
      const declarationKind = ['var', 'let', 'const'].includes(config.declarationKind) ? config.declarationKind : 'const'
      return t.variableDeclaration(declarationKind, [
        t.variableDeclarator(id(config.name), config.init == null ? null : expression(config.init)),
      ])
    }
    case 'function': return t.functionDeclaration(
      id(config.name),
      (config.params || []).map((item) => typeof item === 'string' ? id(item) : item),
      t.blockStatement((config.body || []).map((item) => typeof item === 'string' ? parseJavaScript(item).program.body[0] : item)),
      Boolean(config.generator),
      Boolean(config.async),
    )
    case 'arrow': return t.arrowFunctionExpression(
      (config.params || []).map((item) => typeof item === 'string' ? id(item) : item),
      typeof config.body === 'string' ? expression(config.body) : config.body,
      Boolean(config.async),
    )
    case 'return': return t.returnStatement(config.argument == null ? null : expression(config.argument))
    case 'call': return t.callExpression(expression(config.callee), (config.arguments || []).map(expression))
    case 'member': return t.memberExpression(expression(config.object), expression(config.property), Boolean(config.computed), Boolean(config.optional))
    case 'binary': return t.binaryExpression(asText(config.operator || '+'), expression(config.left), expression(config.right))
    case 'logical': return t.logicalExpression(asText(config.operator || '&&'), expression(config.left), expression(config.right))
    case 'conditional': return t.conditionalExpression(expression(config.test), expression(config.consequent), expression(config.alternate))
    case 'if': return t.ifStatement(expression(config.test), typeof config.consequent === 'string' ? t.blockStatement(parseJavaScript(config.consequent).program.body) : config.consequent, config.alternate ? (typeof config.alternate === 'string' ? t.blockStatement(parseJavaScript(config.alternate).program.body) : config.alternate) : null)
    case 'for': return t.forStatement(config.init || null, config.test ? expression(config.test) : null, config.update ? expression(config.update) : null, typeof config.body === 'string' ? t.blockStatement(parseJavaScript(config.body).program.body) : (config.body || t.blockStatement([])))
    case 'for-of': return t.forOfStatement(config.left, expression(config.right), typeof config.body === 'string' ? t.blockStatement(parseJavaScript(config.body).program.body) : (config.body || t.blockStatement([])), Boolean(config.await))
    case 'while': return t.whileStatement(expression(config.test), typeof config.body === 'string' ? t.blockStatement(parseJavaScript(config.body).program.body) : (config.body || t.blockStatement([])))
    case 'try': return t.tryStatement(t.blockStatement(parseJavaScript(config.block || '').program.body), config.handler ? t.catchClause(config.handler.param ? id(config.handler.param) : null, t.blockStatement(parseJavaScript(config.handler.body || '').program.body)) : null, config.finalizer ? t.blockStatement(parseJavaScript(config.finalizer).program.body) : null)
    case 'throw': return t.throwStatement(expression(config.argument))
    case 'await': return t.awaitExpression(expression(config.argument))
    case 'class': return t.classDeclaration(id(config.name), config.superClass ? expression(config.superClass) : null, t.classBody(config.body || []))
    case 'import': return t.importDeclaration((config.specifiers || []).map((item) => t.importSpecifier(id(item.local), id(item.imported || item.local))), t.stringLiteral(asText(config.source)))
    case 'export-default': return t.exportDefaultDeclaration(expression(config.declaration))
    case 'expression-statement': return t.expressionStatement(expression(config.expression))
    case 'parse-expression': return parseExpressionNode(config.code)
    case 'parse-statement': {
      const body = parseJavaScript(config.code).program.body
      if (body.length !== 1) throw new Error('parse-statementには1つの文だけを指定してください。')
      return body[0]
    }
    default: throw new Error('未対応のASTビルダーです: ' + name + '。任意のJavaScript構文はparseJavaScriptで読み込めます。')
  }
}

export function buildProgramFromFragments(fragments = [], options = {}) {
  const body = []
  for (const fragment of fragments) {
    const parsed = parseJavaScript(asText(fragment), options)
    body.push(...parsed.program.body)
  }
  const program = t.file(t.program(body, [], options.sourceType || 'module'))
  return generateJavaScript(program, options)
}

/**
 * Apply explicit source-range edits. Each edit must match its expected text.
 * Edits are rejected if they overlap or if the resulting source does not parse.
 */
export function applySafeSourceEdits({ source, edits = [], filePath = '' } = {}) {
  const original = asText(source)
  if (!Array.isArray(edits) || edits.length === 0) {
    return { valid: false, code: original, errors: ['変更指示がありません。'] }
  }

  const normalized = edits.map((edit, index) => ({
    start: Number(edit.start),
    end: Number(edit.end),
    expected: asText(edit.expected),
    replacement: asText(edit.replacement),
    index,
  }))

  for (const edit of normalized) {
    if (!Number.isInteger(edit.start) || !Number.isInteger(edit.end) || edit.start < 0 || edit.end < edit.start || edit.end > original.length) {
      return { valid: false, code: original, errors: ['変更範囲が不正です。'] }
    }
    if (original.slice(edit.start, edit.end) !== edit.expected) {
      return { valid: false, code: original, errors: ['変更前コードが一致しません。最新ファイルを再取得してください。'] }
    }
  }

  const ordered = [...normalized].sort((a, b) => a.start - b.start || a.end - b.end)
  for (let index = 1; index < ordered.length; index += 1) {
    if (ordered[index].start < ordered[index - 1].end) {
      return { valid: false, code: original, errors: ['変更範囲が重複しています。'] }
    }
  }

  let code = original
  for (const edit of [...normalized].sort((a, b) => b.start - a.start)) {
    code = code.slice(0, edit.start) + edit.replacement + code.slice(edit.end)
  }

  try {
    const analysis = analyzeJavaScript(code, { filePath })
    return { valid: true, code, analysis, errors: [], appliedEditCount: normalized.length }
  } catch (error) {
    return { valid: false, code: original, errors: ['変更後のコードを解析できません: ' + error.message] }
  }
}

function getExportNames(analysis) {
  return new Set(analysis.exports.flatMap((item) => item.names))
}

function getDeclarationNames(analysis) {
  return new Set(analysis.declarations.flatMap((item) => item.names))
}

function compareStructure(before, after) {
  const warnings = []
  const beforeExports = getExportNames(before)
  const afterExports = getExportNames(after)
  const beforeDeclarations = getDeclarationNames(before)
  const afterDeclarations = getDeclarationNames(after)

  const removedExports = [...beforeExports].filter((name) => !afterExports.has(name))
  const removedDeclarations = [...beforeDeclarations].filter((name) => !afterDeclarations.has(name))

  if (removedExports.length) warnings.push('既存のexportが削除された可能性: ' + removedExports.join(', '))
  if (removedDeclarations.length) warnings.push('既存の宣言が削除された可能性: ' + removedDeclarations.join(', '))

  return { warnings, removedExports, removedDeclarations }
}

export function createCodeGenerationDraft({ filePath, source, edits = [], task = '' } = {}) {
  const original = asText(source)
  let before

  try {
    before = analyzeJavaScript(original, { filePath })
  } catch (error) {
    return {
      valid: false,
      status: 'blocked',
      filePath,
      code: original,
      errors: ['変更前のコードを解析できません: ' + error.message],
      warnings: [],
    }
  }

  const edited = applySafeSourceEdits({ source: original, edits, filePath })
  if (!edited.valid) {
    return {
      valid: false,
      status: 'blocked',
      filePath,
      code: original,
      errors: edited.errors,
      warnings: [],
      before,
    }
  }

  const structure = compareStructure(before, edited.analysis)
  return {
    valid: true,
    status: structure.warnings.length ? 'caution' : 'ready',
    filePath,
    task: asText(task),
    code: edited.code,
    errors: [],
    warnings: structure.warnings,
    before,
    after: edited.analysis,
    structuralChanges: structure,
    appliedEditCount: edited.appliedEditCount,
    note: 'これは構文解析と構造比較です。ビルド・実行・実機テストは別途必要です。',
  }
}

/**
 * Create a deterministic, review-only code candidate from a known improvement signal.
 * This creates a standalone helper fragment; it does NOT rewrite or integrate a target file.
 */
export function generateImprovementCodeCandidate(proposal, filePath) {
  if (!proposal || proposal.status !== 'approved') {
    throw new Error('承認済みの改善案を選択してください。')
  }
  if (!Array.isArray(proposal.target_files) || !proposal.target_files.includes(filePath)) {
    throw new Error('選択したファイルは改善案の対象外です。')
  }

  const candidates = {
    unknown_request_fallback: {
      title: '未対応質問の分類を補助するコード候補',
      functionName: 'inspectUnknownRequest',
      integrationNotes: [
        '既存の意図判定より後、汎用フォールバックを返す直前で呼び出す設計候補です。',
        'knownIntentNamesにはStudyAIが実際に対応している意図名だけを渡してください。',
        'この関数単体では新しい意図や回答を追加しません。',
      ],
      code: [
        '/**',
        ' * 未対応質問の状態を整理する補助関数。',
        ' * 既存の意図判定を置き換えず、フォールバック直前の診断に使用する。',
        ' */',
        'export function inspectUnknownRequest({ query = "", knownIntentNames = [] } = {}) {',
        '  const normalizedQuery = String(query ?? "").normalize("NFKC").trim().toLowerCase()',
        '  const knownNames = Array.isArray(knownIntentNames)',
        '    ? knownIntentNames.map((item) => String(item ?? "").normalize("NFKC").trim().toLowerCase()).filter(Boolean)',
        '    : []',
        '  const hasKnownIntentHint = knownNames.some((name) => name && normalizedQuery.includes(name))',
        '  return {',
        '    normalizedQuery,',
        '    hasQuery: normalizedQuery.length > 0,',
        '    hasKnownIntentHint,',
        '    shouldReviewFallback: normalizedQuery.length > 0 && !hasKnownIntentHint,',
        '  }',
        '}',
      ].join('\n'),
    },
    low_topic_coverage: {
      title: '回答に含まれない重要語を検出するコード候補',
      functionName: 'findMissingKeyTerms',
      integrationNotes: [
        '既存の回答検証処理で、重要語カバレッジを計算する補助として利用する候補です。',
        '同義語や活用形は自動推定しないため、必要に応じて既存の同義語辞書と組み合わせてください。',
        'この関数の結果だけで回答内容を自動追加しないでください。',
      ],
      code: [
        '/**',
        ' * 回答文に含まれていない重要語を返す静的チェック関数。',
        ' * 日本語の表記ゆれ・同義語は別途辞書で補完する。',
        ' */',
        'export function findMissingKeyTerms(keyTerms = [], answer = "") {',
        '  const normalizedAnswer = String(answer ?? "").normalize("NFKC").toLowerCase()',
        '  const terms = Array.isArray(keyTerms) ? keyTerms : []',
        '  const seen = new Set()',
        '  return terms',
        '    .map((term) => String(term ?? "").normalize("NFKC").trim())',
        '    .filter((term) => {',
        '      if (!term) return false',
        '      const key = term.toLowerCase()',
        '      if (seen.has(key)) return false',
        '      seen.add(key)',
        '      return !normalizedAnswer.includes(key)',
        '    })',
        '}',
      ].join('\n'),
    },
    empty_answer: {
      title: '空回答を検知して安全な案内に変換するコード候補',
      functionName: 'ensureNonEmptyAnswer',
      integrationNotes: [
        '既存の回答生成結果を画面へ返す直前で利用する候補です。',
        'fallbackMessageにはStudyAIで既に使用している安全な案内文を渡してください。',
        '元の例外や失敗原因を握りつぶさず、必要なログは呼び出し元で記録してください。',
      ],
      code: [
        '/**',
        ' * 空・nullの回答を検知し、呼び出し元が指定した案内文に置き換える。',
        ' * 例外の記録や原因調査は呼び出し元で行う。',
        ' */',
        'export function ensureNonEmptyAnswer(answer, fallbackMessage = "回答を作成できませんでした。もう一度質問してね。") {',
        '  const normalizedAnswer = String(answer ?? "").trim()',
        '  if (normalizedAnswer) return normalizedAnswer',
        '  return String(fallbackMessage ?? "").trim() || "回答を作成できませんでした。もう一度質問してね。"',
        '}',
      ].join('\n'),
    },
  }

  const candidate = candidates[proposal.signal_type]
  if (!candidate) {
    throw new Error('この改善案に対応する自動生成テンプレートはまだありません。')
  }

  return {
    generated: true,
    mode: 'standalone-helper-fragment',
    title: candidate.title,
    functionName: candidate.functionName,
    filePath,
    signalType: proposal.signal_type,
    code: candidate.code,
    integrationNotes: candidate.integrationNotes,
    warning: 'これは既存ファイル全体ではなく、統合前の補助コード候補です。既存コードへ自動挿入・適用はしていません。',
  }
}

export function buildFileGenerationPrompt(proposal, filePath) {
  if (!proposal || !Array.isArray(proposal.target_files) || !proposal.target_files.includes(filePath)) return ''
  const lines = [
    'あなたはStudyAIの既存機能を維持する慎重なコードレビュアー兼実装者です。',
    '次の改善案について、指定された1ファイルだけの修正版を作成してください。',
    '',
    '【絶対条件】',
    '- 最初にGitHub上の対象ファイルの最新の全文を確認する。',
    '- 最新コードを確認できない場合は、推測で作らず、ユーザーに全文の提示を求める。',
    '- 既存機能、データ形式、コンポーネント、インポートを勝手に削除・変更しない。',
    '- 必要最小限の変更に限定する。',
    '- 出力は対象ファイルの完全版コードのみ。省略記号や「残りは同じ」は禁止。',
    '- Markdownのコードフェンスや説明文を付けず、コードだけを出力する。',
    '- GitHubへのコミット、ファイル変更、デプロイは実行しない。',
    '',
    '【対象ファイル】' + filePath,
    '【改善案】' + (proposal.title || ''),
    '【改善内容】' + (proposal.summary || ''),
    '【リスク】' + (proposal.risk_level || '') + '：' + (proposal.risk_reason || ''),
    '',
    '【実装計画】',
    ...(Array.isArray(proposal.implementation_plan) ? proposal.implementation_plan.map((item, index) => (index + 1) + '. ' + item) : []),
    '',
    '【受け入れテスト】',
    ...(Array.isArray(proposal.test_plan) ? proposal.test_plan.map((item) => '- ' + item) : []),
    '',
    '作成後、コードの完全性と既存機能への影響を自己点検してください。実行していないテストを成功したと報告してはいけません。',
  ]
  return lines.join('\n')
}

export function validateGeneratedCode({ filePath, proposedCode, allowedPaths = [], baselineCode = '' } = {}) {
  const path = asText(filePath).trim()
  const code = asText(proposedCode)
  const blockingIssues = []
  const warnings = []
  const fence = String.fromCharCode(96).repeat(3)

  if (!path || !allowedPaths.includes(path)) blockingIssues.push('対象ファイルが承認済み改善案の対象一覧にありません。')
  if (!code.trim()) blockingIssues.push('修正版コードが空です。')
  if (code.length > MAX_SOURCE_LENGTH) blockingIssues.push('コードが400,000文字を超えています。')
  if (code.includes(fence)) blockingIssues.push('Markdownのコードフェンスが含まれています。コード本体だけを貼り付けてください。')
  if (/ここに(コード|実装)|省略しました|残りは同じ|既存コードをそのまま/.test(code)) {
    blockingIssues.push('省略やプレースホルダーらしき記述があります。完全版を貼り付けてください。')
  }
  if (/^(以下が|修正版コード)/m.test(code.trim())) warnings.push('コード以外の説明文が先頭に含まれていないか確認してください。')
  if (/\b(TODO|FIXME)\b/.test(code)) warnings.push('TODO / FIXME が含まれています。未完成の処理がないか確認してください。')

  let analysis = null
  let baselineAnalysis = null
  let structuralChanges = null

  if (code.trim() && code.length <= MAX_SOURCE_LENGTH) {
    try {
      analysis = analyzeJavaScript(code, { filePath })
    } catch (error) {
      blockingIssues.push('JavaScript構文エラー: ' + error.message)
    }
  }

  if (analysis && baselineCode) {
    try {
      baselineAnalysis = analyzeJavaScript(baselineCode, { filePath })
      structuralChanges = compareStructure(baselineAnalysis, analysis)
      warnings.push(...structuralChanges.warnings)
    } catch (error) {
      warnings.push('変更前コードとの構造比較ができません: ' + error.message)
    }
  }

  const status = blockingIssues.length ? 'blocked' : warnings.length ? 'caution' : 'ready'
  return {
    valid: blockingIssues.length === 0,
    status,
    blockingIssues,
    warnings,
    metrics: {
      characterCount: code.length,
      lineCount: code ? code.split(/\r?\n/).length : 0,
      targetPathAllowed: Boolean(path && allowedPaths.includes(path)),
      containsMarkdownFence: code.includes(fence),
      syntaxValid: Boolean(analysis),
      astNodeCount: analysis?.nodeCount ?? 0,
      functionCount: analysis?.functions.length ?? 0,
      importCount: analysis?.imports.length ?? 0,
      exportCount: analysis?.exports.length ?? 0,
    },
    analysis,
    structuralChanges,
    note: 'Babelによる構文解析と静的な構造チェックです。実行時の正しさ、ビルド、実機テストを保証するものではありません。',
  }
}


/**
 * Parser capability self-test. These samples are parsed, never executed.
 * This verifies syntax support, not the runtime correctness of user code.
 */
export function runCodeGenerationSelfTests() {
  const tick = String.fromCharCode(96)
  const templateSample = "const message = " + tick + "hello " + "$" + "{user.name}" + tick + ";"
  const cases = [
    {
      name: '基本構文・分割代入・スプレッド・Null合体',
      code: "const { name, ...rest } = user;\nconst list = [...items, 3];\nconst label = name ?? 'guest';",
    },
    {
      name: '関数・アロー関数・async / await・ジェネレーター',
      code: "function sum(a = 0, ...values) { return values.reduce((x, y) => x + y, a); }\nconst load = async () => await Promise.resolve(sum(1, 2, 3));\nfunction* sequence() { yield 1; yield* [2, 3]; }",
    },
    {
      name: 'クラス・継承・private field・static block',
      code: "class Box extends Base { #value = 1; static { this.kind = 'box'; } get value() { return this.#value; } }",
    },
    {
      name: '条件分岐・ループ・例外処理',
      code: "try { for (const item of items) { if (item) continue; } } catch (error) { throw error; } finally { cleanup(); }",
    },
    {
      name: 'import / export・dynamic import',
      code: "import main, { helper as assist } from './helper.js';\nexport const result = assist(main);\nexport default result;\nconst lazy = import('./lazy.js');",
    },
    {
      name: 'JSX・Fragment・式の埋め込み',
      code: "const view = <><Card title='ok' /><span>{count ?? 0}</span></>;",
    },
    {
      name: 'テンプレートリテラル・正規表現・optional chaining',
      code: templateSample + "\nconst match = /study/i.test(user?.name ?? '');",
    },
    {
      name: 'for / for...in / while / switch',
      code: "for (let i = 0; i < 2; i++) {}\nfor (const key in object) {}\nwhile (ready) { break; }\nswitch (value) { case 1: break; default: break; }",
    },
  ]

  const results = cases.map((test) => {
    try {
      const analysis = analyzeJavaScript(test.code)
      return { name: test.name, passed: analysis.validSyntax, nodeCount: analysis.nodeCount, error: null }
    } catch (error) {
      return { name: test.name, passed: false, nodeCount: 0, error: error.message }
    }
  })

  return {
    passed: results.filter((item) => item.passed).length,
    failed: results.filter((item) => !item.passed).length,
    total: results.length,
    results,
    note: '構文を解析するテストです。コードを実行したり、動作の正しさを保証したりするものではありません。',
  }
}

export const codeGenerationEngine = {
  parseJavaScript,
  analyzeJavaScript,
  getJavaScriptSyntaxCatalog,
  generateJavaScript,
  generateFromSource,
  parseExpressionNode,
  createJavaScriptNode,
  buildProgramFromFragments,
  applySafeSourceEdits,
  createCodeGenerationDraft,
  validateGeneratedCode,
  runCodeGenerationSelfTests,
  generateImprovementCodeCandidate,
  buildFileGenerationPrompt,
}
