import { useMemo, useState } from 'react'
import {
  runCodeGenerationSelfTests,
  validateGeneratedCode,
} from '../ai/codeGeneration'

function getStatusLabel(status) {
  if (status === 'approved') return '承認済み'
  if (status === 'reviewed') return '確認済み'
  if (status === 'rejected') return '却下'
  if (status === 'blocked') return '検査で停止'
  if (status === 'ready') return '静的検査通過'
  if (status === 'caution') return '要確認'
  return '確認待ち'
}

function getStatusClass(status) {
  if (status === 'approved' || status === 'ready') return 'success'
  if (status === 'rejected') return 'danger'
  if (status === 'caution') return 'warning'
  return 'neutral'
}

/**
 * 既存の自己改善分析で作成した改善案・コード案を再利用する能力開発センター。
 * ここでは静的検査とエンジン自己テストのみを実行し、生成コードは実行しない。
 */
export default function CapabilityDevelopmentCenter({
  proposals = [],
  codeDrafts = [],
  onApproveDraft,
}) {
  const [testReport, setTestReport] = useState(null)
  const [draftReports, setDraftReports] = useState({})
  const [running, setRunning] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')

  const stats = useMemo(() => {
    const approved = codeDrafts.filter((item) => item.status === 'approved').length
    const rejected = codeDrafts.filter((item) => item.status === 'rejected').length
    const ready = codeDrafts.filter((item) => item.validation_status === 'ready').length
    const caution = codeDrafts.filter((item) => item.validation_status === 'caution').length
    return {
      proposals: proposals.length,
      drafts: codeDrafts.length,
      approved,
      rejected,
      ready,
      caution,
    }
  }, [proposals, codeDrafts])

  const runValidationSuite = () => {
    setRunning(true)
    try {
      const engineTests = runCodeGenerationSelfTests()
      const perDraft = {}

      codeDrafts.forEach((draft) => {
        const result = validateGeneratedCode({
          filePath: draft.file_path,
          proposedCode: draft.proposed_code,
          allowedPaths: [draft.file_path],
        })
        perDraft[draft.id] = result
      })

      setTestReport({
        engineTests,
        executedAt: new Date().toISOString(),
        testedDrafts: codeDrafts.length,
      })
      setDraftReports(perDraft)
      setActiveTab('tests')
    } catch (error) {
      setTestReport({
        error: error?.message || '検証処理に失敗しました。',
        executedAt: new Date().toISOString(),
        testedDrafts: 0,
      })
      setActiveTab('tests')
    } finally {
      setRunning(false)
    }
  }

  const engineTests = testReport?.engineTests
  const passed = engineTests?.passed ?? 0
  const total = engineTests?.total ?? 0

  return (
    <section className="capability-center">
      <header className="capability-center-heading">
        <div>
          <span className="capability-center-eyebrow">STUDYAI AUTONOMOUS LAB</span>
          <h3>能力開発センター</h3>
          <p>改善案を検証し、安全性を確認してからStudyAIの能力として採用するための管理画面です。</p>
        </div>
        <span className="capability-center-icon" aria-hidden="true">🧪</span>
      </header>

      <div className="capability-center-stats">
        <article><span>改善案</span><strong>{stats.proposals}</strong></article>
        <article><span>コード案</span><strong>{stats.drafts}</strong></article>
        <article><span>静的検査通過</span><strong>{stats.ready}</strong></article>
        <article><span>承認済み</span><strong>{stats.approved}</strong></article>
      </div>

      <nav className="capability-center-tabs" aria-label="能力開発センター">
        <button type="button" className={activeTab === 'overview' ? 'active' : ''} onClick={() => setActiveTab('overview')}>概要</button>
        <button type="button" className={activeTab === 'tests' ? 'active' : ''} onClick={() => setActiveTab('tests')}>検証結果</button>
        <button type="button" className={activeTab === 'adoption' ? 'active' : ''} onClick={() => setActiveTab('adoption')}>採用管理</button>
      </nav>

      {activeTab === 'overview' && (
        <div className="capability-center-panel">
          <h4>能力を育てる流れ</h4>
          <ol className="capability-center-flow">
            <li><b>改善候補を発見</b><span>既存の自己改善分析で検出した弱点を利用</span></li>
            <li><b>改善コード案を作成</b><span>承認済みの改善案と既存コード生成機能を再利用</span></li>
            <li><b>安全性・構文・テストを確認</b><span>静的検査とコード生成エンジンの自己テストを実行</span></li>
            <li><b>採用審査</b><span>検証結果を確認し、採用候補として承認</span></li>
            <li><b>能力として登録</b><span>登録・実行環境は次の接続工程で有効化</span></li>
          </ol>
          <div className="capability-center-notice">
            <strong>現在の安全境界</strong>
            <p>この画面は生成コードを実行しません。現段階の検査は構文・静的ルール・既存エンジンの自己テストです。隔離実行環境、実データを使った回帰テスト、独自AIへの能力登録はまだ接続されていません。</p>
          </div>
          <button type="button" className="capability-center-primary" onClick={runValidationSuite} disabled={running}>
            {running ? '検証を実行中...' : '保存済みコード案をまとめて検証'}
          </button>
        </div>
      )}

      {activeTab === 'tests' && (
        <div className="capability-center-panel">
          <div className="capability-center-panel-heading">
            <h4>検証結果</h4>
            <button type="button" onClick={runValidationSuite} disabled={running}>{running ? '実行中...' : '再検証'}</button>
          </div>
          {!testReport ? (
            <p className="capability-center-empty">まだ検証を実行していません。「保存済みコード案をまとめて検証」を押してください。</p>
          ) : testReport.error ? (
            <p className="capability-center-error">{testReport.error}</p>
          ) : (
            <>
              <div className="capability-center-test-summary">
                <strong>{passed}/{total} 件成功</strong>
                <span>コード案 {testReport.testedDrafts} 件を静的検査</span>
                <small>{new Date(testReport.executedAt).toLocaleString('ja-JP')}</small>
              </div>
              {engineTests?.results?.map((test) => (
                <div className="capability-center-test-row" key={test.name}>
                  <span>{test.passed ? '✓' : '×'}</span>
                  <div><b>{test.name}</b>{test.error && <small>{test.error}</small>}</div>
                  <em className={test.passed ? 'success' : 'danger'}>{test.passed ? '成功' : '失敗'}</em>
                </div>
              ))}
              {codeDrafts.map((draft) => {
                const report = draftReports[draft.id]
                return (
                  <article className="capability-center-draft-result" key={draft.id}>
                    <div><b>{draft.file_path}</b><span className={getStatusClass(report?.status || draft.validation_status)}>{report ? getStatusLabel(report.status) : getStatusLabel(draft.validation_status)}</span></div>
                    <p>{report?.note || draft.validation_report?.note || '静的検査レポートはありません。'}</p>
                    {report?.blockingIssues?.length > 0 && <ul>{report.blockingIssues.map((issue, index) => <li key={index}>{issue}</li>)}</ul>}
                    {report?.warnings?.length > 0 && <ul>{report.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>}
                  </article>
                )
              })}
            </>
          )}
        </div>
      )}

      {activeTab === 'adoption' && (
        <div className="capability-center-panel">
          <h4>採用管理</h4>
          {codeDrafts.length === 0 ? (
            <p className="capability-center-empty">採用審査できるコード案はまだありません。改善案からコード案を作成してください。</p>
          ) : codeDrafts.map((draft) => (
            <article className="capability-center-adoption-card" key={draft.id}>
              <div className="capability-center-adoption-top">
                <b>{draft.file_path}</b>
                <span className={getStatusClass(draft.status)}>{getStatusLabel(draft.status)}</span>
              </div>
              <p>静的検査：{getStatusLabel(draft.validation_status)}</p>
              <small>作成：{draft.created_at ? new Date(draft.created_at).toLocaleString('ja-JP') : '日時不明'}</small>
              {draft.status === 'draft' && (
                <button type="button" onClick={() => onApproveDraft?.(draft)}>採用審査を承認</button>
              )}
              {draft.status === 'approved' && (
                <div className="capability-center-notice">
                  <strong>コード案の承認済み</strong>
                  <p>これはコード案の審査承認です。独自AIへの実装反映・自動実行が完了した状態ではありません。</p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
