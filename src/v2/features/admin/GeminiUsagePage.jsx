import { Component, useEffect, useRef, useState } from 'react'
import { supabase } from '../../../supabase'
import { aiGateway } from '../../ai/aiGatewayClient.js'
import { createUsageRepository } from '../../data/domainRepositories'

const usageRepository = createUsageRepository(supabase)

const FEATURE_LABELS = {
  explanation_grade: '説明せよ問題の採点',
  question_generation: '問題の自動生成',
  chat_assistant: 'AIアシスタント',
  mentor_analysis: '自己改善メンター',
  unknown_phrase_analysis: '未知フレーズ分析',
  groq_connection_test: 'Groq接続テスト',
  cloudflare_fallback_test: 'Cloudflare第3予備AIテスト',
}

const STATUS_LABELS = {
  reserved: '処理中',
  success: '成功',
  error: '失敗',
  blocked: '上限で停止',
}

const number = (value) => Number(value || 0).toLocaleString('ja-JP')
const neurons = (value) => Number(value || 0).toLocaleString('ja-JP', { minimumFractionDigits: 4, maximumFractionDigits: 6 })
const percent = (value, limit) => limit > 0
  ? Math.min(100, Math.round((Number(value || 0) / Number(limit)) * 100))
  : 0

function UsageMeter({ title, used, appLimit, providerLimit, unit = '回' }) {
  const ratio = percent(used, appLimit)
  return (
    <article className="gemini-usage-meter">
      <div className="gemini-usage-meter-head">
        <strong>{title}</strong>
        <b>{number(used)} / {number(appLimit)}{unit}</b>
      </div>
      <div className="gemini-usage-track">
        <div className="gemini-usage-fill" style={{ width: `${ratio}%` }} />
      </div>
      <div className="gemini-usage-meter-foot">
        <span>StudyAIの安全上限：{number(appLimit)}{unit}</span>
        <span>Google上限：{number(providerLimit)}{unit}</span>
      </div>
    </article>
  )
}

class GeminiUsageErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error) {
    console.error('StudyAI API管理画面の描画エラー:', error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="main-content gemini-usage-page" role="alert">
          <section className="gemini-usage-heading">
            <div>
              <span className="welcome-label">HOST TOOLS</span>
              <h2>AI API管理</h2>
              <p>画面の表示中にエラーが発生しました。</p>
            </div>
            <span className="gemini-usage-icon">⚠️</span>
          </section>
          <section className="gemini-usage-state">
            <strong>API管理画面を読み込めませんでした</strong>
            <p>画面の表示処理で問題が発生しました。ホームへ戻ってから、もう一度開いてください。</p>
            <button type="button" onClick={this.props.onBack}>ホームへ戻る</button>
          </section>
        </main>
      )
    }
    return this.props.children
  }
}

