/**
 * StudyAI Development Reasoning Engine
 *
 * JavaScript-only, deterministic development analysis.
 * Combines static code-understanding reports with explicit rules to produce
 * evidence-backed improvement plans. It never executes or edits project code.
 *
 * Limitations:
 * - This is rule-based reasoning, not a general-purpose language model.
 * - Findings are hypotheses based on the files supplied to the analyzer.
 * - Missing files can create false positives (especially test/dependency checks).
 */

const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 }

const safeString = (value) => String(value ?? '').trim()
const unique = (values) => [...new Set(values.filter(Boolean))]

function makeFinding({
  id,
  category,
  priority = 'low',
  title,
  summary,
  evidence = [],
  affectedFiles = [],
  recommendation,
  implementationSteps = [],
  tests = [],
  confidence = 'medium',
  risk = 'low',
} = {}) {
  return {
    id,
    category,
    priority,
    title,
    summary,
    evidence: unique(evidence),
    affectedFiles: unique(affectedFiles),
    recommendation,
    implementationSteps,
    tests,
    confidence,
    risk,
  }
}

function findDependencyCycles(files = [], edges = []) {
  const known = new Set(files.map((file) => file.path))
  const graph = new Map([...known].map((path) => [path, []]))
  edges.forEach((edge) => {
    if (known.has(edge.from) && known.has(edge.to)) graph.get(edge.from).push(edge.to)
  })

  const visiting = new Set()
  const visited = new Set()
  const cycles = []
  const stack = []

  function visit(path) {
    if (visiting.has(path)) {
      const start = stack.indexOf(path)
      const cycle = start >= 0 ? stack.slice(start).concat(path) : [path, path]
      const key = [...cycle.slice(0, -1)].sort().join('|')
      if (!cycles.some((item) => item.key === key)) cycles.push({ key, paths: cycle })
      return
    }
    if (visited.has(path)) return

    visiting.add(path)
    stack.push(path)
    for (const next of graph.get(path) || []) visit(next)
    stack.pop()
    visiting.delete(path)
    visited.add(path)
  }

  known.forEach(visit)
  return cycles.map((item) => item.paths)
}

function getProjectFiles(report) {
  return Array.isArray(report?.files) ? report.files.filter((file) => file && file.path) : []
}

function analyzeFileSize(file) {
  const findings = []
  const lines = Number(file.lineCount) || 0
  const functions = Array.isArray(file.functions) ? file.functions.length : 0
  const hooks = Array.isArray(file.hooks) ? file.hooks.length : 0
  const components = Array.isArray(file.reactComponents) ? file.reactComponents.length : 0

  if (lines >= 900 || functions >= 45) {
    findings.push(makeFinding({
      id: 'large-file:' + file.path,
      category: 'maintainability',
      priority: 'high',
      title: '大規模ファイルの分割を検討',
      summary: '1ファイルに多くの処理が集まっている可能性があります。責務ごとの分割候補を確認します。',
      evidence: [file.path + '：' + lines + '行', '関数・メソッド：' + functions + '件'],
      affectedFiles: [file.path],
      recommendation: '画面表示・データ取得・判定ロジックなど、役割を確認して段階的な分割を検討する。',
      implementationSteps: [
        '呼び出し元と外部公開関数を確認する。',
        '責務が独立している処理を特定する。',
        '既存の入出力を維持した小さなモジュールから分離する。',
        '参照元を更新し、旧機能との互換性を確認する。',
      ],
      tests: ['既存の画面操作が同じ結果になること', 'import / export と呼び出し元が維持されること', '分割前後で主要処理の結果が一致すること'],
      confidence: 'medium',
      risk: 'medium',
    }))
  } else if (lines >= 550 || functions >= 28) {
    findings.push(makeFinding({
      id: 'growing-file:' + file.path,
      category: 'maintainability',
      priority: 'medium',
      title: 'ファイル肥大化の予防',
      summary: 'ファイルが大きくなり始めています。今後の変更範囲を小さくできる構成か確認します。',
      evidence: [file.path + '：' + lines + '行', '関数・メソッド：' + functions + '件'],
      affectedFiles: [file.path],
      recommendation: '新機能を追加する前に、独立したロジックを別モジュールへ分けられるか確認する。',
      implementationSteps: ['関数の責務と依存先を一覧化する', '新規機能は既存ファイルへ集中させず独立モジュールを優先する'],
      tests: ['既存のimport / exportが維持されること', '関連機能の回帰テスト'],
      confidence: 'medium',
      risk: 'low',
    }))
  }

  if (hooks >= 12 && components >= 1) {
    findings.push(makeFinding({
      id: 'hook-density:' + file.path,
      category: 'react-architecture',
      priority: 'medium',
      title: 'Reactコンポーネントの状態管理を点検',
      summary: 'Hooksが多く検出されました。状態・副作用・表示責務が集中していないか確認します。',
      evidence: [file.path + '：Hooks ' + hooks + '種類', 'Reactコンポーネント候補：' + components + '件'],
      affectedFiles: [file.path],
      recommendation: '関連するstateとeffectを機能単位にまとめ、必要ならカスタムHookや子コンポーネントへ分離する。',
      implementationSteps: ['stateとeffectの依存関係を確認する', '同じ機能に属する状態をグループ化する', '挙動を変えずに小さく抽出する'],
      tests: ['画面表示と操作が維持されること', 'effectの二重実行や無限更新が発生しないこと'],
      confidence: 'low',
      risk: 'medium',
    }))
  }

  return findings
}

