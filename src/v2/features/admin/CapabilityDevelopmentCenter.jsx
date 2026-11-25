import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../../supabase'
import { createUsageRepository } from '../../data/domainRepositories'

import { askGeminiMentor, challengeGeminiMentorLesson, generateGeminiMentorImprovementPlan, listGeminiMentorLessons, reviewGeminiMentorLesson, generateAndTestStudyAISkill, listStudyAISkillProposals, adoptStudyAISkillProposal } from '../../../ai/geminiMentor'
import { refreshActiveStudyAISkills } from '../../../ai/skillRuntime'
import { runIntentRoutingBenchmark, DEFAULT_INTENT_BENCHMARK_DATA } from '../../../ai/mentorExperiment'
import {
  runCodeGenerationSelfTests,
  validateGeneratedCode,
} from '../../../ai/codeGeneration'

const usageRepository = createUsageRepository(supabase)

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
  userId,
}) {
  const [testReport, setTestReport] = useState(null)
  const [draftReports, setDraftReports] = useState({})
  const [running, setRunning] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')
  const [mentorLessons, setMentorLessons] = useState([])
  const [mentorLoading, setMentorLoading] = useState(false)
  const [challengingLessonId, setChallengingLessonId] = useState('')
  const [planningLessonId, setPlanningLessonId] = useState('')
  const [mentorError, setMentorError] = useState('')
  const [mentorDomain, setMentorDomain] = useState('overall')
  const [mentorCritiques, setMentorCritiques] = useState({})
  const [mentorOutcomes, setMentorOutcomes] = useState({})
  const [activeSkills, setActiveSkills] = useState([])
  const [activeSkillsLoading, setActiveSkillsLoading] = useState(false)
  const [skillRegistryError, setSkillRegistryError] = useState('')
  const [skillProposals, setSkillProposals] = useState([])
  const [skillProposalError, setSkillProposalError] = useState('')
  const [skillGenerationLoading, setSkillGenerationLoading] = useState(false)
  const [skillAdoptingId, setSkillAdoptingId] = useState('')
  const [skillGenerationNotice, setSkillGenerationNotice] = useState('')
  const [experimentDatasetText, setExperimentDatasetText] = useState(() => JSON.stringify(DEFAULT_INTENT_BENCHMARK_DATA, null, 2))
  const [experimentRunningId, setExperimentRunningId] = useState('')
  const [neuronBudget, setNeuronBudget] = useState(null)
  const [neuronBudgetError, setNeuronBudgetError] = useState('')

  const refreshNeuronBudget = useCallback(async () => {
    const { data, error } = await usageRepository.getNeuronUsageSummary()
    if (error) {
      setNeuronBudgetError(error.message || 'Neurons使用量を取得できませんでした。')
      return
    }
    setNeuronBudgetError('')
    setNeuronBudget(data && typeof data === 'object' ? data : null)
  }, [])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const { data, error } = await usageRepository.getNeuronUsageSummary()
      if (cancelled) return
      if (error) {
        setNeuronBudgetError(error.message || 'Neurons使用量を取得できませんでした。')
        return
      }
      setNeuronBudgetError('')
      setNeuronBudget(data && typeof data === 'object' ? data : null)
    }
    load()
    const timer = window.setInterval(load, 30000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [userId])

  useEffect(() => {
    let cancelled = false
    listGeminiMentorLessons(30).then((rows) => {
      if (!cancelled) setMentorLessons(rows)
    }).catch((error) => {
      if (!cancelled) setMentorError(error.message || '教えの読み込みに失敗しました。')
    })
    return () => { cancelled = true }
  }, [userId])

  const refreshAdoptedSkills = useCallback(async () => {
    setActiveSkillsLoading(true)
    setSkillRegistryError('')
    try {
      // 表示件数・一覧は正式採用レジストリを唯一の参照元にする。
      const { data, error } = await usageRepository.listActiveSkills()
      if (error) throw error
      const rows = Array.isArray(data) ? data : []
      setActiveSkills(rows)
      // チャット側の実行キャッシュも同じ有効レジストリから更新する。
      await refreshActiveStudyAISkills({ force: true })
      return rows
    } catch (error) {
      setSkillRegistryError(error?.message || '登録済みスキルを取得できませんでした。')
      return null
    } finally {
      setActiveSkillsLoading(false)
    }
  }, [])

  useEffect(() => {
    // Defer initial state refresh until after effect setup; later refreshes are event-driven.
    const initialRefresh = window.setTimeout(refreshAdoptedSkills, 0)
    const handleFocus = () => refreshAdoptedSkills()
    window.addEventListener('focus', handleFocus)
    const timer = window.setInterval(refreshAdoptedSkills, 60_000)
    return () => {
      window.clearTimeout(initialRefresh)
      window.removeEventListener('focus', handleFocus)
      window.clearInterval(timer)
    }
  }, [refreshAdoptedSkills, userId])


  useEffect(() => {
    let cancelled = false
    listStudyAISkillProposals(20).then((rows) => {
      if (!cancelled) setSkillProposals(rows)
    }).catch((error) => {
      if (!cancelled) setSkillProposalError(error.message || 'スキル案を読み込めませんでした。')
    })
    return () => { cancelled = true }
  }, [userId])

  const generateSkillFromDiagnostics = async () => {
    if (skillGenerationLoading) return
    setSkillGenerationLoading(true)
    setSkillProposalError('')
    setSkillGenerationNotice('')
    try {
      const diagnostics = [
        'StudyAIの独自エンジンの能力拡張を目的とする。',
        '改善候補数: ' + proposals.length,
        'コード草案数: ' + codeDrafts.length,
        'メンター知識数: ' + mentorLessons.length,
        '既存の承認済みスキル数: ' + activeSkills.length,
        '優先領域: 一般チャットの定型的な相談応答。問題生成・採点・解説・学習分析の既存機能は上書きしない。',
        '制約: phrase_response形式の決定論的な短いスキルのみ。コード実行、外部通信、データ変更は禁止。',
        '目的: 狭い適用範囲、明確な肯定・否定テスト、誤作動しにくいトリガーを備えた新しい能力を提案する。',
      ].join('\n')
      const result = await generateAndTestStudyAISkill({ domain: mentorDomain, diagnostics })
      const rows = await listStudyAISkillProposals(20)
      setSkillProposals(rows)
      setSkillGenerationNotice(
        result.validationReport?.passed
          ? 'スキル案を生成し、独立テストに合格しました。正式採用するか確認してください。'
          : 'スキル案は生成されましたが、独立テストに不合格でした。採用できません。'
      )
    } catch (error) {
      setSkillProposalError(error.message || 'スキルの生成・検証に失敗しました。')
    } finally {
      setSkillGenerationLoading(false)
      refreshNeuronBudget()
    }
  }

  const adoptSkillProposal = async (proposal) => {
    if (!proposal?.id || proposal.status !== 'passed' || skillAdoptingId) return
    setSkillAdoptingId(proposal.id)
    setSkillProposalError('')
    try {
      await adoptStudyAISkillProposal(proposal.id)
      const [proposalRows, activeRows] = await Promise.all([
        listStudyAISkillProposals(20),
        refreshAdoptedSkills(),
      ])
      setSkillProposals(proposalRows)
      if (!Array.isArray(activeRows)) throw new Error('正式採用スキル一覧を更新できませんでした。')
      setSkillGenerationNotice('テスト合格済みスキルを正式採用し、StudyAIの実行用レジストリを更新しました。')
    } catch (error) {
      setSkillProposalError(error.message || 'スキルを正式採用できませんでした。')
    } finally {
      setSkillAdoptingId('')
    }
  }

  const requestMentorLesson = async () => {
    if (mentorLoading) return
    setMentorLoading(true)
    setMentorError('')
    try {
      const diagnostics = [
        'StudyAIの現状:',
        '改善候補: ' + proposals.length + '件',
        '保存済みコード案: ' + codeDrafts.length + '件',
        '改善候補の概要: ' + proposals.slice(0, 8).map((item) => item.title + ' / ' + item.summary).join(' | '),
        'コード案の状態: ' + codeDrafts.slice(0, 8).map((item) => item.file_path + ' / ' + item.validation_status + ' / ' + item.status).join(' | '),
        '求めること: 分析・推論・記憶・学習・問題生成・自己評価・安全性を横断して改善案を教え、必ず反証と代替案、比較実験を提示する。',
      ].join('\n')
      const saved = await askGeminiMentor({
        domain: mentorDomain,
        diagnostics,
        existingLessons: mentorLessons,
      })
      setMentorLessons((rows) => [saved, ...rows])
    } catch (error) {
      setMentorError(error.message || 'Cloudflare AIへの相談に失敗しました。')
    } finally {
      setMentorLoading(false)
      refreshNeuronBudget()
    }
  }

  const runAutomaticChallenge = async (lesson) => {
    if (!lesson?.id || challengingLessonId) return
    setChallengingLessonId(lesson.id)
    setMentorError('')
    try {
      const updated = await challengeGeminiMentorLesson(lesson)
      setMentorLessons((rows) => rows.map((row) => row.id === updated.id ? updated : row))
      setMentorCritiques((rows) => ({ ...rows, [updated.id]: updated.critique || '' }))
    } catch (error) {
      setMentorError(error.message || 'StudyAIの自動反論に失敗しました。')
    } finally {
      setChallengingLessonId('')
      refreshNeuronBudget()
    }
  }

  const runImprovementPlan = async (lesson) => {
    if (!lesson?.id || planningLessonId) return
    setPlanningLessonId(lesson.id)
    setMentorError('')
    try {
      const updated = await generateGeminiMentorImprovementPlan(lesson)
      setMentorLessons((rows) => rows.map((row) => row.id === updated.id ? updated : row))
    } catch (error) {
      setMentorError(error.message || '改善計画の生成に失敗しました。')
    } finally {
      setPlanningLessonId('')
      refreshNeuronBudget()
    }
  }

  const updateImprovementPlanDecision = async (lesson, decision) => {
    try {
      const updated = await reviewGeminiMentorLesson(lesson.id, {
        status: decision === 'testing' ? 'testing' : decision === 'rejected' ? 'rejected' : 'provisionally_adopted',
        critique: mentorCritiques[lesson.id] ?? lesson.critique ?? '',
        outcome: { ...(lesson.outcome && typeof lesson.outcome === 'object' ? lesson.outcome : {}), observation: mentorOutcomes[lesson.id] || lesson.outcome?.observation || '', improvementPlanApproval: decision, improvementPlanDecisionAt: new Date().toISOString() },
      })
      setMentorLessons((rows) => rows.map((row) => row.id === updated.id ? updated : row))
    } catch (error) {
      setMentorError(error.message || '改善計画の判断を保存できませんでした。')
    }
  }

  const runMentorExperiment = useCallback(async (lesson) => {
    if (!lesson?.id || experimentRunningId) return
    setExperimentRunningId(lesson.id)
    setMentorError('')
    try {
      let dataset
      try {
        dataset = JSON.parse(experimentDatasetText)
      } catch {
        throw new Error('検証データのJSON形式を確認してください。')
      }
      const report = runIntentRoutingBenchmark(dataset)
      // 現在の候補は埋め込みモデルではなくTF-IDFベクトル分類のPoC。
      // この結果だけで「検証済み」にはせず、必ず再検証待ちにする。
      const updated = await reviewGeminiMentorLesson(lesson.id, {
        status: 'retest',
        critique: [lesson.critique || '', '【自動検証メモ】ローカルTF-IDFベクトル分類PoCを実行。埋め込みモデルの検証は未完了。'].filter(Boolean).join('\n').slice(0, 2500),
        outcome: {
          ...(lesson.outcome && typeof lesson.outcome === 'object' ? lesson.outcome : {}),
          experimentReport: report,
          experimentStatus: 'completed',
          experimentCompletedAt: report.completedAt,
          experimentRunner: 'browser-local-offline-poc',
          improvementPlanApproval: 'testing_completed',
        },
      })
      setMentorLessons((rows) => rows.map((row) => row.id === updated.id ? updated : row))
    } catch (error) {
      setMentorError(error.message || '改善案の検証に失敗しました。')
    } finally {
      setExperimentRunningId('')
    }
  }, [experimentDatasetText, experimentRunningId])

  const autoExperimentStarted = useRef(new Set())

  useEffect(() => {
    const pending = mentorLessons.find((item) =>
      item.status === 'testing' &&
      item.outcome?.improvementPlan &&
      !item.outcome?.experimentReport &&
      !autoExperimentStarted.current.has(item.id)
    )
    if (!pending) return
    autoExperimentStarted.current.add(pending.id)
    // ユーザーが検証を選択済みなら、画面を開いた時点で初回の安全なスモークPoCを自動実行する。
    runMentorExperiment(pending)
  }, [mentorLessons, runMentorExperiment])

  const updateMentorStatus = async (lesson, status) => {
    try {
      const updated = await reviewGeminiMentorLesson(lesson.id, {
        status,
        critique: mentorCritiques[lesson.id] || '',
        outcome: { observation: mentorOutcomes[lesson.id] || '', reviewedAt: new Date().toISOString() },
      })
      setMentorLessons((rows) => rows.map((row) => row.id === updated.id ? updated : row))
    } catch (error) {
      setMentorError(error.message || '教えの評価を保存できませんでした。')
    }
  }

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

      <section style={{ margin: '16px 0', padding: '16px', border: '1px solid #cfe8d8', borderRadius: '16px', background: 'rgba(238, 250, 242, 0.7)' }}>
        <div
          className="capability-center-neuron-budget"
          style={{ marginBottom: 14, padding: 13, border: '1px solid #b9d9c5', borderRadius: 13, background: 'rgba(255,255,255,0.72)', color: '#24543a' }}
          role="status"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong>⚡ 自動進化 Neurons 使用量</strong>
            <p style={{ margin: '4px 0 0', fontSize: 11, color: '#64756b' }}>他のStudyAI機能が使った分を除く、その日の残りNeuronsの50%を自動進化用に確保します。</p>
            <strong style={{ color: neuronBudgetError ? '#b42318' : !neuronBudget ? '#9a6b16' : neuronBudget.self_development_paused ? '#b42318' : '#16834b' }}>
              {neuronBudgetError ? '使用量を確認できません' : !neuronBudget ? '使用量を確認中...' : neuronBudget.self_development_paused ? '自動進化 停止中' : '自動進化 利用可能'}
            </strong>
          </div>
          {neuronBudgetError ? (
            <p style={{ margin: '8px 0 0', fontSize: 12 }}>使用量を取得できません：{neuronBudgetError} サーバー側の上限判定は継続します。</p>
          ) : neuronBudget ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 9, fontSize: 12, flexWrap: 'wrap' }}>
                <span>実測消費：{Number(neuronBudget.self_development_today_neurons || 0).toLocaleString('ja-JP', { maximumFractionDigits: 2 })} Neurons</span>
                <b>残量：{Number(neuronBudget.self_development_remaining_neurons || 0).toLocaleString('ja-JP', { maximumFractionDigits: 2 })} / {Number(neuronBudget.self_development_limit_neurons || 0).toLocaleString('ja-JP', { maximumFractionDigits: 2 })}</b>
              </div>
              <div style={{ height: 9, marginTop: 7, borderRadius: 99, overflow: 'hidden', background: 'rgba(60,100,75,0.16)' }}>
                <div style={{ height: '100%', width: `${Math.min(100, Number(neuronBudget.self_development_usage_percent || 0))}%`, borderRadius: 99, background: neuronBudget.self_development_paused ? '#c65b50' : 'linear-gradient(90deg,#37a66b,#187849)', transition: 'width .3s ease' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 5, fontSize: 11, flexWrap: 'wrap' }}>
                <span>使用率：{Number(neuronBudget.self_development_usage_percent || 0).toLocaleString('ja-JP')}%</span>
                <span>予約中（推定）：{Number(neuronBudget.self_development_reserved_neurons || 0).toLocaleString('ja-JP', { maximumFractionDigits: 2 })} Neurons</span>
              </div>
              {neuronBudget.self_development_pause_reason === 'usage_unverified' && (
                <p style={{ margin: '8px 0 0', fontSize: 12 }}>CloudflareからNeurons実測値を確認できなかった処理があるため、安全のため本日の自動進化を停止しています。</p>
              )}
              {neuronBudget.self_development_pause_reason === 'daily_neuron_limit' && (
                <p style={{ margin: '8px 0 0', fontSize: 12 }}>本日の残量では次の処理を安全に実行できないため、自動進化を停止しています。午前9:00（日本時間）のリセット後に自動再開します。</p>
              )}
              <p style={{ margin: '8px 0 0', fontSize: 11 }}>
                毎日午前9:00（日本時間）にリセット・自動再開予定：
                {neuronBudget.self_development_reset_at ? new Date(neuronBudget.self_development_reset_at).toLocaleString('ja-JP') : '取得中'}
              </p>
            </>
          ) : (
            <p style={{ margin: '8px 0 0', fontSize: 12 }}>Cloudflareの使用量を読み込んでいます...</p>
          )}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div>
            <strong>🤖 Cloudflare AIメンター｜教えを疑いながら成長する</strong>
            <p style={{ margin: '6px 0', fontSize: 13 }}>Cloudflare AIの提案はすべて仮説。反証・代替案・実験方法も受け取り、採用後も見直せます。</p>
          </div>
          <select value={mentorDomain} onChange={(event) => setMentorDomain(event.target.value)} aria-label="相談する領域" style={{ padding: 9, borderRadius: 9 }}>
            <option value="overall">全面的に教わる</option>
            <option value="analysis">分析・弱点検出</option>
            <option value="reasoning">推論・回答構成</option>
            <option value="memory">記憶・知識管理</option>
            <option value="learning">学習者モデル</option>
            <option value="generation">問題生成</option>
            <option value="evaluation">自己評価・検証</option>
            <option value="safety">安全性・信頼性</option>
          </select>
          <button type="button" onClick={requestMentorLesson} disabled={mentorLoading || Boolean(neuronBudget?.self_development_paused)} className="capability-center-primary">
            {mentorLoading ? 'Cloudflare AIが分析・指導中...' : 'Cloudflare AIに新しい教えを求める'}
          </button>
        </div>
        {mentorError && <p role="alert" style={{ color: '#b42318' }}>{mentorError}</p>}
        <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
          {mentorLessons.map((item) => {
            const lesson = item.lesson || {}
            const statusLabels = { needs_review: '未検証', testing: '検証中', provisionally_adopted: '暫定採用', verified: '検証済み', rejected: '却下', retest: '再検証' }
            return <article key={item.id} style={{ padding: 13, borderRadius: 12, background: '#fff', border: '1px solid #dce9df' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <strong>{item.title}</strong><span>{statusLabels[item.status] || item.status}</span>
              </div>
              <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>{lesson.lesson || '教えの本文を読み込めません。'}</p>
              {Array.isArray(lesson.principles) && <><b>実践原則</b><ul>{lesson.principles.map((v, i) => <li key={i}>{v}</li>)}</ul></>}
              {Array.isArray(lesson.alternatives) && <><b>別の考え方</b><ul>{lesson.alternatives.map((v, i) => <li key={i}>{v}</li>)}</ul></>}
              {Array.isArray(lesson.counterarguments) && <><b>StudyAIが疑うべき点</b><ul>{lesson.counterarguments.map((v, i) => <li key={i}>{v}</li>)}</ul></>}
              {Array.isArray(lesson.experiments) && <><b>検証実験</b>{lesson.experiments.map((v, i) => <p key={i} style={{ margin: '6px 0' }}>仮説：{v.hypothesis}<br />方法：{v.method}<br />指標：{v.metric}<br />採用条件：{v.success_criteria}</p>)}</>}
              <button type="button" onClick={() => runAutomaticChallenge(item)} disabled={Boolean(challengingLessonId) || Boolean(neuronBudget?.self_development_paused)} style={{ marginTop: 8 }}>{challengingLessonId === item.id ? 'StudyAIが反論を検証中...' : 'StudyAIに自動反論・返信を作らせる'}</button>

              <button type="button" onClick={() => runImprovementPlan(item)} disabled={Boolean(planningLessonId) || !item.outcome?.automatedChallenge || Boolean(neuronBudget?.self_development_paused)} style={{ margin: '8px 6px 0 0' }}>{planningLessonId === item.id ? '反論を踏まえて改善計画を作成中...' : '反論から改善計画を自動生成'}</button>
              {item.outcome?.improvementPlan && (
                <section style={{ marginTop: 12, padding: 12, borderRadius: 10, background: '#f2faf4', border: '1px solid #cfe8d8' }}>
                  <strong>🧭 {item.outcome.improvementPlan.title}</strong>
                  <p>{item.outcome.improvementPlan.objective}</p>
                  <b>変更候補・実施手順</b>
                  <ul>{[...(item.outcome.improvementPlan.changes || []), ...(item.outcome.improvementPlan.steps || [])].map((v, i) => <li key={i}>{v}</li>)}</ul>
                  <b>比較テスト・評価指標</b>
                  <ul>{[...(item.outcome.improvementPlan.tests || []), ...(item.outcome.improvementPlan.metrics || [])].map((v, i) => <li key={i}>{v}</li>)}</ul>
                  <b>採用条件</b>
                  <ul>{(item.outcome.improvementPlan.acceptance_criteria || []).map((v, i) => <li key={i}>{v}</li>)}</ul>
                  <p><b>リスク：</b>{(item.outcome.improvementPlan.risks || []).join(' / ') || '未記載'}</p>
                  <p><b>失敗時の戻し方：</b>{item.outcome.improvementPlan.rollback}</p>
                  <small>確信度：{item.outcome.improvementPlan.confidence || '不明'} ・ 判断：{item.outcome.improvementPlanApproval || '未判断'}</small>
                  <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 8 }}>
                    <button type="button" onClick={() => updateImprovementPlanDecision(item, 'testing')}>検証に進める</button>
                    <button type="button" onClick={() => updateImprovementPlanDecision(item, 'provisionally_adopted')}>改善計画を暫定承認</button>
                    <button type="button" onClick={() => updateImprovementPlanDecision(item, 'rejected')}>今回は見送る</button>
                  </div>
                  <div style={{ marginTop: 12, padding: 12, border: '1px solid #dce9df', borderRadius: 10, background: '#fbfefc' }}>
                    <strong>🧪 オフライン検証エンジン</strong>
                    <p style={{ margin: '5px 0 8px', fontSize: 12 }}>実際にブラウザー内で既存の意図判定と、軽量TF-IDFベクトル分類を同じ評価データで比較します。初期データは動作確認用のサンプルで、実際の利用履歴ではありません。</p>
                    <label style={{ display: 'block', fontSize: 12, marginBottom: 5 }}>検証データ（JSON：train / test）</label>
                    <textarea value={experimentDatasetText} onChange={(event) => setExperimentDatasetText(event.target.value)} rows={9} style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #cbd5ce', fontFamily: 'monospace', fontSize: 11 }} />
                    <button type="button" onClick={() => runMentorExperiment(item)} disabled={Boolean(experimentRunningId)} style={{ marginTop: 8 }}>
                      {experimentRunningId === item.id ? '比較実験を実行中...' : 'この改善案の比較実験を実行'}
                    </button>
                    {item.outcome?.experimentReport && (
                      <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: '#f2faf4' }}>
                        <b>検証完了：{new Date(item.outcome.experimentReport.completedAt).toLocaleString('ja-JP')}</b>
                        <p style={{ margin: '5px 0', fontSize: 12 }}>評価データ：{item.outcome.experimentReport.dataset?.testCount ?? 0}件 ／ 学習データ：{item.outcome.experimentReport.dataset?.trainCount ?? 0}件</p>
                        <p style={{ margin: '5px 0', fontSize: 12 }}>既存判定の正解率：{((item.outcome.experimentReport.baseline?.accuracy || 0) * 100).toFixed(1)}% ／ TF-IDF候補：{((item.outcome.experimentReport.candidate?.accuracy || 0) * 100).toFixed(1)}%</p>
                        <p style={{ margin: '5px 0', fontSize: 12 }}>精度差：{(item.outcome.experimentReport.comparison?.accuracyGainPoints || 0).toFixed(1)}ポイント ／ 平均処理時間：{(item.outcome.experimentReport.baseline?.timing?.averageMs || 0).toFixed(3)}ms → {(item.outcome.experimentReport.candidate?.timing?.averageMs || 0).toFixed(3)}ms</p>
                        <p style={{ margin: '5px 0', fontSize: 12 }}>{item.outcome.experimentReport.comparison?.minimumSampleNotice}</p>
                        <p style={{ margin: '5px 0', fontSize: 12 }}>{item.outcome.experimentReport.note}</p>
                        <b style={{ fontSize: 12 }}>判定：一次PoC完了・再検証待ち</b>
                      </div>
                    )}
                  </div>
                  <small>※この実験は検証用です。本番の質問分類・回答処理・コードには変更を加えません。現段階では埋め込みモデルの実験ではなく、TF-IDFベクトル分類との比較です。</small>
                </section>
              )}
              <label style={{ display: 'block', marginTop: 10, fontSize: 13 }}>StudyAIからの反論・疑問</label>
              <textarea value={mentorCritiques[item.id] ?? item.critique ?? ''} onChange={(event) => setMentorCritiques((rows) => ({ ...rows, [item.id]: event.target.value }))} rows={2} style={{ width: '100%', marginTop: 5, padding: 9, borderRadius: 8, border: '1px solid #cbd5ce' }} placeholder="根拠が弱い点、適用できない条件、別の仮説など..." />
              <label style={{ display: 'block', marginTop: 8, fontSize: 13 }}>実験結果・観察メモ</label>
              <textarea value={mentorOutcomes[item.id] ?? item.outcome?.observation ?? ''} onChange={(event) => setMentorOutcomes((rows) => ({ ...rows, [item.id]: event.target.value }))} rows={2} style={{ width: '100%', marginTop: 5, padding: 9, borderRadius: 8, border: '1px solid #cbd5ce' }} placeholder="従来方式との比較結果、正答率や誤判定の変化など..." />
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 10 }}>
                <button type="button" onClick={() => updateMentorStatus(item, 'testing')}>検証する</button>
                <button type="button" onClick={() => updateMentorStatus(item, 'provisionally_adopted')}>暫定採用</button>
                <button type="button" onClick={() => updateMentorStatus(item, 'verified')} disabled={!String(mentorOutcomes[item.id] ?? item.outcome?.observation ?? '').trim()}>結果を記録して検証済みにする</button>
                <button type="button" onClick={() => updateMentorStatus(item, 'retest')}>再検証</button>
                <button type="button" onClick={() => updateMentorStatus(item, 'rejected')}>却下</button>
              </div>
              <small>根拠の強さ：{lesson.evidence_level || '不明'} ・ 教えは固定ルールではありません。</small>
            </article>
          })}
          {mentorLessons.length === 0 && <p style={{ fontSize: 13 }}>まだCloudflare AIからの教えはありません。上のボタンから最初の指導を受けられます。</p>}
        </div>
      </section>

      <section style={{ margin: '16px 0', padding: 16, border: '1px solid #cfe8d8', borderRadius: 16, background: 'rgba(238, 250, 242, 0.7)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <strong>🧬 新しい能力を自動開発</strong>
            <p style={{ margin: '5px 0', fontSize: 12, color: '#64756b' }}>Cloudflare AIが狭い用途のスキル案と肯定・否定テストを生成し、Supabase側の独立テストで検証します。合格しても自動採用はしません。</p>
          </div>
          <button type="button" className="capability-center-primary" onClick={generateSkillFromDiagnostics} disabled={skillGenerationLoading || Boolean(neuronBudget?.self_development_paused)}>
            {skillGenerationLoading ? 'スキルを設計・検証中...' : 'Cloudflare AIで新しい能力を開発する'}
          </button>
        </div>
        {skillGenerationNotice && <p role="status" style={{ color: '#167347', fontSize: 13 }}>{skillGenerationNotice}</p>}
        {skillProposalError && <p role="alert" style={{ color: '#b42318', fontSize: 13 }}>{skillProposalError}</p>}
        <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
          {skillProposals.map((proposal) => {
            const report = proposal.validation_report || {}
            const statusText = proposal.status === 'passed' ? '独立テスト合格・採用待ち'
              : proposal.status === 'approved' ? '正式採用済み'
              : proposal.status === 'failed' ? 'テスト不合格'
              : proposal.status === 'testing' ? '検証中'
              : '未検証'
            return (
              <article key={proposal.id} style={{ padding: 12, borderRadius: 11, background: '#fff', border: '1px solid #dce9df' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <strong>{proposal.title}</strong><span>{statusText}</span>
                </div>
                <p style={{ margin: '5px 0', fontSize: 12, color: '#64756b' }}>{proposal.description}</p>
                {report.total != null && <small>独立テスト：{report.passedCount || 0}/{report.total} 成功 ・ 失敗 {report.failedCount || 0}件</small>}
                {proposal.status === 'passed' && (
                  <div style={{ marginTop: 8 }}>
                    <button type="button" onClick={() => adoptSkillProposal(proposal)} disabled={Boolean(skillAdoptingId)}>
                      {skillAdoptingId === proposal.id ? '正式採用中...' : 'この能力をStudyAIに正式採用する'}
                    </button>
                  </div>
                )}
              </article>
            )
          })}
          {skillProposals.length === 0 && <p style={{ margin: 0, fontSize: 12, color: '#718078' }}>まだスキル案はありません。上のボタンから最初の能力を開発できます。</p>}
        </div>
      </section>

      <section style={{ margin: '16px 0', padding: 16, border: '1px solid #dce9df', borderRadius: 16, background: '#fff' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <strong>🧠 StudyAIが獲得した能力</strong>
            <p style={{ margin: '5px 0', fontSize: 12, color: '#64756b' }}>ホスト承認済みで、独自AIが参照できる状態のスキルです。</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <strong>{activeSkillsLoading && activeSkills.length === 0 ? '読み込み中...' : skillRegistryError ? '—件' : `${activeSkills.length}件`}</strong>
            <button type="button" onClick={refreshAdoptedSkills} disabled={activeSkillsLoading} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #cfe0d4', background: '#f5faf6', color: '#24543a', fontSize: 12 }}>
              {activeSkillsLoading ? '更新中...' : '最新状態に更新'}
            </button>
          </div>
        </div>
        {skillRegistryError ? (
          <p role="alert" style={{ color: '#b42318', fontSize: 12 }}>正式採用スキルを取得できませんでした：{skillRegistryError}（取得失敗を0件とは表示しません）</p>
        ) : activeSkills.length === 0 && activeSkillsLoading ? (
          <p style={{ fontSize: 13, color: '#718078' }}>正式採用レジストリを確認しています...</p>
        ) : activeSkills.length === 0 ? (
          <p style={{ fontSize: 13, color: '#718078' }}>まだ有効なスキルはありません。Cloudflare AIの教えを検証し、ホストが採用するとここに表示されます。</p>
        ) : activeSkills.map((skill) => (
          <article key={skill.id} style={{ marginTop: 10, padding: 12, borderRadius: 11, background: '#f4faf6', border: '1px solid #e0eee4' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <strong>{skill.title}</strong><span>v{skill.version}</span>
            </div>
            <p style={{ margin: '6px 0', fontSize: 13 }}>{skill.description}</p>
            <small style={{ color: '#718078' }}>キー: {skill.skill_key} ・ 採用日: {new Date(skill.adopted_at).toLocaleDateString('ja-JP')}</small>
          </article>
        ))}
      </section>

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
