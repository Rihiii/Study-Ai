import { Component, StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import InstallPage from './InstallPage.jsx'
import './App.css'

 
// Reactの描画エラーでPWAが真っ白になるのを防ぎ、原因を画面に表示する。
// 通常時の画面・認証・ナビゲーションの動作には介入しない。
class AppErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('StudyAIの画面描画エラー:', error, info?.componentStack || '')
  }

  handleReload = () => {
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) return this.props.children

    const message = String(
      this.state.error?.message || this.state.error || '詳細を取得できませんでした。'
    )

    return (
      <main style={{
        minHeight: '100dvh',
        boxSizing: 'border-box',
        padding: 'max(32px, env(safe-area-inset-top)) 22px max(32px, env(safe-area-inset-bottom))',
        display: 'grid',
        placeContent: 'center',
        gap: 14,
        background: '#08090d',
        color: '#f4f5f8',
        fontFamily: 'system-ui, sans-serif',
      }}>
        <div style={{ maxWidth: 440, margin: '0 auto' }}>
          <p style={{ color: '#9ca3af', fontSize: 12, fontWeight: 800, letterSpacing: 1.2 }}>STUDYAI RECOVERY</p>
          <h1 style={{ margin: '10px 0', color: '#fff', fontSize: 25 }}>画面の読み込み中にエラーが発生しました</h1>
          <p style={{ color: '#c5c9d2', lineHeight: 1.7, fontSize: 14 }}>
            真っ白な画面にならないよう、エラーを検出しました。再読み込みをお試しください。
          </p>
          <pre style={{
            marginTop: 16,
            padding: 12,
            border: '1px solid #343947',
            borderRadius: 10,
            background: '#151821',
            color: '#fca5a5',
            fontSize: 12,
            lineHeight: 1.6,
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
          }}>{message}</pre>
          <button
            type="button"
            onClick={this.handleReload}
            style={{
              width: '100%',
              marginTop: 16,
              minHeight: 48,
              border: 0,
              borderRadius: 12,
              background: '#269b68',
              color: '#fff',
              fontSize: 15,
              fontWeight: 800,
            }}
          >
            StudyAIを再読み込み
          </button>
        </div>
      </main>
    )
  }
}

// StudyAI全体でピンチズーム・ブラウザ拡大操作を抑止する。
// capture段階で複数指操作を検知し、通常の1本指スクロールは維持する。
function AppWithZoomLock() {
  // Screen Orientation APIに対応する環境では、アプリを縦向きに固定する。
  // iOS Safariなど未対応環境では安全に何もしない（OS側の回転ロックが必要）。
  useEffect(() => {
    let cancelled = false

    const requestPortraitLock = async () => {
      try {
        const orientation = window.screen?.orientation
        if (
          !cancelled &&
          orientation &&
          typeof orientation.lock === 'function' &&
          orientation.type?.startsWith('landscape')
        ) {
          await orientation.lock('portrait')
        } else if (
          !cancelled &&
          orientation &&
          typeof orientation.lock === 'function'
        ) {
          await orientation.lock('portrait')
        }
      } catch (error) {
        // iOS Safariなど、Webアプリからの画面固定を許可しない環境ではOS設定に委ねる。
        console.info('この環境では画面の縦向き固定を利用できません。', error)
      }
    }

    requestPortraitLock()
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') requestPortraitLock()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  useEffect(() => {
    const preventMultiTouch = (event) => {
      if (event.touches?.length > 1) {
        event.preventDefault()
      }
    }

    const preventGestureZoom = (event) => {
      event.preventDefault()
    }

    const preventCtrlWheelZoom = (event) => {
      if (event.ctrlKey || event.metaKey) event.preventDefault()
    }

    const options = { passive: false, capture: true }
    document.addEventListener('touchstart', preventMultiTouch, options)
    document.addEventListener('touchmove', preventMultiTouch, options)
    document.addEventListener('gesturestart', preventGestureZoom, options)
    document.addEventListener('gesturechange', preventGestureZoom, options)
    document.addEventListener('gestureend', preventGestureZoom, options)
    window.addEventListener('wheel', preventCtrlWheelZoom, { passive: false, capture: true })

    return () => {
      document.removeEventListener('touchstart', preventMultiTouch, true)
      document.removeEventListener('touchmove', preventMultiTouch, true)
      document.removeEventListener('gesturestart', preventGestureZoom, true)
      document.removeEventListener('gesturechange', preventGestureZoom, true)
      document.removeEventListener('gestureend', preventGestureZoom, true)
      window.removeEventListener('wheel', preventCtrlWheelZoom, true)
    }
  }, [])

  const isInstallPage = window.location.pathname.replace(/\/+$/, '') === '/install'
  return isInstallPage ? <InstallPage /> : <App />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary>
      <AppWithZoomLock />
    </AppErrorBoundary>
  </StrictMode>,
)
