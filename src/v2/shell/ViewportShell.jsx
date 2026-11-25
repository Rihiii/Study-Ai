import { useEffect, useRef } from 'react'
import { applyViewportMetrics, normalizeViewportMetrics } from './viewportMetrics.js'
import './viewport-shell.css'

/**
 * Experimental V2 app shell.
 *
 * It owns viewport measurements locally and never writes styles to html,
 * body, #root, or another screen. Keep it isolated until feature parity and
 * iPhone standalone-PWA tests are complete.
 */
export default function ViewportShell({
  screen = 'home',
  children,
  navigation = null,
}) {
  const shellRef = useRef(null)

  useEffect(() => {
    const shell = shellRef.current
    if (!shell) return undefined

    const visualViewport = window.visualViewport
    const updateMetrics = () => {
      const metrics = normalizeViewportMetrics(
        visualViewport,
        window.innerHeight,
      )
      applyViewportMetrics(shell, metrics)
    }

    updateMetrics()
    visualViewport?.addEventListener('resize', updateMetrics)
    visualViewport?.addEventListener('scroll', updateMetrics)
    window.addEventListener('resize', updateMetrics)
    window.addEventListener('orientationchange', updateMetrics)

    return () => {
      visualViewport?.removeEventListener('resize', updateMetrics)
      visualViewport?.removeEventListener('scroll', updateMetrics)
      window.removeEventListener('resize', updateMetrics)
      window.removeEventListener('orientationchange', updateMetrics)
    }
  }, [])

  return (
    <div
      ref={shellRef}
      className="studyai-v2-shell"
      data-screen={screen}
    >
      <main className="studyai-v2-shell__content">{children}</main>
      {navigation ? (
        <div className="studyai-v2-shell__navigation">{navigation}</div>
      ) : null}
    </div>
  )
}
