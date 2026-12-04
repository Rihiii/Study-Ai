import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import InstallPage from './InstallPage.jsx'
import './App.css'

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

// ネイティブiOSラッパー内ではWeb側の下部ナビゲーションを無効化する。
if (window.webkit?.messageHandlers?.studyAINavigation) {
  document.documentElement.classList.add('native-ios-app')
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppWithZoomLock />
  </StrictMode>,
)
