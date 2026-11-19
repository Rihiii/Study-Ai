import { useCallback, useEffect, useState } from 'react'
import {
  adoptSkillProposal,
  buildSkillTestCases,
  createSkillProposal,
  listSkillProposals,
  listSkillRegistryHistory,
  setSkillVersionActive,
  testSkillProposal,
} from '../ai/skillManagement'
import { clearStructuredSkillCache } from '../ai/skillRuntime'

const statusLabels = {
  pending: 'テスト待ち',
  testing: '検証中',
  passed: 'テスト合格・採用待ち',
  failed: 'テスト不合格',
  approved: '採用済み',
  rejected: '却下',
  archived: '保管',
}

export default function StructuredSkillLab() {
  const [skillKey, setSkillKey] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [triggersText, setTriggersText] = useState('')
  const [response, setResponse] = useState('')
  const [proposals, setProposals] = useState([])
  const [registry, setRegistry] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [nextProposals, nextRegistry] = await Promise.all([
        listSkillProposals(),
        listSkillRegistryHistory(),
      ])
      setProposals(nextProposals)
      setRegistry(nextRegistry)
    } catch (loadError) {
      setError(loadError.message || 'スキル情報を読み込めませんでした。')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  const handleCreate = async (event) => {
    event.preventDefault()
    if (busyId) return
    setError('')
    setNotice('')
    const triggerPhrases = triggersText.split('\n').map((item) => item.trim()).filter(Boolean)
    const definition = { kind: 'phrase_response', triggerPhrases, response: response.trim() }
    const testCases = buildSkillTestCases(triggerPhrases, response.trim())
    setBusyId('create')
    try {
      const saved = await createSkillProposal({
        skillKey: skillKey.trim().toLowerCase(),
        title: title.trim(),
        description: description.trim(),
        definition,
        testCases,
      })
      setNotice('スキル案を保存しました。次に自動テストを実行してください。')
      setSkillKey('')
      setTitle('')
      setDescription('')
      setTriggersText('')
      setResponse('')
      await refresh()
    } catch (createError) {
      setError(createError.message || 'スキル案を保存できませんでした。')
    } finally {
      setBusyId('')
    }
  }

  const handleTest = async (proposal) => {
    setBusyId(proposal.id)
    setError('')
    setNotice('')
    try {
      const report = await testSkillProposal(proposal.id)
      setNotice(report?.passed
        ? 'サーバー側の独立テストに合格しました。採用審査へ進めます。'
        : 'テストに不合格です。結果を確認して修正してください。')
      await refresh()
    } catch (testError) {
      setError(testError.message || 'スキルテストに失敗しました。')
    } finally {
      setBusyId('')
    }
  }

  const handleAdopt = async (proposal) => {
    if (!window.confirm('このスキルをStudyAIの共有スキルとして採用しますか？')) return
    setBusyId(proposal.id)
    setError('')
    setNotice('')
    try {
      await adoptSkillProposal(proposal.id)
      clearStructuredSkillCache()
      setNotice('スキルを新しいバージョンとして登録しました。')
      await refresh()
    } catch (adoptError) {
      setError(adoptError.message || 'スキルを採用できませんでした。')
    } finally {
      setBusyId('')
    }
  }

  const handleToggle = async (item, active) => {
    setBusyId(item.id)
    setError('')
    setNotice('')
    try {
      await setSkillVersionActive(item.id, active)
      clearStructuredSkillCache()
      setNotice(active ? 'スキルのバージョンを有効化しました。' : 'スキルのバージョンを停止しました。')
      await refresh()
    } catch (toggleError) {
      setError(toggleError.message || 'スキルの状態を変更できませんでした。')
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="structured-skill-lab">
      <style>{`
        .structured-skill-lab{margin:16px 0;padding:16px;border:1px solid #cfe8d8;border-radius:16px;background:#f7fcf8;color:#244b34}
        .structured-skill-lab h4{margin:0 0 8px;color:#1e633d}
        .structured-skill-lab p{font-size:13px;line-height:1.6}
        .structured-skill-form{display:grid;gap:9px}
        .structured-skill-form input,.structured-skill-form textarea{width:100%;box-sizing:border-box;border:1px solid #cbded0;border-radius:9px;padding:10px;background:white;color:#203b2b}
        .structured-skill-form button,.structured-skill-actions button{border:0;border-radius:9px;padding:9px 12px;background:#218653;color:white;font-weight:700}
        .structured-skill-form button:disabled,.structured-skill-actions button:disabled{opacity:.55}
        .structured-skill-card{background:white;border:1px solid #dce9df;border-radius:12px;padding:12px;margin-top:10px}
        .structured-skill-row{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
        .structured-skill-muted{color:#687d70;font-size:11px}
        .structured-skill-actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:10px}
        .structured-skill-actions button.secondary{background:#e8f1eb;color:#28583e}
        .structured-skill-error{color:#b42318;background:#fff2f0;padding:9px;border-radius:8px}
        .structured-skill-notice{color:#17633a;background:#eaf7ee;padding:9px;border-radius:8px}
        .structured-skill-report{font-size:12px;background:#f4f8f5;padding:9px;border-radius:8px;white-space:pre-wrap}
      `}</style>
      <div className="structured-skill-row">
        <div>
          <h4>🧩 StudyAI 構造化スキル研究室</h4>
          <p>安全な宣言型スキルを作成し、DB側でも独立検証してから共有AIへ登録します。任意JavaScriptは実行しません。</p>
        </div>
        <button type="button" className="structured-skill-actions button" onClick={refresh} disabled={loading}>↻ 更新</button>
      </div>

      {error && <p role="alert" className="structured-skill-error">{error}</p>}
      {notice && <p role="status" className="structured-skill-notice">{notice}</p>}

      <form className="structured-skill-form" onSubmit={handleCreate}>
        <h4>新しいスキル案</h4>
        <input value={skillKey} onChange={(event) => setSkillKey(event.target.value)} placeholder="skill_key（例：study_greeting）" required maxLength={80} />
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="スキル名" required maxLength={120} />
        <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="このスキルの目的" maxLength={500} />
        <label>反応するフレーズ（1行に1つ）</label>
        <textarea value={triggersText} onChange={(event) => setTriggersText(event.target.value)} rows={3} placeholder={'こんにちは\nおはよう'} required />
        <label>スキルが返す回答</label>
        <textarea value={response} onChange={(event) => setResponse(event.target.value)} rows={3} maxLength={1200} placeholder="StudyAIが返す文章" required />
        <button type="submit" disabled={Boolean(busyId)}>{busyId === 'create' ? '保存中...' : 'スキル案を保存'}</button>
      </form>

      <h4 style={{marginTop:20}}>検証・採用待ち</h4>
      {loading ? <p>読み込み中...</p> : proposals.length === 0 ? <p>スキル案はまだありません。</p> : proposals.map((proposal) => (
        <article className="structured-skill-card" key={proposal.id}>
          <div className="structured-skill-row">
            <strong>{proposal.title}</strong>
            <span className="structured-skill-muted">{statusLabels[proposal.status] || proposal.status}</span>
          </div>
          <p>{proposal.description}</p>
          <small className="structured-skill-muted">{proposal.skill_key} · {proposal.definition?.triggerPhrases?.length || 0}個のトリガー</small>
          {proposal.validation_report && <div className="structured-skill-report">
            {proposal.validation_report.passed ? '✓' : '×'} {proposal.validation_report.passedCount || 0}/{proposal.validation_report.total || 0} テスト成功
            {(proposal.validation_report.results || []).map((item, index) => '\n' + (item.name || 'テスト ' + (index + 1)) + ': ' + (item.passed ? '成功' : '失敗') + (item.errors?.length ? ' / ' + item.errors.join('、') : '')).join('')}
          </div>}
          <div className="structured-skill-actions">
            {['pending','failed','passed'].includes(proposal.status) && <button type="button" disabled={Boolean(busyId)} onClick={() => handleTest(proposal)}>{busyId === proposal.id ? '検証中...' : 'サーバー側で再テスト'}</button>}
            {proposal.status === 'passed' && <button type="button" disabled={Boolean(busyId)} onClick={() => handleAdopt(proposal)}>共有スキルとして採用</button>}
          </div>
        </article>
      ))}

      <h4 style={{marginTop:20}}>登録済みスキル・バージョン</h4>
      {registry.length === 0 ? <p>登録済みスキルはまだありません。</p> : registry.map((item) => (
        <article className="structured-skill-card" key={item.id}>
          <div className="structured-skill-row">
            <strong>{item.title} v{item.version}</strong>
            <span className="structured-skill-muted">{item.is_active ? '有効' : '停止中'}</span>
          </div>
          <p>{item.description}</p>
          <small className="structured-skill-muted">{item.skill_key} · {new Date(item.adopted_at).toLocaleString('ja-JP')}</small>
          <div className="structured-skill-actions">
            {item.is_active
              ? <button type="button" className="secondary" disabled={Boolean(busyId)} onClick={() => handleToggle(item, false)}>この版を停止</button>
              : <button type="button" disabled={Boolean(busyId)} onClick={() => handleToggle(item, true)}>この版へ切り戻す</button>}
          </div>
        </article>
      ))}
    </section>
  )
}
