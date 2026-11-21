import { useEffect, useRef, useState } from 'react'
import { informationPythonChecks } from './templateQuestionData'
import './PythonLab.css'

const PYODIDE_VERSION = '0.27.7'
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`

const PYTHON_IFRAME_SOURCE = `<!doctype html>
<html lang="ja">
<head><meta charset="utf-8"></head>
<body>
<script type="module">
let runtime = null
const send = (payload) => parent.postMessage(payload, '*')
try {
  const { loadPyodide } = await import('${PYODIDE_BASE}pyodide.mjs')
  runtime = await loadPyodide({ indexURL: '${PYODIDE_BASE}' })
  send({ type: 'studyai-python-ready' })
} catch (error) {
  send({ type: 'studyai-python-error', message: String(error?.message || error) })
}
window.addEventListener('message', async (event) => {
  const data = event.data
  if (!data || data.type !== 'studyai-python-run' || !runtime) return
  let stdout = ''
  let stderr = ''
  runtime.setStdout({ batched: (value) => { stdout += value + '\\n' } })
  runtime.setStderr({ batched: (value) => { stderr += value + '\\n' } })
  try {
    await runtime.runPythonAsync(data.code)
    send({ type: 'studyai-python-result', id: data.id, stdout: stdout.slice(0, 20000), stderr: stderr.slice(0, 8000) })
  } catch (error) {
    send({ type: 'studyai-python-result', id: data.id, stdout: stdout.slice(0, 20000), stderr: String(error?.message || error).slice(0, 8000), failed: true })
  }
})
</script>
</body>
</html>`

const STARTER_CODE = `# Pythonで計算してみよう！
numbers = [80, 65, 90, 75]

total = sum(numbers)
average = total / len(numbers)

