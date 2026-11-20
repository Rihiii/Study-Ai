import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import InstallPage from './InstallPage.jsx'
import './App.css'

// StudyAI全体でピンチズーム・ブラウザ拡大操作を抑止する。
// capture段階で複数指操作を検知し、通常の1本指スクロールは維持する。
function AppWithZoomLock() {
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
    <AppWithZoomLock />
  </StrictMode>,
)
