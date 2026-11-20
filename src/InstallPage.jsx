import { useEffect, useState } from 'react'

const card = { background: '#fff', border: '1px solid #e0eee4', borderRadius: 22, padding: 22, marginTop: 20, boxShadow: '0 10px 30px #174b2b0c' }
const button = { width: '100%', border: 0, borderRadius: 15, padding: 15, marginTop: 16, background: '#167348', color: '#fff', fontSize: 15, fontWeight: 800 }

function Step({ n, children }) {
  return <div style={{ display: 'flex', gap: 13, padding: '13px 0', borderBottom: '1px solid #edf3ee' }}><b style={{ flex: '0 0 30px', height: 30, display: 'grid', placeItems: 'center', borderRadius: 10, background: '#e7f5eb', color: '#187348' }}>{n}</b><span style={{ lineHeight: 1.7, fontSize: 14, color: '#365746' }}>{children}</span></div>
}

export default function InstallPage() {
  const [platform, setPlatform] = useState('other')
  const [promptEvent, setPromptEvent] = useState(null)
  const [installed, setInstalled] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const ua = navigator.userAgent || ''
    const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    setPlatform(ios ? 'ios' : /Android/i.test(ua) ? 'android' : /Macintosh|Windows/i.test(ua) ? 'desktop' : 'other')
    setInstalled(window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true)
    const onPrompt = (event) => { event.preventDefault(); setPromptEvent(event) }
    const onInstalled = () => { setInstalled(true); setPromptEvent(null) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const runInstall = async () => {
    if (!promptEvent) return
    await promptEvent.prompt()
    await promptEvent.userChoice
    setPromptEvent(null)
  }
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(window.location.origin); setCopied(true) }
    catch { window.prompt('このURLをコピーしてください', window.location.origin) }
  }

  const ios = platform === 'ios'
  const android = platform === 'android'

  return <main style={{ minHeight: '100svh', padding: '34px 20px 48px', background: 'linear-gradient(160deg,#f0faf3,#fff 58%,#e8f5ec)', color: '#183b2b', fontFamily: '"Noto Sans JP","Yu Gothic",system-ui,sans-serif' }}>
    <div style={{ maxWidth: 560, margin: '0 auto' }}>
      <header style={{ textAlign: 'center' }}>
        <img src="/studyai-logo.svg?v=20261121" alt="StudyAI" style={{ width: 60, height: 60, borderRadius: 19 }} />
        <p style={{ color: '#187348', fontSize: 11, fontWeight: 850, letterSpacing: 1.4, marginTop: 14 }}>STUDY AI INSTALL GUIDE</p>
        <h1 style={{ fontSize: 28, lineHeight: 1.4, margin: '12px 0 8px', fontWeight: 900, color: '#167348' }}>StudyAIをホーム画面に追加しよう！</h1>
        <p style={{ color: '#668272', lineHeight: 1.8, fontSize: 14 }}>一度追加すれば、次からはアイコンをタップするだけ。<br />アプリのようにStudyAIをすぐに開けます。</p>
      </header>
      {installed ? <section style={card}><h2 style={{ color: '#167348' }}>🎉 インストール済みです！</h2><p style={{ color: '#365746' }}>ホーム画面のStudyAIアイコンから起動できます。</p></section> : <>
        {promptEvent && <section style={card}><h2 style={{ color: '#167348' }}>すぐに追加できます</h2><p style={{ color: '#365746' }}>この端末ではインストール機能を利用できます。</p><button style={button} onClick={runInstall}>StudyAIをインストール</button></section>}
        <section style={card}>
          <h2 style={{ fontSize: 18, margin: '0 0 12px', color: '#167348', WebkitTextFillColor: '#167348', opacity: 1, visibility: 'visible', background: 'none', filter: 'none' }}>{ios ? '🍎 iPhone・iPadで追加する方法' : android ? '🤖 Androidで追加する方法' : '💻 パソコンで追加する方法'}</h2>
          {ios ? <>
            <Step n="1">Safariでこのページを開きます。LINEなどのアプリ内ブラウザではなくSafariを使ってください。</Step>
            <Step n="2">画面下（または上）の共有ボタン □↑ をタップします。</Step>
            <Step n="3">メニューを下にスクロールして「ホーム画面に追加」を選びます。</Step>
            <Step n="4">「Webアプリとして開く」をオンにできる場合はオンにして、右上の「追加」をタップします。</Step>
            <p style={{ background: '#f0f7f2', borderRadius: 12, padding: 12, fontSize: 13, lineHeight: 1.7, marginTop: 14 }}>※ iPhoneではSafariから追加してください。Chromeなどでは追加項目が表示されない場合があります。</p>
          </> : android ? <>
            <Step n="1">Google Chromeでこのページを開きます。</Step>
            <Step n="2">右上の「︙」メニューをタップします。</Step>
            <Step n="3">「アプリをインストール」または「ホーム画面に追加」を選びます。</Step>
            <Step n="4">画面の案内に従って「インストール」または「追加」をタップします。</Step>
          </> : <>
            <Step n="1">Google ChromeまたはMicrosoft Edgeでこのページを開きます。</Step>
            <Step n="2">アドレスバー付近のインストールアイコン、またはブラウザメニューを開きます。</Step>
            <Step n="3">「StudyAIをインストール」または「アプリとしてインストール」を選びます。</Step>
          </>}
        </section>
      </>}
      <section style={{ ...card, textAlign: 'center' }}>
        <h2 style={{ fontSize: 18, color: '#167348' }}>準備ができたら学習スタート！</h2>
        <p style={{ color: '#668272', fontSize: 14, lineHeight: 1.7 }}>インストール後は、ホーム画面のアイコンからいつでもアクセスできます。</p>
        <button style={button} onClick={copyLink}>{copied ? '共有リンクをコピーしました！' : 'StudyAIの共有リンクをコピー'}</button>
        <a href="/" style={{ display: 'block', marginTop: 18, color: '#26744f', fontWeight: 750, textDecoration: 'none' }}>StudyAIを開く →</a>
      </section>
      <p style={{ textAlign: 'center', color: '#8aa092', fontSize: 11, marginTop: 22 }}>StudyAI · 毎日の勉強をサポートするAI学習アプリ</p>
    </div>
  </main>
}
