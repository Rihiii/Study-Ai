export default function AiReportsPage({ reports, loading, error, onBack, onRefresh }) {
  return (
    <main className="main-content ai-reports-page">
      <section className="ai-reports-heading">
        <div>
          <span className="welcome-label">HOST TOOLS</span>
          <h2>AI報告</h2>
          <p>AIがまだ対応できなかったフレーズを確認できます。</p>
        </div>
        <span className="ai-reports-icon">✦</span>
      </section>

      <div className="ai-reports-actions">
        <button type="button" className="ai-reports-back" onClick={onBack}>
          ← ホームに戻る
        </button>
        <button type="button" className="ai-reports-refresh" onClick={onRefresh}>
          ↻ 更新
        </button>
      </div>

      {loading ? (
        <section className="ai-reports-state">AI報告を読み込んでいます...</section>
      ) : error ? (
        <section className="ai-reports-state ai-reports-error">
          読み込みに失敗しました。Supabaseのテーブル設定と権限を確認してください。
          <p>{error}</p>
        </section>
      ) : reports.length === 0 ? (
        <section className="ai-reports-state">
          <span>🌙</span>
          <strong>まだAI報告はありません</strong>
          <p>新しい未対応フレーズが届くと、ここに表示されます。</p>
        </section>
      ) : (
        <section className="ai-reports-list">
          <div className="ai-reports-count">受信した報告：{reports.length}件</div>
          {reports.map((report) => (
            <article className="ai-report-card" key={report.id}>
              <div className="ai-report-card-top">
                <span className="ai-report-label">未対応フレーズ</span>
                <time dateTime={report.created_at}>
                  {new Date(report.created_at).toLocaleString('ja-JP')}
                </time>
              </div>
              <p className="ai-report-phrase">{report.phrase}</p>
              <div className="ai-report-sender">
                送信元：{report.sender_email || 'メールアドレス非公開'}
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  )
}

// ===================================
// 自己改善分析（ホストアカウント専用）
// ===================================