print("合計:", total)
print("平均:", average)
`

function PythonLab({ onBack, onSave }) {
  const iframeRef = useRef(null)
  const pendingRef = useRef(null)
  const requestIdRef = useRef(0)
  const [code, setCode] = useState(STARTER_CODE)
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const [isReady, setIsReady] = useState(false)
  const [isRunning, setIsRunning] = useState(false)
  const [isChecking, setIsChecking] = useState(false)
  const [checkResults, setCheckResults] = useState([])
  const [generatorType, setGeneratorType] = useState('image')
  const [generatorMessage, setGeneratorMessage] = useState('')
  const [isGeneratingQuestion, setIsGeneratingQuestion] = useState(false)
  const [frameKey, setFrameKey] = useState(0)

  useEffect(() => {
    const handleMessage = (event) => {
      if (event.source !== iframeRef.current?.contentWindow) return
      const data = event.data
      if (!data || typeof data !== 'object') return
      if (data.type === 'studyai-python-ready') {
        setIsReady(true)
        setError('')
      } else if (data.type === 'studyai-python-error') {
        setError('Pythonの読み込みに失敗しました。通信環境を確認して、再読み込みしてください。' + (data.message ? '\\n' + data.message : ''))
      } else if (data.type === 'studyai-python-result' && pendingRef.current?.id === data.id) {
        const pending = pendingRef.current
        pendingRef.current = null
        clearTimeout(pending.timer)
        pending.resolve({
          stdout: String(data.stdout || '').trimEnd(),
          stderr: String(data.stderr || '').trim(),
          failed: Boolean(data.failed),
        })
      }
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [frameKey])

  useEffect(() => () => {
    if (pendingRef.current) {
      clearTimeout(pendingRef.current.timer)
      pendingRef.current.reject(new Error('画面を離れたため実行を終了しました。'))
      pendingRef.current = null
    }
  }, [])

  const runPython = (source, timeoutMs = 10000) => new Promise((resolve, reject) => {
    if (!isReady || !iframeRef.current?.contentWindow) {
      reject(new Error('Pythonエンジンを準備しています。少し待ってから再実行してください。'))
      return
    }
    if (pendingRef.current) {
      reject(new Error('別のPython処理を実行中です。'))
      return
    }
    const id = ++requestIdRef.current
    const timer = window.setTimeout(() => {
      pendingRef.current = null
      setIsReady(false)
      setFrameKey((value) => value + 1)
      reject(new Error('実行時間が10秒を超えたため、安全のためPython環境を再起動しました。'))
    }, timeoutMs)
    pendingRef.current = { id, timer, resolve, reject }
    iframeRef.current.contentWindow.postMessage({ type: 'studyai-python-run', id, code: String(source).slice(0, 12000) }, '*')
  })

  const handleRun = async () => {
    if (isRunning || !code.trim()) return
    setIsRunning(true)
    setOutput('')
    setError('')
    try {
      const result = await runPython(code)
      setOutput(result.stdout || '(出力はありません)')
      if (result.stderr) setError(result.stderr)
    } catch (runError) {
      setError(runError?.message || 'Pythonの実行に失敗しました。')
    } finally {
      setIsRunning(false)
    }
  }

  const handleCheckQuestions = async () => {
    if (isChecking || isRunning) return
    setIsChecking(true)
    setCheckResults([])
    setError('')
    const results = []
    try {
      for (const item of informationPythonChecks) {
        const result = await runPython(item.code, 10000)
        const actual = result.stdout.trim()
        results.push({
          id: item.id,
          label: item.label,
          expected: item.expected,
          actual,
          passed: !result.failed && actual === item.expected,
          stderr: result.stderr,
        })
        setCheckResults([...results])
      }
    } catch (checkError) {
      setError(checkError?.message || '問題の検証中にエラーが発生しました。')
    } finally {
      setIsChecking(false)
    }
  }

  const passedCount = checkResults.filter((item) => item.passed).length

  const generateInformationQuestion = async () => {
    if (!onSave || isGeneratingQuestion || !isReady) return
    setIsGeneratingQuestion(true)
    setGeneratorMessage('')
    try {
      let question
      if (generatorType === 'image') {
        const width = [640, 800, 1024][Math.floor(Math.random() * 3)]
        const height = [480, 600, 768][Math.floor(Math.random() * 3)]
        const bits = [24, 32][Math.floor(Math.random() * 2)]
        const result = await runPython(`print(${width} * ${height} * ${bits} // 8)`)
        const value = result.stdout.trim()
        if (result.failed || !/^\d+$/.test(value)) throw new Error('画像データ量の計算結果を確認できませんでした。')
        question = {
          id: Date.now() + Math.random(),
          category: '情報',
          chapter: '情報のデジタル化',
          unit: '画像データ量の計算',
          type: 'written',
          question: `横${width}画素、縦${height}画素、1画素あたり${bits}ビットの画像がある。非圧縮データ量は何Bか。`,
          options: [],
          answer: value + 'B',
          correctAnswers: [],
          explanation: `${width}×${height}×${bits}÷8＝${value}B。Pythonで計算結果を検証済み。`,
          difficulty: bits === 32 ? 'advanced' : 'standard',
          generatedBy: 'studyai-python',
        }
      } else if (generatorType === 'audio') {
        const rate = [22050, 44100][Math.floor(Math.random() * 2)]
        const bits = [8, 16][Math.floor(Math.random() * 2)]
        const channels = [1, 2][Math.floor(Math.random() * 2)]
        const seconds = [10, 30, 60][Math.floor(Math.random() * 3)]
        const result = await runPython(`print(${rate} * ${bits} * ${channels} * ${seconds} // 8)`)
        const value = result.stdout.trim()
        if (result.failed || !/^\d+$/.test(value)) throw new Error('音声データ量の計算結果を確認できませんでした。')
        question = {
          id: Date.now() + Math.random(),
          category: '情報',
          chapter: '情報のデジタル化',
          unit: '音声データ量の計算',
          type: 'written',
          question: `標本化周波数${rate}Hz、量子化ビット数${bits}ビット、${channels === 2 ? 'ステレオ' : 'モノラル'}、再生時間${seconds}秒の音声データの非圧縮データ量は何Bか。`,
          options: [],
          answer: value + 'B',
          correctAnswers: [],
          explanation: `${rate}×${bits}×${channels}×${seconds}÷8＝${value}B。Pythonで計算結果を検証済み。`,
          difficulty: 'advanced',
          generatedBy: 'studyai-python',
        }
      } else {
        const size = [12, 24, 36, 48][Math.floor(Math.random() * 4)]
        const speed = [2, 3, 4, 6][Math.floor(Math.random() * 4)]
        const result = await runPython(`print(${size} / ${speed})`)
        const value = result.stdout.trim()
        if (result.failed || !/^\d+(?:\.0)?$/.test(value)) throw new Error('転送時間の計算結果を確認できませんでした。')
        question = {
          id: Date.now() + Math.random(),
          category: '情報',
          chapter: '情報のデジタル化',
          unit: '転送時間の計算',
          type: 'written',
          question: `${size}MBのデータを毎秒${speed}MBで転送する。転送に何秒かかるか。`,
          options: [],
          answer: Number(value) + '秒',
          correctAnswers: [],
          explanation: `${size}÷${speed}＝${Number(value)}秒。Pythonで計算結果を検証済み。`,
          difficulty: 'standard',
          generatedBy: 'studyai-python',
        }
      }
      await onSave(question)
      setGeneratorMessage('Pythonで計算・検証した情報の問題を1問、問題一覧に追加しました！')
    } catch (generationError) {
      setGeneratorMessage(generationError?.message || '問題を作成できませんでした。')
    } finally {
      setIsGeneratingQuestion(false)
    }
  }

  return (
    <main className="python-lab-page">
      <iframe
        key={frameKey}
        ref={iframeRef}
        title="StudyAI Python execution sandbox"
        sandbox="allow-scripts"
        srcDoc={PYTHON_IFRAME_SOURCE}
        className="python-lab-sandbox"
        aria-hidden="true"
        tabIndex={-1}
      />
      <header className="python-lab-header">
        <button type="button" className="python-back-button" onClick={onBack}>←</button>
        <div>
          <span className="python-eyebrow">STUDYAI LAB</span>
          <h1>Python実行エンジン</h1>
          <p>書いたコードをStudyAIの中で実行しよう</p>
        </div>
      </header>

      <section className="python-status-card">
        <span className={isReady ? 'python-status-dot ready' : 'python-status-dot'} />
        <div>
          <strong>{isReady ? 'Python実行環境の準備完了' : 'Python実行環境を読み込み中…'}</strong>
          <p>{isReady ? 'コードは隔離されたブラウザ内で実行されます。' : '初回はPython本体の読み込みに少し時間がかかります。'}</p>
        </div>
      </section>

      <section className="python-editor-card">
        <div className="python-section-heading">
          <div><span>CODE EDITOR</span><h2>Pythonコード</h2></div>
          <button type="button" className="python-reset-button" onClick={() => { setCode(STARTER_CODE); setOutput(''); setError('') }}>サンプルに戻す</button>
        </div>
        <textarea
          className="python-code-editor"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          spellCheck="false"
          autoCapitalize="off"
          autoCorrect="off"
          aria-label="Pythonコード入力欄"
          placeholder="ここにPythonコードを入力してください"
        />
        <button type="button" className="python-run-button" onClick={handleRun} disabled={!isReady || isRunning || isChecking || isGeneratingQuestion || !code.trim()}>
          {isRunning ? '実行中…' : '▶ Pythonを実行'}
        </button>
      </section>

      <section className="python-output-card">
        <div className="python-section-heading"><div><span>OUTPUT</span><h2>実行結果</h2></div><span className="python-output-label">CONSOLE</span></div>
        <pre className="python-output">{output || (isRunning ? '実行しています…' : '実行結果がここに表示されます。')}</pre>
        {error && <pre className="python-error" role="alert">{error}</pre>}
      </section>

      <section className="python-check-card python-generator-card">
        <div className="python-section-heading"><div><span>PYTHON QUESTION MAKER</span><h2>Pythonで情報の問題を作成</h2></div></div>
        <p>Pythonが数値を計算し、正解と解説を組み立てた問題をあなたの問題一覧に追加します。</p>
        <select className="python-generator-select" value={generatorType} onChange={(event) => setGeneratorType(event.target.value)}>
          <option value="image">画像データ量の計算</option>
          <option value="audio">音声データ量の計算</option>
          <option value="transfer">データ転送時間の計算</option>
        </select>
        <button type="button" className="python-check-button" onClick={generateInformationQuestion} disabled={!isReady || isGeneratingQuestion || isRunning || isChecking}>
          {isGeneratingQuestion ? 'Pythonで計算・作成中…' : '＋ Pythonで問題を1問作成して追加'}
        </button>
        {generatorMessage && <p className="python-generator-message" role="status">{generatorMessage}</p>}
      </section>

      <section className="python-check-card">
        <div className="python-section-heading">
          <div><span>AUTO VALIDATION</span><h2>情報の計算問題をPythonで検証</h2></div>
          <strong>{checkResults.length}/{informationPythonChecks.length}</strong>
        </div>
        <p>新しく追加した情報の計算問題について、Pythonで計算した値と正解データを照合します。</p>
        <button type="button" className="python-check-button" onClick={handleCheckQuestions} disabled={!isReady || isChecking || isRunning}>
          {isChecking ? 'Pythonで順番に検証中…' : '✓ 追加問題を一括検証'}
        </button>
        {checkResults.length > 0 && (
          <>
            <div className="python-check-summary">
              <strong>{passedCount} / {checkResults.length} 問 正常</strong>
              <span>{checkResults.length === informationPythonChecks.length && passedCount === informationPythonChecks.length ? '全問の計算が一致しました！' : '不一致の問題を確認してください。'}</span>
            </div>
            <div className="python-check-list">
              {checkResults.map((item) => (
                <article className="python-check-row" key={item.id}>
                  <span className={item.passed ? 'python-check-icon pass' : 'python-check-icon fail'}>{item.passed ? '✓' : '!'}</span>
                  <div><strong>{item.id} · {item.label}</strong><small>期待値: {item.expected} ／ Python: {item.actual || '出力なし'}</small></div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
      <p className="python-lab-footnote">※ 初回起動時はインターネット接続が必要です。Pythonコードはサーバーへ送信せず、隔離されたブラウザ内で実行します。実行時間は10秒で制限されます。</p>
    </main>
  )
}

export default PythonLab