function GeminiUsagePageContent({ onBack }) {
  const [summary, setSummary] = useState(null)
  const summaryRef = useRef(summary)

  useEffect(() => {
    summaryRef.current = summary
  }, [summary])
  const [apiHistory, setApiHistory] = useState([])
  const [historyProviderFilter, setHistoryProviderFilter] = useState('all')
  const [historyAccountFilter, setHistoryAccountFilter] = useState('all')
  const [historyStatusFilter, setHistoryStatusFilter] = useState('all')
  const [neuronUsage, setNeuronUsage] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [groqTestRunning, setGroqTestRunning] = useState(false)
  const [groqTestResult, setGroqTestResult] = useState(null)
  const [groqFallbackTestRunning, setGroqFallbackTestRunning] = useState(false)
  const [groqFallbackTestResult, setGroqFallbackTestResult] = useState(null)
  const [cloudflareTestRunning, setCloudflareTestRunning] = useState(false)
  const [cloudflareTestResult, setCloudflareTestResult] = useState(null)
  const [providerStatus, setProviderStatus] = useState(null)
  const [providerStatusChecked, setProviderStatusChecked] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      // 初回表示後の自動更新ではローディング画面に切り替えず、
      // 既存の画面とスクロール位置をそのまま維持する。
      if (!summaryRef.current) setLoading(true)
      setError('')
      try {
        // Supabaseの戻り値はPromise風オブジェクトの場合があるため、
        // .catch()を直接つなげず、async関数内のtry/catchで統一する。
        const safeRequest = async (request) => {
          try {
            return await request()
          } catch (requestError) {
            return { data: null, error: requestError }
          }
        }
        const [summaryResult, statusResult, neuronResult, historyResult] = await Promise.all([
          safeRequest(() => usageRepository.getGeminiUsageSummary()),
          safeRequest(() => aiGateway.invoke('studyai-gemini-assistant', {
            body: { mode: 'provider_status' },
          })),
          safeRequest(() => usageRepository.getNeuronUsageSummary()),
          safeRequest(() => usageRepository.getGeminiUsageHistory()),
        ])
        if (cancelled) return

        // 取得に失敗した場合も、画面に表示中の履歴を消さずに残す。
        if (!historyResult.error && Array.isArray(historyResult.data)) {
          setApiHistory(historyResult.data)
        } else if (historyResult.error) {
          console.warn('StudyAI API履歴の取得エラー:', historyResult.error.message)
        }

        setNeuronUsage(!neuronResult.error && neuronResult.data && typeof neuronResult.data === 'object'
          ? neuronResult.data
          : null)

        setProviderStatusChecked(true)
        if (!statusResult.error && statusResult.data?.success) {
          setProviderStatus(statusResult.data.providers || null)
        } else {
          setProviderStatus(null)
        }

        if (summaryResult.error) {
          // バックグラウンド更新に失敗しても、直前に取得した表示内容は保持する。
          if (!summaryRef.current) setError(summaryResult.error.message || '使用量データを取得できませんでした。')
          else console.warn('StudyAI API集計の更新エラー:', summaryResult.error.message)
        } else if (summaryResult.data && typeof summaryResult.data === 'object') {
          setSummary(summaryResult.data)
          setError('')
        } else if (!summaryRef.current) {
          setError('使用量データの形式を確認できませんでした。')
        }
      } catch (loadError) {
        if (!cancelled) {
          setProviderStatusChecked(true)
          console.error('StudyAI API使用量の読み込みエラー:', loadError)
          if (!summaryRef.current) setError(loadError?.message || 'API管理データの読み込みに失敗しました。')
          else console.warn('StudyAI API管理データのバックグラウンド更新に失敗しました:', loadError)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    }
    load()
    return () => { cancelled = true }
  }, [refreshKey])

  const refresh = () => {
    setRefreshing(true)
    setRefreshKey((value) => value + 1)
  }

  // 30秒ごとの自動更新。既存画面をアンマウントしないため、
  // 履歴の下までスクロールしていても位置が維持される。
  useEffect(() => {
    const timer = window.setInterval(() => {
      setRefreshKey((value) => value + 1)
    }, 30000)
    return () => window.clearInterval(timer)
  }, [])

  const runGroqConnectionTest = async () => {
    if (groqTestRunning) return
    setGroqTestRunning(true)
    setGroqTestResult(null)
    try {
      const { data, error: invokeError } = await aiGateway.invoke(
        'studyai-gemini-assistant',
        { body: { mode: 'groq_connection_test' } }
      )

      if (invokeError) {
        let message = invokeError.message || 'Groq接続テストに失敗しました。'
        const response = invokeError.context
        if (response && typeof response.clone === 'function') {
          const payload = await response.clone().json().catch(() => null)
          if (payload?.error) message = payload.error
        }
        setGroqTestResult({
          success: false,
          error: message,
          errorCode: data?.errorCode || null,
          providerStatus: data?.providerStatus || null,
        })
      } else if (!data?.success) {
        setGroqTestResult({
          success: false,
          error: data?.error || 'Groq接続テストに失敗しました。',
          errorCode: data?.errorCode || null,
          providerStatus: data?.providerStatus || null,
        })
      } else {
        setGroqTestResult(data)
      }
    } catch (testError) {
      setGroqTestResult({
        success: false,
        error: testError?.message || 'Groq接続テスト中に予期しないエラーが発生しました。',
      })
    } finally {
      setGroqTestRunning(false)
      refresh()
    }
  }

  const runGroqFallbackTest = async () => {
    if (groqFallbackTestRunning) return
    setGroqFallbackTestRunning(true)
    setGroqFallbackTestResult(null)
    try {
      const { data, error: invokeError } = await aiGateway.invoke(
        'studyai-gemini-assistant',
        { body: { mode: 'groq_fallback_test' } }
      )
      if (invokeError) {
        let message = invokeError.message || 'Groqフォールバック経路テストに失敗しました。'
        const response = invokeError.context
        if (response && typeof response.clone === 'function') {
          const payload = await response.clone().json().catch(() => null)
          if (payload?.error) message = payload.error
        }
        setGroqFallbackTestResult({
          success: false,
          error: message,
          errorCode: data?.errorCode || null,
          providerStatus: data?.providerStatus || null,
        })
      } else {
        setGroqFallbackTestResult(data || {
          success: false,
          error: 'テスト結果を取得できませんでした。',
        })
      }
    } catch (testError) {
      setGroqFallbackTestResult({
        success: false,
        error: testError?.message || 'Groqフォールバック経路テスト中に予期しないエラーが発生しました。',
      })
    } finally {
      setGroqFallbackTestRunning(false)
      refresh()
    }
  }


  const runCloudflareFallbackTest = async () => {
    if (cloudflareTestRunning) return
    setCloudflareTestRunning(true)
    setCloudflareTestResult(null)
    try {
      const { data, error: invokeError } = await aiGateway.invoke(
        'studyai-gemini-assistant',
        { body: { mode: 'cloudflare_fallback_test' } }
      )
      if (invokeError) {
        let message = invokeError.message || 'Cloudflare接続テストに失敗しました。'
        const response = invokeError.context
        if (response && typeof response.clone === 'function') {
          const payload = await response.clone().json().catch(() => null)
          if (payload?.error) message = payload.error
        }
        setCloudflareTestResult({
          success: false,
          error: message,
          errorCode: data?.errorCode || null,
          providerStatus: data?.providerStatus || null,
        })
      } else {
        setCloudflareTestResult(data || {
          success: false,
          error: 'Cloudflareテスト結果を取得できませんでした。',
        })
      }
    } catch (testError) {
      setCloudflareTestResult({
        success: false,
        error: testError?.message || 'Cloudflare接続テスト中に予期しないエラーが発生しました。',
      })
    } finally {
      setCloudflareTestRunning(false)
      refresh()
    }
  }

  const limits = summary?.limits && typeof summary.limits === 'object' ? summary.limits : {}
  const today = summary?.today && typeof summary.today === 'object' ? summary.today : {}
  const minute = summary?.minute && typeof summary.minute === 'object' ? summary.minute : {}
  const providers = Array.isArray(summary?.providers) ? summary.providers : []
  const features = Array.isArray(summary?.features) ? summary.features : []
  const historyAccounts = [...new Set(apiHistory.map((event) => event.account_email).filter(Boolean))]
  const filteredApiHistory = apiHistory.filter((event) =>
    (historyProviderFilter === 'all' || event.provider === historyProviderFilter) &&
    (historyAccountFilter === 'all' || event.account_email === historyAccountFilter) &&
    (historyStatusFilter === 'all' || event.status === historyStatusFilter)
  )

  return (
    <main className="main-content gemini-usage-page">
      <style>{`
        .gemini-usage-page { padding:18px 14px 110px; min-height:100vh; box-sizing:border-box; background:#f3effb !important; color:#35234f; border-radius:18px; }
        .gemini-usage-heading { display:flex; justify-content:space-between; align-items:center; gap:14px; padding:22px; border-radius:20px; background:linear-gradient(135deg,#e8f6ee,#f5fbf7); border:1px solid #cfe9d8; margin-bottom:16px; }
        .gemini-usage-heading h2 { margin:5px 0; color:#185c3a; font-size:24px; }
        .gemini-usage-heading p { margin:0; color:#557264; font-size:13px; }
        .gemini-usage-icon { font-size:34px; }
        .gemini-usage-actions { display:flex; gap:9px; margin:12px 0 18px; }
        .gemini-usage-actions button { border:0; border-radius:12px; padding:11px 15px; font-weight:700; cursor:pointer; }
        .gemini-usage-back { background:#edf3ef; color:#345b46; }
        .gemini-usage-refresh { background:#218653; color:white; margin-left:auto; }
        .gemini-usage-state { background:#fbf9ff; border:1px solid #e4d9f5; border-radius:16px; padding:20px; color:#52665a; }
        .gemini-usage-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:11px; margin-bottom:15px; }
        .gemini-usage-stat { background:#fbf9ff; border:1px solid #e4d9f5; border-radius:16px; padding:15px; min-width:0; }
        .gemini-usage-stat span { display:block; color:#718078; font-size:12px; margin-bottom:7px; }
        .gemini-usage-stat strong { display:block; color:#1c6942; font-size:25px; line-height:1.2; overflow-wrap:anywhere; }
        .gemini-usage-stat small { color:#77877e; font-size:11px; }
        .gemini-usage-section { background:#fbf9ff; border:1px solid #e4d9f5; border-radius:17px; padding:16px; margin:13px 0; }
        .gemini-usage-section h3 { margin:0 0 13px; color:#28583e; font-size:16px; }
        .gemini-usage-meter { margin:13px 0 17px; }
        .gemini-usage-meter-head,.gemini-usage-meter-foot { display:flex; justify-content:space-between; gap:10px; font-size:12px; }
        .gemini-usage-meter-head { color:#304d3c; margin-bottom:8px; }
        .gemini-usage-meter-head b { color:#1d7046; }
        .gemini-usage-track { height:10px; border-radius:99px; background:#edf2ee; overflow:hidden; }
        .gemini-usage-fill { height:100%; border-radius:99px; background:linear-gradient(90deg,#42a66b,#167a49); transition:width .25s ease; }
        .gemini-usage-meter-foot { color:#7a8980; font-size:10px; margin-top:6px; }
        .gemini-usage-provider-card { border:1px solid #e6ddf3; border-radius:14px; padding:13px; margin:10px 0; background:#f5f0fc; }
        .gemini-usage-provider-card-head { display:flex; justify-content:space-between; gap:10px; align-items:center; color:#28583e; margin-bottom:10px; }
        .gemini-usage-provider-card-head b { font-size:15px; overflow-wrap:anywhere; }
        .gemini-usage-provider-card-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px; }
        .gemini-usage-provider-card-grid span { color:#718078; font-size:11px; }
        .gemini-usage-provider-card-grid strong { display:block; color:#1c6942; font-size:16px; margin-top:3px; overflow-wrap:anywhere; }
        .gemini-usage-feature { display:flex; justify-content:space-between; gap:10px; padding:10px 0; border-bottom:1px solid #edf1ee; font-size:13px; }
        .gemini-usage-feature:last-child { border-bottom:0; }
        .gemini-usage-feature b { white-space:nowrap; color:#286746; }
        .gemini-usage-event { padding:11px 0; border-bottom:1px solid #edf1ee; font-size:12px; }
        .gemini-usage-event:last-child { border-bottom:0; }
        .gemini-usage-history-filters { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; margin:12px 0; }
        .gemini-usage-history-filters select { min-width:0; width:100%; padding:10px 8px; border-radius:10px; border:1px solid #444; background:#202020; color:#f2f2f2; font-size:12px; }
        .gemini-usage-account { display:flex; flex-direction:column; gap:3px; margin:7px 0; overflow-wrap:anywhere; }
        .gemini-usage-account strong { color:inherit; font-size:12px; }
        .gemini-usage-account small { color:#999; font-size:11px; }
        @media (max-width:420px) { .gemini-usage-history-filters { grid-template-columns:1fr; } }
        .gemini-usage-event-top { display:flex; justify-content:space-between; gap:8px; margin-bottom:5px; }
        .gemini-usage-event small { color:#78867e; }\n        .gemini-usage-event-provider { display:flex; align-items:center; gap:8px; margin:3px 0 5px; font-size:12px; color:#53645a; overflow-wrap:anywhere; }\n        .gemini-usage-provider { border-radius:99px; padding:3px 8px; font-size:10px; background:#eaf5ee; color:#237448; }\n        .gemini-usage-provider.groq { background:#f1edff; color:#6846a8; }\n        .gemini-usage-provider.gemini { background:#e8f3ff; color:#2868a7; }
        .gemini-usage-provider.cloudflare { background:#e8f7ef; color:#176b43; }
        .gemini-provider-status { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; margin-top:12px; }
        .gemini-provider-status-item { border:1px solid #e4d9f5; border-radius:12px; padding:10px; background:#f7f2fd; min-width:0; }
        .gemini-provider-status-item strong { display:block; color:#315b43; font-size:12px; }
        .gemini-provider-status-item span { display:block; margin-top:5px; font-size:11px; color:#718078; }
        .gemini-provider-status-item .configured { color:#16834b; font-weight:700; }
        .gemini-provider-status-item .missing { color:#b84c3e; font-weight:700; }
        @media (max-width:420px) { .gemini-provider-status { grid-template-columns:1fr; } }
        .gemini-usage-pill { border-radius:99px; padding:3px 8px; background:#edf4ef; color:#39704e; font-weight:700; white-space:nowrap; }
        .gemini-usage-pill.error,.gemini-usage-pill.blocked { background:#fff0ed; color:#b84c3e; }
        .gemini-usage-note { color:#718078; font-size:11px; line-height:1.6; margin:10px 0 0; }
        .gemini-groq-test { background:#fbf9ff; border:1px solid #e4d9f5; border-radius:17px; padding:16px; margin:13px 0; }
        .gemini-groq-test h3 { margin:0 0 8px; color:#28583e; font-size:16px; }
        .gemini-groq-test p { margin:0 0 12px; color:#718078; font-size:12px; line-height:1.6; }
        .gemini-groq-test button { width:100%; border:0; border-radius:12px; padding:13px 16px; background:#218653; color:#fff; font-weight:700; cursor:pointer; }
        .gemini-groq-test button:disabled { opacity:.6; cursor:wait; }
        .gemini-groq-test-result { margin-top:12px; padding:12px; border-radius:12px; background:#f3f6f4; color:#405448; font-size:12px; line-height:1.6; overflow-wrap:anywhere; }
        .gemini-groq-test-result.success { background:#edf8f0; border:1px solid #cde9d4; color:#1c6942; }
        .gemini-groq-test-result.error { background:#fff3f1; border:1px solid #f2d6d1; color:#9d4138; }
        .gemini-groq-test-answer { display:block; margin-top:7px; white-space:pre-wrap; font-weight:700; }
        @media (max-width:360px) { .gemini-usage-grid { grid-template-columns:1fr; } .gemini-usage-meter-foot { flex-direction:column; gap:3px; } }

        /* API管理画面：画面全体を黒基調に統一 */
        .gemini-usage-page {
          background: #090909 !important;
          color: #f2f2f2 !important;
        }
        .gemini-usage-page .gemini-usage-heading,
        .gemini-usage-page .gemini-usage-state,
        .gemini-usage-page .gemini-usage-section,
        .gemini-usage-page .gemini-groq-test,
        .gemini-usage-page .gemini-usage-stat {
          background: #171717 !important;
          border: 1px solid #303030 !important;
          color: #eeeeee !important;
          box-shadow: 0 4px 14px rgba(0,0,0,.2) !important;
        }
        .gemini-usage-page .gemini-usage-heading h2,
        .gemini-usage-page .gemini-usage-section h3,
        .gemini-usage-page .gemini-groq-test h3,
        .gemini-usage-page .gemini-usage-stat strong,
        .gemini-usage-page .gemini-usage-provider-card-grid strong,
        .gemini-usage-page .gemini-usage-provider-card-head,
        .gemini-usage-page .gemini-usage-feature b,
        .gemini-usage-page .gemini-usage-meter-head,
        .gemini-usage-page .gemini-usage-meter-head b,
        .gemini-usage-page .gemini-provider-status-item strong {
          color: #f5f5f5 !important;
        }
        .gemini-usage-page .gemini-usage-heading p,
        .gemini-usage-page .gemini-usage-note,
        .gemini-usage-page .gemini-usage-stat span,
        .gemini-usage-page .gemini-usage-stat small,
        .gemini-usage-page .gemini-usage-provider-card-grid span,
        .gemini-usage-page .gemini-provider-status-item span,
        .gemini-usage-page .gemini-groq-test p,
        .gemini-usage-page .gemini-usage-event small,
        .gemini-usage-page .gemini-usage-meter-foot {
          color: #aaaaaa !important;
        }
        .gemini-usage-page .gemini-usage-provider-card,
        .gemini-usage-page .gemini-provider-status-item,
        .gemini-usage-page .gemini-groq-test-result {
          background: #202020 !important;
          border: 1px solid #383838 !important;
          color: #eeeeee !important;
        }
        .gemini-usage-page .gemini-usage-feature,
        .gemini-usage-page .gemini-usage-event {
          border-color: #333333 !important;
          color: #eeeeee !important;
        }
        .gemini-usage-page .gemini-usage-track {
          background: #383838 !important;
        }
        .gemini-usage-page .gemini-usage-fill {
          background: linear-gradient(90deg,#888888,#d0d0d0) !important;
        }
        .gemini-usage-page .gemini-usage-back {
          background: #292929 !important;
          color: #eeeeee !important;
          border: 1px solid #444444 !important;
        }
        .gemini-usage-page .gemini-usage-refresh,
        .gemini-usage-page .gemini-groq-test button {
          background: #eeeeee !important;
          color: #111111 !important;
        }
        .gemini-usage-page .gemini-groq-test-result.success {
          background: #17231b !important;
          border-color: #31583d !important;
          color: #bce5c5 !important;
        }
        .gemini-usage-page .gemini-groq-test-result.error,
        .gemini-usage-page .gemini-usage-pill.error,
        .gemini-usage-page .gemini-usage-pill.blocked {
          background: #2b1919 !important;
          border-color: #633333 !important;
          color: #ffb5b5 !important;
        }
        .gemini-usage-page .gemini-usage-pill {
          background: #303030 !important;
          color: #eeeeee !important;
        }
        .gemini-usage-page .gemini-usage-provider {
          background: #303030 !important;
          color: #eeeeee !important;
        }
        .gemini-usage-page .gemini-usage-provider.groq,
        .gemini-usage-page .gemini-usage-provider.gemini,
        .gemini-usage-page .gemini-usage-provider.cloudflare {
          background: #303030 !important;
          color: #eeeeee !important;
        }
        .gemini-usage-page .gemini-provider-status-item .configured {
          color: #8fdaa4 !important;
        }
        .gemini-usage-page .gemini-provider-status-item .missing {
          color: #ff9999 !important;
        }
        @media (max-width:360px) {
          .gemini-usage-page .gemini-usage-grid { grid-template-columns:1fr; }
        }

        /* 白モードでは従来の明るい配色に戻す。黒モード時のみ上記ダーク配色を適用 */
        body:not(.study-dark-mode) .gemini-usage-page {
          background: #f3effb !important;
          color: #35234f !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-heading {
          background: linear-gradient(135deg,#e8f6ee,#f5fbf7) !important;
          border: 1px solid #cfe9d8 !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-heading h2,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-section h3,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-groq-test h3 {
          color: #185c3a !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-heading p,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-note,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-stat span,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-stat small,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-provider-card-grid span,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-provider-status-item span,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-groq-test p,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-event small,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-meter-foot {
          color: #718078 !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-state,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-section,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-groq-test,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-stat {
          background: #fbf9ff !important;
          border: 1px solid #e4d9f5 !important;
          color: #52665a !important;
          box-shadow: none !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-provider-card {
          background: #f5f0fc !important;
          border: 1px solid #e6ddf3 !important;
          color: #28583e !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-provider-status-item {
          background: #f7f2fd !important;
          border: 1px solid #e4d9f5 !important;
          color: #315b43 !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-groq-test-result {
          background: #f3f6f4 !important;
          border: 1px solid transparent !important;
          color: #405448 !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-stat strong,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-provider-card-grid strong {
          color: #1c6942 !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-provider-card-head,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-feature b,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-meter-head,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-meter-head b,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-provider-status-item strong {
          color: #28583e !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-feature,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-event {
          border-color: #edf1ee !important;
          color: #304d3c !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-track {
          background: #edf2ee !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-fill {
          background: linear-gradient(90deg,#42a66b,#167a49) !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-back {
          background: #edf3ef !important;
          color: #345b46 !important;
          border: 0 !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-refresh,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-groq-test button {
          background: #218653 !important;
          color: #ffffff !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-groq-test-result.success {
          background: #edf8f0 !important;
          border: 1px solid #cde9d4 !important;
          color: #1c6942 !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-groq-test-result.error,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-pill.error,
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-pill.blocked {
          background: #fff0ed !important;
          border-color: #f2d6d1 !important;
          color: #b84c3e !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-pill {
          background: #edf4ef !important;
          color: #39704e !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-provider {
          background: #eaf5ee !important;
          color: #237448 !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-provider.groq {
          background: #f1edff !important;
          color: #6846a8 !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-provider.gemini {
          background: #e8f3ff !important;
          color: #2868a7 !important;
        }
        body:not(.study-dark-mode) .gemini-usage-page .gemini-usage-provider.cloudflare {
          background: #e8f7ef !important;
          color: #176b43 !important;
        }
      `}</style>

      <section className="gemini-usage-heading">
        <div>
          <span className="welcome-label">HOST TOOLS</span>
          <h2>AI API管理</h2>
          <p>Gemini・Groq・Cloudflareの接続状態と利用量を管理します。</p>
        </div>
        <span className="gemini-usage-icon">📊</span>
      </section>

      <div className="gemini-usage-actions">
        <button type="button" className="gemini-usage-back" onClick={onBack}>← ホームへ</button>
        <button type="button" className="gemini-usage-refresh" onClick={refresh} disabled={refreshing}>
          {refreshing ? '更新中...' : '↻ 更新'}
        </button>
      </div>


      <section className="gemini-usage-section">
        <h3>APIキー・接続設定の状態</h3>
        <p className="gemini-usage-note">APIキーの値は表示せず、Supabase Edge Function Secretsへの登録状態だけを確認します。</p>
        <div className="gemini-provider-status">
          {[
            ['Gemini', providerStatus?.gemini?.configured],
            ['Groq', providerStatus?.groq?.configured],
            ['Cloudflare Workers AI', providerStatus?.cloudflare?.configured],
          ].map(([label, configured]) => (
            <div className="gemini-provider-status-item" key={label}>
              <strong>{label}</strong>
              <span className={configured ? 'configured' : 'missing'}>
                {providerStatus ? (configured ? '✓ Secret設定済み' : '未設定') : providerStatusChecked ? '接続状態を取得できません' : '状態を確認中'}
              </span>
            </div>
          ))}
        </div>
        {!providerStatus && providerStatusChecked && (
          <p className="gemini-usage-note">接続状態を取得できませんでした。更新ボタンでもう一度確認してください。</p>
        )}
        {providerStatus?.cloudflare?.model && (
          <p className="gemini-usage-note">Cloudflareモデル：{providerStatus.cloudflare.model}</p>
        )}
      </section>

      <section className="gemini-groq-test">
        <h3>Cloudflare Workers AI 第3予備AIテスト</h3>
        <p>GeminiとGroqを呼び出さず、Supabase Secretsに保存したCloudflare APIキーでGLM-4.7-Flashへ直接接続します。成功すると利用履歴に記録されます。</p>
        <button type="button" onClick={runCloudflareFallbackTest} disabled={cloudflareTestRunning}>
          {cloudflareTestRunning ? 'Cloudflareへ接続中...' : 'Cloudflare第3予備AIテストを実行'}
        </button>
        {cloudflareTestResult && (
          <div className={'gemini-groq-test-result ' + (cloudflareTestResult.success ? 'success' : 'error')} role="status" aria-live="polite">
            {cloudflareTestResult.success ? (
              <>
                <strong>✓ Cloudflare Workers AI接続成功</strong>
                <div>モデル：{cloudflareTestResult.model}</div>
                <div>HTTP：{cloudflareTestResult.providerStatus}</div>
                <div>トークン：入力 {number(cloudflareTestResult.usage?.promptTokens)} / 出力 {number(cloudflareTestResult.usage?.completionTokens)}</div>
                <span className="gemini-groq-test-answer">{cloudflareTestResult.answer}</span>
                <div>利用履歴を更新しました。</div>
              </>
            ) : (
              <>
                <strong>Cloudflare接続テストに失敗しました</strong>
                <div>{cloudflareTestResult.error}</div>
                {cloudflareTestResult.errorCode && <div>エラーコード：{cloudflareTestResult.errorCode}</div>}
                {cloudflareTestResult.providerStatus && <div>HTTP：{cloudflareTestResult.providerStatus}</div>}
                <div>APIキーのSecret名・Account ID・Cloudflareの権限を確認してください。</div>
              </>
            )}
          </div>
        )}
      </section>

      <section className="gemini-groq-test">
        <h3>Groq単独接続テスト</h3>
        <p>Geminiは呼び出さず、Groqへ直接1回だけ接続します。API利用枠を少量消費し、結果は下の利用履歴に記録されます。</p>
        <button type="button" onClick={runGroqConnectionTest} disabled={groqTestRunning}>
          {groqTestRunning ? 'Groqへ接続中...' : 'Groq接続テストを実行'}
        </button>
        {groqTestResult && (
          <div className={'gemini-groq-test-result ' + (groqTestResult.success ? 'success' : 'error')} role="status" aria-live="polite">
            {groqTestResult.success ? (
              <>
                <strong>✓ Groq接続成功</strong>
                <div>モデル：{groqTestResult.model}</div>
                <div>HTTP：{groqTestResult.providerStatus}</div>
                <div>トークン：入力 {number(groqTestResult.usage?.promptTokens)} / 出力 {number(groqTestResult.usage?.completionTokens)}</div>
                <span className="gemini-groq-test-answer">{groqTestResult.answer}</span>
                <div>利用履歴を更新しました。</div>
              </>
            ) : (
              <>
                <strong>Groq接続に失敗しました</strong>
                <div>{groqTestResult.error}</div>
                {groqTestResult.errorCode && <div>エラーコード：{groqTestResult.errorCode}</div>}
                {groqTestResult.providerStatus && <div>HTTP：{groqTestResult.providerStatus}</div>}
                <div>利用履歴を更新しました。詳細は直近のAPIリクエストを確認してください。</div>
              </>
            )}
          </div>
        )}
      </section>

      <section className="gemini-groq-test">
        <h3>Groq自動切替テスト</h3>
        <p>Gemini全体は切断せず、このテストだけGemini呼び出しをスキップし、通常と同じAI利用量管理・Groqフォールバック経路を検証します。Groqへ1回接続するため、少量のAPI利用枠を消費します。</p>
        <button type="button" onClick={runGroqFallbackTest} disabled={groqFallbackTestRunning}>
          {groqFallbackTestRunning ? '自動切替経路を確認中...' : 'Groq自動切替テストを実行'}
        </button>
        {groqFallbackTestResult && (
          <div className={'gemini-groq-test-result ' + (groqFallbackTestResult.success ? 'success' : 'error')} role="status" aria-live="polite">
            {groqFallbackTestResult.success ? (
              <>
                <strong>✓ Groqフォールバック経路成功</strong>
                <div>プロバイダー：{groqFallbackTestResult.provider}</div>
                <div>モデル：{groqFallbackTestResult.model}</div>
                <div>HTTP：{groqFallbackTestResult.providerStatus}</div>
                <div>トークン：入力 {number(groqFallbackTestResult.usage?.promptTokens)} / 出力 {number(groqFallbackTestResult.usage?.completionTokens)}</div>
                <span className="gemini-groq-test-answer">{groqFallbackTestResult.answer}</span>
                <div>利用履歴を更新しました。</div>
              </>
            ) : (
              <>
                <strong>Groqフォールバック経路テストに失敗しました</strong>
                <div>{groqFallbackTestResult.error}</div>
                {groqFallbackTestResult.errorCode && <div>エラーコード：{groqFallbackTestResult.errorCode}</div>}
                {groqFallbackTestResult.providerStatus && <div>HTTP：{groqFallbackTestResult.providerStatus}</div>}
                <div>利用履歴を更新しました。詳細は直近のAPIリクエストを確認してください。</div>
              </>
            )}
          </div>
        )}
      </section>

      {loading ? (
        <section className="gemini-usage-state">AI API使用量を読み込んでいます...</section>
      ) : error ? (
        <section className="gemini-usage-state">
          <strong>使用量を取得できませんでした</strong>
          <p>{error}</p>
          <p className="gemini-usage-note">ホストアカウントの認証とSupabaseの使用量管理テーブルを確認してください。</p>
        </section>
      ) : summary ? (
        <>
          <div className="gemini-usage-grid">
            <article className="gemini-usage-stat">
              <span>本日のAPIリクエスト</span>
              <strong>{number(today.requests)}回</strong>
              <small>StudyAI安全上限まで残り {number(today.remaining)}回</small>
            </article>
            <article className="gemini-usage-stat">
              <span>直近1分のリクエスト</span>
              <strong>{number(minute.requests)}回</strong>
              <small>残り {number(minute.rpm_remaining)}回（安全上限）</small>
            </article>
            <article className="gemini-usage-stat">
              <span>直近1分の入力トークン</span>
              <strong>{number(minute.input_tokens)}</strong>
              <small>残り {number(minute.tpm_remaining)}トークン</small>
            </article>
            <article className="gemini-usage-stat">
              <span>成功 / 失敗 / 上限停止</span>
              <strong>{number(today.success)} / {number(today.errors)} / {number(today.blocked)}</strong>
              <small>毎日 0:00（日本時間）に日次集計を切り替え</small>
            </article>
          </div>
          <p className="gemini-usage-note">
            直近1分の数値は過去60秒間の実績です。30秒ごとに自動更新 · 最終更新：{summary.updated_at ? new Date(summary.updated_at).toLocaleTimeString('ja-JP') : '取得中'}
          </p>

          <section className="gemini-usage-section">
            <h3>プロバイダー別の利用状況（本日）</h3>
            {providers.length === 0 ? (
              <p className="gemini-usage-note">本日のAPI利用記録はまだありません。</p>
            ) : providers.map((provider) => (
              <div className="gemini-usage-feature" key={provider.provider}>
                <span>{provider.provider === 'groq' ? 'Groq' : provider.provider === 'cloudflare' ? 'Cloudflare Workers AI' : 'Gemini'}</span>
                <b>{number(provider.requests)}回（成功 {number(provider.success)} / 失敗 {number(provider.errors)} / 上限停止 {number(provider.blocked)}）</b>
              </div>
            ))}
            <p className="gemini-usage-note">APIリクエストの日次集計は毎日0:00（日本時間）に切り替わります。表示値は30秒ごとに自動更新されます。</p>
          </section>

          <section className="gemini-usage-section">
            <h3>プロバイダー別使用量（本日）</h3>
            {providers.length === 0 ? (
              <p className="gemini-usage-note">本日のAPI利用記録はまだありません。</p>
            ) : providers.map((provider) => {
              const minuteProvider = (summary.minute_providers || []).find((item) => item.provider === provider.provider) || {}
              const label = provider.provider === 'groq' ? 'Groq' : provider.provider === 'cloudflare' ? 'Cloudflare Workers AI' : 'Gemini'
              if (provider.provider === 'cloudflare') {
                return (
                  <article className="gemini-usage-provider-card" key={provider.provider}>
                    <div className="gemini-usage-provider-card-head">
                      <strong>{label}</strong>
                      <b>{neurons(neuronUsage?.today_neurons)} ニューロン</b>
                    </div>
                    <div className="gemini-usage-provider-card-grid">
                      <span>本日の消費量<strong>{neurons(neuronUsage?.today_neurons)} ニューロン</strong></span>
                      <span>累計消費量<strong>{neurons(neuronUsage?.total_neurons)} ニューロン</strong></span>
                      <span>本日のリクエスト<strong>{number(provider.requests)} 回</strong></span>
                      <span>使用単位<strong>ニューロン</strong></span>
                    </div>
                  </article>
                )
              }
              return (
                <article className="gemini-usage-provider-card" key={provider.provider}>
                  <div className="gemini-usage-provider-card-head">
                    <strong>{label}</strong>
                    <b>{number(provider.total_tokens)} tokens</b>
                  </div>
                  <div className="gemini-usage-provider-card-grid">
                    <span>入力<strong>{number(provider.input_tokens)}</strong></span>
                    <span>出力<strong>{number(provider.output_tokens)}</strong></span>
                    <span>直近1分<strong>{number(minuteProvider.total_tokens)} tokens</strong></span>
                    <span>本日<strong>{number(provider.requests)} 回</strong></span>
                  </div>
                </article>
              )
            })}
            <p className="gemini-usage-note">Gemini・Groqはtokens、Cloudflare Workers AIはCloudflareが返す実測ニューロンで表示します。ニューロンはトークン数とは異なるGPU計算量の単位です。</p>
          </section>

          <section className="gemini-usage-section">
            <h3>Cloudflare Workers AI ニューロン使用量</h3>
            {neuronUsage ? (
              <>
                <div className="gemini-usage-grid">
                  <article className="gemini-usage-stat">
                    <span>本日のニューロン消費量</span>
                    <strong>{neurons(neuronUsage.today_neurons)}</strong>
                    <small>毎日午前9:00（日本時間）に集計を切り替え</small>
                  </article>
                  <article className="gemini-usage-stat">
                    <span>累計ニューロン消費量</span>
                    <strong>{neurons(neuronUsage.total_neurons)}</strong>
                    <small>記録済みの全期間</small>
                  </article>
                </div>
                <p className="gemini-usage-note">ニューロンはCloudflareがAPI応答で実際に返した値だけを記録します。日次集計は毎日午前9:00（日本時間／00:00 UTC）で切り替わります。Cloudflare側の実際の制限判定は直近24時間の利用状況などにより、午前9:00直後も解除が遅れる場合があります。</p>
                {Array.isArray(neuronUsage.recent) && neuronUsage.recent.length > 0 ? (
                  neuronUsage.recent.map((event, index) => (
                    <article className="gemini-usage-event" key={event.created_at + '-neuron-' + index}>
                      <div className="gemini-usage-event-top">
                        <strong>{event.source === 'manual_baseline' ? '初回の直接テスト（手動登録）' : (FEATURE_LABELS[event.feature] || event.feature)}</strong>
                        <b>{neurons(event.neurons)} ニューロン</b>
                      </div>
                      <small>{new Date(event.created_at).toLocaleString('ja-JP')} · 入力 {number(event.prompt_tokens)} / 出力 {number(event.completion_tokens)} tokens{Number.isFinite(Number(event.output_characters)) ? ' · 出力 ' + number(event.output_characters) + '文字' : ' · 出力文字数は未計測'}</small>
                    </article>
                  ))
                ) : <p className="gemini-usage-note">ニューロン記録はまだありません。</p>}
              </>
            ) : (
              <p className="gemini-usage-note">ニューロン使用量を取得できませんでした。更新ボタンでもう一度確認してください。</p>
            )}
          </section>

          <section className="gemini-usage-section">
            <h3>利用上限と安全マージン</h3>
            <UsageMeter title="RPM（1分間のリクエスト数）" used={minute.requests} appLimit={limits.app_rpm} providerLimit={limits.provider_rpm} />
            <UsageMeter title="TPM（1分間の入力トークン数）" used={minute.input_tokens} appLimit={limits.app_tpm} providerLimit={limits.provider_tpm} unit="トークン" />
            <UsageMeter title="RPD（1日間のリクエスト数）" used={today.requests} appLimit={limits.app_rpd} providerLimit={limits.provider_rpd} />
            <p className="gemini-usage-note">Google側の表示上限（20 RPM / 500,000 TPM / 500 RPD）に対し、StudyAIは外部利用や集計誤差の余裕を残すため90%の安全上限で制御します。</p>
          </section>

          <section className="gemini-usage-section">
            <h3>機能別の利用状況（本日）</h3>
            {features.length === 0 ? (
              <p className="gemini-usage-note">本日のAPI利用記録はまだありません。</p>
            ) : features.map((item) => (
              <div className="gemini-usage-feature" key={item.feature}>
                <span>{FEATURE_LABELS[item.feature] || item.feature}</span>
                <b>{number(item.requests)}回（成功 {number(item.success)} / 失敗 {number(item.errors)}）</b>
              </div>
            ))}
          </section>

          <section className="gemini-usage-section">
            <h3>直近のAPI使用履歴（アカウント別）</h3>
            <p className="gemini-usage-note">どのアカウントが、どのAIプロバイダーを、いつ利用したかを表示します。直近200件を取得します。</p>
            <div className="gemini-usage-history-filters">
              <select aria-label="プロバイダーで絞り込み" value={historyProviderFilter} onChange={(event) => setHistoryProviderFilter(event.target.value)}>
                <option value="all">すべてのAI</option>
                <option value="gemini">Gemini</option>
                <option value="groq">Groq</option>
                <option value="cloudflare">Cloudflare AI</option>
              </select>
              <select aria-label="アカウントで絞り込み" value={historyAccountFilter} onChange={(event) => setHistoryAccountFilter(event.target.value)}>
                <option value="all">すべてのアカウント</option>
                {historyAccounts.map((account) => <option key={account} value={account}>{account}</option>)}
              </select>
              <select aria-label="結果で絞り込み" value={historyStatusFilter} onChange={(event) => setHistoryStatusFilter(event.target.value)}>
                <option value="all">すべての結果</option>
                <option value="success">成功</option>
                <option value="error">失敗</option>
                <option value="blocked">上限で停止</option>
                <option value="reserved">処理中</option>
              </select>
            </div>
            {filteredApiHistory.length === 0 ? (
              <p className="gemini-usage-note">{apiHistory.length === 0 ? '履歴がありません。新しいAPIリクエストから記録されます。' : '条件に一致する履歴はありません。'}</p>
            ) : filteredApiHistory.map((event) => {
              const actualProvider = event.provider || 'gemini';
              const providerLabel = actualProvider === 'groq' ? 'Groq' : actualProvider === 'cloudflare' ? 'Cloudflare Workers AI' : 'Gemini';
              const displayModel = String(event.model || '').replace(/^(groq|cloudflare|gemini):/i, '');
              return (
                <article className="gemini-usage-event" key={event.request_id}>
                  <div className="gemini-usage-event-top">
                    <strong>{FEATURE_LABELS[event.feature] || event.feature}</strong>
                    <span className={'gemini-usage-pill ' + (event.status === 'error' || event.status === 'blocked' ? event.status : '')}>
                      {STATUS_LABELS[event.status] || event.status}
                    </span>
                  </div>
                  <div className="gemini-usage-event-provider">
                    <strong className={'gemini-usage-provider ' + actualProvider}>{providerLabel}</strong>
                    <span>{displayModel || 'モデル情報なし'}</span>
                  </div>
                  <div className="gemini-usage-account">
                    <strong>{event.account_label || 'アカウント不明'}</strong>
                    <small>{event.account_email || 'メール情報なし'}</small>
                  </div>
                  <small>{(Number.isFinite(Date.parse(event.created_at)) ? new Date(event.created_at).toLocaleString('ja-JP') : '日時不明')} · 入力 {number(event.prompt_tokens)} / 出力 {number(event.output_tokens)} tokens{event.provider_status ? ' · HTTP ' + event.provider_status : ''}{event.error_code ? ' · ' + event.error_code : ''}</small>
                </article>
              )
            })}
          </section>
          <p className="gemini-usage-note">※この画面はStudyAI経由のAPI使用量を記録します。Google AI Studioなど、StudyAI以外から同じAPIキーで行った利用は含まれません。入力トークン数はAPIの実測値が返らない場合、文字数からの推定値です。</p>
        </>
      ) : (
        <section className="gemini-usage-state">使用量データがありません。</section>
      )}
    </main>
  )
}

export default function GeminiUsagePage(props) {
  return (
    <GeminiUsageErrorBoundary onBack={props.onBack}>
      <GeminiUsagePageContent onBack={props.onBack} />
    </GeminiUsageErrorBoundary>
  )
}
