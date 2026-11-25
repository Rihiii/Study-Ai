import { useEffect, useState } from 'react'
import { supabase } from '../../../supabase'
import CapabilityDevelopmentCenter from '../../../components/CapabilityDevelopmentCenter'
import { createAdminRepository } from '../../data/repositories'
import { analyzeImprovementObservations, buildImprovementProposal } from '../../../ai/selfImprovement'
import {
  analyzeJavaScript,
  buildFileGenerationPrompt,
  getJavaScriptSyntaxCatalog,
  runCodeGenerationSelfTests,
  validateGeneratedCode,
  generateImprovementCodeCandidate,
} from '../../../ai/codeGeneration'
import { analyzeSourceFile, analyzeProjectSources } from '../../../ai/codeUnderstanding'
import { buildDevelopmentReasoningReport, validateDevelopmentReasoningReport, runDevelopmentReasoningSelfTests } from '../../../ai/developmentReasoning'

const adminRepository = createAdminRepository(supabase)

export default function SelfImprovementPage({ userId, onBack }) {
  const [observations, setObservations] = useState([])
  const [proposals, setProposals] = useState([])
  const [codeDrafts, setCodeDrafts] = useState([])
  const [activeProposal, setActiveProposal] = useState(null)
  const [selectedCodePath, setSelectedCodePath] = useState('')
  const [proposedCode, setProposedCode] = useState('')
  const [savingCodeDraft, setSavingCodeDraft] = useState(false)
  const [codeDraftError, setCodeDraftError] = useState('')
  const [codeAnalysis, setCodeAnalysis] = useState(null)
  const [codeAnalysisError, setCodeAnalysisError] = useState('')
  const [codeCandidateInfo, setCodeCandidateInfo] = useState(null)
  const [generatingCodeCandidate, setGeneratingCodeCandidate] = useState(false)
  const [understandingFilePath, setUnderstandingFilePath] = useState('src/App.jsx')
  const [understandingSource, setUnderstandingSource] = useState('')
  const [understandingProjectJson, setUnderstandingProjectJson] = useState('')
  const [understandingReport, setUnderstandingReport] = useState(null)
  const [understandingError, setUnderstandingError] = useState('')
  const [understandingLoading, setUnderstandingLoading] = useState(false)
  const [developmentReasoningReport, setDevelopmentReasoningReport] = useState(null)
  const [developmentReasoningTests, setDevelopmentReasoningTests] = useState(null)
  const [developmentReasoningError, setDevelopmentReasoningError] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [proposalError, setProposalError] = useState('')
  const [savingSignal, setSavingSignal] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (!userId) return
    let cancelled = false

    const loadData = async () => {
      setLoading(true)
      setError('')
      setProposalError('')

      const [observationResult, proposalResult, codeDraftResult] = await adminRepository.listSelfImprovementData(userId)

      if (cancelled) return
      const loadedObservations = observationResult.data || []
      const loadedProposals = proposalResult.data || []

      if (observationResult.error) {
        console.error('自己改善データの読み込みに失敗:', observationResult.error)
        setError(observationResult.error.message)
        setObservations([])
      } else {
        setObservations(loadedObservations)
      }
      if (proposalResult.error) {
        console.error('改善案の読み込みに失敗:', proposalResult.error)
        setProposalError(proposalResult.error.message)
        setProposals([])
      } else {
        setProposals(loadedProposals)
      }
      if (codeDraftResult.error) {
        console.error('コード案の読み込みに失敗:', codeDraftResult.error)
        setCodeDraftError(codeDraftResult.error.message)
        setCodeDrafts([])
      } else {
        setCodeDrafts(codeDraftResult.data || [])
        setCodeDraftError('')
      }

      // 改善候補から、まだ存在しない提案を自動作成する。
      // 既存のdraft/approved提案は再作成せず、GitHubのコードは変更しない。
      if (!observationResult.error && !proposalResult.error) {
        const groups = analyzeImprovementObservations(loadedObservations)
        const automaticallyCreated = []

        for (const group of groups) {
          const alreadyExists = loadedProposals.some((proposal) =>
            proposal.signal_type === group.signalType
          )
          if (alreadyExists) continue

          const draft = buildImprovementProposal(group)
          if (!draft) continue

          const { data: createdProposal, error: createError } = await adminRepository.insertProposal(userId, {
            signal_type: draft.signalType,
            title: draft.title,
            priority: draft.priority,
            impact_score: draft.impactScore,
            confidence: draft.confidence,
            risk_level: draft.riskLevel,
            risk_reason: draft.riskReason,
            target_files: draft.targetFiles,
            summary: draft.summary,
            implementation_plan: draft.implementationPlan,
            test_plan: draft.testPlan,
            code_generation_prompt: draft.codeGenerationPrompt,
            status: 'draft',
          })

          if (cancelled) return
          if (createError) {
            console.warn('改善案の自動作成をスキップ:', createError.message)
            continue
          }

          if (createdProposal) {
            automaticallyCreated.push(createdProposal)
            loadedProposals.push(createdProposal)
          }
        }

        if (automaticallyCreated.length > 0 && !cancelled) {
          setProposals([...automaticallyCreated, ...(proposalResult.data || [])])
          console.info('🌱 改善案を自動生成しました。', { count: automaticallyCreated.length })
        }
      }

      setLoading(false)
    }

    loadData()
    return () => { cancelled = true }
  }, [userId, refreshKey])

  const analysis = analyzeImprovementObservations(observations)
  const highPriorityTotal = analysis.reduce((total, item) => total + item.highCount, 0)

  const handleGenerateProposal = async (group) => {
    if (!userId || savingSignal) return
    const existing = proposals.find((proposal) =>
      proposal.signal_type === group.signalType &&
      ['draft', 'approved'].includes(proposal.status)
    )
    if (existing) {
      alert('この種類の改善案はすでに保存されています。下の一覧を確認してね。')
      return
    }

    const draft = buildImprovementProposal(group)
    if (!draft) {
      alert('この改善候補に対応する改善案を作成できませんでした。')
      return
    }

    setSavingSignal(group.signalType)
    setProposalError('')
    const { data, error: insertError } = await adminRepository.insertProposal(userId, {
      signal_type: draft.signalType,
      title: draft.title,
      priority: draft.priority,
      impact_score: draft.impactScore,
      confidence: draft.confidence,
      risk_level: draft.riskLevel,
      risk_reason: draft.riskReason,
      target_files: draft.targetFiles,
      summary: draft.summary,
      implementation_plan: draft.implementationPlan,
      test_plan: draft.testPlan,
      code_generation_prompt: draft.codeGenerationPrompt,
      status: 'draft',
    })

    if (insertError) {
      console.error('改善案の保存に失敗:', insertError)
      setProposalError(insertError.message)
      alert('改善案を保存できませんでした。SQLテーブルの作成状態を確認してね。')
    } else {
      setProposals((current) => [data, ...current])
    }
    setSavingSignal('')
  }


  const handleUnderstandSource = () => {
    setUnderstandingLoading(true)
    setUnderstandingError('')
    setUnderstandingReport(null)
    try {
      let report
      if (understandingProjectJson.trim()) {
        report = analyzeProjectSources(JSON.parse(understandingProjectJson))
      } else {
        const fileReport = analyzeSourceFile({ path: understandingFilePath, source: understandingSource })
        report = {
          valid: true, fileCount: 1, totalLines: fileReport.lineCount,
          totalFunctions: fileReport.functions.length, totalImports: fileReport.imports.length,
          totalExports: fileReport.exports.length, dependencyEdges: [], unresolvedLocalImports: [],
          centralFiles: [{ path: fileReport.path, role: fileReport.role, imports: fileReport.imports.length, importedBy: 0, dependencies: fileReport.imports.filter((x) => x.source.startsWith('.')).length, functions: fileReport.functions.length, exports: fileReport.exports.length }],
          files: [fileReport],
          limitations: ['ASTに基づく静的解析であり、コードを実行していません。','1ファイル解析では他ファイルとの依存関係を照合できません。','ファイルの役割はパス名と構文特徴からの推定です。'],
        }
      }
      setUnderstandingReport(report)
      setDevelopmentReasoningError('')
      setDevelopmentReasoningReport(buildDevelopmentReasoningReport(report))
      setDevelopmentReasoningTests(runDevelopmentReasoningSelfTests())
    } catch (error) {
      setUnderstandingError(error.message || 'コード理解に失敗しました。')
    } finally {
      setUnderstandingLoading(false)
    }
  }

  const handleStartCodeGeneration = (proposal) => {
    if (proposal.status !== 'approved') {
      alert('先に改善案の「実装準備を承認」を行ってね。')
      return
    }
    const paths = Array.isArray(proposal.target_files) ? proposal.target_files : []
    if (!paths.length) return alert('対象ファイルが登録されていません。')
    setActiveProposal(proposal)
    setSelectedCodePath(paths[0])
    setProposedCode('')
    setCodeCandidateInfo(null)
    setCodeDraftError('')
  }

  const handleGenerateCodeCandidate = () => {
    if (!activeProposal) return
    setGeneratingCodeCandidate(true)
    setCodeAnalysis(null)
    setCodeAnalysisError('')
    try {
      const candidate = generateImprovementCodeCandidate(activeProposal, selectedCodePath)
      setProposedCode(candidate.code)
      setCodeCandidateInfo(candidate)
      alert('コード候補を自動生成しました！既存ファイルへはまだ統合されていません。')
    } catch (generationError) {
      setCodeCandidateInfo(null)
      setCodeAnalysisError(generationError.message || 'コード候補の生成に失敗しました。')
    } finally {
      setGeneratingCodeCandidate(false)
    }
  }

  const handleAnalyzeCodeDraft = () => {
    if (!proposedCode.trim()) {
      setCodeAnalysis(null)
      setCodeAnalysisError('先にコードを貼り付けてね。')
      return
    }

    try {
      const analysisResult = analyzeJavaScript(proposedCode, {
        filePath: selectedCodePath,
      })
      const selfTestResult = runCodeGenerationSelfTests()
      setCodeAnalysis({
        analysis: analysisResult,
        selfTests: selfTestResult,
      })
      setCodeAnalysisError('')
    } catch (analysisError) {
      setCodeAnalysis(null)
      setCodeAnalysisError(analysisError.message || '構文解析に失敗しました。')
    }
  }

  const handleSaveCodeDraft = async () => {
    if (!activeProposal || !userId || savingCodeDraft) return
    const validation = validateGeneratedCode({
      filePath: selectedCodePath,
      proposedCode,
      allowedPaths: activeProposal.target_files || [],
    })
    if (!validation.valid) {
      alert('コード案を保存できません。\\n' + validation.blockingIssues.join('\\n'))
      return
    }
    setSavingCodeDraft(true)
    setCodeDraftError('')
    const { data, error: insertError } = await adminRepository.insertCodeDraft(userId, {
      proposal_id: activeProposal.id,
      file_path: selectedCodePath,
      proposed_code: proposedCode,
      validation_status: validation.status,
      validation_report: validation,
      status: 'draft',
    })
    if (insertError) {
      console.error('コード案の保存に失敗:', insertError)
      setCodeDraftError(insertError.message)
      alert('コード案を保存できませんでした。コード案保存用のSQLが実行済みか確認してね。')
    } else {
      setCodeDrafts((current) => [data, ...current])
      setProposedCode('')
      alert('コード案を保存したよ！まだ元のファイルには反映されていません。')
    }
    setSavingCodeDraft(false)
  }

  const handleCodeDraftStatus = async (draft, nextStatus) => {
    const labels = { reviewed: '確認済み', approved: 'コード案を承認', rejected: '却下' }
    if (!window.confirm('このコード案を「' + labels[nextStatus] + '」にしますか？\\n\\nGitHubのファイルは変更されません。')) return
    const { error: updateError } = await adminRepository.updateCodeDraftStatus(draft.id, userId, nextStatus)
    if (updateError) {
      alert('状態を更新できませんでした: ' + updateError.message)
      return
    }
    setCodeDrafts((current) => current.map((item) =>
      item.id === draft.id ? { ...item, status: nextStatus } : item
    ))
  }

  const handleProposalStatus = async (proposal, nextStatus) => {
    const label = nextStatus === 'approved' ? '実装準備を承認' : '却下'
    if (!window.confirm(`「${proposal.title}」を「${label}」にしますか？\n\nこの操作でコードは変更されません。`)) return

    const { error: updateError } = await adminRepository.updateProposalStatus(proposal.id, userId, nextStatus)

    if (updateError) {
      console.error('改善案の状態更新に失敗:', updateError)
      alert('状態を更新できませんでした: ' + updateError.message)
      return
    }
    setProposals((current) => current.map((item) =>
      item.id === proposal.id ? { ...item, status: nextStatus } : item
    ))

    // 承認された改善案から、対応する補助コード候補を自動生成して保存する。
    // これは統合前の断片であり、既存ファイルやGitHubへは適用しない。
    if (nextStatus === 'approved') {
      const hasDraft = codeDrafts.some((draft) => draft.proposal_id === proposal.id)
      if (!hasDraft) {
        try {
          const approvedProposal = { ...proposal, status: 'approved' }
          const targetPath = Array.isArray(proposal.target_files) ? proposal.target_files[0] : ''
          if (!targetPath) throw new Error('改善案に対象ファイルがありません。')

          const candidate = generateImprovementCodeCandidate(approvedProposal, targetPath)
          const validationReport = {
            valid: true,
            status: 'caution',
            blockingIssues: [],
            warnings: [candidate.warning],
            mode: candidate.mode,
            functionName: candidate.functionName,
            integrationNotes: candidate.integrationNotes,
            note: '補助コード断片の生成確認です。既存ファイルへの統合・ビルド・実機テストは未実施です。',
          }

          const { data: savedDraft, error: draftError } = await adminRepository.insertCodeDraft(userId, {
            proposal_id: proposal.id,
            file_path: targetPath,
            proposed_code: candidate.code,
            validation_status: 'caution',
            validation_report: validationReport,
            status: 'draft',
          })

          if (draftError) throw draftError
          if (savedDraft) setCodeDrafts((current) => [savedDraft, ...current])
        } catch (generationError) {
          console.warn('承認後のコード候補自動生成をスキップ:', generationError)
          setCodeDraftError(generationError.message || 'コード候補の自動生成に失敗しました。')
        }
      }
    }
  }

  const statusLabel = {
    draft: '確認待ち',
    approved: '実装準備を承認済み',
    rejected: '却下',
    applied: '実装済み',
  }

  return (
    <main className="main-content ai-reports-page self-improvement-page">
      <section className="ai-reports-heading">
        <div>
          <span className="welcome-label">自動学習・自己改善システム</span>
          <h2>改善案の評価・コード生成</h2>
          <p>改善案を評価し、承認された案からファイル別の修正版コードを作成・検証します。</p>
        </div>
        <span className="ai-reports-icon">🧠</span>
      </section>

      <div className="ai-reports-actions">
        <button type="button" className="ai-reports-back" onClick={onBack}>← ホームに戻る</button>
        <button type="button" className="ai-reports-refresh" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading || Boolean(savingSignal)}>
          {loading ? '読込中...' : '↻ 分析を更新'}
        </button>
      </div>

      {loading ? (
        <section className="ai-reports-state">改善データを読み込んでいます...</section>
      ) : error ? (
        <section className="ai-reports-state ai-reports-error">診断データを読み込めませんでした。<p>{error}</p></section>
      ) : (
        <>
          <section className="self-improvement-stats">
            <article><span>検出した改善候補</span><strong>{observations.length}<small>件</small></strong></article>
            <article><span>優先度：高</span><strong>{highPriorityTotal}<small>件</small></strong></article>
            <article><span>保存した改善案</span><strong>{proposals.length}<small>件</small></strong></article>
          </section>

          <CapabilityDevelopmentCenter
            proposals={proposals}
            codeDrafts={codeDrafts}
            userId={userId}
            onApproveDraft={(draft) => handleCodeDraftStatus(draft, 'approved')}
          />

          {proposalError && <section className="self-improvement-warning">改善案データの確認・保存に問題があります。<p>{proposalError}</p><small>改善候補の集計は引き続き表示しています。</small></section>}

          {analysis.length === 0 ? (
            <section className="ai-reports-state"><span>🌿</span><strong>まだ分析できる改善候補がありません</strong><p>AIが改善候補を検出すると、ここに評価結果が表示されます。</p></section>
          ) : (
            <section className="self-improvement-list">
              <h3>改善候補の評価</h3>
              {analysis.map((item) => {
                const alreadyCreated = proposals.some((proposal) =>
                  proposal.signal_type === item.signalType && ['draft', 'approved'].includes(proposal.status)
                )
                const draft = buildImprovementProposal(item)
                return (
                  <article className="self-improvement-card" key={item.signalType}>
                    <div className="self-improvement-card-top">
                      <span className={`self-improvement-priority ${item.recommendationPriority}`}>
                        {item.recommendationPriority === 'high' ? '優先度：高' : item.recommendationPriority === 'medium' ? '優先度：中' : '優先度：通常'}
                      </span>
                      <strong>{item.count}件検出</strong>
                    </div>
                    <h4>{item.label}</h4>
                    <p>{item.cause}</p>
                    <div className="self-improvement-action"><strong>期待する効果</strong><p>{draft?.summary || item.action}</p></div>
                    <div className="self-improvement-evaluation">
                      <span>影響度スコア<strong>{draft?.impactScore ?? 0}/100</strong></span>
                      <span>リスク<strong>{draft?.riskLevel === 'high' ? '高' : draft?.riskLevel === 'medium' ? '中' : '低'}</strong></span>
                      <span>評価信頼度<strong>{draft?.confidence === 'high' ? '高' : draft?.confidence === 'medium' ? '中' : '低'}</strong></span>
                    </div>
                    <div className="self-improvement-meta">高優先度 {item.highCount}件 ・ 未解決 {item.openCount}件{item.latestAt ? ` ・ 最終検出 ${new Date(item.latestAt).toLocaleString('ja-JP')}` : ''}</div>
                    <div className="self-improvement-targets">対象候補：{draft?.targetFiles.join(' / ')}</div>
                    <button type="button" className="self-improvement-generate" onClick={() => handleGenerateProposal(item)} disabled={alreadyCreated || Boolean(savingSignal)}>
                      {savingSignal === item.signalType ? '作成・保存中...' : alreadyCreated ? '改善案を作成済み' : '修正案・コード生成仕様書を作成'}
                    </button>
                  </article>
                )
              })}
            </section>
          )}

          <section className="self-improvement-proposals">
            <h3>保存した修正案</h3>
            {proposals.length === 0 ? (
              <p className="self-improvement-empty">まだ修正案はありません。上のボタンから作成できます。</p>
            ) : proposals.map((proposal) => (
              <article className="self-improvement-proposal" key={proposal.id}>
                <div className="self-improvement-card-top">
                  <span className={`self-improvement-priority ${proposal.priority}`}>優先度：{proposal.priority === 'high' ? '高' : proposal.priority === 'medium' ? '中' : '通常'}</span>
                  <strong>{statusLabel[proposal.status] || proposal.status}</strong>
                </div>
                <h4>{proposal.title}</h4>
                <p>{proposal.summary}</p>
                <div className="self-improvement-detail">
                  <strong>対象ファイル</strong><p>{(proposal.target_files || []).join(' / ')}</p>
                  <strong>リスク評価：{proposal.risk_level === 'high' ? '高' : proposal.risk_level === 'medium' ? '中' : '低'}</strong><p>{proposal.risk_reason}</p>
                  <strong>実装計画</strong><ol>{(proposal.implementation_plan || []).map((step, index) => <li key={index}>{step}</li>)}</ol>
                  <strong>確認テスト</strong><ul>{(proposal.test_plan || []).map((test, index) => <li key={index}>{test}</li>)}</ul>
                </div>
                <details className="self-improvement-code-prompt">
                  <summary>コード生成仕様書を表示</summary>
                  <pre>{proposal.code_generation_prompt}</pre>
                  <button type="button" onClick={() => {
                    if (!navigator.clipboard?.writeText) {
                      alert('コピー機能が使えません。仕様書を長押ししてコピーしてね。')
                      return
                    }
                    navigator.clipboard.writeText(proposal.code_generation_prompt)
                      .then(() => alert('仕様書をコピーしました。'))
                      .catch(() => alert('コピーできませんでした。長押ししてコピーしてね。'))
                  }}>仕様書をコピー</button>
                </details>
                {proposal.status === 'draft' && (
                  <div className="self-improvement-review-actions">
                    <button type="button" onClick={() => handleProposalStatus(proposal, 'approved')}>実装準備を承認</button>
                    <button type="button" onClick={() => handleProposalStatus(proposal, 'rejected')}>却下</button>
                  </div>
                )}
                {proposal.status === 'approved' && <p className="self-improvement-approved-note">承認済み。コード変更はまだ行われていません。</p>}
              </article>
            ))}
          </section>


          <section className="self-improvement-code-understanding">
            <h3>既存コード理解エンジン</h3>
            <p>JavaScript / JSXを実行せずに解析し、関数・クラス・Hooks・import / export・呼び出し・ファイル依存関係を整理します。</p>
            <label htmlFor="understanding-file-path">ファイルパス</label>
            <input id="understanding-file-path" value={understandingFilePath} onChange={(event) => setUnderstandingFilePath(event.target.value)} placeholder="src/App.jsx" />
            <label htmlFor="understanding-source">解析するソースコード（1ファイル）</label>
            <textarea id="understanding-source" value={understandingSource} onChange={(event) => { setUnderstandingSource(event.target.value); setUnderstandingProjectJson(''); setUnderstandingReport(null) }} placeholder="既存ファイルのコード全文を貼り付けてね。" rows={10} spellCheck={false} />
            <details className="self-improvement-code-prompt">
              <summary>複数ファイルをまとめて解析する</summary>
              <p>JSON配列で各要素にpathとsourceを指定します。最大80ファイル、合計1,200,000文字です。</p>
              <pre>{'[{"path":"src/App.jsx","source":"..."}]'}</pre>
              <textarea value={understandingProjectJson} onChange={(event) => { setUnderstandingProjectJson(event.target.value); setUnderstandingReport(null) }} placeholder='[{"path":"src/App.jsx","source":"ファイル全文"},{"path":"src/ai/aiEngine.js","source":"ファイル全文"}]' rows={8} spellCheck={false} />
            </details>
            <button type="button" className="self-improvement-prompt-copy" onClick={handleUnderstandSource} disabled={understandingLoading || (!understandingSource.trim() && !understandingProjectJson.trim())}>
              {understandingLoading ? 'コードを解析中...' : '既存コードを解析・理解する'}
            </button>
            {understandingError && <p className="self-improvement-code-error">{understandingError}</p>}
            {understandingReport && (
              <div className="self-improvement-code-analysis">
                <strong>コード理解レポート</strong>
                <div className="self-improvement-evaluation">
                  <span>ファイル<strong>{understandingReport.fileCount}</strong></span>
                  <span>合計行数<strong>{understandingReport.totalLines}</strong></span>
                  <span>関数<strong>{understandingReport.totalFunctions}</strong></span>
                  <span>import<strong>{understandingReport.totalImports}</strong></span>
                  <span>export<strong>{understandingReport.totalExports}</strong></span>
                  <span>依存リンク<strong>{understandingReport.dependencyEdges.length}</strong></span>
                </div>
                <strong>ファイルの役割・依存関係</strong>
                <ul>{understandingReport.centralFiles.map((file) => <li key={file.path}><b>{file.path}</b>：{file.role} / 依存先{file.dependencies}件 / 参照元{file.importedBy}件</li>)}</ul>
                {understandingReport.dependencyEdges.length > 0 && <details><summary>ファイル間の依存リンク</summary><ul>{understandingReport.dependencyEdges.map((edge, index) => <li key={edge.from + edge.to + index}>{edge.from} → {edge.to}</li>)}</ul></details>}
                {understandingReport.unresolvedLocalImports.length > 0 && <details><summary>解析対象に含まれていないローカルimport</summary><ul>{understandingReport.unresolvedLocalImports.map((item, index) => <li key={item.from + item.source + index}>{item.from} → {item.source}（候補：{item.expectedPath}）</li>)}</ul></details>}
                {understandingReport.files.map((file) => (
                  <details key={file.path}>
                    <summary>{file.path}：{file.role}</summary>
                    <p>{file.summary}</p>
                    <strong>関数・メソッド</strong><ul>{file.functions.map((item, index) => <li key={item.name + index}>{item.name}（{item.kind}{item.async ? ' / async' : ''}）</li>)}</ul>
                    <strong>Reactコンポーネント</strong><p>{file.reactComponents.join('、') || '検出なし'}</p>
                    <strong>React Hooks</strong><p>{file.hooks.join('、') || '検出なし'}</p>
                    <strong>import</strong><ul>{file.imports.map((item, index) => <li key={item.source + index}>{item.source}（{item.specifiers.map((x) => x.local).join('、')}）</li>)}</ul>
                    <strong>export</strong><p>{file.exports.map((x) => x.kind + ': ' + x.names.join('、')).join(' / ') || '検出なし'}</p>
                    <strong>外部参照候補</strong><p>{file.externalReferences.slice(0, 50).join('、') || '検出なし'}</p>
                  </details>
                ))}
                <strong>解析上の注意</strong><ul>{understandingReport.limitations.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            )}
          </section>

          <section className="self-improvement-development-reasoning">
            <h3>開発推論エンジン</h3>
            <p>コード理解レポートを根拠に、依存関係・ファイル構成・保守性・テスト不足の可能性をルールベースで分析します。コードは変更しません。</p>
            {!understandingReport ? (
              <div className="self-improvement-empty">先に「既存コード理解エンジン」で複数ファイルを解析してください。</div>
            ) : developmentReasoningError ? (
              <p className="self-improvement-code-error">{developmentReasoningError}</p>
            ) : developmentReasoningReport ? (
              <>
                <div className="self-improvement-evaluation">
                  <span>解析ファイル<strong>{developmentReasoningReport.metrics.analyzedFiles}</strong></span>
                  <span>改善候補<strong>{developmentReasoningReport.metrics.findings}</strong></span>
                  <span>優先度：高<strong>{developmentReasoningReport.metrics.high}</strong></span>
                  <span>循環依存<strong>{developmentReasoningReport.metrics.dependencyCycles}</strong></span>
                  <span>未解決import<strong>{developmentReasoningReport.metrics.unresolvedImports}</strong></span>
                </div>
                <p>{developmentReasoningReport.summary}</p>
                {developmentReasoningReport.findings.length === 0 ? (
                  <div className="self-improvement-empty">現在のルールでは明確な改善候補を検出しませんでした。問題が存在しないことを保証するものではありません。</div>
                ) : (
                  <div className="self-improvement-development-findings">
                    {developmentReasoningReport.findings.map((finding) => (
                      <article className="self-improvement-development-finding" key={finding.id}>
                        <div className="self-improvement-card-top">
                          <span className={`self-improvement-priority ${finding.priority}`}>優先度：{finding.priority === 'high' ? '高' : finding.priority === 'medium' ? '中' : '通常'}</span>
                          <span>{finding.category}</span>
                        </div>
                        <h4>{finding.title}</h4>
                        <p>{finding.summary}</p>
                        <strong>検出根拠</strong>
                        <ul>{finding.evidence.map((item, index) => <li key={index}>{item}</li>)}</ul>
                        <strong>推奨する対応</strong>
                        <p>{finding.recommendation}</p>
                        <details>
                          <summary>実装手順・確認テスト</summary>
                          <strong>実装手順</strong>
                          <ol>{finding.implementationSteps.map((step, index) => <li key={index}>{step}</li>)}</ol>
                          <strong>確認テスト</strong>
                          <ul>{finding.tests.map((test, index) => <li key={index}>{test}</li>)}</ul>
                          <p>対象ファイル：{finding.affectedFiles.join(' / ') || '特定なし'}</p>
                          <p>信頼度：{finding.confidence === 'high' ? '高' : finding.confidence === 'medium' ? '中' : '低'} ・ リスク：{finding.risk === 'high' ? '高' : finding.risk === 'medium' ? '中' : '低'}</p>
                        </details>
                      </article>
                    ))}
                  </div>
                )}
                <div className="self-improvement-code-analysis">
                  <strong>推論エンジン自己テスト</strong>
                  {developmentReasoningTests && (
                    <p>{developmentReasoningTests.passed}/{developmentReasoningTests.total} 件成功 ・ 失敗 {developmentReasoningTests.failed}件</p>
                  )}
                  <button type="button" className="self-improvement-prompt-copy" onClick={() => {
                    const result = runDevelopmentReasoningSelfTests()
                    setDevelopmentReasoningTests(result)
                  }}>自己テストを再実行</button>
                  {developmentReasoningTests?.results?.map((test) => (
                    <p key={test.name}>{test.passed ? '✓' : '✕'} {test.name}{test.error ? '：' + test.error : ''}</p>
                  ))}
                  <p>{validateDevelopmentReasoningReport(developmentReasoningReport).note}</p>
                </div>
                <details className="self-improvement-code-prompt">
                  <summary>このエンジンの制約</summary>
                  <ul>{developmentReasoningReport.limitations.map((item, index) => <li key={index}>{item}</li>)}</ul>
                </details>
              </>
            ) : null}
          </section>

          <section className="self-improvement-code-generation">
            <h3>コード生成・検証エンジン</h3>
            <p>承認済みの改善案からファイル別の生成指示を作り、生成された完全版コードを保存します。</p>
            <div className="self-improvement-approved-list">
              {proposals.filter((proposal) => proposal.status === 'approved').length === 0 ? (
                <p>コード生成を始めるには、先に改善案を承認してください。</p>
              ) : proposals.filter((proposal) => proposal.status === 'approved').map((proposal) => (
                <article key={proposal.id}>
                  <strong>{proposal.title}</strong>
                  <span>{(proposal.target_files || []).length}ファイルが対象</span>
                  <button type="button" onClick={() => handleStartCodeGeneration(proposal)}>この改善案のコード生成を開始</button>
                </article>
              ))}
            </div>
            {activeProposal && (
              <div className="self-improvement-code-editor">
                <div className="self-improvement-code-editor-heading">
                  <strong>コード生成ワークスペース</strong>
                  <button type="button" onClick={() => setActiveProposal(null)}>閉じる</button>
                </div>
                <p>①対象ファイルを選び、②指示文をコピーしてコード生成を依頼し、③返ってきた完全版コードを貼り付けて保存してね。</p>
                <label htmlFor="improvement-code-path">対象ファイル</label>
                <select id="improvement-code-path" value={selectedCodePath} onChange={(event) => { setSelectedCodePath(event.target.value); setProposedCode(''); setCodeCandidateInfo(null); setCodeAnalysis(null); setCodeAnalysisError('') }}>
                  {(activeProposal.target_files || []).map((path) => <option key={path} value={path}>{path}</option>)}
                </select>
                <button
                  type="button"
                  className="self-improvement-prompt-copy"
                  onClick={handleGenerateCodeCandidate}
                  disabled={generatingCodeCandidate}
                >
                  {generatingCodeCandidate ? 'コード候補を生成中...' : 'この改善案からコード候補を自動生成'}
                </button>
                {codeCandidateInfo && (
                  <div className="self-improvement-code-analysis">
                    <strong>自動生成結果：{codeCandidateInfo.title}</strong>
                    <p>{codeCandidateInfo.warning}</p>
                    <ul>
                      {codeCandidateInfo.integrationNotes.map((note, index) => <li key={index}>{note}</li>)}
                    </ul>
                  </div>
                )}
                <button type="button" className="self-improvement-prompt-copy" onClick={() => {
                  const prompt = buildFileGenerationPrompt(activeProposal, selectedCodePath)
                  if (!navigator.clipboard?.writeText) {
                    alert('コピー機能が使えません。表示した指示文を長押ししてコピーしてね。')
                    return
                  }
                  navigator.clipboard.writeText(prompt)
                    .then(() => alert('このファイル専用のコード生成指示をコピーしたよ！'))
                    .catch(() => alert('コピーできませんでした。もう一度試してね。'))
                }}>このファイルのコード生成指示をコピー</button>
                <details className="self-improvement-code-prompt">
                  <summary>生成指示の内容を確認</summary>
                  <pre>{buildFileGenerationPrompt(activeProposal, selectedCodePath)}</pre>
                </details>
                <label htmlFor="improvement-generated-code">自動生成されたコード候補（統合前）</label>
                <textarea id="improvement-generated-code" value={proposedCode} onChange={(event) => {
                  setProposedCode(event.target.value)
                  setCodeAnalysis(null)
                  setCodeAnalysisError('')
                  setCodeCandidateInfo(null)
                }} placeholder="自動生成した候補、または外部で作成したコードをここで確認・編集できます。" rows={12} spellCheck={false} />
                <button type="button" className="self-improvement-prompt-copy" onClick={handleAnalyzeCodeDraft} disabled={!proposedCode.trim()}>
                  JavaScript構文を解析・自己テスト
                </button>
                {codeAnalysisError && <p className="self-improvement-code-error">{codeAnalysisError}</p>}
                {codeAnalysis && (
                  <div className="self-improvement-code-analysis">
                    <strong>コード構造の解析結果</strong>
                    <div className="self-improvement-evaluation">
                      <span>ASTノード<strong>{codeAnalysis.analysis.nodeCount}</strong></span>
                      <span>関数<strong>{codeAnalysis.analysis.functions.length}</strong></span>
                      <span>import<strong>{codeAnalysis.analysis.imports.length}</strong></span>
                      <span>export<strong>{codeAnalysis.analysis.exports.length}</strong></span>
                      <span>推定複雑度<strong>{codeAnalysis.analysis.estimatedComplexity}</strong></span>
                    </div>
                    <p>構文解析：成功 / {codeAnalysis.analysis.lineCount}行</p>
                    <p>対応構文カテゴリ：</p>
                    <details>
                      <summary>JavaScript構文カタログを開く</summary>
                      {getJavaScriptSyntaxCatalog().map((group) => (
                        <div key={group.category}>
                          <strong>{group.category}</strong>
                          <p>{group.items.join(' ・ ')}</p>
                        </div>
                      ))}
                    </details>
                    <p>エンジン自己テスト：{codeAnalysis.selfTests.passed}/{codeAnalysis.selfTests.total} 成功</p>
                    <ul>
                      {codeAnalysis.selfTests.results.map((test) => (
                        <li key={test.name}>
                          {test.passed ? '✓' : '×'} {test.name}
                          {test.error ? '：' + test.error : ''}
                        </li>
                      ))}
                    </ul>
                    {codeAnalysis.analysis.functions.length > 0 && (
                      <details>
                        <summary>検出した関数</summary>
                        <ul>{codeAnalysis.analysis.functions.map((item, index) => (
                          <li key={item.name + '-' + index}>
                            {item.name}（{item.kind}{item.async ? ' / async' : ''}{item.generator ? ' / generator' : ''}）
                          </li>
                        ))}</ul>
                      </details>
                    )}
                  </div>
                )}
                <button type="button" className="self-improvement-save-code" onClick={handleSaveCodeDraft} disabled={savingCodeDraft || !proposedCode.trim()}>
                  {savingCodeDraft ? '検査・保存中...' : 'コード案を簡易検査して保存'}
                </button>
                {codeDraftError && <p className="self-improvement-code-error">{codeDraftError}</p>}
                <small>自動生成は既知の改善パターンに基づく補助コード候補です。既存ファイル全体の書き換え・自動統合・GitHub反映は行いません。統合には最新ファイルを確認したうえで人間による編集とテストが必要です。</small>
              </div>
            )}
          </section>

          <section className="self-improvement-code-drafts">
            <h3>保存したコード案</h3>
            {codeDrafts.length === 0 ? <p>まだコード案はありません。</p> : codeDrafts.map((draft) => (
              <article key={draft.id}>
                <div className="self-improvement-card-top">
                  <strong>{draft.file_path}</strong>
                  <span>{draft.status === 'approved' ? 'コード案承認済み' : draft.status === 'reviewed' ? '確認済み' : draft.status === 'rejected' ? '却下' : '確認待ち'}</span>
                </div>
                <p>簡易検査：{draft.validation_status === 'ready' ? '形式チェック通過' : draft.validation_status === 'caution' ? '要確認' : '問題あり'}</p>
                <details><summary>保存されたコードを表示</summary><pre>{draft.proposed_code}</pre></details>
                {draft.validation_report?.note && <small>{draft.validation_report.note}</small>}
                {draft.status === 'draft' && (
                  <div className="self-improvement-review-actions">
                    <button type="button" onClick={() => handleCodeDraftStatus(draft, 'reviewed')}>確認済みにする</button>
                    <button type="button" onClick={() => handleCodeDraftStatus(draft, 'approved')}>コード案を承認</button>
                    <button type="button" onClick={() => handleCodeDraftStatus(draft, 'rejected')}>却下</button>
                  </div>
                )}
                {draft.status === 'approved' && <p className="self-improvement-approved-note">コード案は承認済み。GitHubの元ファイルにはまだ反映されていません。</p>}
              </article>
            ))}
          </section>

          <section className="self-improvement-safety">
            <strong>安全設計・重要</strong>
            <p>この段階では修正版コード案を生成・保存し、形式の簡易検査と人間による確認を行います。保存・承認してもGitHubの元ファイルは変更されず、公開環境にも反映されません。構文検証・ビルド・実機テストは別途必要です。</p>
          </section>
        </>
      )}
    </main>
  )
}

// ===================================
// メインアプリ
// ===================================
