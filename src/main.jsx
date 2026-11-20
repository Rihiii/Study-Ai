import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// StudyAI全体でピンチズーム・ブラウザ拡大操作を抑止する。
// 通常の1本指スクロールやフォーム操作はそのまま利用できる。
function AppWithZoomLock() {
  useEffect(() => {
    const preventMultiTouchZoom = (event) => {
      if (event.touches && event.touches.length > 1) {
        event.preventDefault()
      }
    }

    const preventGestureZoom = (event) => {
      event.preventDefault()
    }

    const preventCtrlWheelZoom = (event) => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault()
      }
    }

    document.addEventListener('touchmove', preventMultiTouchZoom, { passive: false })
    document.addEventListener('gesturestart', preventGestureZoom, { passive: false })
    document.addEventListener('gesturechange', preventGestureZoom, { passive: false })
    document.addEventListener('gestureend', preventGestureZoom, { passive: false })
    window.addEventListener('wheel', preventCtrlWheelZoom, { passive: false })

    return () => {
      document.removeEventListener('touchmove', preventMultiTouchZoom)
      document.removeEventListener('gesturestart', preventGestureZoom)
      document.removeEventListener('gesturechange', preventGestureZoom)
      document.removeEventListener('gestureend', preventGestureZoom)
      window.removeEventListener('wheel', preventCtrlWheelZoom)
    }
  }, [])

  return <App />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppWithZoomLock />
  </StrictMode>,
)