export function buildDevelopmentReasoningReport(projectReport, options = {}) {
  if (!projectReport || !Array.isArray(projectReport.files)) {
    throw new Error('コード理解レポートがありません。先に複数ファイルのコード理解を実行してください。')
  }

  const files = getProjectFiles(projectReport)
  if (!files.length) throw new Error('解析済みファイルがありません。')

  const findings = []
  const testFiles = files.filter((file) => /(^|[/._-])(test|tests|spec|specs)([/._-]|$)/i.test(file.path))
  const unresolved = Array.isArray(projectReport.unresolvedLocalImports) ? projectReport.unresolvedLocalImports : []
  const edges = Array.isArray(projectReport.dependencyEdges) ? projectReport.dependencyEdges : []

  if (unresolved.length) {
    const affected = unique(unresolved.map((item) => item.from))
    findings.push(makeFinding({
      id: 'unresolved-local-imports',
      category: 'dependency',
      priority: unresolved.length >= 4 ? 'high' : 'medium',
      title: '解析できていないローカル依存関係',
      summary: '指定された解析ファイルの中に、参照先を確認できないローカルimportがあります。',
      evidence: unresolved.slice(0, 12).map((item) => item.from + ' → ' + item.source + '（候補：' + item.expectedPath + '）'),
      affectedFiles: affected,
      recommendation: '不足しているファイルを解析対象に追加し、import先が実在するか確認する。',
      implementationSteps: ['未解決importの実ファイル名を確認する', '拡張子やindexファイルを確認する', '必要なファイルをプロジェクト解析に追加する'],
      tests: ['未解決importが解消されること', 'アプリのビルドでモジュール解決エラーが発生しないこと'],
      confidence: 'high',
      risk: 'low',
    }))
  }

  const cycles = findDependencyCycles(files, edges)
  cycles.forEach((cycle, index) => {
    findings.push(makeFinding({
      id: 'dependency-cycle:' + index,
      category: 'architecture',
      priority: 'medium',
      title: '循環依存の可能性',
      summary: 'ファイル間のimport関係に循環が見つかりました。初期化順序や変更の影響範囲を確認してください。',
      evidence: [cycle.join(' → ')],
      affectedFiles: cycle,
      recommendation: '共通処理を独立モジュールへ移すなど、依存方向を一方向に整理できるか検討する。',
      implementationSteps: ['循環している双方のimport目的を確認する', '共有する定数・型・純粋関数を切り出せるか検討する', '片方向の依存になるよう小さく変更する'],
      tests: ['対象画面の読み込み確認', 'モジュール初期化時のエラー確認', '関連機能の回帰テスト'],
      confidence: 'medium',
      risk: 'medium',
    }))
  })

  files.forEach((file) => findings.push(...analyzeFileSize(file)))

  if (!testFiles.length) {
    findings.push(makeFinding({
      id: 'tests-not-in-analysis',
      category: 'quality',
      priority: 'medium',
      title: 'テストファイルが解析対象にありません',
      summary: '今回渡されたファイル一覧では、テスト・specファイルを確認できませんでした。プロジェクトにテストが存在しないとは限りません。',
      evidence: ['解析ファイル数：' + files.length, 'テスト関連として判定されたファイル：0件'],
      affectedFiles: files.map((file) => file.path).slice(0, 8),
      recommendation: '既存テストの場所を確認し、重要なAI判定・問題採点・記憶処理から回帰テストを用意する。',
      implementationSteps: ['package.jsonのtest scriptを確認する', '既存のテスト配置を確認する', '重要な純粋関数から小さなテストを追加する'],
      tests: ['テスト実行コマンドが成功すること', '正常系・境界値・不正入力を確認する'],
      confidence: 'low',
      risk: 'low',
    }))
  }

  const incoming = new Map(files.map((file) => [file.path, 0]))
  edges.forEach((edge) => incoming.set(edge.to, (incoming.get(edge.to) || 0) + 1))
  const central = [...incoming.entries()].filter(([, count]) => count >= 6)
  central.forEach(([path, count]) => {
    findings.push(makeFinding({
      id: 'central-dependency:' + path,
      category: 'architecture',
      priority: 'medium',
      title: '多くのファイルから参照される中心モジュール',
      summary: '多くのファイルがこのモジュールに依存しています。変更時の影響範囲が広い可能性があります。',
      evidence: [path + '：解析対象内から' + count + 'ファイルが参照'],
      affectedFiles: [path],
      recommendation: '公開APIを安定させ、変更前に参照元を確認する。責務が混在している場合は段階的な分割を検討する。',
      implementationSteps: ['参照元一覧を確認する', '公開関数の入出力を記録する', '変更時は参照元の回帰テストを行う'],
      tests: ['参照元すべての主要操作を確認する'],
      confidence: 'medium',
      risk: 'medium',
    }))
  })

  const sorted = findings.sort((a, b) =>
    (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0) ||
    a.category.localeCompare(b.category) ||
    a.title.localeCompare(b.title)
  )

  const high = sorted.filter((item) => item.priority === 'high').length
  const medium = sorted.filter((item) => item.priority === 'medium').length
  const low = sorted.filter((item) => item.priority === 'low').length

  return {
    valid: true,
    engine: 'StudyAI Development Reasoning Engine',
    mode: 'deterministic-rule-based',
    createdAt: new Date().toISOString(),
    summary: sorted.length
      ? '解析した' + files.length + 'ファイルから改善候補を' + sorted.length + '件抽出しました。'
      : '今回のルールでは明確な改善候補を検出しませんでした。',
    metrics: {
      analyzedFiles: files.length,
      dependencyEdges: edges.length,
      unresolvedImports: unresolved.length,
      dependencyCycles: cycles.length,
      testFilesDetected: testFiles.length,
      findings: sorted.length,
      high,
      medium,
      low,
    },
    findings: sorted,
    limitations: [
      'このエンジンはJavaScriptの決定的なルールと静的解析結果に基づきます。人間のような汎用AI推論ではありません。',
      '解析対象に含まれないファイルの内容は判断できません。',
      '行数・Hooks数・依存関係は改善の必要性を断定するものではなく、確認すべき候補です。',
      'テストファイルが検出されなくても、プロジェクトにテストが存在しないとは限りません。',
      'コードの実行、ビルド、画面テスト、データベース検証は行っていません。',
      'このレポートはコードを変更しません。変更は別途レビュー・承認が必要です。',
    ],
  }
}

