/**
 * StudyAI Step 4 / Stage 4: generated-code draft preparation and validation.
 * This module never writes source files or deploys code.
 */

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

export function validateGeneratedCode({ filePath, proposedCode, allowedPaths = [] } = {}) {
  const path = String(filePath || '').trim()
  const code = String(proposedCode || '')
  const blockingIssues = []
  const warnings = []
  const fence = String.fromCharCode(96).repeat(3)

  if (!path || !allowedPaths.includes(path)) blockingIssues.push('対象ファイルが承認済み改善案の対象一覧にありません。')
  if (!code.trim()) blockingIssues.push('修正版コードが空です。')
  else if (code.length < 40) blockingIssues.push('コードが短すぎます。ファイル全体か確認してください。')
  if (code.length > 400000) blockingIssues.push('コードが400,000文字を超えています。')
  if (code.includes(fence)) blockingIssues.push('Markdownのコードフェンスが含まれています。コード本体だけを貼り付けてください。')
  if (/ここに(コード|実装)|省略しました|残りは同じ|既存コードをそのまま/.test(code)) {
    blockingIssues.push('省略やプレースホルダーらしき記述があります。完全版を貼り付けてください。')
  }
  if (/^(以下が|修正版コード)/m.test(code.trim())) warnings.push('コード以外の説明文が先頭に含まれていないか確認してください。')
  if (/\b(TODO|FIXME)\b/.test(code)) warnings.push('TODO / FIXME が含まれています。未完成の処理がないか確認してください。')

  return {
    valid: blockingIssues.length === 0,
    status: blockingIssues.length ? 'blocked' : warnings.length ? 'caution' : 'ready',
    blockingIssues,
    warnings,
    metrics: {
      characterCount: code.length,
      lineCount: code ? code.split(/\r?\n/).length : 0,
      targetPathAllowed: Boolean(path && allowedPaths.includes(path)),
      containsMarkdownFence: code.includes(fence),
    },
    note: 'これは形式・入力内容の簡易チェックです。JavaScriptの構文検証、ビルド、実機テストの結果ではありません。',
  }
}