export function validateDevelopmentReasoningReport(report) {
  const errors = []
  if (!report || report.engine !== 'StudyAI Development Reasoning Engine') {
    errors.push('StudyAI開発推論レポートではありません。')
  }
  if (!Array.isArray(report?.findings)) errors.push('findingsが配列ではありません。')
  for (const finding of report?.findings || []) {
    if (!finding.id || !finding.title || !finding.recommendation) {
      errors.push('必須項目が不足した改善候補があります。')
      break
    }
    if (!['high', 'medium', 'low'].includes(finding.priority)) {
      errors.push('不正な優先度があります：' + finding.id)
    }
    if (!Array.isArray(finding.affectedFiles) || !Array.isArray(finding.tests)) {
      errors.push('対象ファイルまたはテスト計画が不正です：' + finding.id)
    }
  }
  return {
    valid: errors.length === 0,
    errors,
    findingCount: Array.isArray(report?.findings) ? report.findings.length : 0,
    note: '形式検証のみです。改善案の正しさや安全性を保証するものではありません。',
  }
}

export function runDevelopmentReasoningSelfTests() {
  const baseFile = {
    path: 'src/example.js',
    lineCount: 120,
    functions: [{ name: 'one' }],
    hooks: [],
    reactComponents: [],
  }
  const tests = [
    {
      name: '正常な小規模プロジェクト',
      run: () => buildDevelopmentReasoningReport({
        files: [baseFile],
        dependencyEdges: [],
        unresolvedLocalImports: [],
      }).valid,
      expected: true,
    },
    {
      name: '未解決importの検出',
      run: () => buildDevelopmentReasoningReport({
        files: [baseFile],
        dependencyEdges: [],
        unresolvedLocalImports: [{ from: baseFile.path, source: './missing', expectedPath: 'src/missing.js' }],
      }).findings.some((item) => item.id === 'unresolved-local-imports'),
      expected: true,
    },
    {
      name: '大規模ファイルの検出',
      run: () => buildDevelopmentReasoningReport({
        files: [{ ...baseFile, lineCount: 1000 }],
        dependencyEdges: [],
        unresolvedLocalImports: [],
      }).findings.some((item) => item.id === 'large-file:' + baseFile.path),
      expected: true,
    },
    {
      name: 'テスト未検出の注意',
      run: () => buildDevelopmentReasoningReport({
        files: [baseFile],
        dependencyEdges: [],
        unresolvedLocalImports: [],
      }).findings.some((item) => item.id === 'tests-not-in-analysis'),
      expected: true,
    },
    {
      name: '循環依存の検出',
      run: () => buildDevelopmentReasoningReport({
        files: [{ ...baseFile, path: 'src/a.js' }, { ...baseFile, path: 'src/b.js' }],
        dependencyEdges: [{ from: 'src/a.js', to: 'src/b.js' }, { from: 'src/b.js', to: 'src/a.js' }],
        unresolvedLocalImports: [],
      }).metrics.dependencyCycles === 1,
      expected: true,
    },
    {
      name: 'レポート形式検証',
      run: () => validateDevelopmentReasoningReport(buildDevelopmentReasoningReport({
        files: [baseFile],
        dependencyEdges: [],
        unresolvedLocalImports: [],
      })).valid,
      expected: true,
    },
  ]

  const results = tests.map((test) => {
    try {
      const actual = Boolean(test.run())
      return { name: test.name, passed: actual === test.expected, expected: test.expected, actual }
    } catch (error) {
      return { name: test.name, passed: false, expected: test.expected, error: error.message }
    }
  })
  return {
    passed: results.filter((item) => item.passed).length,
    failed: results.filter((item) => !item.passed).length,
    total: results.length,
    results,
  }
}

export const developmentReasoningEngine = {
  buildDevelopmentReasoningReport,
  validateDevelopmentReasoningReport,
  runDevelopmentReasoningSelfTests,
}
